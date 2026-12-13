import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const API_KEY = Deno.env.get("MONEYBAG_API_KEY") || "";
const WEBHOOK_SECRET = Deno.env.get("MONEYBAG_WEBHOOK_SECRET") || "";
const APP_URL = (Deno.env.get("SHOPNOVA_APP_URL") || "https://shopnova-liart.vercel.app").replace(/\/$/, "");
const SANDBOX = (Deno.env.get("MONEYBAG_MODE") || "sandbox") !== "live";
const API_BASE = SANDBOX ? "https://sandbox.api.moneybag.com.bd/api/v2" : "https://api.moneybag.com.bd/api/v2";
const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const headers = { "Access-Control-Allow-Origin": APP_URL, "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, GET, OPTIONS", "Content-Type": "application/json" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}
async function validWebhook(raw: string, signature: string, timestamp: string) {
  const seconds = Number(timestamp);
  if (!Number.isFinite(seconds) || Math.abs(Date.now() / 1000 - seconds) > 300 || !WEBHOOK_SECRET) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(WEBHOOK_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signed = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(timestamp + "." + raw));
  const hex = [...new Uint8Array(signed)].map(x => x.toString(16).padStart(2, "0")).join("");
  return constantTimeEqual("sha256=" + hex, signature);
}
async function verifyAndRecord(reference: string, transactionId: string) {
  if (!API_KEY || !reference || !transactionId) return { ok: false, error: "Missing payment configuration or reference" };
  const { data: payment, error: findError } = await admin.from("payments").select("id,order_id,amount,status,provider_reference,metadata").eq("provider", "moneybag").eq("provider_reference", reference).maybeSingle();
  if (findError || !payment) return { ok: false, error: "Payment record not found" };
  const response = await fetch(API_BASE + "/payments/verify/" + encodeURIComponent(transactionId), { headers: { "X-Merchant-API-Key": API_KEY, "Accept": "application/json" } });
  const result = await response.json().catch(() => ({}));
  const data = result?.data || {};
  const verified = response.ok && result.success === true && data.verified === true &&
    String(data.status || "").toUpperCase() === "SUCCESS" &&
    String(data.order_id || "") === reference &&
    String(data.currency || "").toUpperCase() === "BDT" &&
    Math.abs(Number(data.amount) - Number(payment.amount)) < 0.01;
  if (!verified) return { ok: false, error: "Gateway verification did not confirm this payment" };
  const now = new Date().toISOString();
  const { data: linkedOrder, error: linkedOrderError } = await admin.from("orders")
    .select("id,status,payment_status").eq("id", payment.order_id).maybeSingle();
  if (linkedOrderError || !linkedOrder) return { ok: false, error: "Linked order not found" };
  if (linkedOrder.status !== "pending" || !["unpaid", "pending", "paid"].includes(linkedOrder.payment_status)) {
    if (payment.status !== "successful") await admin.from("payments").update({ updated_at: now, metadata: { ...(payment.metadata || {}), verified_success_requires_review: true, transaction_id: transactionId, verified_at: now, settlement_error: "Gateway verified payment but order is no longer eligible" } }).eq("id", payment.id);
    return { ok: false, error: "Payment verified but order is no longer eligible; manual settlement review required" };
  }
  const { data: settlement, error: settlementError } = await admin.rpc("bazarika_settle_verified_payment", {
    p_payment_id: payment.id,
    p_provider: "moneybag",
    p_metadata: { provider: "moneybag", transaction_id: transactionId, payment_method: data.payment_method || null, payment_reference_id: data.payment_reference_id || null, verified_at: new Date().toISOString(), environment: SANDBOX ? "sandbox" : "live" }
  });
  if (settlementError || !settlement?.success) {
    await admin.from("payments").update({
      updated_at: new Date().toISOString(),
      metadata: { ...(payment.metadata || {}), verified_success_requires_review: true, transaction_id: transactionId, verified_at: new Date().toISOString(), settlement_error: settlementError?.message || "Payment is no longer in a payable state" }
    }).eq("id", payment.id);
    return { ok: false, error: "Payment verified but requires manual settlement review" };
  }
  return { ok: true, order_id: payment.order_id };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  const url = new URL(req.url);

  // Moneybag returns here after hosted checkout. Redirect parameters are untrusted;
  // the transaction is verified against Moneybag's server before the order is marked paid.
  if (req.method === "GET" && url.searchParams.has("transaction_id")) {
    const transactionId = url.searchParams.get("transaction_id") || "";
    const reference = url.searchParams.get("order_id") || "";
    const result = await verifyAndRecord(reference, transactionId);
    const status = result.ok ? "success" : "pending";
    return Response.redirect(APP_URL + "/?payment=moneybag&status=" + status + "&order=" + encodeURIComponent(reference), 303);
  }

  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  const contentType = req.headers.get("content-type") || "";

  // Signed webhook: verify signature and then independently verify transaction via Moneybag API.
  if (contentType.includes("application/json") && req.headers.has("x-webhook-signature")) {
    const raw = await req.text();
    const signature = req.headers.get("x-webhook-signature") || "";
    const timestamp = req.headers.get("x-webhook-timestamp") || "";
    const eventId = req.headers.get("x-webhook-event-id") || "";
    if (!eventId || !await validWebhook(raw, signature, timestamp)) return reply({ error: "Invalid webhook signature" }, 401);
    let payload: any;
    try { payload = JSON.parse(raw); } catch { return reply({ error: "Invalid webhook JSON" }, 400); }
    const eventType = req.headers.get("x-webhook-event-type") || payload.event_type || "";
    const payloadDigest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)))]
      .map(x => x.toString(16).padStart(2, "0")).join("");
    const { data: shouldProcess, error: claimError } = await admin.rpc("bazarika_claim_moneybag_webhook_event", {
      p_event_id: eventId, p_event_type: eventType || "unknown", p_payload_sha256: payloadDigest
    });
    if (claimError || typeof shouldProcess !== "boolean") return reply({ error: "Could not record webhook event" }, 500);
    if (!shouldProcess) {
      const { data: priorEvents, error: priorEventError } = await admin.rpc("bazarika_get_moneybag_webhook_event", { p_event_id: eventId });
      const priorEvent = Array.isArray(priorEvents) ? priorEvents[0] : null;
      if (priorEventError || !priorEvent) return reply({ error: "Webhook event state could not be confirmed; retry required" }, 503);
      if (priorEvent.payload_sha256 !== payloadDigest || priorEvent.event_type !== (eventType || "unknown")) {
        return reply({ error: "Webhook event ID collision" }, 409);
      }
      if (priorEvent.status === "processed") return reply({ received: true, processed: true, duplicate: true });
      return reply({ received: true, processed: false, retry: true }, 503);
    }
    if (eventType === "payment.success") {
      const d = payload.data || {};
      const reference = String(d.reference || payload.order_id || "");
      const transactionId = String(d.transaction_id || "");
      const result = await verifyAndRecord(reference, transactionId);
      if (!result.ok) return reply({ received: false, verified: false, reason: result.error }, 502);
    }
    const { error: completeError } = await admin.rpc("bazarika_complete_moneybag_webhook_event", { p_event_id: eventId });
    if (completeError) return reply({ error: "Webhook verified but event completion needs retry" }, 502);
    return reply({ received: true, processed: true });
  }

  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return reply({ error: "Authentication required" }, 401);
  const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } });
  const { data: userData, error: authError } = await authClient.auth.getUser();
  if (authError || !userData.user) return reply({ error: "Invalid session" }, 401);
  if (!API_KEY) return reply({ error: "Moneybag is not configured yet. Cash on Delivery remains available.", code: "GATEWAY_NOT_CONFIGURED" }, 503);

  const body = await req.json().catch(() => ({}));
  const orderId = String(body.order_id || "");
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return reply({ error: "Invalid order ID" }, 400);
  const { data: order, error: orderError } = await admin.from("orders").select("id,order_number,user_id,address_id,status,payment_status,total_amount").eq("id", orderId).eq("user_id", userData.user.id).maybeSingle();
  if (orderError || !order) return reply({ error: "Order not found" }, 404);
  if (order.status !== "pending" || !["unpaid", "pending"].includes(order.payment_status)) return reply({ error: "Only pending unpaid orders can be paid online" }, 409);
  const amount = Number(order.total_amount);
  if (!Number.isFinite(amount) || amount < 10 || amount > 500000) return reply({ error: "Order amount must be between BDT 10 and 500,000" }, 400);
  const { data: address } = await admin.from("addresses").select("recipient_name,phone,address_line,area,city").eq("id", order.address_id).eq("user_id", userData.user.id).maybeSingle();
  if (!address?.recipient_name || !address?.phone || !userData.user.email) return reply({ error: "A valid name, email and delivery phone are required" }, 400);

  const { data: previousPending } = await admin.from("payments").select("id,created_at").eq("order_id", order.id).eq("status", "pending").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (previousPending) {
    const ageMs = Date.now() - new Date(previousPending.created_at).getTime();
    if (ageMs < 30 * 60 * 1000) return reply({ error: "A payment session is already pending for this order. Please wait or check My Orders before retrying." }, 409);
    const { error: expireError } = await admin.from("payments").update({ status: "failed", updated_at: new Date().toISOString(), metadata: { expired_session: true, expired_at: new Date().toISOString() } }).eq("id", previousPending.id).eq("status", "pending");
    if (expireError) return reply({ error: "Could not safely expire the previous payment session; please retry shortly." }, 503);
    const { error: resetError } = await admin.from("orders").update({ payment_status: "unpaid", updated_at: new Date().toISOString() }).eq("id", order.id).eq("status", "pending").eq("payment_status", "pending");
    if (resetError) return reply({ error: "Previous payment expired; order status needs review.", code: "PAYMENT_STATUS_SYNC_REVIEW" }, 202);
  }

  const reference = "SN" + crypto.randomUUID().replaceAll("-", "").slice(0, 28);
  const { data: payment, error: insertError } = await admin.from("payments").insert({
    order_id: order.id, provider: "moneybag", provider_reference: reference, amount,
    status: "pending", metadata: { environment: SANDBOX ? "sandbox" : "live", order_number: order.order_number }
  }).select("id").single();
  if (insertError || !payment) return reply({ error: "Could not create payment record" }, 500);

  const customerAddress = [address.address_line, address.area, address.city].filter(Boolean).join(", ").slice(0, 240);
  const checkoutBody = {
    order_id: reference, currency: "BDT", order_amount: amount.toFixed(2),
    order_description: "A.R.T order " + order.order_number,
    success_url: SUPABASE_URL + "/functions/v1/shopnova-moneybag-payment",
    fail_url: SUPABASE_URL + "/functions/v1/shopnova-moneybag-payment",
    cancel_url: SUPABASE_URL + "/functions/v1/shopnova-moneybag-payment",
    ipn_url: SUPABASE_URL + "/functions/v1/shopnova-moneybag-payment",
    customer: { name: address.recipient_name, email: userData.user.email, address: customerAddress || "Bangladesh", city: String(address.city || "Dhaka"), postcode: "1000", country: "Bangladesh", phone: address.phone },
    payment_info: { allowed_payment_methods: ["card", "mobile_banking"], is_recurring: false, installments: 0, currency_conversion: false, requires_emi: false },
    metadata: { platform: "A.R.T", order_number: order.order_number }
  };
  const gatewayResponse = await fetch(API_BASE + "/payments/checkout", {
    method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json", "X-Merchant-API-Key": API_KEY },
    body: JSON.stringify(checkoutBody)
  });
  const gateway = await gatewayResponse.json().catch(() => ({}));
  const checkoutUrl = gateway?.data?.checkout_url;
  if (!gatewayResponse.ok || gateway.success !== true || typeof checkoutUrl !== "string" || !checkoutUrl.startsWith("https://")) {
    await admin.from("payments").update({ status: "failed", updated_at: new Date().toISOString(), metadata: { gateway_error: gateway?.error?.message || "Session creation failed", environment: SANDBOX ? "sandbox" : "live" } }).eq("id", payment.id);
    return reply({ error: "Could not start Moneybag checkout", detail: gateway?.error?.message || "Gateway rejected the request" }, 502);
  }
  await admin.from("payments").update({ metadata: { environment: SANDBOX ? "sandbox" : "live", session_id: gateway.data.session_id || null, expires_at: gateway.data.expires_at || null } }).eq("id", payment.id);
  const { data: pendingOrder, error: pendingOrderError } = await admin.from("orders").update({ payment_method: "moneybag", payment_status: "pending", updated_at: new Date().toISOString() }).eq("id", order.id).eq("status", "pending").in("payment_status", ["unpaid", "pending"]).select("id").maybeSingle();
  if (pendingOrderError || !pendingOrder) return reply({ error: "Payment session created; order status sync needs review", code: "PAYMENT_STATUS_SYNC_REVIEW", reference }, 202);
  return reply({ payment_url: checkoutUrl, reference, order_number: order.order_number });
});