import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const STORE_ID = Deno.env.get("SSLCOMMERZ_STORE_ID") || "";
const STORE_PASSWORD = Deno.env.get("SSLCOMMERZ_STORE_PASSWORD") || "";
const APP_URL = (Deno.env.get("SHOPNOVA_APP_URL") || "https://shopnova-liart.vercel.app").replace(/\/$/, "");
const SANDBOX = (Deno.env.get("SSLCOMMERZ_MODE") || "sandbox") !== "live";
const API_BASE = SANDBOX ? "https://sandbox.sslcommerz.com" : "https://securepay.sslcommerz.com";
const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const cors = {
  "Access-Control-Allow-Origin": APP_URL,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: cors });
}
function safeEqual(a: string, b: string) { return a.length === b.length && a === b; }

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = new URL(req.url);

  // Gateway callbacks are redirects only. Payment state is changed exclusively by validated IPN.
  if (url.searchParams.get("callback") === "success" || url.searchParams.get("callback") === "fail" || url.searchParams.get("callback") === "cancel") {
    const kind = url.searchParams.get("callback")!;
    const order = url.searchParams.get("order") || "";
    return Response.redirect(`${APP_URL}/?payment=${kind}&order=${encodeURIComponent(order)}`, 303);
  }

  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  const contentType = req.headers.get("content-type") || "";

  // IPN: validate with SSLCOMMERZ before changing any order/payment state.
  if (url.searchParams.get("action") === "ipn" || contentType.includes("application/x-www-form-urlencoded")) {
    if (!STORE_ID || !STORE_PASSWORD) return reply({ error: "Payment gateway is not configured" }, 503);
    const form = await req.formData();
    const tranId = String(form.get("tran_id") || "");
    const valId = String(form.get("val_id") || "");
    if (!tranId || !valId) return reply({ error: "Missing transaction validation fields" }, 400);
    const { data: payment, error: lookupError } = await admin.from("payments").select("id,order_id,provider_reference,amount,status").eq("provider", "sslcommerz").eq("provider_reference", tranId).maybeSingle();
    if (lookupError || !payment) return reply({ error: "Transaction not found" }, 404);
    const validationUrl = new URL(`${API_BASE}/validator/api/validationserverAPI.php`);
    validationUrl.searchParams.set("val_id", valId);
    validationUrl.searchParams.set("store_id", STORE_ID);
    validationUrl.searchParams.set("store_passwd", STORE_PASSWORD);
    validationUrl.searchParams.set("format", "json");
    const validationResponse = await fetch(validationUrl);
    if (!validationResponse.ok) return reply({ error: "Gateway validation unavailable" }, 502);
    const validation = await validationResponse.json();
    const baseValid = ["VALID", "VALIDATED"].includes(String(validation.status || "").toUpperCase())
      && safeEqual(String(validation.tran_id || ""), tranId)
      && String(validation.currency || "").toUpperCase() === "BDT"
      && Math.abs(Number(validation.amount) - Number(payment.amount)) < 0.01;
    if (baseValid && String(validation.risk_level ?? "1") !== "0") {
      await admin.from("payments").update({ updated_at: new Date().toISOString(), metadata: { validation_status: validation.status, risk_level: validation.risk_level, manual_review_required: true } }).eq("id", payment.id).eq("status", "pending");
      return reply({ received: true, validated: false, manual_review_required: true });
    }
    if (!baseValid) {
      if (payment.status === "pending") await admin.from("payments").update({ status: "failed", updated_at: new Date().toISOString(), metadata: { validation_status: validation.status || "invalid", risk_level: validation.risk_level ?? null } }).eq("id", payment.id).eq("status", "pending");
      return reply({ received: true, validated: false });
    }
    const now = new Date().toISOString();
    const { error: paymentError } = await admin.from("payments").update({
      status: "successful", paid_at: now, updated_at: now,
      metadata: { val_id: valId, bank_tran_id: validation.bank_tran_id || null, card_type: validation.card_type || null, validated_at: now }
    }).eq("id", payment.id).in("status", ["pending", "successful"]);
    if (paymentError) return reply({ error: "Could not record payment" }, 500);
    const { error: orderError } = await admin.from("orders").update({ payment_method: "sslcommerz", payment_status: "paid", updated_at: now }).eq("id", payment.order_id).eq("payment_status", "unpaid");
    if (orderError) return reply({ error: "Payment validated but order update failed" }, 500);
    return reply({ received: true, validated: true });
  }

  // Authenticated customer starts payment for an existing unpaid ShopNova order.
  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return reply({ error: "Authentication required" }, 401);
  const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } });
  const { data: userData, error: authError } = await authClient.auth.getUser();
  if (authError || !userData.user) return reply({ error: "Invalid session" }, 401);
  if (!STORE_ID || !STORE_PASSWORD) return reply({ error: "Online payment is not configured yet. Cash on Delivery remains available.", code: "GATEWAY_NOT_CONFIGURED" }, 503);

  const body = await req.json().catch(() => ({}));
  const orderId = String(body.order_id || "");
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return reply({ error: "Invalid order ID" }, 400);
  const { data: order, error: orderError } = await admin.from("orders").select("id,order_number,user_id,address_id,status,payment_status,total_amount").eq("id", orderId).eq("user_id", userData.user.id).maybeSingle();
  if (orderError || !order) return reply({ error: "Order not found" }, 404);
  if (order.status !== "pending" || order.payment_status !== "unpaid") return reply({ error: "Only pending unpaid orders can be paid online" }, 409);
  const amount = Number(order.total_amount);
  if (!Number.isFinite(amount) || amount < 10 || amount > 500000) return reply({ error: "Order amount is outside SSLCOMMERZ limits (BDT 10–500,000)" }, 400);
  const { data: address } = await admin.from("addresses").select("recipient_name,phone,address_line,area,city").eq("id", order.address_id).eq("user_id", userData.user.id).maybeSingle();
  if (!address?.recipient_name || !address?.phone || !userData.user.email) return reply({ error: "A valid customer name, email and delivery phone are required for online payment" }, 400);

  const { data: previousPending } = await admin.from("payments").select("id,created_at").eq("order_id", order.id).eq("provider", "sslcommerz").eq("status", "pending").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (previousPending) {
    const ageMs = Date.now() - new Date(previousPending.created_at).getTime();
    if (ageMs < 30 * 60 * 1000) return reply({ error: "A payment session is already pending for this order. Please wait or check My Orders before retrying." }, 409);
    await admin.from("payments").update({ status: "failed", updated_at: new Date().toISOString(), metadata: { expired_session: true } }).eq("id", previousPending.id).eq("status", "pending");
  }
  const tranId = "SN" + crypto.randomUUID().replaceAll("-", "").slice(0, 28);
  const { data: payment, error: insertError } = await admin.from("payments").insert({
    order_id: order.id, provider: "sslcommerz", provider_reference: tranId, amount,
    status: "pending", metadata: { environment: SANDBOX ? "sandbox" : "live", order_number: order.order_number }
  }).select("id").single();
  if (insertError || !payment) return reply({ error: "Could not create payment record" }, 500);

  const params = new URLSearchParams({
    store_id: STORE_ID, store_passwd: STORE_PASSWORD, total_amount: amount.toFixed(2), currency: "BDT",
    tran_id: tranId, product_category: "marketplace", product_name: "ShopNova order",
    product_profile: "general", shipping_method: "NO",
    cus_name: address.recipient_name,
    cus_email: userData.user.email,
    cus_add1: String(address.address_line || "Bangladesh").slice(0, 100),
    cus_city: String(address.city || "Dhaka").slice(0, 50), cus_country: "Bangladesh",
    cus_phone: address.phone,
    success_url: `${SUPABASE_URL}/functions/v1/shopnova-payment?callback=success&order=${encodeURIComponent(order.id)}`,
    fail_url: `${SUPABASE_URL}/functions/v1/shopnova-payment?callback=fail&order=${encodeURIComponent(order.id)}`,
    cancel_url: `${SUPABASE_URL}/functions/v1/shopnova-payment?callback=cancel&order=${encodeURIComponent(order.id)}`,
    ipn_url: `${SUPABASE_URL}/functions/v1/shopnova-payment?action=ipn`,
  });
  const gatewayResponse = await fetch(`${API_BASE}/gwprocess/v4/api.php`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: params });
  const gateway = await gatewayResponse.json().catch(() => ({}));
  if (!gatewayResponse.ok || gateway.status !== "SUCCESS" || !gateway.GatewayPageURL) {
    await admin.from("payments").update({ status: "failed", updated_at: new Date().toISOString(), metadata: { environment: SANDBOX ? "sandbox" : "live", gateway_error: gateway.failedreason || "Session creation failed" } }).eq("id", payment.id);
    return reply({ error: "Could not start gateway session", detail: gateway.failedreason || "Gateway rejected the request" }, 502);
  }
  await admin.from("payments").update({ metadata: { environment: SANDBOX ? "sandbox" : "live", session_key: gateway.sessionkey || null, gateway_url: gateway.GatewayPageURL } }).eq("id", payment.id);
  await admin.from("orders").update({ payment_method: "sslcommerz" }).eq("id", order.id).eq("payment_status", "unpaid");
  return reply({ payment_url: gateway.GatewayPageURL, transaction_id: tranId, order_number: order.order_number });
});