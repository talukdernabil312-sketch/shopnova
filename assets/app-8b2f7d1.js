
const CONFIG={SUPABASE_URL:"https://dqijdkmobvcjojckgbvg.supabase.co",SUPABASE_ANON_KEY:"sb_publishable_gg5mCVIZyyXmIntU7DsSQQ_tbhK68tN"};
let customerOrderCache=[];
let ownerMarketplaceAnalyticsRequest=0;
let notificationChannel=null;
let db=null,user=null,products=[],activeCategory="All",productVisibleLimit=12,productFilterSignature="",cart=(()=>{try{const saved=localStorage.getItem("bazarika_cart_guest"),legacy=localStorage.getItem("bazarika_cart")??localStorage.getItem("shopnova_cart");if(saved!==null)return JSON.parse(saved);if(legacy!==null){localStorage.setItem("bazarika_cart_guest",legacy);localStorage.removeItem("bazarika_cart");localStorage.removeItem("shopnova_cart");return JSON.parse(legacy)}return []}catch(e){return []}})(),wishlistIds=new Set(),recentlyViewedIds=(()=>{try{const saved=localStorage.getItem("bazarika_recently_viewed"),legacy=localStorage.getItem("shopnova_recently_viewed");if(saved!==null)return JSON.parse(saved).slice(0,8);if(legacy!==null){localStorage.setItem("bazarika_recently_viewed",legacy);localStorage.removeItem("shopnova_recently_viewed");return JSON.parse(legacy).slice(0,8)}return []}catch(e){return []}})(),compareProductIds=(()=>{try{const saved=localStorage.getItem("bazarika_compare"),legacy=localStorage.getItem("shopnova_compare");if(saved!==null)return JSON.parse(saved).slice(0,3);if(legacy!==null){localStorage.setItem("bazarika_compare",legacy);localStorage.removeItem("shopnova_compare");return JSON.parse(legacy).slice(0,3)}return []}catch(e){return []}})()
const demoProducts=[];
function money(n){return "৳"+Number(n||0).toLocaleString("en-BD")}
function escapeHTML(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function safeImageUrl(value){try{const u=new URL(String(value||""),window.location.origin);return u.protocol==="https:"&& !u.username&&!u.password?escapeHTML(u.href):""}catch{return ""}}
function safeJsArg(value){return escapeHTML(JSON.stringify(String(value??"")))}
function safeHttpsUrl(value){try{const u=new URL(String(value||""));return u.protocol==="https:"&&!u.username&&!u.password?u.href:""}catch{return ""}}
function safeTrackingHref(value){try{const u=new URL(String(value||''));return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}}
function init(){
 document.getElementById("year").textContent=new Date().getFullYear();
 updateCart();
 // Render the storefront immediately; third-party auth must never block the page.
 products=demoProducts;
 renderCategories();
 renderProducts();
 const accountText=document.getElementById("accountText");
 const startAuth=()=>{
  if(!window.supabase){
   if(accountText)accountText.textContent="Account services are temporarily unavailable. Please refresh and try again.";
   return;
  }
  try{
   db=window.supabase.createClient(CONFIG.SUPABASE_URL,CONFIG.SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
   db.auth.getSession().then(({data,error})=>{
    if(error)console.warn("Bazarika session restore:",error.message);
    loadProducts();
    applyBazarikaAuthAssurance(data?.session||null);
    handleBazarikaPaymentReturn();
   }).catch(error=>{console.error("Bazarika auth startup:",error);applyBazarikaAuthAssurance(null)});
   db.auth.onAuthStateChange((event,s)=>{
    if(event==='PASSWORD_RECOVERY'){
     bazarikaPendingPasswordRecovery=true;
     applyBazarikaAuthAssurance(s||null);
     return;
    }
    applyBazarikaAuthAssurance(s||null);
   });
  }catch(error){
   console.error("Bazarika auth initialization:",error);
   if(accountText)accountText.textContent="Account services could not start. Please refresh and try again.";
  }
 };
 if(window.supabase){startAuth();return}
 const loader=document.createElement("script");
 loader.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
 loader.async=true;
 loader.addEventListener("load",startAuth,{once:true});
 loader.addEventListener("error",()=>{if(accountText)accountText.textContent="Account services are temporarily unavailable. Shopping preview is still available."},{once:true});
 document.head.appendChild(loader);
}
let bazarikaPaymentReturnHandled=false;
function handleBazarikaPaymentReturn(){
 if(bazarikaPaymentReturnHandled)return;
 const params=new URLSearchParams(window.location.search);
 const payment=params.get('payment');
 if(!payment||!['moneybag','success','fail','cancel'].includes(payment))return;
 bazarikaPaymentReturnHandled=true;
 const provider=payment==='moneybag'?'Moneybag':'SSLCOMMERZ';
 const status=params.get('status');
 const message=status==='success'
  ?'Gateway callback received. Final payment status must be confirmed from your secure order record.'
  :payment==='fail'?'Payment was not confirmed. Your order may remain unpaid; check My Orders before trying again.'
  :payment==='cancel'?'You cancelled the gateway checkout. Your order remains available in My Orders.'
  :'Gateway response received. Payment verification may still be processing.';
 modal('<h2>Payment update</h2><p>'+escapeHTML(provider)+' · '+escapeHTML(message)+'</p><p class="muted">A redirect alone is not proof of payment. A.R.T BAZAR confirms payment only after server-side gateway validation.</p><button class="primary" data-action="customer-orders">Check My Orders</button><button class="navbtn" data-action="close-modal">Close</button>');
}
let productPage=0,productTotal=0,productQueryToken=0,productPageSize=12,availableCategories=[];
async function loadProducts(){if(!db){products=demoProducts;productTotal=products.length;availableCategories=[...new Set(demoProducts.map(p=>p.category))]}else{const {data:cats,error:catError}=await db.from("categories").select("name").eq("is_active",true).order("sort_order",{ascending:true}).order("name",{ascending:true});if(catError)console.warn("A.R.T BAZAR categories:",catError.message);availableCategories=(cats||[]).map(x=>x.name).filter(Boolean);if(user)await loadWishlistIds()}renderCategories();await renderProducts()}
function syncSmartMatchCategories(){const select=document.getElementById("smartMatchCategory");if(!select)return;const current=select.value||"All";select.innerHTML=["All",...availableCategories].map(c=>'<option value="'+escapeHTML(c)+'">'+escapeHTML(c)+'</option>').join("");select.value=["All",...availableCategories].includes(current)?current:"All"}
function renderCategories(){const icons={"All":"✦","Electronics":"⌁","Mobiles":"▣","Fashion":"♧","Fashion & Apparel":"♧","Home & Living":"⌂","Beauty":"✿","Beauty & Personal Care":"✿","Sports":"⚽","Sports & Fitness":"⚽","Books":"▤","Books & Stationery":"▤","Toys":"♙","Toys & Baby Care":"♙","Gifts":"♢","Gifts & More":"♢","Food":"◉","Groceries":"◉"};let cats=["All",...availableCategories];document.getElementById("categories").innerHTML=cats.map(c=>"<button class=\"cat "+(activeCategory===c?"active":"")+"\" data-category=\""+escapeHTML(c)+"\" data-action=\"select-category\"><span class=\"cat-icon\" aria-hidden=\"true\">"+(icons[c]||"◇")+"</span><span>"+escapeHTML(c==="All"?"All categories":c)+"</span></button>").join("");syncSmartMatchCategories()}
async function loadWishlistIds(){
 if(!db||!user){wishlistIds=new Set();return}
 const {data,error}=await db.from("shopnova_wishlist").select("product_id").eq("user_id",user.id);
 if(error){console.error("Wishlist load failed:",error.message);return}
 wishlistIds=new Set((data||[]).map(x=>String(x.product_id)));
}
async function toggleWishlist(productId){
 if(!user){openAuth();toast("Sign in to save products");return}
 const id=String(productId);
 if(wishlistIds.has(id)){
  const {error}=await db.from("shopnova_wishlist").delete().eq("user_id",user.id).eq("product_id",productId);
  if(error){alert("Could not remove saved product: "+error.message);return}
  wishlistIds.delete(id);toast("Removed from wishlist");
 }else{
  const {error}=await db.from("shopnova_wishlist").insert({user_id:user.id,product_id:productId});
  if(error){alert("Could not save product: "+error.message);return}
  wishlistIds.add(id);toast("Added to wishlist");
 }
 renderProducts();
}
async function openWishlist(){
 if(!user){openAuth();return}
 const {data,error}=await db.from("shopnova_wishlist").select("product_id,products!inner(id,name,price,stock_quantity,image_url,is_active)").eq("user_id",user.id).eq("products.is_active",true).order("created_at",{ascending:false});
 if(error){alert("Wishlist could not be loaded. Please try again.");return}
 const saved=(data||[]).map(row=>row.products).filter(Boolean);
 saved.forEach(p=>{productDetailCache[String(p.id)]={...p,stock:p.stock_quantity};wishlistIds.add(String(p.id))});
 modal('<h2>My Wishlist</h2><p class="muted">'+saved.length+' saved products</p>'+(saved.length?saved.map(p=>'<div class="cartline"><div><b>'+escapeHTML(p.name)+'</b><div>'+money(p.price)+'</div></div><div><button class="navbtn" data-product="'+escapeHTML(p.id)+'" data-action="wishlist-remove-refresh">Remove</button> <button class="add" data-product="'+escapeHTML(p.id)+'" data-action="add-cart">Add to cart</button></div></div>').join(''):'<div class="empty">Your wishlist is empty. Save products you like while browsing.</div>'));
}

function runSmartMatch(){const category=document.getElementById("smartMatchCategory")?.value||"All",budgetRaw=document.getElementById("smartMatchBudget")?.value||"",inStock=!!document.getElementById("smartMatchStock")?.checked;const budget=budgetRaw===""?null:Number(budgetRaw);if(budgetRaw!==""&&(!Number.isFinite(budget)||budget<0)){toast("Enter a valid budget");return}activeCategory=category;const search=document.getElementById("searchInput");if(search)search.value="";const min=document.getElementById("minPrice");if(min)min.value="";const max=document.getElementById("maxPrice");if(max)max.value=budget===null?"":String(budget);const stock=document.getElementById("stockFilter");if(stock)stock.value=inStock?"in":"all";const sort=document.getElementById("sortProducts");if(sort)sort.value="price-low";const note=document.getElementById("smartMatchNote");if(note)note.textContent="Showing "+(category==="All"?"all categories":category)+(budget===null?"":" within ৳"+budget)+(inStock?" · in stock only":"")+". Results are sorted by lowest price.";renderCategories();renderProducts();document.getElementById("products")?.scrollIntoView({behavior:"smooth"})}
function clearShopFilters(){["searchInput","minPrice","maxPrice"].forEach(id=>{const el=document.getElementById(id);if(el)el.value=""});["sortProducts","stockFilter","featureFilter"].forEach(id=>{const el=document.getElementById(id);if(el)el.value=id==="sortProducts"?"newest":"all"});activeCategory="All";renderCategories();renderProducts()}
function saveRecentlyViewed(){try{localStorage.setItem("bazarika_recently_viewed",JSON.stringify(recentlyViewedIds.slice(0,8)))}catch(e){}}
function trackRecentlyViewed(id){recentlyViewedIds=[String(id),...recentlyViewedIds.filter(x=>String(x)!==String(id))].slice(0,8);saveRecentlyViewed();renderRecentlyViewed()}
function clearRecentlyViewed(){recentlyViewedIds=[];saveRecentlyViewed();renderRecentlyViewed()}
function renderRecentlyViewed(){const panel=document.getElementById("recentlyViewedPanel"),grid=document.getElementById("recentlyViewedGrid");if(!panel||!grid)return;const list=recentlyViewedIds.map(id=>products.find(p=>String(p.id)===String(id))).filter(Boolean);panel.classList.toggle("hidden",!list.length);grid.innerHTML=list.map(p=>'<article class="card"><div class="photo">'+(p.image_url?'<img decoding="async" src="'+safeImageUrl(p.image_url)+'" alt="'+escapeHTML(p.name)+'" loading="lazy" style="width:100%;height:100%;object-fit:cover">':escapeHTML(p.emoji||"📦"))+'</div><div class="pbody"><p class="pname">'+escapeHTML(p.name)+'</p><div class="price">'+money(p.price)+'</div><button class="navbtn" data-product="'+escapeHTML(p.id)+'" data-action="open-product">View again</button></div></article>').join("")}
function saveCompareProducts(){try{localStorage.setItem("bazarika_compare",JSON.stringify(compareProductIds.slice(0,3)))}catch(e){}}
function toggleCompareProduct(id){id=String(id);if(compareProductIds.includes(id))compareProductIds=compareProductIds.filter(x=>x!==id);else{if(compareProductIds.length>=3){toast("Compare up to 3 products at a time");return}compareProductIds.push(id)}saveCompareProducts();renderComparePanel();renderProducts();toast(compareProductIds.includes(id)?"Added to comparison":"Removed from comparison")}
function renderComparePanel(){const panel=document.getElementById("comparePanel"),selection=document.getElementById("compareSelection"),summary=document.getElementById("compareSummary");if(!panel||!selection)return;const list=compareProductIds.map(id=>products.find(p=>String(p.id)===String(id))).filter(Boolean);compareProductIds=list.map(p=>String(p.id));saveCompareProducts();panel.classList.toggle("hidden",!list.length);if(summary)summary.textContent=list.length+" of 3 products selected";selection.innerHTML=list.map(p=>'<span class="tag" style="display:inline-flex;align-items:center;gap:8px;margin:4px 8px 4px 0">'+escapeHTML(p.name)+' <button class="navbtn" style="padding:2px 7px" data-product="'+escapeHTML(p.id)+'" data-action="toggle-compare" aria-label="Remove from comparison">×</button></span>').join("")}
function openProductComparison(){const list=compareProductIds.map(id=>products.find(p=>String(p.id)===String(id))).filter(Boolean);if(list.length<2){toast("Select at least two products to compare");return}const rows=[["Price",p=>money(p.price)],["Category",p=>escapeHTML(p.category||"General")],["Availability",p=>Number(p.stock??p.stock_quantity??0)>0?"In stock":"Out of stock"],["Stock",p=>String(Number(p.stock??p.stock_quantity??0))],["SKU",p=>escapeHTML(p.sku||"—")],["Description",p=>escapeHTML(p.description||"—")]];modal('<h2>Compare products</h2><p class="muted">Compare price, availability and key details side by side.</p><div class="tablewrap"><table><thead><tr><th>Feature</th>'+list.map(p=>'<th>'+escapeHTML(p.name)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(row=>'<tr><th>'+row[0]+'</th>'+list.map(p=>'<td>'+row[1](p)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>')}
function renderRecommendations(product){const related=products.filter(p=>String(p.id)!==String(product.id)&&p.category===product.category&&Number(p.stock??p.stock_quantity??0)>0).slice(0,4);if(!related.length)return "";return '<div style="margin-top:22px"><h3>You may also like</h3><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:10px">'+related.map(p=>'<article class="card"><div class="photo" style="height:100px">'+(p.image_url?'<img decoding="async" src="'+safeImageUrl(p.image_url)+'" alt="'+escapeHTML(p.name)+'" loading="lazy" style="width:100%;height:100%;object-fit:cover">':escapeHTML(p.emoji||"📦"))+'</div><div class="pbody"><b style="font-size:12px">'+escapeHTML(p.name)+'</b><div class="price" style="font-size:14px">'+money(p.price)+'</div><button class="navbtn" data-product="'+escapeHTML(p.id)+'" data-action="open-product">View</button></div></article>').join("")+'</div></div>'}

function getProductFilters(){
 const q=(document.getElementById("searchInput")?.value||"").trim();
 const minRaw=document.getElementById("minPrice")?.value||"",maxRaw=document.getElementById("maxPrice")?.value||"";
 return {q,minRaw,maxRaw,min:minRaw===""?null:Number(minRaw),max:maxRaw===""?null:Number(maxRaw),stockFilter:document.getElementById("stockFilter")?.value||"all",featureFilter:document.getElementById("featureFilter")?.value||"all",sort:document.getElementById("sortProducts")?.value||"newest"};
}
function renderSmartSuggestions(filters){const host=document.getElementById("smartSuggestions");if(!host)return;const candidates=products.filter(p=>Number(p.stock??p.stock_quantity??0)>0);if(!candidates.length){host.innerHTML="";return}const budget=filters.maxRaw!==""&&Number.isFinite(filters.max)?filters.max:null;const picks=candidates.slice().sort((a,b)=>{const score=p=>{let n=Number(p.is_featured)?2:0;if(activeCategory!=="All"&&p.category===activeCategory)n+=3;if(budget!==null&&Number(p.price)<=budget)n+=2;return n};return score(b)-score(a)||Number(a.price)-Number(b.price)}).slice(0,3);const heading=filters.q?"More in-stock matches":budget!==null?"In-stock picks within your budget":"In-stock picks to explore";host.innerHTML='<div class="smart-suggest-head"><div><span class="smart-eyebrow">A.R.T PICKS</span><h3>'+heading+'</h3><p>Ranked from currently loaded products using category, budget and availability preferences.</p></div></div><div class="smart-suggest-grid">'+picks.map(p=>'<article class="smart-suggest-card">'+(p.image_url?'<img src="'+safeImageUrl(p.image_url)+'" alt="'+escapeHTML(p.name)+'" loading="lazy">':'<div class="smart-suggest-placeholder">◇</div>')+'<div class="smart-suggest-info"><b>'+escapeHTML(p.name)+'</b><strong>'+money(p.price)+'</strong><button type="button" class="navbtn" data-product="'+escapeHTML(p.id)+'" data-action="open-product">View details</button></div></article>').join("")+'</div>'}
function paintProducts(){
 const f=getProductFilters(),list=products;
 document.getElementById("productCount").textContent=productTotal+" matching products";
 document.getElementById("resultSummary").textContent="Showing "+list.length+" of "+productTotal+" matching products";
 const noMatch='<div class="empty" style="grid-column:1/-1"><h3>No matching products</h3><p>Try changing your search or filters.</p><button class="filterreset" data-action="clear-shop-filters">Clear all filters</button></div>';
 const noProducts='<div class="empty" style="grid-column:1/-1"><div style="font-size:42px">🛍️</div><h3>New products are coming soon</h3><p>A.R.T BAZAR is getting ready for its first sellers. Please check back soon.</p><button class="primary" data-action="open-seller">Become a seller</button></div>';
 document.getElementById("productGrid").innerHTML=list.map(p=>'<article class="card"><div class="photo">'+(p.image_url?'<img decoding="async" src="'+safeImageUrl(p.image_url)+'" alt="'+escapeHTML(p.name)+'" loading="lazy" style="width:100%;height:100%;object-fit:cover">':escapeHTML(p.emoji||"📦"))+'</div><div class="pbody"><div class="tag">'+escapeHTML(p.category||"General")+(p.is_featured?' · Featured':'')+'</div><p class="pname">'+escapeHTML(p.name)+'</p><div class="price">'+money(p.price)+'</div><div class="muted" style="font-size:12px">'+(Number(p.stock??0)>0?"In stock":"Out of stock")+'</div><button class="navbtn" data-product="'+escapeHTML(p.id)+'" data-action="open-product">View details</button><button class="navbtn" data-product="'+escapeHTML(p.id)+'" data-action="toggle-compare">⇄ Compare</button><button class="navbtn" data-product="'+escapeHTML(p.id)+'" data-action="toggle-wishlist">♡ Save</button><button class="navbtn" data-product="'+escapeHTML(p.id)+'" data-action="open-reviews">Reviews</button><button class="navbtn" data-product="'+escapeHTML(p.id)+'" data-action="open-report">Report</button><button class="add" '+(Number(p.stock??0)<=0?"disabled":"")+' data-product="'+escapeHTML(p.id)+'" data-action="add-cart">Add to cart</button></div></article>').join("")||(productTotal?noMatch:noProducts);
 const pagination=document.getElementById("productPagination");
 if(pagination)pagination.innerHTML=products.length<productTotal?'<button type="button" class="navbtn" data-action="load-more-products">Load more products · '+(productTotal-products.length)+' remaining</button>':(productTotal?'<span class="muted">All matching products shown</span>':"");
 renderRecentlyViewed();renderComparePanel();
 renderSmartSuggestions(f);
}
async function fetchProductPage(append=false){
 if(!db){paintProducts();return}
 const token=++productQueryToken,f=getProductFilters(),page=append?productPage+1:0;
 let query=db.from("products").select("id,name,description,price,compare_at_price,sku,stock_quantity,image_url,gallery_images,category_id,seller_id,is_featured,brand,model,condition,warranty,origin_country,specifications,return_policy,shipping_info,categories!inner(name)",{count:"exact"}).eq("is_active",true);
 if(activeCategory!=="All")query=query.eq("categories.name",activeCategory);
 if(f.q){const term=f.q.replace(/[^\p{L}\p{N}\s-]/gu," ").replace(/\s+/g," ").trim().slice(0,80);if(term)query=query.or(["name","brand","model","description","sku"].map(col=>col+".ilike.%"+term+"%").join(","))}
 if(f.minRaw!==""&&Number.isFinite(f.min)&&f.min>=0)query=query.gte("price",f.min);
 if(f.maxRaw!==""&&Number.isFinite(f.max)&&f.max>=0)query=query.lte("price",f.max);
 if(f.stockFilter==="in")query=query.gt("stock_quantity",0);
 if(f.stockFilter==="out")query=query.lte("stock_quantity",0);
 if(f.featureFilter==="featured")query=query.eq("is_featured",true);
 const sortMap={"newest":["created_at",false],"price-low":["price",true],"price-high":["price",false],"name":["name",true]};
 const sort=sortMap[f.sort]||sortMap.newest;
 query=query.order(sort[0],{ascending:sort[1]}).order("id",{ascending:true}).range(page*productPageSize,(page+1)*productPageSize-1);
 const {data,error,count}=await query;
 if(token!==productQueryToken)return;
 if(error){console.error("A.R.T BAZAR product search:",error);if(!append){products=[];productTotal=0}document.getElementById("productGrid").innerHTML='<div class="empty" style="grid-column:1/-1">Products could not be loaded. Please try again.</div>';return}
 const rows=(data||[]).map(p=>({...p,category:p.categories?.name||"General",stock:p.stock_quantity,emoji:"📦"}));
 products=append?products.concat(rows):rows;productPage=page;productTotal=count||0;paintProducts();
}
async function renderProducts(){productPage=0;await fetchProductPage(false)}
async function loadMoreProducts(){if(products.length<productTotal)await fetchProductPage(true)}

function addCart(id){
 let p=products.find(x=>String(x.id)===String(id))||sellerStoreProducts.find(x=>String(x.id)===String(id))||productDetailCache[String(id)];if(!p)return;
 const stock=Number(p.stock??p.stock_quantity??0);let line=cart.find(x=>String(x.id)===String(id));
 if(stock<=0){toast("This product is out of stock");return}
 if(line&&line.qty>=stock){toast("Only "+stock+" item(s) available");return}
 if(line){line.qty++;line.price=Number(p.price);line.name=p.name}else cart.push({id:p.id,name:p.name,price:Number(p.price),qty:1});
 saveCart();toast("Added to cart")
}
function selectProductImage(button){
 const image=document.getElementById("productMainImage");if(!image||!button?.dataset?.image)return;
 image.src=button.dataset.image;
 document.querySelectorAll(".gallery-thumb").forEach(item=>{const active=item===button;item.classList.toggle("active",active);item.setAttribute("aria-pressed",active?"true":"false")});
}
async function loadProductSellerTrust(sellerId){
 const host=document.getElementById("productSellerTrust");
 if(!host||!sellerId||host.dataset.sellerId!==String(sellerId)||!db)return;
 const [{data,error},{data:rep,error:repError}]=await Promise.all([
  db.rpc("bazarika_public_seller_store",{p_seller_id:sellerId}),
  db.rpc("bazarika_public_seller_reputation",{p_seller_id:sellerId})
 ]);
 const current=document.getElementById("productSellerTrust");
 if(!current||current.dataset.sellerId!==String(sellerId))return;
 const seller=Array.isArray(data)?data[0]:data;
 if(error||!seller){
  current.innerHTML='<p class="muted">Seller profile is currently unavailable.</p>';
  if(error)console.warn("Product seller profile lookup failed:",error.message);
  return;
 }
 const r=repError?null:(Array.isArray(rep)?rep[0]:rep);
 const rating=r&&r.average_rating!==null&&r.average_rating!==undefined?Number(r.average_rating).toFixed(2)+"/5 · "+Number(r.verified_review_count||0)+" verified reviews":"No verified reviews yet";
 const completion=r&&r.completion_rate!==null&&r.completion_rate!==undefined?Number(r.completion_rate)+"%":"Building order history";
 const score=r&&r.reputation_score!==null&&r.reputation_score!==undefined?Number(r.reputation_score)+"/100":"Building reputation";
 current.innerHTML='<div class="product-seller-top"><span class="seller-verified-badge">✓ Identity-verified seller</span><button class="navbtn" type="button" data-seller="'+escapeHTML(sellerId)+'" data-action="visit-seller">Visit store</button></div><h3>'+escapeHTML(seller.store_name||"A.R.T BAZAR Seller")+'</h3>'+(seller.description?'<p class="muted">'+escapeHTML(seller.description)+'</p>':'')+'<div class="product-seller-metrics"><span><b>'+escapeHTML(rating)+'</b><small>Seller rating</small></span><span><b>'+escapeHTML(completion)+'</b><small>Order completion · 90 days</small></span><span><b>'+escapeHTML(score)+'</b><small>Reputation score</small></span></div><small class="seller-verified-note">Identity review and verified contact are required for seller approval. Ratings are based on published verified-purchase reviews.</small>';
}
async function openProductDetails(id){
 let p=products.find(x=>String(x.id)===String(id));
 if(!p&&db){
  const {data,error}=await db.from("products").select("id,name,description,price,compare_at_price,sku,stock_quantity,image_url,gallery_images,category_id,seller_id,is_featured,brand,model,condition,warranty,origin_country,specifications,return_policy,shipping_info,categories(name)").eq("id",id).eq("is_active",true).maybeSingle();
  if(error){console.error("Product detail lookup failed:",error.message);toast("Product details could not be loaded");return}
  if(data){p={...data,category:data.categories?.name||"General",stock:data.stock_quantity,emoji:"📦"};productDetailCache[String(id)]=p}
 }
 if(!p)return;
 trackRecentlyViewed(p.id);
 const stock=Number(p.stock??p.stock_quantity??0);
 const sellerButton=p.seller_id?'<section class="product-seller-trust" id="productSellerTrust" data-seller-id="'+escapeHTML(p.seller_id)+'"><p class="muted">Loading verified seller profile…</p></section>':'';
 const gallery=Array.isArray(p.gallery_images)?p.gallery_images.filter(url=>typeof url==="string"&&url.trim()).slice(0,8):[];
 const mainImage=p.image_url||gallery[0]||"";
 const galleryImages=[...new Set([mainImage,...gallery].filter(Boolean))].slice(0,8);
 const imagePanel='<div class="product-media">'+(mainImage?'<div class="product-main-frame"><img decoding="async" id="productMainImage" src="'+safeImageUrl(mainImage)+'" alt="'+escapeHTML(p.name)+'" loading="eager"></div>':'<div class="photo product-main-placeholder">'+escapeHTML(p.emoji||"📦")+'</div>')+(galleryImages.length>1?'<div class="product-gallery" aria-label="Product photos">'+galleryImages.map((url,index)=>'<button type="button" class="gallery-thumb '+(url===mainImage?'active':'')+'" aria-label="View product photo '+(index+1)+'" aria-pressed="'+(url===mainImage?'true':'false')+'" data-image="'+safeImageUrl(url)+'" data-action="select-image"><img decoding="async" src="'+safeImageUrl(url)+'" alt="'+escapeHTML(p.name)+' thumbnail '+(index+1)+'" loading="lazy"></button>').join("")+'</div>':'')+'</div>';
 const html='<div class="product-detail-layout"><div class="product-detail-media">'+imagePanel+'</div><div class="product-detail-info"><div class="tag">'+escapeHTML(p.category||"General")+(p.is_featured?' · Featured':'')+'</div><h2>'+escapeHTML(p.name)+'</h2><div class="price">'+money(p.price)+(Number(p.compare_at_price)>Number(p.price)?'<span class="old">'+money(p.compare_at_price)+'</span>':'')+'</div><p class="muted">'+(stock>0?'In stock · '+stock+' available':'Currently out of stock')+'</p>'+(p.sku?'<p class="muted">SKU: '+escapeHTML(p.sku)+'</p>':'')+(p.brand?'<p><b>Brand:</b> '+escapeHTML(p.brand)+'</p>':'')+(p.model?'<p><b>Model:</b> '+escapeHTML(p.model)+'</p>':'')+'<p><b>Condition:</b> '+escapeHTML(({new:"New",used:"Used",refurbished:"Refurbished"})[p.condition]||"Not specified")+'</p>'+(p.warranty?'<p><b>Warranty:</b> '+escapeHTML(p.warranty)+'</p>':'')+(p.origin_country?'<p><b>Country of origin:</b> '+escapeHTML(p.origin_country)+'</p>':'')+'<p style="white-space:pre-wrap">'+escapeHTML(p.description||"No product description provided.")+'</p>'+(p.specifications&&Object.keys(p.specifications).length?'<h3>Specifications</h3><div class="tablewrap"><table>'+Object.entries(p.specifications).map(([k,v])=>'<tr><th>'+escapeHTML(k)+'</th><td>'+escapeHTML(String(v))+'</td></tr>').join("")+'</table></div>':'')+(p.return_policy?'<p><b>Return policy:</b> '+escapeHTML(p.return_policy)+'</p>':'')+(p.shipping_info?'<p><b>Shipping:</b> '+escapeHTML(p.shipping_info)+'</p>':'')+sellerButton+' <button class="navbtn" data-product="'+escapeHTML(p.id)+'" data-action="open-reviews">Read reviews</button><button class="primary" style="width:100%;margin-top:12px" '+(stock<=0?'disabled':'')+' data-product="'+escapeHTML(p.id)+'" data-action="add-cart">Add to cart</button></div></div>';
 modal(html.replace("</div></div>","</div>"+renderRecommendations(p)+"</div></div>"));
 if(p.seller_id)loadProductSellerTrust(p.seller_id);
}
let sellerStoreToken=0,sellerStorePage=0,sellerStoreId=null,sellerStoreInfo=null,sellerStoreProducts=[],productDetailCache={};
async function openSellerStorefront(sellerId){
 if(!sellerId||!db)return;
 sellerStoreId=String(sellerId);sellerStorePage=0;sellerStoreProducts=[];sellerStoreInfo=null;
 const token=++sellerStoreToken;
 modal('<div class="seller-store-heading"><span class="seller-store-mark">A</span><div><h2>Seller storefront</h2><p class="muted">Loading seller information…</p></div></div>');
 const [{data,error},{data:reputationData,error:reputationError}]=await Promise.all([
  db.rpc("bazarika_public_seller_store",{p_seller_id:sellerId}),
  db.rpc("bazarika_public_seller_reputation",{p_seller_id:sellerId})
 ]);
 if(token!==sellerStoreToken)return;
 if(error){modal('<h2>Seller storefront unavailable</h2><p class="muted">Store information could not be loaded. Please try again.</p>');console.error("Public seller lookup failed:",error.message);return}
 if(reputationError)console.warn("Seller reputation could not be loaded:",reputationError.message);
 const seller=Array.isArray(data)?data[0]:data;
 if(!seller){modal('<h2>Seller storefront unavailable</h2><p class="muted">This seller is not currently approved or the store is unavailable.</p>');return}
 sellerStoreInfo={...seller,reputation:reputationData||null};
 await loadSellerStoreProducts(sellerStoreId,0,false,token);
}
async function loadSellerStoreProducts(sellerId,page=0,append=false,ownerToken=sellerStoreToken){
 if(!db||!sellerId||ownerToken!==sellerStoreToken)return;
 const {data,error,count}=await db.from("products").select("id,name,description,price,compare_at_price,sku,stock_quantity,image_url,gallery_images,category_id,seller_id,is_featured,brand,model,condition,warranty,origin_country,specifications,return_policy,shipping_info,categories(name)",{count:"exact"}).eq("seller_id",sellerId).eq("is_active",true).order("created_at",{ascending:false}).order("id",{ascending:true}).range(page*12,page*12+11);
 if(ownerToken!==sellerStoreToken)return;
 if(error){console.error("Seller products load failed:",error.message);modal('<h2>Store products unavailable</h2><p class="muted">Products could not be loaded. Please try again.</p>');return}
 const rows=(data||[]).map(p=>({...p,category:p.categories?.name||"General",stock:p.stock_quantity,emoji:"📦"}));
 sellerStoreProducts=append?sellerStoreProducts.concat(rows):rows;sellerStorePage=page;
 const cards=sellerStoreProducts.map(p=>'<article class="card"><div class="photo">'+(p.image_url?'<img decoding="async" src="'+safeImageUrl(p.image_url)+'" alt="'+escapeHTML(p.name)+'" loading="lazy" style="width:100%;height:100%;object-fit:cover">':escapeHTML(p.emoji||"📦"))+'</div><div class="pbody"><p class="pname">'+escapeHTML(p.name)+'</p><div class="price">'+money(p.price)+'</div><div class="muted" style="font-size:12px">'+(Number(p.stock)>0?"In stock":"Out of stock")+'</div><button class="navbtn" data-product="'+escapeHTML(p.id)+'" data-action="open-product">View details</button><button class="add" '+(Number(p.stock)<=0?'disabled':'')+' data-product="'+escapeHTML(p.id)+'" data-action="add-cart">Add to cart</button></div></article>').join("");
 const remaining=Number(count||0)-sellerStoreProducts.length;
 modal('<div class="seller-store-heading"><span class="seller-store-mark">A</span><div><h2>'+escapeHTML(sellerStoreInfo.store_name||"A.R.T BAZAR Seller")+'</h2><p><span class="seller-verified-badge" aria-label="Identity verified seller">✓ Identity-verified seller</span> <span class="seller-product-count">· '+Number(count||0)+' published product(s)</span></p><small class="seller-verified-note">A.R.T BAZAR approval requires reviewed identity documents and verified email and phone.</small></div></div>'+(sellerStoreInfo.reputation?'<div class="notice seller-trust-panel"><b>Seller trust & reputation</b><p>'+(sellerStoreInfo.reputation.average_rating===null?'Not enough verified reviews yet':Number(sellerStoreInfo.reputation.average_rating).toFixed(2)+'/5 from '+Number(sellerStoreInfo.reputation.verified_review_count)+' verified reviews')+' · '+(sellerStoreInfo.reputation.completion_rate===null?'Order history building':Number(sellerStoreInfo.reputation.completion_rate)+'% order completion')+' · '+(sellerStoreInfo.reputation.reputation_score===null?'Reputation score building':Number(sellerStoreInfo.reputation.reputation_score)+'/100')+'</p><small class="muted">Order completion covers the last 90 days; published verified-purchase ratings are lifetime. Small samples are not scored.</small></div>':'<div class="notice">Seller reputation is building; verified order history is not yet sufficient.</div>')+(sellerStoreInfo.description?'<p class="muted">'+escapeHTML(sellerStoreInfo.description)+'</p>':'')+(cards?'<div class="grid">'+cards+'</div>':'<div class="empty">This seller has no published products yet.</div>')+(remaining>0?'<button class="navbtn" style="width:100%;margin-top:14px" data-action="load-seller-store-products" data-seller-id="'+escapeHTML(sellerId)+'" data-page="'+(page+1)+'">Load more products · '+remaining+' remaining</button>':''));
}

let bazarikaCartSyncQueue=Promise.resolve();
let bazarikaCartHydrating=false;
function bazarikaCartStorageKey(){return user?.id?"bazarika_cart_"+user.id:"bazarika_cart_guest"}
function saveCart(){
 localStorage.setItem(bazarikaCartStorageKey(),JSON.stringify(cart));updateCart();
 if(db&&user&&!bazarikaCartHydrating){
  bazarikaCartSyncQueue=bazarikaCartSyncQueue.then(()=>syncBazarikaCartToDatabase()).catch(error=>console.warn("A.R.T BAZAR cart sync:",error?.message||error));
 }
}
async function syncBazarikaCartToDatabase(){
 const uid=user?.id;if(!db||!uid)return;
 const rows=cart.filter(x=>/^[0-9a-f-]{36}$/i.test(String(x.id))).map(x=>({user_id:uid,product_id:String(x.id),quantity:Math.max(1,Math.floor(Number(x.qty)||1))}));
 const {data:existing,error:readError}=await db.from("cart_items").select("product_id").eq("user_id",uid);
 if(readError)throw readError;
 if(user?.id!==uid)return;
 if(rows.length){const {error}=await db.from("cart_items").upsert(rows,{onConflict:"user_id,product_id"});if(error)throw error;}
 if(user?.id!==uid)return;
 const keep=new Set(rows.map(x=>x.product_id));
 const remove=(existing||[]).map(x=>String(x.product_id)).filter(id=>!keep.has(id));
 if(remove.length){const {error}=await db.from("cart_items").delete().eq("user_id",uid).in("product_id",remove);if(error)throw error;}
}
async function loadBazarikaCartFromDatabase(){
 const uid=user?.id;if(!db||!uid)return;
 const guestCart=Array.isArray(cart)?cart.slice():[];
 const {data:serverRows,error:cartError}=await db.from("cart_items").select("product_id,quantity").eq("user_id",uid);
 if(cartError)throw cartError;
 if(user?.id!==uid)return;
 const ids=[...new Set([...(serverRows||[]).map(x=>String(x.product_id)),...guestCart.map(x=>String(x.id)).filter(id=>/^[0-9a-f-]{36}$/i.test(id))])];
 if(!ids.length){bazarikaCartHydrating=true;cart=[];localStorage.setItem("bazarika_cart_"+uid,"[]");localStorage.removeItem("bazarika_cart_guest");bazarikaCartHydrating=false;updateCart();return;}
 const {data:liveProducts,error:productError}=await db.from("products").select("id,name,price,stock_quantity,is_active,image_url").in("id",ids).eq("is_active",true);
 if(productError)throw productError;
 if(user?.id!==uid)return;
 const serverQty=new Map((serverRows||[]).map(x=>[String(x.product_id),Number(x.quantity)||0]));
 const localById=new Map(guestCart.map(x=>[String(x.id),x]));
 const merged=(liveProducts||[]).map(p=>{
  const local=localById.get(String(p.id));
  const qty=Math.min(Number(p.stock_quantity)||0,Math.max(serverQty.get(String(p.id))||0,Number(local?.qty)||0));
  return qty>0?{id:p.id,name:p.name,price:Number(p.price),qty,stock:Number(p.stock_quantity)||0,image_url:p.image_url||null}:null;
 }).filter(Boolean);
 bazarikaCartHydrating=true;cart=merged;localStorage.setItem("bazarika_cart_"+uid,JSON.stringify(cart));localStorage.removeItem("bazarika_cart_guest");localStorage.removeItem("bazarika_cart");localStorage.removeItem("shopnova_cart");bazarikaCartHydrating=false;updateCart();
 await syncBazarikaCartToDatabase();
}
function updateCart(){const count=cart.reduce((a,x)=>a+x.qty,0);const topCount=document.getElementById("cartCount"),bottomCount=document.getElementById("bottomCartCount");if(topCount)topCount.textContent=count;if(bottomCount)bottomCount.textContent=count}
function modal(html){document.getElementById("modalContent").innerHTML=html;document.getElementById("modalBack").classList.remove("hidden")}
function closeModal(){document.getElementById("modalBack").classList.add("hidden")}
function openCart(){
 let total=cart.reduce((a,x)=>a+x.price*x.qty,0);
 const lines=cart.map(x=>'<article class="cartline"><div class="cartline-info"><b>'+escapeHTML(x.name)+'</b><div class="muted">'+money(x.price)+' each</div><div class="cartline-controls"><button class="navbtn" aria-label="Decrease quantity of '+escapeHTML(x.name)+'" data-action="change-qty" data-id="'+escapeHTML(x.id)+'" data-delta="-1">−</button><span class="cart-quantity">'+x.qty+'</span><button class="navbtn" aria-label="Increase quantity of '+escapeHTML(x.name)+'" data-action="change-qty" data-id="'+escapeHTML(x.id)+'" data-delta="1">+</button></div></div><div class="cartline-total"><b>'+money(x.price*x.qty)+'</b></div></article>').join("");
 modal('<div class="art-modal-heading"><span class="art-modal-icon">▣</span><div><h2>Your shopping cart</h2><p>Everything you picked, all together.</p></div></div>'+(cart.length?'<div class="cart-items-list">'+lines+'</div>':'<div class="empty cart-empty"><div style="font-size:42px">🛍️</div><h3>Your cart is empty</h3><p>Explore products and add something you love.</p><button class="primary" data-action="close-modal-scroll-products">Explore products</button></div>')+'<div class="cart-summary"><span>Subtotal</span><strong>'+money(total)+'</strong></div><p class="cart-summary-note">Delivery charges, if applicable, are shown during checkout.</p><button class="primary cart-checkout-btn" '+(cart.length?"":"disabled")+' data-action="checkout">Proceed to secure checkout <span aria-hidden="true">→</span></button>');
}
function changeQty(id,d){let x=cart.find(a=>String(a.id)===String(id));if(x){x.qty+=d;if(x.qty<=0)cart=cart.filter(a=>a!==x);saveCart();openCart()}}
function openAuth(){
 modal(`<h2>Welcome to A.R.T BAZAR</h2><div class="muted">Sign in or create your customer account.</div>
 <div class="field" id="signupNameWrap" style="display:none"><label>Full name</label><input id="authFullName" type="text" maxlength="120" autocomplete="name" placeholder="Enter your full name"></div>
 <div class="field"><label>Email</label><input id="authEmail" type="email" autocomplete="email" placeholder="you@example.com"></div>
 <div class="field"><label>Password</label><input id="authPass" type="password" autocomplete="current-password" placeholder="Enter your password (new accounts: 10+ characters)"></div>
 <div class="row"><button class="primary" data-action="auth" data-auth-mode="signin">Sign in</button><button class="navbtn" data-action="auth" data-auth-mode="signup">Create account</button></div>
 <button class="navbtn" style="margin-top:10px" data-action="password-recovery">Forgot password?</button>
 <button class="navbtn" id="signupResendBtn" style="display:none;margin-top:8px" data-action="resend-verification">Resend verification email</button>
 <div id="authMsg" class="muted" role="status" aria-live="polite" style="margin-top:12px"></div>`);
}
async function resendSignupVerification(){
 const email=(document.getElementById("authEmail")?.value||"").trim().toLowerCase();
 const msg=document.getElementById("authMsg"),button=document.getElementById("signupResendBtn");
 if(!db||!email||!email.includes("@")||!email.includes(".")){if(msg)msg.textContent="Enter the same valid email address used for registration.";return}
 if(button?.disabled)return;
 if(button)button.disabled=true;
 if(msg)msg.textContent="If this address can receive a verification link, a new email has been requested. Check your inbox and spam folder.";
 try{await db.auth.resend({type:"signup",email});}
 catch(_){/* Keep the response neutral to avoid exposing account existence. */}
 finally{if(button)button.disabled=false}
}
async function openPasswordRecovery(){
 const email=document.getElementById('authEmail')?.value.trim()||'';
 modal('<h2>Reset your password</h2><p class="muted">Enter your account email to request a secure reset link.</p><div class="field"><label>Email address</label><input id="recoveryEmail" type="email" autocomplete="email" maxlength="254" value="'+escapeHTML(email)+'" placeholder="you@example.com"></div><button class="primary" id="recoveryRequestBtn" data-action="send-password-recovery">Send reset link</button><div id="recoveryMsg" class="muted" role="status" aria-live="polite" style="margin-top:12px"></div>');
}
let bazarikaRecoveryRequestBusy=false;
async function sendPasswordRecovery(){
 const email=(document.getElementById('recoveryEmail')?.value||'').trim().toLowerCase();const msg=document.getElementById('recoveryMsg');
 const button=document.getElementById('recoveryRequestBtn');
 if(!msg)return;
 if(!db){msg.textContent='Account service is temporarily unavailable. Please try again later.';return}
 if(!/^\S+@\S+\.\S+$/.test(email)){msg.textContent='Enter a valid email address.';return}
 if(bazarikaRecoveryRequestBusy)return;
 bazarikaRecoveryRequestBusy=true;
 if(button)button.disabled=true;
 msg.textContent='If this email can receive a recovery link, instructions will be sent shortly. Check your inbox and spam folder.';
 try{
  await db.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+window.location.pathname});
 }catch(_){
  // Keep the response identical to avoid exposing account-existence or provider details.
 }finally{
  bazarikaRecoveryRequestBusy=false;
  if(button)button.disabled=false;
 }
}
let bazarikaRecoveryUpdateInProgress=false;
let bazarikaPendingPasswordRecovery=false;
function openPasswordUpdate(){
 bazarikaRecoveryUpdateInProgress=true;
 modal('<h2>Create a new password</h2><p class="muted">Use a password you do not use on other websites.</p><div class="field"><label>New password</label><input id="newAccountPassword" type="password" autocomplete="new-password" minlength="10" maxlength="128"></div><div class="field"><label>Confirm new password</label><input id="confirmAccountPassword" type="password" autocomplete="new-password" minlength="10" maxlength="128"></div><button class="primary" id="recoveryPasswordSaveBtn" data-action="save-recovered-password">Update password</button><div id="passwordUpdateMsg" class="muted" role="status" aria-live="polite"></div>');
}
async function saveRecoveredPassword(){
 const p=document.getElementById('newAccountPassword')?.value||'',q=document.getElementById('confirmAccountPassword')?.value||'',m=document.getElementById('passwordUpdateMsg');
 if(!db||!user||!bazarikaRecoveryUpdateInProgress){if(m)m.textContent='Open a valid password reset link before changing your password.';return}
 if(p.length<10||p.length>128){m.textContent='Use a password between 10 and 128 characters.';return}
 if(p!==q){m.textContent='Passwords do not match.';return}
 const b=document.getElementById('recoveryPasswordSaveBtn');if(b?.disabled)return;
 if(b)b.disabled=true;
 try{
  const {error}=await db.auth.updateUser({password:p});
  if(error){m.textContent='Could not update password. Request a new reset link and try again.';return}
  bazarikaRecoveryUpdateInProgress=false;
  m.textContent='Password updated. Securing other active sessions…';
  const revoke=await db.auth.signOut({scope:'global'});
  if(revoke.error){
   m.textContent='Password updated, but all sessions could not be revoked. Please sign out manually on every device and contact support if you suspect account access.';
   return;
  }
  bazarikaRecoveryUpdateInProgress=false;
  m.textContent='Password updated. All refresh-token sessions have been signed out. Please sign in again with your new password. Existing access tokens may remain valid until they expire.';
  setTimeout(()=>{closeModal();openAuth();},2200);
 }catch(e){m.textContent='Could not complete password recovery. Please try again.'}
 finally{if(b)b.disabled=false}
}
let bazarikaAuthRequestBusy=false;
async function auth(mode){
 const email=(document.getElementById("authEmail")?.value||"").trim().toLowerCase();
 const password=document.getElementById("authPass")?.value||"";
 const name=(document.getElementById("authFullName")?.value||"").trim();
 const msg=document.getElementById("authMsg");
 if(!msg)return;
 if(mode!=="signup"&&mode!=="signin"){msg.textContent="Choose sign in or create account.";return}
 if(bazarikaAuthRequestBusy)return;
 if(!db){msg.textContent="Account service is unavailable. Please refresh and try again.";return}
 if(!email||!/^(?:\S+@\S+\.\S+)$/.test(email)){msg.textContent="Please enter a valid email address.";return}
 if(mode==="signup"&&name.length<2){const wrap=document.getElementById("signupNameWrap");if(wrap)wrap.style.display="block";msg.textContent="Please enter your full name.";return}
 if(mode==="signup"&&password.length<10){msg.textContent="For a new account, use a password with at least 10 characters.";return}
 if(mode==="signin"&&password.length<8){msg.textContent="Enter your password (at least 8 characters).";return}
 bazarikaAuthRequestBusy=true;
 const buttons=Array.from(document.querySelectorAll("#modal button"));
 buttons.forEach(button=>button.disabled=true);
 msg.textContent=mode==="signup"?"Creating your account…":"Signing in…";
 try{
  const r=mode==="signup"
   ?await db.auth.signUp({email,password,options:{data:{full_name:name},emailRedirectTo:window.location.origin+window.location.pathname}})
   :await db.auth.signInWithPassword({email,password});
  if(r.error){
   const status=Number(r.error.status||0),code=String(r.error.code||"");
   if(status===429||code.includes("rate_limit"))msg.textContent="Too many attempts. Please wait a few minutes before trying again.";
   else if(mode==="signin")msg.textContent="Sign-in failed. Check your email and password, then try again.";
   else if(code.includes("weak_password"))msg.textContent="Choose a stronger password with at least 10 characters.";
   else msg.textContent="Account could not be created. Check your details and try again.";
   return;
  }
  if(mode==="signup"){
   msg.textContent="Account created. Please check your email and spam folder to verify your address before signing in.";
   const resendButton=document.getElementById("signupResendBtn");if(resendButton)resendButton.style.display="inline-flex";
  }else{
   msg.textContent="Checking your account security requirements…";
  }
 }catch(error){msg.textContent="Something went wrong. Please try again.";}
 finally{bazarikaAuthRequestBusy=false;buttons.forEach(button=>{if(button.isConnected)button.disabled=false})}
}

function bindNotificationRealtime(){
 if(!db)return;
 if(notificationChannel){db.removeChannel(notificationChannel);notificationChannel=null;}
 if(!user)return;
 const activeUserId=user.id;
 notificationChannel=db.channel("bazarika-notifications-"+activeUserId)
  .on("postgres_changes",{event:"INSERT",schema:"public",table:"shopnova_notifications",filter:"user_id=eq."+activeUserId},payload=>{
   if(user?.id!==activeUserId)return;
   refreshNotificationCount();
   const row=payload.new||{};
   const badge=document.getElementById("notificationCount");
   if(badge&&row.is_read===false){
    badge.setAttribute("aria-label","Unread notifications available");
    badge.title="You have a new Bazarika notification";
   }
  }).subscribe(status=>{if(status==="CHANNEL_ERROR"||status==="TIMED_OUT")console.warn("Bazarika notification live updates:",status)});
}
async function refreshNotificationCount(){
 const el=document.getElementById("notificationCount");if(!el)return;
 if(!db||!user){el.textContent="0";return}
 const {count,error}=await db.from("shopnova_notifications").select("id",{count:"exact",head:true}).eq("user_id",user.id).eq("is_read",false);
 if(error){console.warn("Notification count:",error.message);return}
 el.textContent=String(count||0);
}
function notificationTypeLabel(type){
 const labels={
  order:"Order update",
  seller:"Seller application",
  seller_order:"New seller order",
  fulfillment:"Fulfillment update",
  delivery:"Delivery tracking",
  order_status:"Order status",
  payout:"Payout update",
  seller_application:"Seller application",
  seller_kyc:"Identity verification",
  payout_review:"Payout review"
 };
 return labels[type]||"Bazarika update";
}
async function openNotifications(){
 if(!user){openAuth();return}
 const {data,error}=await db.from("shopnova_notifications").select("id,title,message,notification_type,is_read,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(50);
 if(error){alert("Notifications could not be loaded: "+error.message);return}
 const rows=data||[];
 modal('<div class="row" style="justify-content:space-between;align-items:center"><h2>Notifications</h2><button class="navbtn" data-action="notifications-read-all">Mark all read</button></div>'+(rows.length?rows.map(n=>'<div class="panel" style="margin:10px 0;'+(n.is_read?'opacity:.7':'border-left:4px solid var(--brand)')+'"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><div><b>'+escapeHTML(n.title)+'</b> <span class="tag">'+escapeHTML(notificationTypeLabel(n.notification_type))+'</span></div><small class="muted">'+new Date(n.created_at).toLocaleString()+'</small></div><p>'+escapeHTML(n.message)+'</p>'+(n.is_read?'':'<button class="navbtn" data-action="notification-read" data-id="'+escapeHTML(n.id)+'">Mark read</button>')+'</div>').join(''):'<div class="empty">You have no notifications yet.</div>'));
}
async function markNotificationRead(id){
 const {error}=await db.from("shopnova_notifications").update({is_read:true}).eq("id",id).eq("user_id",user.id);
 if(error){alert("Could not update notification: "+error.message);return}
 await refreshNotificationCount();openNotifications();
}
async function markAllNotificationsRead(){
 const {error}=await db.from("shopnova_notifications").update({is_read:true}).eq("user_id",user.id).eq("is_read",false);
 if(error){alert("Could not update notifications: "+error.message);return}
 await refreshNotificationCount();openNotifications();
}
function isBazarikaEmailVerified(account=user){return !!(account?.email_confirmed_at||account?.confirmed_at)}
function refreshAccount(){let el=document.getElementById("accountText");if(el)el.textContent=user?(isBazarikaEmailVerified()?"Signed in · Email verified":"Signed in · Email not verified"):"Sign in to view your orders and manage your profile.";refreshBazarikaEmailStatus();let adminBtn=document.getElementById("adminNavBtn");if(adminBtn)adminBtn.style.display=user?.app_metadata?.role==="admin"?"inline-flex":"none";refreshStaffPortalVisibility()}
async function resendBazarikaEmailVerification(){
 const msg=document.getElementById("emailVerifyMessage");
 if(!db||!user?.email){if(msg)msg.textContent="Please sign in again before requesting verification.";return}
 if(isBazarikaEmailVerified()){if(msg)msg.textContent="Your email is already verified.";return}
 const button=document.getElementById("resendEmailVerifyBtn");if(button)button.disabled=true;
 if(msg)msg.textContent="Sending verification email…";
 try{
  const {error}=await db.auth.resend({type:"signup",email:user.email});
  if(error){if(msg)msg.textContent="Could not send verification email. Please wait and try again.";return}
  if(msg)msg.textContent="If this address can receive a verification link, an email has been sent. Check your inbox and spam folder.";
 }catch(_){if(msg)msg.textContent="Could not send verification email. Please try again later."}
 finally{if(button)button.disabled=false}
}
async function loadBazarikaAccountDeletionStatus(){
 const host=document.getElementById("accountDeletionStatus"),button=document.getElementById("requestAccountDeletionBtn");if(!host||!user)return;
 const {data,error}=await db.from("bazarika_account_deletion_requests").select("id,status,reason,requested_at,admin_note").eq("user_id",user.id).in("status",["pending","under_review","approved","rejected","completed"]).order("requested_at",{ascending:false}).limit(1);
 if(error){host.textContent="Deletion request status unavailable: "+error.message;return}
 const item=data?.[0];if(!item){host.textContent="No account deletion request has been submitted.";if(button)button.disabled=false;return}
 const labels={pending:"Pending review",under_review:"Under review",approved:"Approved for processing",rejected:"Request declined",completed:"Account closure completed"};
 host.innerHTML="<b>"+escapeHTML(labels[item.status]||item.status)+"</b><div class='muted'>Requested: "+escapeHTML(new Date(item.requested_at).toLocaleString())+"</div>"+(item.admin_note?"<div>"+escapeHTML(item.admin_note)+"</div>":"");
 if(button)button.disabled=["pending","under_review","approved","completed"].includes(item.status);
 if(item.status==="pending")host.innerHTML+="<button class='navbtn' style='margin-top:8px' data-action='cancel-account-deletion' data-id='"+escapeHTML(item.id)+"'>Cancel request</button>";
}
async function requestBazarikaAccountDeletion(){
 if(!user||!db)return;
 if(!confirm("Submit a request to close your Bazarika account? This does not delete it immediately. Orders, payments, disputes and legally required records may be retained."))return;
 const button=document.getElementById("requestAccountDeletionBtn");if(button)button.disabled=true;
 const {data,error}=await db.rpc("bazarika_request_account_deletion",{p_reason:null});
 if(error){alert("Could not submit account deletion request: "+error.message);if(button)button.disabled=false;return}
 toast("Account deletion request submitted");
 await loadBazarikaAccountDeletionStatus();
 await loadAccountSecurityCenter();
}
async function cancelBazarikaAccountDeletion(id){
 if(!confirm("Cancel this pending account deletion request?"))return;
 const {data,error}=await db.rpc("bazarika_cancel_account_deletion",{p_request_id:id});
 if(error){alert("Could not cancel request: "+error.message);return}
 if(!data){alert("This request can no longer be cancelled.");return}
 toast("Deletion request cancelled");await loadBazarikaAccountDeletionStatus();
}
async function openCustomerAccount(){
 if(!user){openAuth();return}
 const [{data:profile,error:profileError},{data:addresses,error:addressError}]=await Promise.all([
  db.from("profiles").select("id,full_name,phone,phone_verified_at,avatar_url").eq("id",user.id).maybeSingle(),
  db.from("addresses").select("id,recipient_name,phone,address_line,area,city,postal_code,country,is_default,created_at").eq("user_id",user.id).order("is_default",{ascending:false}).order("created_at",{ascending:false})
 ]);
 if(profileError||addressError){alert("Account details could not be loaded: "+(profileError||addressError).message);return}
 const p=profile||{};
 setTimeout(loadCustomerIdentityStatus,0);
 modal(`<h2>My profile</h2><p class="muted">Manage the contact details used for your A.R.T BAZAR account.</p>
 <div class="notice" id="emailVerifyStatus">${isBazarikaEmailVerified()?"Your email address is verified.":"Your email address is not verified. Verify it to help protect your account."}</div>${isBazarikaEmailVerified()?"":'<button class="navbtn" id="resendEmailVerifyBtn" data-action="resend-account-verification">Resend verification email</button><div class="muted" id="emailVerifyMessage" role="status" aria-live="polite"></div>'}
 <div class="field"><label>Full name</label><input id="profileFullName" maxlength="120" value="${escapeHTML(p.full_name||"")}" placeholder="Your full name"></div>
 <div class="field"><label>Phone number</label><input id="profilePhone" maxlength="20" value="${escapeHTML(p.phone||"")}" placeholder="01XXXXXXXXX"></div>
 <div class="muted">A phone number becomes part of your account only after its SMS verification succeeds.</div>
 <div class="section-head"><div><h3>Customer identity verification</h3><div class="muted">Submit an identity document for manual A.R.T BAZAR review. Never share OTPs.</div></div></div>
 <div id="customerIdentityStatus" class="panel muted">Loading identity verification status…</div>
 <div class="field"><label>Document type</label><select id="customerIdentityType"><option value="nid">Bangladesh NID</option><option value="passport">Passport</option><option value="birth_certificate">Birth certificate</option></select></div>
 <div class="field"><label>Legal name (as printed)</label><input id="customerIdentityLegalName" maxlength="160" placeholder="Name on identity document"></div>
 <div class="field"><label>Last 4 characters of document number</label><input id="customerIdentityLast4" maxlength="4" minlength="4" placeholder="Last 4 only"></div>
 <div class="field"><label>Document front (JPEG, PNG, WebP or PDF; max 5 MB)</label><input id="customerIdentityFront" type="file" accept="image/jpeg,image/png,image/webp,application/pdf"></div>
 <div class="field"><label>Document back (optional)</label><input id="customerIdentityBack" type="file" accept="image/jpeg,image/png,image/webp,application/pdf"></div>
 <button class="primary" id="customerIdentitySubmitBtn" data-action="submit-customer-identity">Submit identity for review</button>
 <div id="customerIdentityMessage" class="muted" role="status" aria-live="polite"></div>
 <div class="muted" id="phoneVerifyStatus" style="margin:6px 0 10px">${p.phone_verified_at?"Verified phone number":"Phone number not verified"}</div>
 <button class="navbtn" id="phoneOtpSendBtn" data-action="send-customer-phone-otp">Send phone verification code</button>
 <div id="phoneOtpWrap" style="display:none;margin-top:10px"><div class="field"><label>6-digit verification code</label><input id="profilePhoneOtp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="Enter SMS code"></div><button class="primary" id="phoneOtpVerifyBtn" data-action="verify-customer-phone-otp">Verify phone</button></div>
 <button class="primary" style="margin-top:10px" data-action="save-customer-profile">Save profile details</button>
 <div class="section-head"><div><h2>Account security</h2><div class="muted">Recent sign-in and verification activity</div></div><button class="navbtn" data-action="load-login-history">Login history</button></div>
 <div id="myLoginHistory" class="panel muted">Select Login history to view your recent account activity.</div>
 <div class="section-head"><div><h3>Profile change history</h3><div class="muted">Recent changes to your name and verified phone number</div></div><button class="navbtn" data-action="load-profile-history">View history</button></div><div id="myProfileHistory" class="panel muted">Select View history to see profile changes.</div>
 <div class="section-head"><div><h2>Account Security Center</h2><div class="muted">Review your account protection, recent security alerts and active sign-in sessions</div></div><button class="navbtn" data-action="load-account-security">Refresh</button></div>
 <div id="accountSecurityCenter" class="panel muted">Loading account security status…</div>
 <div class="row" style="gap:8px;flex-wrap:wrap;margin:8px 0 16px"><button class="navbtn" data-action="load-login-history">View login history</button><button class="navbtn" data-action="load-my-devices">View active devices</button><button class="navbtn" data-action="manage-mfa">Manage two-step verification</button></div>
 <div class="section-head"><div><h3>Password & recovery</h3><div class="muted">Change your password after confirming your current password</div></div></div>
 <button class="navbtn" data-action="open-password-change">Change password</button>
 <div class="section-head"><div><h3>Email address</h3><div class="muted">Change your sign-in email after verification</div></div></div>
 <div id="bazarikaEmailStatus" class="muted" style="margin:6px 0 8px"></div>
 <button class="navbtn" data-action="open-email-change">Change email address</button>
 <div class="section-head"><div><h3>Two-step verification (Authenticator App)</h3><div class="muted">Optional extra protection for your account</div></div></div>
 <div class="muted" style="margin:6px 0 14px">Use an authenticator app such as Google Authenticator or Microsoft Authenticator. The Security Center shows whether a verified authenticator is enabled.</div>
 <div class="muted" style="margin:6px 0 14px">Use an authenticator app such as Google Authenticator or Microsoft Authenticator.</div>
 <div class="muted" style="margin:8px 0 14px">If you cannot sign in, use “Forgot password?” on the login screen. Never share a reset link or OTP with anyone.</div>
 <div class="section-head"><div><h3>Recent sign-in sessions</h3><button class="navbtn" data-action="load-my-devices">View devices</button></div></div><div class="row" style="gap:8px;flex-wrap:wrap;margin:8px 0"><button class="navbtn" id="logoutOtherDevicesBtn" data-action="sign-out-other-sessions">Log out other devices</button></div><div class="muted" style="margin-bottom:8px">This keeps your current session active and revokes refresh-token sessions on other devices. Previously issued access tokens may remain valid until their short expiry.</div><div id="logoutOtherDevicesStatus" class="muted" role="status" aria-live="polite" style="margin-bottom:8px"></div><div id="myDevices" class="panel muted">Session identity is validated by Supabase Auth. Browser and device descriptions are self-reported and may be inaccurate; they are not proof of physical device identity.</div>
 <div class="section-head"><div><h2>Saved addresses</h2><div class="muted">Your saved delivery locations</div></div><button class="navbtn" data-action="add-address">+ Add address</button></div>
 ${(addresses||[]).map(a=>`<div class="panel"><div class="row"><b>${escapeHTML(a.recipient_name)}</b>${a.is_default?'<span class="tag">Default</span>':""}</div><div>${escapeHTML(a.phone)} · ${escapeHTML(a.address_line)}</div><div class="muted">${escapeHTML([a.area,a.city,a.postal_code,a.country].filter(Boolean).join(", "))}</div><div class="row" style="margin-top:10px"><button class="navbtn" data-action="edit-address" data-id="${escapeHTML(a.id)}">Edit</button>${!a.is_default?`<button class="navbtn" data-action="set-default-address" data-id="${escapeHTML(a.id)}">Make default</button>`:""}<button class="navbtn" data-action="delete-address" data-id="${escapeHTML(a.id)}">Delete</button></div></div>`).join("")||'<div class="empty">No saved addresses yet. Add one to make checkout easier.</div>'}
 <div class="section-head"><div><h2>Privacy & account deletion</h2><div class="muted">Request closure of your A.R.T BAZAR account</div></div></div>
 <div class="notice">Account closure is reviewed before processing. Orders, payments, payout records, disputes and legally required audit evidence may need to be retained. Your account will not be deleted automatically when you submit this request.</div>
 <div id="accountDeletionStatus" class="panel muted">Loading account deletion request…</div>
 <button class="navbtn" id="requestAccountDeletionBtn" data-action="request-account-deletion">Request account deletion</button>
 <div class="muted" style="margin-top:8px">You may cancel a request while it is still pending review.</div>`);
 await loadBazarikaAccountDeletionStatus();
}
function bazarikaSessionKey(){
 let key=sessionStorage.getItem("bazarika_session_key");
 if(!key){key=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2));sessionStorage.setItem("bazarika_session_key",key)}
 return key;
}
async function recordBazarikaDeviceSession(){
 if(!user||!db)return;
 try{
  const {error}=await db.rpc("bazarika_record_device_session",{p_session_key:bazarikaSessionKey(),p_user_agent:navigator.userAgent||"",p_platform:navigator.platform||"",p_language:navigator.language||"",p_timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||"",p_screen_class:Math.max(screen.width,screen.height)<600?"mobile":Math.max(screen.width,screen.height)<1100?"tablet":"desktop"});
  if(error)throw error;
 }catch(e){console.warn("Device session record unavailable:",e?.message||e)}
}
async function loadMyDevices(){
 const host=document.getElementById("myDevices");if(!host||!user||!db)return;
 host.textContent="Loading active sessions…";
 try{
  const {data,error}=await db.rpc("bazarika_my_auth_sessions");
  if(error){host.textContent="Active sessions are temporarily unavailable. Please refresh and try again.";return}
  const rows=Array.isArray(data)?data:[];
  host.innerHTML=(rows.map(x=>{
   const deviceLabel=[x.device_screen_class,x.device_platform].filter(Boolean).join(" · ");
   return "<div style='padding:11px 0;border-bottom:1px solid var(--border)'><div class='row' style='justify-content:space-between;gap:8px;flex-wrap:wrap'><b>"+(x.is_current?"This device":"Other signed-in device")+"</b>"+(x.is_current?" <span class='tag'>Current session</span>":" <button class='navbtn' data-action='revoke-session' data-id='"+escapeHTML(x.session_id)+"'>Sign out</button>")+"</div><div class='muted'>Started: "+escapeHTML(x.created_at?new Date(x.created_at).toLocaleString():"Unknown")+"</div><div class='muted'>Last refreshed: "+escapeHTML(x.last_refreshed_at?new Date(x.last_refreshed_at).toLocaleString():"Not available")+" · Assurance: "+escapeHTML(x.assurance_level||"unknown")+"</div><div class='muted'>Reported device: "+escapeHTML(deviceLabel||"Details unavailable")+"</div><div class='muted'>Device activity recorded: "+escapeHTML(x.device_last_seen?new Date(x.device_last_seen).toLocaleString():"Not recorded")+"</div></div>";
  }).join("")||"No active sessions found.")+"<div class='muted' style='margin-top:8px'>Device details are browser-reported signals and may be inaccurate; they are not proof of identity.</div>";
 }catch(_){host.textContent="Active sessions are temporarily unavailable. Please refresh and try again."}
}
async function revokeOneBazarikaSession(sessionId){
 if(!user||!db||!sessionId)return;
 if(!confirm("Sign out this device from your account?"))return;
 const {data,error}=await db.rpc("bazarika_revoke_my_session",{p_session_id:sessionId});
 if(error||!data){alert("This session could not be revoked. Refresh the list and try again.");return}
 toast("Selected device signed out");await loadMyDevices();
}
async function revokeOtherBazarikaSessions(){
 if(!db||!user)return;
 if(!confirm('Sign out other devices connected to this account? This device will remain signed in.'))return;
 const host=document.getElementById('accountSecurityCenter');
 const button=document.getElementById('revokeOtherSessionsBtn');
 if(button)button.disabled=true;
 try{
  const {error}=await db.auth.signOut({scope:'others'});
  if(error){if(host)host.insertAdjacentHTML('beforeend',\"<div class='muted' role='status'>Other sessions could not be revoked. Please try again.</div>\");return}
  if(host)host.insertAdjacentHTML('beforeend',\"<div class='muted' role='status'>Other refresh-token sessions have been signed out. Existing access tokens may remain valid until they expire.</div>\");
  await loadMyDevices();
 }catch(_){if(host)host.insertAdjacentHTML('beforeend',\"<div class='muted' role='status'>Session revocation is temporarily unavailable.</div>\");}
 finally{if(button)button.disabled=false}
}
let bazarikaMfaEnrollmentFactorId=null;
let bazarikaMfaEnrollmentBusy=false;
async function beginBazarikaMfaEnrollment(){
 if(!user||!db||bazarikaMfaEnrollmentBusy)return;
 const host=document.getElementById("bazarikaMfaSetupStatus");if(!host)return;
 bazarikaMfaEnrollmentBusy=true;host.textContent="Preparing secure authenticator setup…";
 try{
  const {data,error}=await db.auth.mfa.enroll({factorType:"totp",friendlyName:"A.R.T BAZAR authenticator"});
  if(error)throw error;
  bazarikaMfaEnrollmentFactorId=data.id;
  const qr=data.totp?.qr_code||"";
  const secret=data.totp?.secret||"";
  if(!qr||!secret)throw new Error("Authenticator setup details unavailable");
  host.innerHTML="<div class='panel'><b>Step 1 — Scan this QR code</b><div style='margin:10px 0;text-align:center'><img decoding="async" alt='Authenticator enrollment QR code' src='"+escapeHTML(qr)+"' style='width:190px;height:190px;max-width:100%;image-rendering:pixelated'></div><div class='muted'>If scanning is unavailable, enter this secret manually in your authenticator app:</div><code style='display:block;overflow-wrap:anywhere;padding:10px;background:#f4f6fb;border-radius:8px;margin:8px 0'>"+escapeHTML(secret)+"</code><div class='notice'>Keep this setup secret private. Do not send it to anyone. This secret will not be stored in A.R.T BAZAR application logs.</div><div class='field'><label>Step 2 — Enter the 6-digit code from your app</label><input id='bazarikaMfaEnrollCode' inputmode='numeric' autocomplete='one-time-code' maxlength='6' placeholder='000000'></div><button class='primary' id='bazarikaMfaEnrollVerify' data-action='verify-mfa-enrollment'>Verify and enable</button> <button class='navbtn' data-action='cancel-mfa-enrollment'>Cancel setup</button></div>";
 }catch(_){host.textContent="Could not start authenticator setup. Please try again."}
 finally{bazarikaMfaEnrollmentBusy=false}
}
async function verifyBazarikaMfaEnrollment(){
 const host=document.getElementById("bazarikaMfaSetupStatus");
 const code=(document.getElementById("bazarikaMfaEnrollCode")?.value||"").replace(/\\D/g,"");
 const btn=document.getElementById("bazarikaMfaEnrollVerify");
 if(!bazarikaMfaEnrollmentFactorId||code.length!==6){if(host)host.insertAdjacentText("beforeend"," Enter a valid 6-digit code.");return}
 if(btn)btn.disabled=true;
 try{
  const challenge=await db.auth.mfa.challenge({factorId:bazarikaMfaEnrollmentFactorId});
  if(challenge.error)throw challenge.error;
  const result=await db.auth.mfa.verify({factorId:bazarikaMfaEnrollmentFactorId,challengeId:challenge.data.id,code});
  if(result.error)throw result.error;
  const assurance=await db.auth.mfa.getAuthenticatorAssuranceLevel();
  if(assurance.error||assurance.data?.currentLevel!=="aal2")throw new Error("AAL2 confirmation unavailable");
  bazarikaMfaEnrollmentFactorId=null;
  if(host)host.innerHTML="<div class='notice success'>Two-step verification enabled successfully on this account.</div>";
  toast("Authenticator enabled");
  await loadAccountSecurityCenter();
 }catch(_){if(host)host.insertAdjacentHTML("beforeend","<div class='muted' role='status'>Code not accepted or verification failed. Check your authenticator and try again.</div>");}
 finally{if(btn)btn.disabled=false}
}
async function cancelBazarikaMfaEnrollment(){
 const host=document.getElementById("bazarikaMfaSetupStatus");
 if(bazarikaMfaEnrollmentFactorId){
  try{await db.auth.mfa.unenroll({factorId:bazarikaMfaEnrollmentFactorId})}catch(_){}
 }
 bazarikaMfaEnrollmentFactorId=null;
 if(host)host.textContent="Authenticator setup cancelled.";
}
async function loadAccountSecurityCenter(){
 const host=document.getElementById("accountSecurityCenter");if(!host||!user||!db)return;
 host.textContent="Checking account protection…";
 try{
  const [factorResult,sessionResult,alertResult]=await Promise.all([
   db.auth.mfa.listFactors(),
   db.auth.getSession(),
   db.from("shopnova_notifications").select("title,message,created_at,is_read").eq("user_id",user.id).eq("notification_type","system").order("created_at",{ascending:false}).limit(5)
  ]);
  const factorError=factorResult.error,sessionError=sessionResult.error,alertError=alertResult.error;
  const verified=(factorResult.data?.totp||[]).filter(x=>x.status==="verified");
  const session=sessionResult.data?.session;
  const alerts=alertResult.data||[];
  const alertHtml=alertError?"<div class='muted'>Security alerts are temporarily unavailable.</div>":alerts.length?alerts.map(a=>"<div style='padding:8px 0;border-top:1px solid var(--border)'><b>"+escapeHTML(a.title||"Security notice")+"</b><div>"+escapeHTML(a.message||"")+"</div><small class='muted'>"+escapeHTML(new Date(a.created_at).toLocaleString())+"</small></div>").join(""):"<div class='muted'>No security alerts recorded yet.</div>";
  host.innerHTML="<div style='margin:12px 0'><button class='navbtn' id='revokeOtherSessionsBtn' data-action='revoke-other-sessions'>Sign out other devices</button> <button class='navbtn' data-action='load-my-devices'>Refresh sessions</button></div><div class='row' style='justify-content:space-between;gap:10px;flex-wrap:wrap'><div><b>Current sign-in</b><div class='muted'>"+(sessionError?"Session status unavailable":session?"Signed in on this device":"No active session detected")+"</div></div><div><b>Two-step verification</b><div class='muted'>"+(factorError?"Status unavailable":verified.length?verified.length+" verified authenticator"+(verified.length===1?"":"s"):"Not enabled")+"</div></div></div><div style='margin-top:12px'><b>Authenticator app (TOTP)</b><div class='muted' style='margin:5px 0 9px'>Add an authenticator app to strengthen sign-in and protect sensitive account actions.</div>"+(factorError?"<div class='muted'>Authenticator status unavailable.</div>":verified.length?"<div class='muted'>Authenticator protection is active.</div>":"<button class='primary' data-action='begin-mfa-enrollment'>Set up authenticator</button>")+"<div id='bazarikaMfaSetupStatus' class='muted' role='status' aria-live='polite'></div></div><div style='margin-top:12px'><b>Active sessions</b><div id='myDevices' class='muted'>Loading active sessions…</div></div><div style='margin-top:12px'><b>Recent security alerts</b>"+alertHtml+"</div><div class='muted' style='margin-top:10px'>Session records come from Supabase Auth. A device label is not proof of physical identity. Signing out revokes refresh sessions; existing access tokens can remain valid until expiry.</div>";
  setTimeout(loadMyDevices,0);
 }catch(_){host.textContent="Account security status is temporarily unavailable. Please refresh and try again."}
}
function refreshBazarikaEmailStatus(){
 const host=document.getElementById("bazarikaEmailStatus");if(!host||!user)return;
 const pending=user.new_email||"";
 host.textContent=pending?"Current: "+(user.email||"")+" · Verification pending for: "+pending:"Current sign-in email: "+(user.email||"");
}
function openBazarikaEmailChange(){
 if(!user||!db){alert("Please sign in again.");return}
 modal('<h2>Change email address</h2><p class="muted">Your new email will not become the sign-in address until Supabase confirms the change. Depending on account security settings, confirmation may be required at both addresses.</p><div class="field"><label>Current email</label><input value="'+escapeHTML(user.email||"")+'" disabled></div><div class="field"><label>New email address</label><input id="bazarikaNewEmail" type="email" maxlength="254" autocomplete="email" placeholder="new-address@example.com"></div><button class="primary" data-action="submit-email-change">Send verification</button><div id="bazarikaEmailChangeMsg" class="muted" role="status" aria-live="polite"></div>');
}
let bazarikaSensitiveStepUpBusy=false;
async function ensureBazarikaStepUp(actionLabel){
 if(!user||!db)return false;
 try{
  const [factorResult,assuranceResult]=await Promise.all([
   db.auth.mfa.listFactors(),
   db.auth.mfa.getAuthenticatorAssuranceLevel()
  ]);
  if(factorResult.error||assuranceResult.error)return false;
  const factors=(factorResult.data?.totp||[]).filter(x=>x.status==="verified");
  if(!factors.length)return true;
  if(assuranceResult.data?.currentLevel==="aal2")return true;
  if(bazarikaSensitiveStepUpBusy)return false;
  bazarikaSensitiveStepUpBusy=true;
  return await new Promise(resolve=>{
   const options=factors.map(x=>'<option value="'+safeJsArg(x.id)+'">'+escapeHTML(x.friendly_name||"Authenticator")+'</option>').join("");
   modal('<h2>Extra verification required</h2><p class="muted">Verify your authenticator before '+escapeHTML(actionLabel)+'.</p><div class="field"><label>Authenticator</label><select id="bazarikaSensitiveFactor">'+options+'</select></div><div class="field"><label>6-digit code</label><input id="bazarikaSensitiveCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000"></div><button class="primary" id="bazarikaSensitiveVerifyBtn" data-action="verify-sensitive-step-up">Verify and continue</button><div id="bazarikaSensitiveMsg" class="muted" role="status" aria-live="polite"></div>');
   window.bazarikaSensitiveStepUpResolve=resolve;
   window.bazarikaSensitiveStepUpAttempts=0;
  });
 }catch(_){return false}
}
async function verifyBazarikaSensitiveStepUp(){
 const resolve=window.bazarikaSensitiveStepUpResolve;
 const factorId=document.getElementById("bazarikaSensitiveFactor")?.value;
 const code=(document.getElementById("bazarikaSensitiveCode")?.value||"").replace(/\\D/g,"");
 const msg=document.getElementById("bazarikaSensitiveMsg");
 const btn=document.getElementById("bazarikaSensitiveVerifyBtn");
 if(!resolve||!factorId)return;
 if(code.length!==6){if(msg)msg.textContent="Enter the 6-digit authenticator code.";return}
 if(window.bazarikaSensitiveStepUpAttempts>=5){if(msg)msg.textContent="Too many attempts. Sensitive change cancelled.";window.bazarikaSensitiveStepUpResolve=null;window.bazarikaSensitiveStepUpAttempts=0;bazarikaSensitiveStepUpBusy=false;closeModal();resolve(false);return}
 if(btn)btn.disabled=true;
 if(msg)msg.textContent="Verifying…";
 try{
  const challenge=await db.auth.mfa.challenge({factorId});
  if(challenge.error)throw challenge.error;
  const result=await db.auth.mfa.verify({factorId,challengeId:challenge.data.id,code});
  if(result.error){
   window.bazarikaSensitiveStepUpAttempts++;
   if(msg)msg.textContent=window.bazarikaSensitiveStepUpAttempts>=5?"Too many attempts. Sensitive change cancelled.":"Code not accepted. Check it and try again.";
   if(window.bazarikaSensitiveStepUpAttempts>=5){window.bazarikaSensitiveStepUpResolve=null;window.bazarikaSensitiveStepUpAttempts=0;bazarikaSensitiveStepUpBusy=false;closeModal();resolve(false)}
   return;
  }
  const assurance=await db.auth.mfa.getAuthenticatorAssuranceLevel();
  const ok=!assurance.error&&assurance.data?.currentLevel==="aal2";
  window.bazarikaSensitiveStepUpResolve=null;window.bazarikaSensitiveStepUpAttempts=0;bazarikaSensitiveStepUpBusy=false;
  closeModal();resolve(ok);
 }catch(_){if(msg)msg.textContent="Verification unavailable. Please try again."; }
 finally{if(btn&&window.bazarikaSensitiveStepUpResolve)btn.disabled=false}
}
async function submitBazarikaEmailChange(){
 const email=(document.getElementById("bazarikaNewEmail")?.value||"").trim().toLowerCase();
 const msg=document.getElementById("bazarikaEmailChangeMsg");
 const btn=document.querySelector("#modal .primary");
 if(!/^\S+@\S+\.\S+$/.test(email)){msg.textContent="Enter a valid email address.";return}
 if(email===String(user?.email||"").toLowerCase()){msg.textContent="This is already your current email address.";return}
 if(!await ensureBazarikaStepUp("changing your sign-in email")){msg.textContent="Extra account verification is required. Verify your authenticator and try again.";return}
 if(btn)btn.disabled=true;msg.textContent="Requesting email change…";
 try{
  const {data,error}=await db.auth.updateUser({email,options:{emailRedirectTo:window.location.origin+window.location.pathname}});
  if(error){msg.textContent="Email change could not be requested. Please check the address and try again.";return}
  if(data?.user){user=data.user;refreshBazarikaEmailStatus()}
  msg.textContent="Verification requested. Check the new address and, if prompted, the current address too. Your sign-in email remains unchanged until verification completes.";
  toast("Email change verification requested");
 }catch(_){msg.textContent="Email change could not be requested. Please try again later."}
 finally{if(btn)btn.disabled=false}
}
let pendingBazarikaMfaUser=null;
let bazarikaAuthAssuranceVersion=0;
function applyBazarikaAuthAssurance(session){
 const version=++bazarikaAuthAssuranceVersion;
 const previousUserId=user?.id||null;
 if(!session?.user){
  bazarikaMfaLoginAttempts=0;
  if(previousUserId){cart=[];localStorage.setItem("bazarika_cart_guest","[]");updateCart();}
  pendingBazarikaMfaUser=null;user=null;
  refreshAccount();refreshNotificationCount();bindNotificationRealtime();
  return;
 }
 user=null;
 refreshAccount();
 setTimeout(async()=>{
  if(version!==bazarikaAuthAssuranceVersion||!db)return;
  try{
   const {data:aal,error:aalError}=await db.auth.mfa.getAuthenticatorAssuranceLevel();
   if(aalError)throw aalError;
   if(aal?.nextLevel==="aal2"&&aal.currentLevel!=="aal2"){
    pendingBazarikaMfaUser=session.user;
    const {data:factors,error}=await db.auth.mfa.listFactors();
    if(error)throw error;
    const verified=(factors?.totp||[]).filter(x=>x.status==="verified");
    if(!verified.length)throw new Error("Authenticator verification is required");
    const options=verified.map((factor,index)=>'<option value="'+factor.id+'">'+escapeHTML(factor.friendly_name||("Authenticator "+(index+1)))+'</option>').join("");
    modal('<h2>Two-step verification</h2><p class="muted">Verify your authenticator before accessing your account. You may choose your backup authenticator.</p><div class="field"><label>Authenticator</label><select id="bazarikaLoginFactor">'+options+'</select></div><button class="primary" data-action="start-login-mfa">Continue</button><div id="bazarikaMfaLoginMsg" class="muted" role="status" aria-live="polite"></div>');
    return;
   }
   if(previousUserId&&previousUserId!==session.user.id){cart=[];localStorage.setItem("bazarika_cart_guest","[]");updateCart();}
   pendingBazarikaMfaUser=null;user=session.user;
   refreshAccount();refreshNotificationCount();bindNotificationRealtime();loadWishlistIds();recordBazarikaDeviceSession();
   if(bazarikaPendingPasswordRecovery){bazarikaPendingPasswordRecovery=false;openPasswordUpdate();}
   loadBazarikaCartFromDatabase().catch(error=>console.warn("A.R.T BAZAR saved cart could not be restored:",error?.message||error));
  }catch(_){
   if(version!==bazarikaAuthAssuranceVersion)return;
   pendingBazarikaMfaUser=session.user;user=null;
   refreshAccount();refreshNotificationCount();bindNotificationRealtime();
   modal('<h2>Account security check</h2><p class="muted">We could not complete the sign-in security check. Your account remains locked until verification succeeds.</p><button class="primary" data-action="retry-auth-assurance">Try again</button><div id="bazarikaAuthAssuranceMsg" class="muted" role="status" aria-live="polite"></div>');
  }
 },0);
}
async function retryBazarikaAuthAssurance(){
 const msg=document.getElementById("bazarikaAuthAssuranceMsg");
 if(msg)msg.textContent="Checking…";
 const {data,error}=await db.auth.getSession();
 if(error||!data?.session){if(msg)msg.textContent="Please sign in again.";return}
 applyBazarikaAuthAssurance(data.session);
}
let bazarikaMfaLoginAttempts=0;
let bazarikaMfaLoginBusy=false;
async function startBazarikaLoginMfaChallenge(){
 const factorId=document.getElementById("bazarikaLoginFactor")?.value;
 const msg=document.getElementById("bazarikaMfaLoginMsg");
 if(!factorId||!pendingBazarikaMfaUser){if(msg)msg.textContent="Please sign in again.";return}
 const {data,error}=await db.auth.mfa.listFactors();
 const factor=(data?.totp||[]).find(x=>x.id===factorId&&x.status==="verified");
 if(error||!factor){if(msg)msg.textContent="That authenticator is unavailable. Please sign in again.";return}
 bazarikaMfaLoginBusy=false;
 modal('<h2>Two-step verification</h2><p class="muted">Enter the 6-digit code from '+escapeHTML(factor.friendly_name||"your authenticator")+'. You have a limited number of attempts.</p><div class="field"><label>Authenticator code</label><input id="bazarikaMfaLoginCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></div><button class="primary" id="bazarikaMfaLoginVerifyBtn" data-action="verify-login-mfa" data-factor-id="'+escapeHTML(factor.id)+'">Verify & sign in</button><div id="bazarikaMfaLoginMsg" class="muted" role="status" aria-live="polite"></div>');
}
async function verifyBazarikaLoginMfa(factorId){
 const code=(document.getElementById("bazarikaMfaLoginCode")?.value||"").replace(/\D/g,"");
 const msg=document.getElementById("bazarikaMfaLoginMsg");
 const btn=document.getElementById("bazarikaMfaLoginVerifyBtn");
 if(bazarikaMfaLoginBusy)return;
 if(code.length!==6){msg.textContent="Enter the 6-digit code.";return}
 if(bazarikaMfaLoginAttempts>=5){msg.textContent="Too many verification attempts. Please sign in again later.";return}
 bazarikaMfaLoginBusy=true;if(btn)btn.disabled=true;
 try{
  const challenge=await db.auth.mfa.challenge({factorId});
  if(challenge.error)throw challenge.error;
  const result=await db.auth.mfa.verify({factorId,challengeId:challenge.data.id,code});
  if(result.error){
   bazarikaMfaLoginAttempts++;
   if(bazarikaMfaLoginAttempts>=5){
    await db.auth.signOut({scope:"local"});pendingBazarikaMfaUser=null;
    msg.textContent="Too many verification attempts. Your sign-in has been closed. Please try again later.";
   }else msg.textContent="Code could not be verified. Check the code and try again.";
   return;
  }
  user=pendingBazarikaMfaUser;pendingBazarikaMfaUser=null;refreshAccount();closeModal();
  if(bazarikaPendingPasswordRecovery){bazarikaPendingPasswordRecovery=false;openPasswordUpdate();}
 }catch(_){msg.textContent="Verification is temporarily unavailable. Please try again."}
 finally{bazarikaMfaLoginBusy=false;if(btn&&bazarikaMfaLoginAttempts<5)btn.disabled=false}
}
async function manageBazarikaMfa(){
 if(!user||!db){alert("Please sign in again.");return}
 const {data,error}=await db.auth.mfa.listFactors();
 if(error){alert("Two-step verification settings are unavailable.");return}
 const factors=(data?.totp||[]).filter(x=>x.status==="verified");
 const pending=(data?.totp||[]).filter(x=>x.status==="unverified");
 for(const factor of pending){try{await db.auth.mfa.unenroll({factorId:factor.id})}catch(_){}}
 const rows=factors.map((factor,index)=>'<div style="padding:9px 0;border-bottom:1px solid var(--border)"><b>'+escapeHTML(factor.friendly_name||("Authenticator "+(index+1)))+'</b><div class="muted">Verified authenticator</div>'+(factors.length>1?'<button class="navbtn" data-action="recheck-login-mfa" data-factor-id="'+escapeHTML(factor.id)+'">Verify & remove this factor</button>':'<div class="muted">Keep at least one verified authenticator on your account.</div>')+'</div>').join("");
 modal('<h2>Two-step verification</h2><p class="muted">'+(factors.length>1?'Keep authenticators on separate devices. One verified factor must remain active at all times.':factors.length===1?'Add a second authenticator on a different device before removing or replacing this one.':'Add an authenticator app to protect your account. Save a second authenticator separately as your backup.')+'</p>'+(rows||'<p class="muted">No verified authenticator is linked.</p>')+'<button class="primary" data-action="start-backup-mfa-enrollment">Add '+(factors.length?'backup ':'')+'authenticator</button><div id="mfaManageMsg" class="muted" role="status"></div>');
}
async function startBazarikaBackupMfaEnrollment(){
 if(!user||!db){alert("Please sign in again.");return}
 const {data:existing,error:listError}=await db.auth.mfa.listFactors();
 if(listError){alert("Could not check existing authenticators. Please try again.");return}
 const verified=(existing?.totp||[]).filter(x=>x.status==="verified");
 if(verified.length>=10){alert("The maximum number of authenticator factors has been reached.");return}
 const proposed=prompt("Give this authenticator a name (for example: Primary phone or Backup phone):",verified.length?"Backup authenticator":"Primary authenticator");
 if(proposed===null)return;
 const friendlyName=proposed.trim().slice(0,64);
 if(!friendlyName){alert("Enter a name for this authenticator.");return}
 if(verified.some(x=>(x.friendly_name||"").toLowerCase()===friendlyName.toLowerCase())){alert("An authenticator with this name already exists. Choose a different name.");return}
 try{
  const enrolled=await db.auth.mfa.enroll({factorType:"totp",friendlyName});
  if(enrolled.error){alert("Could not start authenticator setup. Please try again.");return}
  const d=enrolled.data;window.bazarikaPendingFactorId=d.id;
  modal('<h2>Set up '+escapeHTML(friendlyName)+'</h2><p class="muted">For a backup, use a different device from your primary authenticator. Keep this secret private and do not share it with anyone.</p><div style="text-align:center;overflow-wrap:anywhere">'+d.totp.qr_code+'</div><p class="muted">Manual setup secret (shown only during setup):</p><code style="overflow-wrap:anywhere">'+escapeHTML(d.totp.secret)+'</code><div class="field"><label>6-digit app code</label><input id="bazarikaMfaEnrollCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></div><button class="primary" data-action="verify-mfa-enrollment">Verify & save authenticator</button><div id="mfaEnrollMsg" class="muted" role="status"></div>');
 }catch(_){alert("Could not start authenticator setup. Please try again.")}
}
async function verifyBazarikaMfaEnrollment(){
 const code=(document.getElementById("bazarikaMfaEnrollCode")?.value||"").replace(/\D/g,"");
 const msg=document.getElementById("mfaEnrollMsg");
 if(code.length!==6){msg.textContent="Enter the 6-digit code.";return}
 const challenge=await db.auth.mfa.challenge({factorId:window.bazarikaPendingFactorId});
 if(challenge.error){msg.textContent="Could not start verification. Try again.";return}
 const result=await db.auth.mfa.verify({factorId:window.bazarikaPendingFactorId,challengeId:challenge.data.id,code});
 if(result.error){msg.textContent="Code is incorrect. Please try again.";return}
 window.bazarikaPendingFactorId=null;toast("Authenticator verified and added");closeModal();
}
async function startBazarikaMfaRecheck(factorId){
 if(!user||!db)return;
 const {data,error}=await db.auth.mfa.listFactors();
 if(error){alert("Could not check your authenticators. Please try again.");return}
 const verified=(data?.totp||[]).filter(x=>x.status==="verified");
 if(verified.length<=1){alert("For account safety, the last verified authenticator cannot be removed. Add and verify a backup authenticator first.");return}
 if(!verified.some(x=>x.id===factorId)){alert("That authenticator is no longer available. Refresh the security settings.");return}
 const code=prompt("Enter the 6-digit code from the authenticator you want to remove. This confirms fresh MFA verification:");
 if(!code)return;
 const normalized=String(code).replace(/\D/g,"");
 if(normalized.length!==6){alert("Enter a valid 6-digit authenticator code.");return}
 try{
  const challenge=await db.auth.mfa.challenge({factorId});
  if(challenge.error){alert("Verification could not start.");return}
  const result=await db.auth.mfa.verify({factorId,challengeId:challenge.data.id,code:normalized});
  if(result.error){alert("Authenticator code incorrect. Nothing was removed.");return}
  const check=await db.auth.mfa.listFactors();
  const stillVerified=(check.data?.totp||[]).filter(x=>x.status==="verified");
  if(check.error||stillVerified.length<=1||!stillVerified.some(x=>x.id===factorId)){alert("Safety check failed. The authenticator was not removed.");return}
  const removed=await db.auth.mfa.unenroll({factorId});
  if(removed.error){alert("Could not remove authenticator.");return}
  toast("Authenticator removed. Your other verified factor remains active.");await manageBazarikaMfa();
 }catch(_){alert("Authenticator removal could not be completed. Please try again.")}
}
function openBazarikaPasswordChange(){
 modal('<h2>Change password</h2><div class="field"><label>Current password</label><input id="currentAccountPassword" type="password" autocomplete="current-password" maxlength="128"></div><div class="field"><label>New password</label><input id="nextAccountPassword" type="password" autocomplete="new-password" minlength="10" maxlength="128"></div><div class="field"><label>Confirm new password</label><input id="confirmNextAccountPassword" type="password" autocomplete="new-password" minlength="10" maxlength="128"></div><button class="primary" data-action="save-password-change">Verify & change password</button><div id="changePasswordMsg" class="muted" role="status" aria-live="polite"></div>');
}
async function saveBazarikaPasswordChange(){
 const current=document.getElementById("currentAccountPassword")?.value||"";
 const next=document.getElementById("nextAccountPassword")?.value||"";
 const confirmNext=document.getElementById("confirmNextAccountPassword")?.value||"";
 const msg=document.getElementById("changePasswordMsg");
 const btn=document.querySelector("#modal .primary");
 if(!user?.email||!db){msg.textContent="Please sign in again.";return}
 if(!current){msg.textContent="Enter your current password.";return}
 if(next.length<10){msg.textContent="New password must be at least 10 characters.";return}
 if(next===current){msg.textContent="Choose a password different from your current password.";return}
 if(next!==confirmNext){msg.textContent="New passwords do not match.";return}
 if(btn)btn.disabled=true;
 msg.textContent="Verifying your current password…";
 try{
  if(!await ensureBazarikaStepUp("changing your password")){msg.textContent="Additional authenticator verification is required before changing your password.";return}
  msg.textContent="Verifying your current password and updating…";
  const result=await db.auth.updateUser({password:next,currentPassword:current});
  if(result.error){msg.textContent="Password change failed. Please try again.";return}
  msg.textContent="Password changed. For extra safety, log out other devices if you do not recognize a session.";
  toast("Password updated");
  setTimeout(closeModal,1600);
 }catch(e){msg.textContent="Password change failed. Please try again."}
 finally{if(btn)btn.disabled=false}
}
async function signOutOtherBazarikaSessions(){
 if(!user||!db){alert("Please sign in first.");return}
 const button=document.getElementById("logoutOtherDevicesBtn");
 const status=document.getElementById("logoutOtherDevicesStatus");
 if(button?.disabled)return;
 if(!confirm("Log out this account from all other devices? Your current device will stay signed in."))return;
 if(button)button.disabled=true;
 if(status)status.textContent="Revoking other device sessions…";
 try{
  const {error}=await db.auth.signOut({scope:"others"});
  if(error){
   if(status)status.textContent="Other device sessions could not be revoked. Please refresh and try again.";
   return;
  }
  if(status)status.textContent="Other refresh-token sessions have been revoked. Existing access tokens may remain valid until they expire.";
  toast("Other device sessions have been signed out");
  await loadMyDevices();
 }catch(_){
  if(status)status.textContent="Could not confirm session revocation. Refresh the page and check active devices.";
 }finally{
  if(button)button.disabled=false;
 }
}
async function loadMyLoginHistory(){
 const host=document.getElementById("myLoginHistory");if(!host||!user)return;
 host.textContent="Loading account activity…";
 const {data,error}=await db.rpc("bazarika_my_login_history");
 if(error){host.textContent="Login history unavailable: "+error.message;return}
 const labels={sign_in:"Successful sign-in",account_created:"Account created",email_verified:"Email verified",email_unverified:"Email verification removed",email_changed:"Email address changed",phone_verified:"Phone verified",phone_unverified:"Phone verification removed",password_changed:"Password changed or reset",profile_changed:"Profile information changed",seller_kyc_submitted:"Seller identity submitted",seller_kyc_status_changed:"Seller identity review updated",seller_kyc_resubmitted:"Seller identity resubmitted"};
 host.innerHTML=(data||[]).length?(data||[]).map(x=>"<div style='padding:8px 0;border-bottom:1px solid var(--border)'><b>"+escapeHTML(labels[x.event_type]||x.event_type)+"</b><div class='muted'>"+escapeHTML(new Date(x.created_at).toLocaleString())+"</div></div>").join(""):"No recent activity recorded yet.";
}
async function loadMyProfileHistory(){
 const host=document.getElementById("myProfileHistory");if(!host||!user)return;
 host.textContent="Loading profile history…";
 const {data,error}=await db.rpc("bazarika_my_profile_history");
 if(error){host.textContent="Profile history unavailable: "+error.message;return}
 host.innerHTML=(data||[]).length?(data||[]).map(x=>{
  const m=x.metadata||{},fields=m.changed_fields||[],before=m.before||{},after=m.after||{};
  const parts=fields.map(k=>k==="full_name"?"Name: "+(before.full_name||"Not set")+" → "+(after.full_name||"Not set"):k==="phone"?"Verified phone ending "+(before.phone_last4||"—")+" → "+(after.phone_last4||"—"):k.replace(/_/g," "));
  return "<div style='padding:9px 0;border-bottom:1px solid var(--border)'><b>Profile updated</b><div class='muted'>"+escapeHTML(parts.join(" · "))+"</div><div class='muted'>"+escapeHTML(new Date(x.created_at).toLocaleString())+"</div></div>";
 }).join(""):"No profile changes recorded yet.";
}
async function saveCustomerProfile(){
 if(!user||!db){alert("Please sign in again.");return}
 const full_name=document.getElementById("profileFullName")?.value.trim()||"";
 if(full_name.length>120){alert("Please check your name.");return}
 const {data:updated,error:updateError}=await db.from("profiles").update({full_name:full_name||null}).eq("id",user.id).select("id").maybeSingle();
 if(updateError){alert("Profile could not be saved: "+updateError.message);return}
 if(!updated){
  const {error:insertError}=await db.from("profiles").insert({id:user.id,full_name:full_name||null});
  if(insertError){alert("Profile could not be saved: "+insertError.message);return}
 }
 toast("Name saved. Phone number is saved only after SMS verification.");
 await openCustomerAccount();
}
function normalizeBazarikaPhone(value){
 const raw=String(value||"").replace(/[\s()-]/g,"");
 if(/^01[3-9]\d{8}$/.test(raw))return "+88"+raw;
 if(/^8801[3-9]\d{8}$/.test(raw))return "+"+raw;
 if(/^\+8801[3-9]\d{8}$/.test(raw))return raw;
 return null;
}
let bazarikaPendingPhoneChange=null;
async function sendCustomerPhoneOtp(){
 const input=document.getElementById("profilePhone");
 const phone=normalizeBazarikaPhone(input?.value);
 const status=document.getElementById("phoneVerifyStatus");
 const button=document.getElementById("phoneOtpSendBtn");
 if(!phone){if(status)status.textContent="Enter a valid Bangladesh mobile number.";return}
 if(!user||!db)return;
 if(button?.disabled)return;
 if(!await ensureBazarikaStepUp("changing your verified phone number")){if(status)status.textContent="Extra account verification is required. Verify your authenticator and try again.";return}
 if(button)button.disabled=true;
 if(status)status.textContent="Sending verification code…";
 try{
  const {error}=await db.auth.updateUser({phone});
  if(error){
   if(status)status.textContent=error.status===429?"Too many attempts. Please wait before requesting another code.":"Could not send the code. Check the number and try again.";
   return;
  }
  bazarikaPendingPhoneChange=phone;
  const wrap=document.getElementById("phoneOtpWrap");
  if(wrap)wrap.style.display="block";
  const otp=document.getElementById("profilePhoneOtp");if(otp)otp.value="";
  if(status)status.textContent="Verification code sent. Check your SMS. The number is not verified yet.";
 }catch(error){if(status)status.textContent="SMS verification is unavailable. Please try again later."}
 finally{if(button)button.disabled=false}
}
async function verifyCustomerPhoneOtp(){
 const phone=normalizeBazarikaPhone(document.getElementById("profilePhone")?.value);
 const token=(document.getElementById("profilePhoneOtp")?.value||"").replace(/\D/g,"");
 const status=document.getElementById("phoneVerifyStatus");
 const button=document.getElementById("phoneOtpVerifyBtn");
 if(!phone||token.length!==6){if(status)status.textContent="Enter a valid phone number and 6-digit code.";return}
 if(!bazarikaPendingPhoneChange||phone!==bazarikaPendingPhoneChange){if(status)status.textContent="The phone number changed after the code was sent. Request a new code.";return}
 if(button?.disabled)return;
 if(button)button.disabled=true;
 if(status)status.textContent="Verifying phone number…";
 try{
  const {error}=await db.auth.verifyOtp({phone,token,type:"phone_change"});
  if(error){const duplicate=error.code==="23505"||String(error.message||"").includes("profiles_verified_phone_unique");if(status)status.textContent=error.status===429?"Too many verification attempts. Please wait and try again.":duplicate?"This verified phone number is already linked to another Bazarika account. Use a different number or contact support if you believe this is a mistake.":"Verification failed. Check the code or request a new one.";return}
  const {data,error:userError}=await db.auth.getUser();
  if(userError||!data?.user){if(status)status.textContent="Verification succeeded but account refresh failed. Sign in again to confirm the updated number.";return}
  user=data.user;
  bazarikaPendingPhoneChange=null;
  toast("Phone number verified");
  await openCustomerAccount();
 }catch(error){if(status)status.textContent="Could not verify this code. Please try again."}
 finally{if(button)button.disabled=false}
}
async function customerAddressForm(addressId=null){
 let a=null;
 if(addressId){const {data,error}=await db.from("addresses").select("id,recipient_name,phone,address_line,area,city,postal_code,country,is_default").eq("id",addressId).eq("user_id",user.id).maybeSingle();if(error||!data){alert(error?.message||"Address not found.");return}a=data}
 modal(`<h2>${a?"Edit":"Add"} delivery address</h2>
 <div class="field"><label>Recipient name</label><input id="addrName" maxlength="120" value="${escapeHTML(a?.recipient_name||"")}"></div>
 <div class="field"><label>Phone</label><input id="addrPhone" maxlength="20" value="${escapeHTML(a?.phone||"")}" placeholder="01XXXXXXXXX"></div>
 <div class="field"><label>Address</label><textarea id="addrLine" maxlength="500">${escapeHTML(a?.address_line||"")}</textarea></div>
 <div class="row"><div class="field"><label>Area / Thana</label><input id="addrArea" maxlength="120" value="${escapeHTML(a?.area||"")}"></div><div class="field"><label>City / District</label><input id="addrCity" maxlength="120" value="${escapeHTML(a?.city||"")}" placeholder="Dhaka"></div></div>
 <div class="field"><label>Postal code (optional)</label><input id="addrPostal" maxlength="20" value="${escapeHTML(a?.postal_code||"")}"></div>
 <label style="display:flex;gap:8px;align-items:center"><input id="addrDefault" type="checkbox" ${a?.is_default?"checked":""}> Set as default address</label>
 <button class="primary" style="margin-top:14px" data-action="save-customer-address" data-address-id="${a?escapeHTML(a.id):""}">Save address</button>`);
}
async function saveCustomerAddress(addressId=null){
 const recipient_name=document.getElementById("addrName")?.value.trim()||"",phone=document.getElementById("addrPhone")?.value.trim()||"",address_line=document.getElementById("addrLine")?.value.trim()||"",area=document.getElementById("addrArea")?.value.trim()||"",city=document.getElementById("addrCity")?.value.trim()||"",postal_code=document.getElementById("addrPostal")?.value.trim()||"",is_default=!!document.getElementById("addrDefault")?.checked;
 if(!recipient_name||!phone||!address_line||!area||!city){alert("Name, phone, address, area and city are required.");return}
 if(!/^(?:\+?8801|01)[3-9]\d{8}$/.test(phone.replace(/[\s-]/g,""))){alert("Enter a valid Bangladesh mobile number.");return}
 const payload={recipient_name,phone,address_line,area,city,postal_code:postal_code||null,country:"Bangladesh",updated_at:new Date().toISOString()};
 if(!is_default)payload.is_default=false;
 if(!addressId)payload.is_default=false;
 const result=addressId?await db.from("addresses").update(payload).eq("id",addressId).eq("user_id",user.id):await db.from("addresses").insert({user_id:user.id,...payload}).select("id").single();
 if(result.error){alert("Address could not be saved: "+result.error.message);return}
 const savedAddressId=addressId||result.data?.id;
 if(is_default){const {error:defaultError}=await db.rpc("bazarika_set_default_address",{p_address_id:savedAddressId});if(defaultError){alert("Address was saved, but default status could not be changed: "+defaultError.message);return}}
 toast("Address saved");await openCustomerAccount();
}
async function setDefaultCustomerAddress(addressId){
 const {error}=await db.rpc("bazarika_set_default_address",{p_address_id:addressId});
 if(error){alert("Default address could not be set: "+error.message);return}
 toast("Default address updated");await openCustomerAccount();
}
async function deleteCustomerAddress(addressId){
 if(!confirm("Delete this saved address? Addresses linked to previous orders cannot be deleted."))return;
 const {count,error:checkError}=await db.from("orders").select("id",{count:"exact",head:true}).eq("address_id",addressId);
 if(checkError){alert("Could not verify whether this address is linked to an order: "+checkError.message);return}
 if(count){alert("This address is linked to "+count+" order(s), so it is protected and cannot be deleted.");return}
 const {error}=await db.from("addresses").delete().eq("id",addressId).eq("user_id",user.id);
 if(error){alert("Address could not be deleted: "+error.message);return}
 toast("Address deleted");await openCustomerAccount();
}


async function createBazarikaDeliveryZone(){
 const zone_name=(document.getElementById("zoneName")?.value||"").trim(),city=(document.getElementById("zoneCity")?.value||"").trim(),area=(document.getElementById("zoneArea")?.value||"").trim(),delivery_fee=Number(document.getElementById("zoneFee")?.value),freeRaw=document.getElementById("zoneFree")?.value,free_delivery_minimum=freeRaw===""?null:Number(freeRaw);
 if(!zone_name||!city||!Number.isFinite(delivery_fee)||delivery_fee<0||(free_delivery_minimum!==null&&(!Number.isFinite(free_delivery_minimum)||free_delivery_minimum<0))){alert("Enter a zone name, city, valid delivery fee and optional free-delivery minimum.");return}
 const {error}=await db.from("shopnova_delivery_zones").insert({zone_name,city,area:area||null,delivery_fee,free_delivery_minimum,is_active:true});
 if(error){alert("Delivery zone could not be saved: "+error.message);return}toast("Delivery zone saved");await adminTab("shipping");
}
async function toggleBazarikaDeliveryZone(id,is_active){const {error}=await db.from("shopnova_delivery_zones").update({is_active}).eq("id",id);if(error){alert(error.message);return}await adminTab("shipping")}
async function createBazarikaCoupon(){
 const code=(document.getElementById('couponCode')?.value||'').trim().toUpperCase(),type=document.getElementById('couponType')?.value,value=Number(document.getElementById('couponValue')?.value),min=Number(document.getElementById('couponMin')?.value||0),maxRaw=document.getElementById('couponMax')?.value,limitRaw=document.getElementById('couponLimit')?.value,per=Number(document.getElementById('couponPerUser')?.value||1),budgetRaw=document.getElementById('couponBudget')?.value,start=document.getElementById('couponStart')?.value,expiry=document.getElementById('couponExpiry')?.value;
 if(!/^[A-Z0-9_-]{3,32}$/.test(code)||!value||value<=0||min<0||per<1||(budgetRaw!==''&&(!Number.isFinite(Number(budgetRaw))||Number(budgetRaw)<=0))){alert('Enter a valid code, discount details and a positive optional campaign budget.');return}
 if(type==='percent'&&value>100){alert('Percentage cannot exceed 100%.');return}
 if(type==='fixed'&&maxRaw){alert('Maximum discount is only for percentage coupons.');return}
 const {error}=await db.from('shopnova_coupons').insert({code,discount_type:type,discount_value:value,min_order_amount:min,max_discount_amount:maxRaw?Number(maxRaw):null,usage_limit:limitRaw?Number(limitRaw):null,per_user_limit:per,campaign_budget_amount:budgetRaw?Number(budgetRaw):null,starts_at:start?new Date(start).toISOString():null,expires_at:expiry?new Date(expiry).toISOString():null,is_active:true});
 if(error){alert('Coupon could not be created: '+error.message);return}toast('Coupon created');await adminTab('coupons');
}
async function toggleBazarikaCoupon(id,is_active){const {error}=await db.from('shopnova_coupons').update({is_active}).eq('id',id);if(error){alert(error.message);return}await adminTab('coupons')}
async function deleteBazarikaCoupon(id){if(!confirm('Delete this coupon? Coupons already used by orders cannot be deleted.'))return;const {error}=await db.from('shopnova_coupons').delete().eq('id',id);if(error){alert('Coupon could not be deleted: '+error.message);return}await adminTab('coupons')}
let couponPreviewRequest=0;
async function previewBazarikaCoupon(){
 const requestId=++couponPreviewRequest,code=(document.getElementById('couponInput')?.value||'').trim().toUpperCase(),msg=document.getElementById('couponMsg');
 if(!code){appliedBazarikaCoupon='';updateCheckoutTotal(0);msg.textContent='Enter a coupon code.';return}
 const {data,error}=await db.rpc('shopnova_preview_coupon',{p_code:code});
 if(requestId!==couponPreviewRequest)return;
 if(error){msg.textContent=error.message;appliedBazarikaCoupon='';updateCheckoutTotal(0);return}
 appliedBazarikaCoupon=data.code;msg.textContent='Coupon applied: save '+money(data.discount_amount);updateCheckoutTotal(data.discount_amount);
}
let appliedBazarikaCoupon='';
function updateCheckoutTotal(discount=0){const total=cart.reduce((a,x)=>a+x.price*x.qty,0);const el=document.getElementById('checkoutTotal');if(el)el.textContent=money(Math.max(0,total-discount));}

let checkoutSavedAddresses=[],checkoutAddressId="";
async function checkout(){
 if(!cart.length)return;
 if(!db){alert("Store connection is unavailable. Please try again.");return}
 const cartIds=[...new Set(cart.map(line=>String(line.id)))];
 const {data:latestProducts,error:latestProductsError}=await db.from("products").select("id,name,price,stock_quantity,is_active").in("id",cartIds);
 if(latestProductsError){alert("Live product availability could not be checked. Please try again.");return}
 const latestById=new Map((latestProducts||[]).map(p=>[String(p.id),p]));
 for(const line of cart){
  const p=latestById.get(String(line.id));
  if(!p||!p.is_active||Number(p.stock_quantity)<Number(line.qty)){
   alert("Some cart items are no longer available in the requested quantity. Please update your cart.");
   openCart();return;
  }
  line.price=Number(p.price);line.name=p.name;
 }
 saveCart();appliedBazarikaCoupon='';
 if(!user){closeModal();openAuth();return}
 let total=cart.reduce((a,x)=>a+x.price*x.qty,0);
 const {data:addresses,error}=await db.from("addresses").select("id,recipient_name,phone,address_line,area,city,postal_code,country,is_default").eq("user_id",user.id).order("is_default",{ascending:false}).order("created_at",{ascending:false});
 if(error){alert("Saved addresses could not be loaded: "+error.message);return}
 checkoutSavedAddresses=addresses||[];
 checkoutAddressId=checkoutSavedAddresses[0]?.id||"";
 const options=checkoutSavedAddresses.map(a=>'<option value="'+escapeHTML(a.id)+'" '+(a.id===checkoutAddressId?'selected':'')+'>'+escapeHTML(a.recipient_name+' — '+a.address_line+', '+[a.area,a.city].filter(Boolean).join(', ')+(a.is_default?' (Default)':''))+'</option>').join("");
 modal(`<div class="art-modal-heading"><span class="art-modal-icon">✓</span><div><h2>Secure checkout</h2><p>Delivery and payment details · Protected order flow</p></div></div><div class="checkout-trust"><span>✓ Secure details</span><span>↗ Order tracking</span><span>♡ Customer support</span></div>
 ${checkoutSavedAddresses.length?`<div class="field"><label>Choose a saved address</label><select id="coSavedAddress" data-action="checkout-address-select"><option value="">＋ Enter a new address</option>${options}</select></div>`:'<div class="notice">No saved address yet. Your address will be saved for future orders.</div>'}
 <div class="field"><label>Full name</label><input id="coName" placeholder="Your name"></div>
 <div class="field"><label>Phone number</label><input id="coPhone" placeholder="01XXXXXXXXX"></div>
 <div class="field"><label>Delivery address</label><textarea id="coAddress" rows="2" placeholder="House, road, street"></textarea></div>
 <div class="row"><div class="field" style="flex:1"><label>Area / Thana</label><input id="coArea" placeholder="e.g. Mirpur"></div><div class="field" style="flex:1"><label>City / District</label><input id="coCity" placeholder="e.g. Dhaka"></div></div>
 <div class="field"><label>Delivery instructions / order note (optional)</label><textarea id="coNote" rows="2" maxlength="1000" placeholder="Landmark, preferred delivery instructions, etc."></textarea></div>
 <div class="field"><label>Payment method</label><select id="coPay"><option value="cod">Cash on Delivery</option><option value="moneybag">Online payment — bKash / Nagad / Rocket / Card (Moneybag)</option><option value="sslcommerz">Online payment — SSLCOMMERZ</option></select></div>
 <div class="field"><label>Discount coupon</label><div class="row"><input id="couponInput" placeholder="Enter coupon code" style="flex:1"><button class="navbtn" data-action="preview-coupon">Apply</button></div><small id="couponMsg" class="muted"></small></div>
 <h3>Subtotal after discount: <span id="checkoutTotal">${money(total)}</span></h3>
 <div class="notice">Choose Cash on Delivery or a secure hosted online checkout. Online payment options require merchant gateway credentials to be configured.</div>
 <button class="primary" style="width:100%" data-action="place-order">Place order</button><div id="orderMsg"></div>`);
 if(checkoutAddressId)selectCheckoutAddress(checkoutAddressId);
}
function selectCheckoutAddress(id){
 checkoutAddressId=id||"";
 const a=checkoutSavedAddresses.find(x=>String(x.id)===String(id));
 for(const [field,value] of [["coName",a?.recipient_name],["coPhone",a?.phone],["coAddress",a?.address_line],["coArea",a?.area],["coCity",a?.city]]){
  const el=document.getElementById(field);if(el)el.value=value||"";
 }
}

async function placeOrder(){
 const name=document.getElementById("coName")?.value.trim()||"",phone=document.getElementById("coPhone")?.value.trim()||"",address=document.getElementById("coAddress")?.value.trim()||"",area=document.getElementById("coArea")?.value.trim()||"",city=document.getElementById("coCity")?.value.trim()||"",method=document.getElementById("coPay")?.value,note=document.getElementById("coNote")?.value.trim()||"";
 if(!name||!phone||!address||!area||!city){alert("Please complete name, phone, address, area and city/district.");return}
 if(!/^(?:\+?8801|01)[3-9]\d{8}$/.test(phone.replace(/[\s-]/g,""))){alert("Enter a valid Bangladesh mobile number.");return}
 if(!["cod","moneybag","sslcommerz"].includes(method)){alert("Please choose a valid payment method.");return}
 if(!db||!user){alert("Please sign in first.");return}
 const button=document.querySelector("#modalContent button.primary");if(button){button.disabled=true;button.textContent="Submitting order…"}
 try{
  let addrId=checkoutAddressId;
  if(addrId){
   const saved=checkoutSavedAddresses.find(a=>String(a.id)===String(addrId));
   if(!saved||saved.recipient_name!==name||saved.phone!==phone||saved.address_line!==address||saved.area!==area||saved.city!==city)throw new Error("Selected saved address details changed. Please choose the address again or enter a new one.");
  }else{
   const {data:addr,error:addressError}=await db.from("addresses").insert({user_id:user.id,recipient_name:name,phone,address_line:address,area,city,country:"Bangladesh",is_default:checkoutSavedAddresses.length===0}).select("id").single();
   if(addressError)throw new Error("Address could not be saved: "+addressError.message);
   addrId=addr.id;
  }
  const cartRows=cart.map(x=>({user_id:user.id,product_id:x.id,quantity:x.qty}));
  const {error:cartError}=await db.from("cart_items").upsert(cartRows,{onConflict:"user_id,product_id"});
  if(cartError)throw new Error("Cart could not be saved: "+cartError.message);
  const {data:order,error}=await db.rpc("shopnova_place_order",{p_address_id:addrId,p_customer_note:note||null,p_coupon_code:appliedBazarikaCoupon||null,p_payment_method:method==="cod"?"cash_on_delivery":method});
  if(error)throw new Error("Order failed: "+error.message);
  if(method==="moneybag"||method==="sslcommerz"){
   const functionName=method==="moneybag"?"shopnova-moneybag-payment":"shopnova-payment";
   const {data:paymentData,error:paymentError}=await db.functions.invoke(functionName,{body:{order_id:order.order_id}});
   if(paymentError||!paymentData?.payment_url){
    // Keep the customer cart intact when hosted payment initiation fails.
    // The order remains pending; payment can be retried from My Orders.
    appliedBazarikaCoupon='';
    const orderNo=order.order_number||String(order.order_id||"").slice(0,8);
    modal('<div class="notice danger"><h2>Order created — payment pending</h2><p>Your order <b>'+escapeHTML(orderNo)+'</b> was saved, but the online payment page could not be opened.</p><p>'+escapeHTML(paymentData?.error||paymentError?.message||"Please try again from My Orders.")+'</p><p>Your order is still unpaid. Do not place the same order again.</p></div><button class="primary" data-action="customer-orders">Open My Orders</button>');
    return;
   }
   cart=[];saveCart();appliedBazarikaCoupon='';
   window.location.assign(paymentData.payment_url);return;
  }
  cart=[];saveCart();appliedBazarikaCoupon='';
  const orderNo=order.order_number||String(order.order_id||"").slice(0,8);
  modal('<div class="notice success"><h2>Order placed successfully!</h2><p>Thank you for shopping with A.R.T BAZAR.</p><p>Order number: <b>'+escapeHTML(orderNo)+'</b></p><p>Payment: Cash on Delivery</p><hr><p>Subtotal: '+money(order.subtotal||0)+'</p><p>Discount: −'+money(order.discount_amount||0)+'</p><p>Delivery fee: '+money(order.delivery_fee||0)+'</p><h3>Total to pay: '+money(order.total_amount||0)+'</h3><p class="muted">Your order is pending confirmation. You can follow order status and courier tracking from My Orders.</p></div><div class="row" style="gap:10px;flex-wrap:wrap"><button class="primary" data-action="customer-orders">View my orders</button><button class="navbtn" data-action="close-modal">Continue shopping</button></div>');
 }catch(e){const message=String(e?.message||"");if(/verify your email address/i.test(message)){modal('<div class="notice danger"><h2>Email verification required</h2><p>Please verify your email address from your inbox, then sign in again before placing an order.</p><p class="muted">Your cart has been kept safe. No order was created.</p></div><button class="primary" data-action="close-modal">Close</button>');}else alert(message||"Order could not be placed.");if(button){button.disabled=false;button.textContent="Place order"}}
}
async function reviewBazarikaDeletion(id,status){
 const note=document.getElementById('deletionNote-'+id)?.value.trim()||'';
 if(status==='rejected'&&note.length<3){alert('Please provide a clear reason (at least 3 characters).');return}
 if(!confirm(status==='rejected'?'Reject this account deletion request?':'Move this request to review?'))return;
 const {error}=await db.from('bazarika_account_deletion_requests').update({status,admin_note:note||null,...(status==="paid"?{payout_reference}:{})}).eq('id',id);
 if(error){alert('Could not update deletion request: '+error.message);return}
 toast('Deletion request updated');await adminTab('deletions');
}

let bazarikaStaffAccess=null;
async function refreshStaffPortalVisibility(){
 const btn=document.getElementById("staffPortalNavBtn");
 if(!btn)return;
 btn.style.display="none";
 bazarikaStaffAccess=null;
 if(!db||!user)return;
 try{
  const {data,error}=await db.rpc("bazarika_my_staff_access");
  if(error)throw error;
  bazarikaStaffAccess=data||null;
  if(data?.is_owner||data?.role)btn.style.display="inline-flex";
 }catch(error){console.warn("Private staff access check:",error.message)}
}
function closeStaffPortal(){document.getElementById("staffPortalPanel")?.classList.add("hidden")}
async function openStaffPortal(){
 if(!db||!user){openAuth();return}
 const panel=document.getElementById("staffPortalPanel"),host=document.getElementById("staffPortalContent");
 panel.classList.remove("hidden");panel.scrollIntoView({behavior:"smooth"});
 host.innerHTML='<div class="notice">Verifying your private staff access…</div>';
 const {data,error}=await db.rpc("bazarika_my_staff_access");
 if(error||(!data?.is_owner&&!data?.role)){
  panel.classList.add("hidden");toast("Access denied");return;
 }
 bazarikaStaffAccess=data;
 if(data.is_owner){
  document.getElementById("staffPortalTitle").textContent="Owner Control Centre";
  await renderOwnerStaffControl(host);
 }else{
  document.getElementById("staffPortalTitle").textContent="Private Staff Workspace";
  host.innerHTML='<div class="notice"><strong>Your assigned position:</strong> '+escapeHTML(String(data.role||"Staff"))+'</div><h3>Your permissions</h3><ul>'+((data.permissions||[]).map(p=>'<li>'+escapeHTML(p)+'</li>').join("")||"<li>No permissions assigned</li>")+'</ul><p class="muted">Only tasks allowed by your role are available. Owner settings and staff management are private to the owner.</p>';
  await renderStaffCriticalRequests(host);
  if(data.role==="operations_manager"||data.role==="marketplace_admin")await renderOperationsStaffWorkspace(host);
  if(data.role==="customer_support"||data.role==="support_staff"||data.role==="marketplace_admin")await renderSupportStaffWorkspace(host);
  if(data.role==="finance_manager")await renderFinanceStaffWorkspace(host);
  if(data.role==="product_moderator"||data.role==="moderator"||data.role==="marketplace_admin")await renderProductModeratorWorkspace(host);
  if(data.role==="seller_manager"||data.role==="marketplace_admin")await renderSellerManagerWorkspace(host);
 }
}
async function renderProductModeratorWorkspace(host){
 if(!document.getElementById("staffProductReviewQueue"))host.insertAdjacentHTML("beforeend",'<section class="staff-workspace"><h3>Product Moderator · Review Queue</h3><p class="muted">Only pending customer reviews are shown. Customer contact information is hidden. MFA verification is required.</p><div id="staffProductReviewQueue"><div class="notice">Loading review queue…</div></div><button class="navbtn" type="button" data-action="refresh-staff-reviews">Refresh queue</button></section>');
 const target=document.getElementById("staffProductReviewQueue");
 const {data,error}=await db.rpc("bazarika_staff_product_review_queue");
 if(error){target.innerHTML='<div class="notice danger">Review queue unavailable. Complete MFA verification and try again.</div>';return}
 const rows=Array.isArray(data)?data:[];
 target.innerHTML=rows.length?rows.map(r=>'<article class="card" style="margin:12px 0;padding:14px"><b>Review · '+escapeHTML(String(r.id).slice(0,8))+'</b><div class="muted">Rating: '+Number(r.rating)+'/5 · '+escapeHTML(new Date(r.created_at).toLocaleString())+'</div><p>'+escapeHTML(r.review_text)+'</p><button class="navbtn" type="button" data-action="moderate-staff-product-review" data-id="'+escapeHTML(r.id)+'" data-status="published">Publish</button> <button class="navbtn" type="button" data-action="moderate-staff-product-review" data-id="'+escapeHTML(r.id)+'" data-status="rejected">Reject</button></article>').join(''):'<p class="muted">No pending product reviews.</p>';
}
async function moderateStaffProductReview(id,status){
 if(!confirm("Are you sure you want to "+status+" this review?"))return;
 const {error}=await db.rpc("bazarika_staff_moderate_product_review",{p_review_id:id,p_status:status});
 if(error){alert("Moderation blocked: "+error.message);return}
 toast("Review "+status);await renderProductModeratorWorkspace(document.getElementById("staffPortalContent"));
}
async function renderSellerManagerWorkspace(host){
 if(!document.getElementById("staffSellerDirectory"))host.insertAdjacentHTML("beforeend",'<section class="staff-workspace"><h3>Seller Manager · Seller Directory</h3><p class="muted">Limited seller directory with store and verification status only. Identity document paths, NID details and private contact information are never displayed. This role cannot approve KYC or activate sellers.</p><div id="staffSellerDirectory"><div class="notice">Loading seller directory…</div></div><button class="navbtn" type="button" data-action="refresh-staff-sellers">Refresh directory</button></section>');
 const target=document.getElementById("staffSellerDirectory");
 const {data,error}=await db.rpc("bazarika_staff_seller_directory");
 if(error){target.innerHTML='<div class="notice danger">Seller directory unavailable. Complete MFA verification and try again.</div>';return}
 const rows=Array.isArray(data)?data:[];
 target.innerHTML=rows.length?'<div class="table-wrap"><table><thead><tr><th>Store</th><th>Seller ref</th><th>Seller status</th><th>KYC status</th><th>Joined</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+escapeHTML(x.store_name)+'</td><td>'+escapeHTML(String(x.user_id).slice(0,8))+'</td><td>'+escapeHTML(x.seller_status)+'</td><td>'+escapeHTML(x.kyc_status||"not submitted")+'</td><td>'+escapeHTML(new Date(x.created_at).toLocaleDateString())+'</td></tr>').join('')+'</tbody></table></div>':'<p class="muted">No seller applications found.</p>';
}
async function renderSupportStaffWorkspace(host){
 if(!document.getElementById("staffSupportTickets"))host.insertAdjacentHTML("beforeend",'<section class="staff-workspace"><h3>Customer Support · Recent Tickets</h3><p class="muted">Ticket details are limited to support work. Customer account contact details are not displayed. MFA verification is required.</p><div id="staffSupportTickets"><div class="notice">Loading tickets…</div></div><button class="navbtn" type="button" data-action="refresh-staff-support">Refresh tickets</button></section>');
 const target=document.getElementById("staffSupportTickets");
 const {data,error}=await db.rpc("bazarika_staff_support_tickets");
 if(error){target.innerHTML='<div class="notice danger">Tickets unavailable. Complete MFA verification and try again.</div>';return}
 const rows=Array.isArray(data)?data:[];
 target.innerHTML=rows.length?rows.map(t=>'<article class="card" style="margin:12px 0;padding:14px"><b>'+escapeHTML(t.subject)+'</b><div class="muted">'+escapeHTML(t.category)+' · '+escapeHTML(t.status)+' · '+escapeHTML(new Date(t.created_at).toLocaleString())+'</div><p>'+escapeHTML(t.message)+'</p>'+(t.admin_reply?'<div class="notice">Previous reply: '+escapeHTML(t.admin_reply)+'</div>':'')+'<label>Reply<textarea id="staffSupportReply_'+safeJsArg(t.id)+'" maxlength="3000" rows="3" placeholder="Write a helpful response…"></textarea></label><label>Ticket status<select id="staffSupportStatus_'+safeJsArg(t.id)+'">'+['in_progress','answered','closed','open'].map(v=>'<option value="'+v+'" '+(t.status===v?'selected':'')+'>'+v+'</option>').join('')+'</select></label><button class="navbtn" type="button" data-action="submit-staff-support-reply" data-ticket-id="'+escapeHTML(t.id)+'"Send reply</button></article>').join(''):'<p class="muted">No support tickets found.</p>';
}
async function submitStaffSupportReply(ticketId){
 const reply=document.getElementById("staffSupportReply_"+ticketId),status=document.getElementById("staffSupportStatus_"+ticketId);
 if(!reply||!status||reply.value.trim().length<2){alert("Please write a reply (at least 2 characters).");return}
 const {error}=await db.rpc("bazarika_staff_reply_support_ticket",{p_ticket_id:ticketId,p_reply:reply.value.trim(),p_status:status.value});
 if(error){alert("Reply blocked: "+error.message);return}
 toast("Support reply saved");await renderSupportStaffWorkspace(document.getElementById("staffPortalContent"));
}
async function renderFinanceStaffWorkspace(host){
 if(!document.getElementById("staffFinancePayouts"))host.insertAdjacentHTML("beforeend",'<section class="staff-workspace"><h3>Finance · Payout Overview</h3><p class="muted">Read-only payout queue. Payout account numbers, bank/mobile wallet credentials and owner controls are intentionally hidden. No money is transferred from this workspace.</p><div id="staffFinancePayouts"><div class="notice">Loading payout records…</div></div><button class="navbtn" type="button" data-action="refresh-staff-finance">Refresh payout queue</button></section>');
 const target=document.getElementById("staffFinancePayouts");
 const {data,error}=await db.rpc("bazarika_staff_finance_payouts");
 if(error){target.innerHTML='<div class="notice danger">Finance records unavailable. Complete MFA verification and try again.</div>';return}
 const rows=Array.isArray(data)?data:[];
 target.innerHTML=rows.length?'<div class="table-wrap"><table><thead><tr><th>Request</th><th>Seller ID</th><th>Amount</th><th>Method</th><th>Status</th><th>Created</th></tr></thead><tbody>'+rows.map(p=>'<tr><td>'+escapeHTML(String(p.id).slice(0,8))+'</td><td>'+escapeHTML(String(p.seller_id).slice(0,8))+'</td><td>৳'+Number(p.amount||0).toLocaleString("en-BD")+'</td><td>'+escapeHTML(p.payout_method)+'</td><td>'+escapeHTML(p.status)+'</td><td>'+escapeHTML(new Date(p.created_at).toLocaleString())+'</td></tr>').join('')+'</tbody></table></div>':'<p class="muted">No payout requests found.</p>';
}
async function renderOperationsStaffWorkspace(host){
 const prior=document.getElementById("staffOperationsOrders");
 if(!prior)host.insertAdjacentHTML("beforeend",'<section class="staff-workspace"><h3>Operations · Recent Orders</h3><p class="muted">Limited order information only. Customer contact details, payment credentials and owner controls are not shown.</p><div id="staffOperationsOrders"><div class="notice">Loading orders…</div></div><button class="navbtn" type="button" data-action="refresh-staff-operations">Refresh orders</button></section>');
 const target=document.getElementById("staffOperationsOrders");
 if(!target)return;
 target.innerHTML='<div class="notice">Loading orders…</div>';
 const {data,error}=await db.rpc("bazarika_staff_operations_orders");
 if(error){target.innerHTML='<div class="notice danger">Orders are unavailable. Complete MFA verification and try again.</div>';return}
 const rows=Array.isArray(data)?data:[];
 target.innerHTML=rows.length?'<div class="table-wrap"><table><thead><tr><th>Order</th><th>Status</th><th>Payment</th><th>Total</th><th>Items</th><th>Placed</th><th>Update</th></tr></thead><tbody>'+rows.map(o=>{
  const next={pending:["confirmed","cancelled"],confirmed:["processing","cancelled"],processing:["shipped","cancelled"],shipped:[]}[o.status]||[];
  return '<tr><td>'+escapeHTML(o.order_number||String(o.id).slice(0,8))+'</td><td>'+escapeHTML(o.status)+'</td><td>'+escapeHTML(o.payment_status)+'</td><td>৳'+Number(o.total_amount||0).toLocaleString("en-BD")+'</td><td>'+Number(o.item_count||0)+'</td><td>'+escapeHTML(new Date(o.created_at).toLocaleString())+'</td><td>'+(next.length?'<select id="staffOrderNext_'+safeJsArg(o.id)+'">'+next.map(v=>'<option value="'+v+'">'+v+'</option>').join("")+'</select><button class="navbtn" type="button" data-action="update-staff-order-status" data-order-id="'+escapeHTML(o.id)+'"Save</button>':(o.status==="shipped"?"Delivery proof review required":"—"))+'</td></tr>';
 }).join("")+'</tbody></table></div>':'<p class="muted">No recent orders.</p>';
}
async function updateStaffOrderStatus(orderId){
 const select=document.getElementById("staffOrderNext_"+orderId);
 if(!select)return;
 if(!confirm("Update this order status to "+select.value+"?"))return;
 const {error}=await db.rpc("shopnova_admin_update_order_status",{p_order_id:orderId,p_new_status:select.value});
 if(error){alert("Order update blocked: "+error.message);return}
 toast("Order status updated");
 await renderOperationsStaffWorkspace(document.getElementById("staffPortalContent"));
}
async function renderStaffCriticalRequests(host){
 const old=document.getElementById("staffCriticalRequestPanel");if(old)old.remove();
 const section=document.createElement("section");section.id="staffCriticalRequestPanel";section.className="staff-workspace";
 section.innerHTML='<h3>Owner approval requests</h3><p class="muted">Use this secure escalation channel for refunds, payouts, KYC decisions, account restrictions, platform settings or account deletion. Submitting a request does not grant permission to perform the action.</p>'+
 '<label>Request type<select id="staffCriticalAction"><option value="refund_review">Refund review</option><option value="payout_release">Payout release review</option><option value="seller_kyc_review">Seller KYC review</option><option value="customer_identity_review">Customer identity review</option><option value="account_restriction">Account restriction</option><option value="platform_setting_change">Platform setting change</option><option value="account_deletion_review">Account deletion review</option></select></label>'+
 '<label>Target account ID (optional)<input id="staffCriticalTargetUser" maxlength="36" placeholder="User UUID"></label><label>Related record ID (optional)<input id="staffCriticalTargetRecord" maxlength="36" placeholder="Order / request UUID"></label>'+
 '<label>Reason<textarea id="staffCriticalReason" maxlength="1000" rows="3" placeholder="Explain why Owner review is needed (10–1000 characters)"></textarea></label><button class="primary" type="button" data-action="submit-staff-critical-request">Send to Owner</button>'+
 '<h4 style="margin-top:18px">My requests</h4><div id="staffCriticalRequestList" class="muted">Loading…</div>';
 host.appendChild(section);
 const {data,error}=await db.rpc("bazarika_my_critical_requests");
 const list=document.getElementById("staffCriticalRequestList");if(!list)return;
 if(error){list.innerHTML='<div class="notice danger">Your request history is unavailable.</div>';return}
 const labels={refund_review:"Refund review",payout_release:"Payout release",seller_kyc_review:"Seller KYC",customer_identity_review:"Customer identity",account_restriction:"Account restriction",platform_setting_change:"Platform setting",account_deletion_review:"Account deletion"};
 list.innerHTML=(data||[]).length?(data||[]).map(x=>'<article class="panel" style="margin:8px 0;padding:12px"><b>'+escapeHTML(labels[x.action_key]||x.action_key)+'</b> · '+escapeHTML(x.status)+'<div class="muted">'+escapeHTML(x.reason)+' · '+escapeHTML(new Date(x.created_at).toLocaleString())+'</div>'+(x.reviewer_note?'<div class="muted">Owner note: '+escapeHTML(x.reviewer_note)+'</div>':'')+'</article>').join(""):'<p class="muted">No approval requests submitted.</p>';
}
async function submitStaffCriticalRequest(){
 const action=document.getElementById("staffCriticalAction")?.value;
 const targetUser=document.getElementById("staffCriticalTargetUser")?.value.trim()||null;
 const targetRecord=document.getElementById("staffCriticalTargetRecord")?.value.trim()||null;
 const reason=document.getElementById("staffCriticalReason")?.value.trim();
 if(targetUser&&!/^[0-9a-f-]{36}$/i.test(targetUser)){alert("Target account ID must be a valid UUID.");return}
 if(targetRecord&&!/^[0-9a-f-]{36}$/i.test(targetRecord)){alert("Related record ID must be a valid UUID.");return}
 if(!reason||reason.length<10){alert("Please provide a reason of at least 10 characters.");return}
 const {data,error}=await db.rpc("bazarika_staff_submit_critical_request",{p_action_key:action,p_target_user_id:targetUser,p_target_record_id:targetRecord,p_reason:reason});
 if(error){alert("Request could not be sent: "+error.message);return}
 toast("Sent securely to Owner for review");await renderStaffCriticalRequests(document.getElementById("staffPortalContent"));
}
async function renderOwnerCriticalRequests(host){
 const old=document.getElementById("ownerCriticalRequestPanel");if(old)old.remove();
 const section=document.createElement("section");section.id="ownerCriticalRequestPanel";section.className="staff-workspace";
 section.innerHTML='<h3>Critical action approval queue</h3><p class="muted">Only Owner can accept or decline requests. Acceptance records approval for Owner follow-up; it does not automatically execute a refund, payout, identity decision, restriction or deletion. Use the corresponding Owner-only workflow to perform the action separately.</p><div id="ownerCriticalRequestList" class="notice">Loading approval requests…</div>';
 host.appendChild(section);
 const {data,error}=await db.rpc("bazarika_owner_critical_requests");
 const list=document.getElementById("ownerCriticalRequestList");if(!list)return;
 if(error){list.innerHTML='<div class="notice danger">Approval queue unavailable. Owner access and MFA verification may be required.</div>';return}
 const labels={refund_review:"Refund review",payout_release:"Payout release",seller_kyc_review:"Seller KYC",customer_identity_review:"Customer identity",account_restriction:"Account restriction",platform_setting_change:"Platform setting",account_deletion_review:"Account deletion"};
 list.innerHTML=(data||[]).length?(data||[]).map(x=>'<article class="panel" style="margin:10px 0;padding:14px"><b>'+escapeHTML(labels[x.action_key]||x.action_key)+'</b> · <strong>'+escapeHTML(x.status)+'</strong><div class="muted">Requested by '+escapeHTML(x.requester_email)+' · '+escapeHTML(new Date(x.created_at).toLocaleString())+'</div><div class="muted">Target: '+escapeHTML(x.target_email||x.target_user_id||"Not specified")+' · Record: '+escapeHTML(x.target_record_id||"Not specified")+'</div><p>'+escapeHTML(x.reason)+'</p>'+(x.reviewer_note?'<p class="muted">Owner note: '+escapeHTML(x.reviewer_note)+'</p>':'')+(x.status==="pending"?'<button class="primary" type="button" data-action="review-critical-request" data-id="'+x.id+'" data-status="accepted">Accept for Owner follow-up</button> <button class="navbtn" type="button" data-action="review-critical-request" data-id="'+x.id+'" data-status="declined">Decline</button>':'')+'</article>').join(""):'<p class="muted">No critical action requests yet.</p>';
}
async function reviewBazarikaCriticalRequest(id,decision){
 if(!confirm(decision==="accepted"?"Accept this request for separate Owner action?":"Decline this request?"))return;
 const note=prompt("Optional review note (maximum 1000 characters):")||null;
 const {data,error}=await db.rpc("bazarika_owner_review_critical_request",{p_request_id:id,p_decision:decision,p_note:note});
 if(error||!data?.success){alert("Request review failed: "+(error?.message||"Please refresh and try again."));return}
 toast(decision==="accepted"?"Request accepted for Owner follow-up":"Request declined");
 await renderOwnerCriticalRequests(document.getElementById("staffPortalContent"));
}
async function renderOwnerStaffControl(host){
 const roles=[
  ["marketplace_admin","Marketplace Admin"],["moderator","Moderator"],["support_staff","Support Staff"],
  ["operations_manager","Operations Manager"],["finance_manager","Finance Manager"],
  ["customer_support","Customer Support"],["product_moderator","Product Moderator"],["seller_manager","Seller Manager"]
 ];
 const {data,error}=await db.rpc("bazarika_owner_list_staff");
 if(error){host.innerHTML='<div class="notice danger">Staff list could not be loaded.</div>';return}
 host.innerHTML='<div class="notice"><strong>Owner-only area.</strong> This control centre is not shown to buyers, sellers, or public visitors. Staff members cannot open owner controls or assign roles.</div>'+
 '<h3>Assign a staff role</h3><p class="muted">Find an already registered team member by email, then assign only the required role. Marketing Manager and Analyst roles remain unavailable until their separate workspaces and permission checks are implemented. Never share your owner password or OTP.</p>'+
 '<label>Registered team member email<input id="bazarikaStaffEmail" type="email" autocomplete="off" placeholder="member@example.com"></label><button class="navbtn" type="button" data-action="search-staff-account">Find account</button><input id="bazarikaStaffUserId" type="hidden"><div id="bazarikaStaffLookupResult" class="muted" aria-live="polite">Search an existing Bazarika account by its registered email.</div>'+
 '<label>Position<select id="bazarikaStaffRole">'+roles.map(r=>'<option value="'+r[0]+'">'+r[1]+'</option>').join("")+'</select></label>'+
 '<label>Reason (optional)<input id="bazarikaStaffReason" maxlength="500" placeholder="Why this access is needed"></label>'+
 '<button class="primary" id="bazarikaAssignStaffBtn" data-action="assign-staff">Assign role</button>'+
 '<h3 style="margin-top:24px">Team access list</h3>'+
 (data?.length?'<div class="table-wrap"><table><thead><tr><th>Member</th><th>Position</th><th>Status</th><th>Action</th></tr></thead><tbody>'+data.map(x=>'<tr><td>'+escapeHTML(x.full_name||x.email||x.user_id)+'</td><td>'+escapeHTML(x.role_key)+'</td><td>'+(x.is_active?'Active':'Revoked')+'</td><td>'+(x.is_active?''<button class="navbtn" data-action="revoke-staff" data-user-id="'+escapeHTML(x.user_id)+'">Remove access</button>'':'—')+'</td></tr>').join("")+'</tbody></table></div>':'<p class="muted">No staff members have been assigned yet.</p>')+
 '<p class="muted">Owner identity and full administrative authority remain separate from every staff position.</p>';
 await renderOwnerCriticalRequests(host);
}
async function searchBazarikaStaffAccount(){
 const email=document.getElementById("bazarikaStaffEmail")?.value.trim();
 const result=document.getElementById("bazarikaStaffLookupResult");
 const hidden=document.getElementById("bazarikaStaffUserId");
 if(hidden)hidden.value="";
 if(!email){if(result)result.textContent="Enter the member's registered email address.";return}
 if(result)result.textContent="Searching registered accounts…";
 const {data,error}=await db.rpc("bazarika_owner_find_staff_account",{p_email:email});
 if(error||!data?.found){if(result)result.textContent=error?"Account lookup failed. Please try again.":"No matching registered account was found.";return}
 if(hidden)hidden.value=data.user_id;
 if(result)result.textContent="Verified account: "+(data.full_name||"A.R.T BAZAR member")+" · "+data.email+". You can now assign a limited role.";
}
async function assignBazarikaStaff(){
 const id=document.getElementById("bazarikaStaffUserId")?.value.trim();
 const role=document.getElementById("bazarikaStaffRole")?.value;
 const reason=document.getElementById("bazarikaStaffReason")?.value.trim()||null;
 if(!id){alert("Search and verify an existing member by email first.");return}
 if(!confirm("Assign the selected limited staff role to this account?"))return;
 const {data,error}=await db.rpc("bazarika_owner_assign_staff",{p_user_id:id,p_role_key:role,p_reason:reason});
 if(error||!data?.success){alert("Staff role could not be assigned: "+(error?.message||"Please verify the account UUID."));return}
 toast("Staff role assigned");await renderOwnerStaffControl(document.getElementById("staffPortalContent"));
}
async function revokeBazarikaStaff(id){
 if(!confirm("Immediately revoke this member's Bazarika staff role?"))return;
 const {data,error}=await db.rpc("bazarika_owner_revoke_staff",{p_user_id:id,p_reason:"Revoked by owner"});
 if(error||!data?.success){alert("Access could not be revoked: "+(error?.message||data?.message||"Unknown error"));return}
 toast("Staff access revoked");await renderOwnerStaffControl(document.getElementById("staffPortalContent"));
}

let bazarikaOwnerMfaFactorId=null;
let bazarikaOwnerMfaChallengeId=null;
async function openBazarikaOwnerMfa(){
 if(!db||!user){openAuth();return}
 const {data,error}=await db.auth.mfa.listFactors();
 if(error){modal('<h2>Owner security</h2><div class="notice danger">MFA settings could not be loaded. Please try again.</div>');return}
 const factors=[...(data?.totp||[])];
 const verified=factors.filter(x=>x.status==='verified');
 const rows=factors.length?factors.map((x,i)=>'<div class="notice">'+escapeHTML(x.friendly_name||('Authenticator '+(i+1)))+' · '+escapeHTML(x.status)+'</div>').join(''):'<div class="notice danger">No authenticator is enrolled. Critical Owner actions remain locked until MFA setup is complete.</div>';
 modal('<h2>Owner two-step security</h2><p class="muted">Use an authenticator app such as Google Authenticator, Microsoft Authenticator or 1Password. Keep the setup secret private.</p><div class="notice">'+(verified.length?'Verified authenticator active.':'MFA is not yet active.')+'</div>'+rows+(verified.length?'':'<button class="primary" id="ownerMfaStartBtn" data-action="start-owner-mfa">Set up authenticator</button>')+'<div class="muted" id="ownerMfaMsg" role="status" aria-live="polite"></div>');
}
async function startBazarikaOwnerMfaEnrollment(){
 const msg=document.getElementById('ownerMfaMsg');const btn=document.getElementById('ownerMfaStartBtn');
 if(!db||!user||!msg)return;
 if(btn)btn.disabled=true;msg.textContent='Preparing secure authenticator setup…';
 try{
  const {data,error}=await db.auth.mfa.enroll({factorType:'totp',friendlyName:'A.R.T BAZAR Owner Authenticator'});
  if(error)throw error;
  bazarikaOwnerMfaFactorId=data.id;
  const challenge=await db.auth.mfa.challenge({factorId:data.id});
  if(challenge.error)throw challenge.error;
  bazarikaOwnerMfaChallengeId=challenge.data.id;
  const qr=data.totp?.qr_code||'';
  const secret=data.totp?.secret||'';
  msg.innerHTML='<p>1. Scan this QR code with your authenticator app.</p>'+(qr?'<img decoding="async" alt="Authenticator setup QR code" style="display:block;width:220px;max-width:100%;margin:12px auto" src="'+escapeHTML(qr)+'">':'')+'<p class="muted">If you cannot scan it, enter this setup key manually:</p><p style="font-weight:700;word-break:break-all">'+escapeHTML(secret)+'</p><p class="muted">2. Enter the 6-digit code shown in the app.</p><div class="field"><label>Authenticator code</label><input id="ownerMfaCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000"></div><button class="primary" id="ownerMfaVerifyBtn" data-action="verify-owner-mfa">Verify and enable MFA</button>';
 }catch(e){msg.textContent='Authenticator setup could not start. Please try again.';if(btn)btn.disabled=false}
}
async function verifyBazarikaOwnerMfaEnrollment(){
 const msg=document.getElementById('ownerMfaMsg');const code=(document.getElementById('ownerMfaCode')?.value||'').replace(/\s/g,'');
 const btn=document.getElementById('ownerMfaVerifyBtn');
 if(!msg||!bazarikaOwnerMfaFactorId||!bazarikaOwnerMfaChallengeId)return;
 if(!/^\d{6}$/.test(code)){msg.textContent='Enter the 6-digit code from your authenticator app.';return}
 if(btn)btn.disabled=true;msg.textContent='Verifying authenticator…';
 try{
  const {error}=await db.auth.mfa.verify({factorId:bazarikaOwnerMfaFactorId,challengeId:bazarikaOwnerMfaChallengeId,code});
  if(error)throw error;
  bazarikaOwnerMfaFactorId=null;bazarikaOwnerMfaChallengeId=null;
  const {data:sessionData,error:refreshError}=await db.auth.refreshSession();
  if(refreshError)throw refreshError;
  applyBazarikaAuthAssurance(sessionData.session);
  modal('<h2>Two-step security enabled</h2><div class="notice">Your authenticator is verified. Owner critical actions can now be used after an AAL2 verification.</div><button class="primary" data-action="open-owner-mfa">View security status</button>');
 }catch(e){msg.textContent='Code verification failed. Check the current code and try again.';if(btn)btn.disabled=false}
}
function openAdmin(){document.getElementById("adminPanel").classList.remove("hidden");document.getElementById("adminPanel").scrollIntoView({behavior:"smooth"});renderAdmin()}
function closeAdmin(){document.getElementById("adminPanel").classList.add("hidden")}
async function renderAdmin(){let el=document.getElementById("adminContent");if(!db||!user){el.innerHTML='<div class="notice">Owner dashboard: sign in with the A.R.T BAZAR owner account.</div><button class="primary" data-action="open-auth">Sign in</button>';return}if(user.app_metadata?.role!=="admin"){el.innerHTML='<div class="notice danger">Access denied. This account does not have the Bazarika admin role.</div>';return}let [{count:pc},{count:oc},{data:orders}]=await Promise.all([db.from("products").select("*",{count:"exact",head:true}),db.from("orders").select("*",{count:"exact",head:true}),db.from("orders").select("*").order("created_at",{ascending:false}).limit(20)]);el.innerHTML=`<div class="adminstats"><div class="stat"><span class="muted">Products</span><b>${pc||0}</b></div><div class="stat"><span class="muted">Orders</span><b>${oc||0}</b></div><div class="stat"><span class="muted">Latest orders</span><b>${orders?.length||0}</b></div></div><div class="notice" style="margin-bottom:12px"><b>Owner security:</b> <button class="navbtn" data-action="open-owner-mfa">Manage two-step verification (MFA)</button></div><div class="tabbar"><button data-action="admin-tab" data-tab="risk">Risk Overview</button><button class="active" data-action="admin-tab" data-tab="orders">Orders</button><button data-action="admin-tab" data-tab="products">Products</button><button data-action="admin-tab" data-tab="sellers">Seller management</button><button data-action="admin-tab" data-tab="customers">Customers</button><button data-action="admin-tab" data-tab="payouts">Payout requests</button><button data-action="admin-tab" data-tab="finance">Finance & Commission</button><button data-action="admin-tab" data-tab="analytics">Business Analytics</button><button data-action="admin-tab" data-tab="returns">Return requests</button><button data-action="admin-tab" data-tab="support">Support tickets</button><button data-action="admin-tab" data-tab="reviews">Product reviews</button><button data-action="admin-tab" data-tab="reports">Product reports</button><button data-action="admin-tab" data-tab="coupons">Coupons & Discounts</button><button data-action="admin-tab" data-tab="campaignAnalytics">Campaign Performance</button><button data-action="admin-tab" data-tab="shipping">Shipping & Delivery</button><button data-action="admin-tab" data-tab="tracking">Courier Tracking</button><button data-action="admin-tab" data-tab="deliveryProofs">Delivery Proof Review</button><button data-action="admin-tab" data-tab="customerDisputes">Customer Delivery Disputes</button><button data-action="admin-tab" data-tab="staff">Staff & Roles</button><button data-action="admin-tab" data-tab="audit">Staff Audit Log</button><button data-action="admin-tab" data-tab="security">Security & Fraud</button><button data-action="admin-tab" data-tab="deletions">Account deletion requests</button></div><div id="adminTabBody"></div>`;adminTab("orders",orders||[])}
async function loadFraudInvestigationCases(){
 const host=document.getElementById('fraudInvestigationCases');if(!host||!db)return;
 host.textContent='Loading owner investigation cases…';
 const {error:syncError}=await db.rpc('bazarika_owner_sync_identity_cases');
 if(syncError){host.innerHTML='<div class="notice danger">Investigation cases unavailable. Owner authorization is required.</div>';return}
 const {data,error}=await db.rpc('bazarika_owner_list_fraud_cases',{p_limit:100});
 if(error){host.innerHTML='<div class="notice danger">Could not load investigation cases.</div>';return}
 const rows=Array.isArray(data)?data:[];
 host.innerHTML=rows.length?rows.map(c=>'<article class="panel"><div class="row"><b>'+escapeHTML(c.legal_name||c.target_email||'Account')+'</b><span class="badge">'+escapeHTML(c.status)+'</span></div><div class="muted">Case: '+escapeHTML(c.id)+' · User: '+escapeHTML(c.target_user_id)+'</div><div class="muted">Signal: '+escapeHTML(c.signal_key==='same_verified_phone'?'Shared verified phone':c.signal_key==='same_nid_fingerprint'?'Matching NID fingerprint':c.signal_key==='shared_device_profile'?'Shared device profile':c.signal_key)+' · Other matching accounts: '+Number(c.evidence?.matched_accounts||0)+(c.signal_key==='same_verified_phone'&&c.evidence?.phone_last4?' · Phone ending '+escapeHTML(c.evidence.phone_last4):'')+' · KYC: '+escapeHTML(c.kyc_status||'unknown')+'</div><div class="muted">Opened: '+(c.created_at?new Date(c.created_at).toLocaleString():'—')+' · Updated: '+(c.updated_at?new Date(c.updated_at).toLocaleString():'—')+'</div><div class="field"><label>Case status</label><select id="fraud-status-'+c.id+'"><option value="open" '+(c.status==='open'?'selected':'')+'>Open</option><option value="under_review" '+(c.status==='under_review'?'selected':'')+'>Under review</option><option value="resolved" '+(c.status==='resolved'?'selected':'')+'>Resolved</option><option value="dismissed" '+(c.status==='dismissed'?'selected':'')+'>Dismissed</option></select></div><div class="field"><label>Decision record</label><select id="fraud-decision-'+c.id+'"><option value="no_action" '+(c.decision==='no_action'?'selected':'')+'>No action</option><option value="request_reverification" '+(c.decision==='request_reverification'?'selected':'')+'>Request re-verification</option><option value="restrict_seller" '+(c.decision==='restrict_seller'?'selected':'')+'>Restrict seller (suspend account)</option></select></div><div class="field"><label>Reason (required, 10–1,000 characters)</label><textarea id="fraud-reason-'+c.id+'" maxlength="1000" rows="2" placeholder="Document evidence reviewed and explain the decision">'+escapeHTML(c.reason||'')+'</textarea></div><button class="primary" data-action="save-fraud-case" data-id="'+c.id+'">Save decision &amp; audit</button> <button class="navbtn" data-action="view-fraud-audit" data-id="'+c.id+'">View history</button><div id="fraud-audit-'+c.id+'" class="muted" style="margin-top:8px"></div></article>').join(''):'<div class="empty">No investigation cases are open from current duplicate identity signals.</div>';
}
async function saveFraudInvestigationCase(caseId){
 const status=document.getElementById('fraud-status-'+caseId)?.value;
 const decision=document.getElementById('fraud-decision-'+caseId)?.value;
 const reason=document.getElementById('fraud-reason-'+caseId)?.value||'';
 if(reason.trim().length<10){alert('Please enter a reason of at least 10 characters.');return}
 const {error}=await db.rpc('bazarika_owner_update_fraud_case',{p_case_id:caseId,p_status:status,p_decision:decision,p_reason:reason});
 if(error){alert('Could not save decision. Owner access is required.');return}
 alert('Decision saved and audit event recorded.');
 await loadFraudInvestigationCases();
}
async function viewFraudCaseAudit(caseId){
 const host=document.getElementById('fraud-audit-'+caseId);if(!host)return;
 const {data,error}=await db.rpc('bazarika_owner_fraud_case_audit',{p_case_id:caseId});
 if(error){host.textContent='Audit history unavailable.';return}
 const rows=Array.isArray(data)?data:[];
 host.innerHTML=rows.length?'<b>Decision history</b>'+rows.map(a=>'<div class="notice">'+escapeHTML(a.action)+' · '+(a.created_at?new Date(a.created_at).toLocaleString():'')+'<br>Actor: '+escapeHTML(a.actor_user_id)+'<br>Reason: '+escapeHTML(a.reason)+'<br>State: '+escapeHTML(JSON.stringify(a.after_state||{}))+'</div>').join(''):'No audit events recorded yet.';
}
async function renderOwnerStaffManagement(){
 const body=document.getElementById('adminTabBody');
 body.innerHTML='<h3>Staff & Role Management</h3><p class="muted">Search an existing registered account by email, assign one least-privilege role, or revoke access. Staff cannot approve payouts, identity checks or other Owner-only critical actions. Every assignment and revocation is audited. Verified MFA/AAL2 is required by the server.</p><div class="panel"><label for="staffLookupEmail">Registered staff email</label><input id="staffLookupEmail" type="email" maxlength="320" placeholder="staff@example.com"><label for="staffAssignReason">Reason for access</label><input id="staffAssignReason" maxlength="500" placeholder="Why this person needs staff access"><button class="primary" data-action="lookup-owner-staff">Find account</button><div id="staffLookupResult" aria-live="polite"></div></div><h4>Current staff access</h4><button class="navbtn" data-action="render-owner-staff">Refresh staff list</button><div id="ownerStaffList">Loading staff…</div>';
 const host=document.getElementById('ownerStaffList');
 const {data,error}=await db.rpc('bazarika_owner_list_staff');
 if(!host)return;
 if(error){host.innerHTML='<div class="notice danger">Staff list blocked. Complete Owner MFA/AAL2 and try again.</div>';return}
 const rows=Array.isArray(data)?data:[];
 host.innerHTML=rows.length?rows.map(s=>'<div class="panel"><b>'+escapeHTML(s.full_name||s.email||'Staff account')+'</b><div class="muted">'+escapeHTML(s.email||'')+' · '+escapeHTML(s.role_key||'')+' · '+(s.is_active?'Active':'Inactive')+'</div><div class="muted">Assigned: '+(s.assigned_at?new Date(s.assigned_at).toLocaleString():'—')+'</div>'+(s.is_active?''<button class="navbtn" data-action="revoke-owner-staff" data-user-id="'+safeJsArg(s.user_id)+'">Revoke access</button>'':'')+'</div>').join(''):'<div class="empty">No staff members assigned yet.</div>';
}
async function lookupOwnerStaffAccount(){
 const email=(document.getElementById('staffLookupEmail')?.value||'').trim();
 const host=document.getElementById('staffLookupResult');
 if(!host)return;
 if(!email){host.textContent='Enter the registered email first.';return}
 host.textContent='Searching registered account…';
 const {data,error}=await db.rpc('bazarika_owner_find_staff_account',{p_email:email});
 if(error){host.innerHTML='<div class="notice danger">Account lookup blocked. Owner MFA/AAL2 is required.</div>';return}
 if(!data||!data.found){host.innerHTML='<div class="notice">No account found. The person must register an A.R.T BAZAR account before staff access can be assigned.</div>';return}
 const roles=[['customer_support','Customer Support'],['finance_manager','Finance Manager'],['marketplace_admin','Marketplace Admin'],['moderator','Moderator'],['operations_manager','Operations Manager'],['product_moderator','Product Moderator'],['seller_manager','Seller Manager'],['support_staff','Support Staff']];
 host.innerHTML='<div class="notice">Found: <b>'+escapeHTML(data.full_name||data.email)+'</b> · '+escapeHTML(data.email)+'</div><label for="staffRoleChoice">Assign role</label><select id="staffRoleChoice">'+roles.map(r=>'<option value="'+r[0]+'">'+r[1]+'</option>').join('')+'</select>'<button class="primary" data-action="assign-owner-staff" data-user-id="'+safeJsArg(data.user_id)+'">Assign role</button>'';
}
async function assignOwnerStaffRole(userId){
 const role=document.getElementById('staffRoleChoice')?.value;
 const reason=(document.getElementById('staffAssignReason')?.value||'').trim();
 if(!role||reason.length<5){alert('Select a role and provide a reason of at least 5 characters.');return}
 if(!confirm('Assign '+role.replaceAll('_',' ')+' to this account?'))return;
 const {error}=await db.rpc('bazarika_owner_assign_staff',{p_user_id:userId,p_role_key:role,p_reason:reason});
 if(error){alert('Staff assignment blocked: '+error.message);return}
 toast('Staff role assigned and audited.');
 await renderOwnerStaffManagement();
}
async function revokeOwnerStaffAccess(userId){
 const reason=prompt('Reason for revoking staff access:');
 if(!reason||reason.trim().length<5)return;
 if(!confirm('Revoke this staff account access immediately?'))return;
 const {error}=await db.rpc('bazarika_owner_revoke_staff',{p_user_id:userId,p_reason:reason.trim()});
 if(error){alert('Staff revocation blocked: '+error.message);return}
 toast('Staff access revoked.');
 await renderOwnerStaffManagement();
}
async function loadOwnerMarketplaceAnalytics(){
 const host=document.getElementById('artAnalyticsReport');if(!host||!db)return;
 const from=document.getElementById('artAnalyticsFrom')?.value,to=document.getElementById('artAnalyticsTo')?.value;
 const datePattern=/^\d{4}-\d{2}-\d{2}$/;
 const fromMs=Date.parse(from+'T00:00:00Z'),toMs=Date.parse(to+'T00:00:00Z');
 if(!datePattern.test(from||'')||!datePattern.test(to||'')||!Number.isFinite(fromMs)||!Number.isFinite(toMs)||new Date(fromMs).toISOString().slice(0,10)!==from||new Date(toMs).toISOString().slice(0,10)!==to||fromMs>toMs){host.innerHTML='<div class="notice danger">Choose valid start and end dates.</div>';return}
 if(toMs-fromMs>366*86400000){host.innerHTML='<div class="notice danger">For performance, select a period of 12 months or less.</div>';return}
 const requestId=++ownerMarketplaceAnalyticsRequest;
 host.innerHTML='<div class="notice">Loading ledger-based analytics…</div>';
 const {data,error}=await db.rpc('bazarika_owner_marketplace_analytics',{p_from:from,p_to:to});
 if(!host.isConnected||requestId!==ownerMarketplaceAnalyticsRequest)return;
 if(error){host.innerHTML='<div class="notice danger">Analytics unavailable. Owner MFA/AAL2 may be required. '+escapeHTML(error.message||'')+'</div>';return}
 const r=data||{},p=r.period||{},pay=r.payouts||{},cat=r.catalog||{},sellers=Array.isArray(r.top_sellers)?r.top_sellers:[],products=Array.isArray(r.top_products)?r.top_products:[],trend=Array.isArray(r.monthly_trend)?r.monthly_trend:[];
 const stat=(label,value)=>'<div class="stat"><span class="muted">'+label+'</span><b>'+value+'</b></div>';
 const table=(headers,rows)=>'<div class="tablewrap"><table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
 const sellerRows=sellers.map(x=>'<tr><td>'+escapeHTML(x.store_name||String(x.seller_id||'').slice(0,8))+'</td><td>'+Number(x.orders||0)+'</td><td>'+money(x.gross_sales)+'</td><td>'+money(x.refunds)+'</td><td>'+money(x.commission)+'</td><td>'+money(x.seller_net)+'</td></tr>').join('')||'<tr><td colspan="6">No seller sales in this period.</td></tr>';
 const productRows=products.map(x=>'<tr><td>'+escapeHTML(x.name||'Product')+'</td><td>'+Number(x.units_sold||0)+'</td><td>'+Number(x.orders||0)+'</td><td>'+money(x.gross_sales)+'</td><td>'+money(x.refunds)+'</td><td>'+money(x.seller_net)+'</td></tr>').join('')||'<tr><td colspan="6">No product sales in this period.</td></tr>';
 const trendRows=trend.map(x=>'<tr><td>'+escapeHTML(x.month_key)+'</td><td>'+money(x.gross_sales)+'</td><td>'+money(x.refunds)+'</td><td>'+money(Number(x.gross_sales||0)-Number(x.refunds||0))+'</td></tr>').join('')||'<tr><td colspan="4">No ledger activity in this period.</td></tr>';
 host.innerHTML='<div class="adminstats">'+
  stat('Gross sales',money(p.gross_sales))+stat('Refunds',money(p.refunds))+stat('Net sales after refunds',money(p.net_sales_after_refunds))+
  stat('Net platform commission',money(p.platform_commission_net))+stat('Platform-owned product net',money(p.platform_owned_product_net))+stat('Platform net revenue before operating costs',money(p.platform_net_revenue_before_operating_costs))+
  stat('Seller net earned',money(p.seller_net_earned))+stat('Orders',Number(p.orders||0))+stat('Promotion expense',money(p.promotion_expense))+
  stat('Pending payout requests',money(pay.pending))+stat('Approved payout requests',money(pay.approved))+stat('Unpaid seller liability (lifetime)',money(pay.unpaid_seller_liability))+
  stat('Published products',Number(cat.published_products||0))+stat('Total products',Number(cat.total_products||0))+stat('Approved sellers',Number(cat.approved_sellers||0))+
  '</div><div class="panel"><h4>Payout liability · lifetime snapshot</h4><p>Seller net earned: <b>'+money(pay.lifetime_seller_net_earned)+'</b> · Paid: <b>'+money(pay.lifetime_paid)+'</b> · Pending + approved reserve: <b>'+money(pay.reserved_pending_and_approved)+'</b> · Unreserved liability: <b>'+money(pay.unreserved_liability)+'</b></p><p class="muted">Pending and approved requests are reservations, not completed transfers. This is not the same as payout eligibility.</p></div><div class="panel"><h4>Monthly sales & refund trend</h4>'+table(['Month','Gross sales','Refunds','Net sales'],trendRows)+'</div><div class="panel"><h4>Top sellers · selected period</h4>'+table(['Seller','Orders','Gross sales','Refunds','Commission','Seller net'],sellerRows)+'</div><div class="panel"><h4>Top products · selected period</h4>'+table(['Product','Units sold','Orders','Gross sales','Refunds','Seller net'],productRows)+'</div><p class="muted">Revenue is not profit. Operating expenses, taxes, gateway fees and other costs are not included. Sales and refunds are sourced from the immutable financial ledger; cancelled/unpaid orders are excluded.</p>';
}
async function loadOwnerCampaignAnalytics(){
 const host=document.getElementById('artCampaignReport');if(!host||!db)return;
 const from=document.getElementById('artCampaignFrom')?.value,to=document.getElementById('artCampaignTo')?.value;
 if(!from||!to||from>to){host.innerHTML='<div class="notice danger">Choose a valid date range.</div>';return}
 host.innerHTML='<div class="notice">Loading campaign performance…</div>';
 const {data,error}=await db.rpc('bazarika_owner_campaign_analytics',{p_from:from,p_to:to});
 if(!host.isConnected)return;
 if(error){host.innerHTML='<div class="notice danger">Campaign analytics unavailable. Owner MFA/AAL2 may be required. '+escapeHTML(error.message||'')+'</div>';return}
 const r=data||{},x=r.summary||{},campaigns=Array.isArray(r.campaigns)?r.campaigns:[];
 const stat=(label,value)=>'<div class="stat"><span class="muted">'+label+'</span><b>'+value+'</b></div>';
 const rows=campaigns.map(c=>'<tr><td><b>'+escapeHTML(c.code||'')+'</b><br><small>'+(c.is_active?'Active':'Inactive')+'</small></td><td>'+escapeHTML(c.discount_type==='percent'?String(c.discount_value)+'%':money(c.discount_value))+'</td><td>'+Number(c.redemptions||0)+'</td><td>'+Number(c.paid_orders||0)+'</td><td>'+Number(c.delivered_orders||0)+'</td><td>'+money(c.reserved_discount)+'</td><td>'+money(c.paid_discount)+'</td><td>'+money(c.attributed_paid_merchandise_sales)+'</td><td>'+(c.campaign_budget_amount==null?'No cap':money(c.budget_remaining)+' / '+money(c.campaign_budget_amount))+'</td></tr>').join('')||'<tr><td colspan="9">No coupon campaigns have been created yet.</td></tr>';
 host.innerHTML='<div class="adminstats">'+
  stat('Coupon redemptions',Number(x.redemptions||0))+stat('Paid orders',Number(x.paid_orders||0))+stat('Delivered orders',Number(x.delivered_orders||0))+
  stat('Reserved discount budget',money(x.reserved_discount))+stat('Discount on paid/refunded orders',money(x.paid_discount))+
  stat('Paid merchandise sales attributed',money(x.attributed_paid_merchandise_sales))+stat('Average discount',money(x.average_discount))+
  stat('Cancelled / refunded orders',Number(x.cancelled_or_refunded_orders||0))+
  '</div><div class="panel"><h4>Campaign breakdown</h4><div class="tablewrap"><table><thead><tr><th>Coupon</th><th>Offer</th><th>Redeemed</th><th>Paid</th><th>Delivered</th><th>Budget reserved</th><th>Paid discount</th><th>Attributed sales</th><th>Remaining / cap</th></tr></thead><tbody>'+rows+'</tbody></table></div></div><p class="muted">Discounts are funded by A.R.T, not deducted from seller merchandise earnings. Seller commission continues to be calculated from the original merchandise line value. Budget remaining conservatively includes unpaid/pending orders that have reserved a coupon. Attributed sales are not incremental lift or profit; operating costs, gateway fees and taxes are excluded.</p>';
}
async function adminTab(which,existing){
 let body=document.getElementById('adminTabBody');
 if(which==='staff'){await renderOwnerStaffManagement();return;}
 if(which==='risk'){
  body.innerHTML='<h3>Owner Control Center</h3><p class="muted">Live review queues for marketplace operations, complaints, returns and trust investigations. Counts are indicators only—not proof of wrongdoing.</p><button class="navbtn" data-action="admin-tab" data-tab="risk">Refresh control center</button><div id="ownerRiskStats" class="adminstats"><div class="notice">Loading protected review queues…</div></div><div class="panel"><h4>Investigation queue</h4><p class="muted">Identity matches and other verified signals require human review. No automatic suspension from a signal alone.</p><button class="primary" data-action="admin-tab" data-tab="security">Open Security & Fraud</button> <button class="navbtn" data-action="admin-tab" data-tab="reports">Review product reports</button> <button class="navbtn" data-action="admin-tab" data-tab="returns">Review returns</button> <button class="navbtn" data-action="admin-tab" data-tab="customerDisputes">Review delivery disputes</button> <button class="navbtn" data-action="admin-tab" data-tab="support">Open support tickets</button></div>';
  const host=document.getElementById('ownerRiskStats');
  const count=async(q)=>{const {count,error}=await q;if(error)throw error;return Number(count||0)};
  try{
   const [pendingSellers,suspendedSellers,awaitingProducts,publishedProducts,openReports,activeReturns,deliveryDisputes,openTickets,openCases,pendingKyc]=await Promise.all([
    count(db.from('shopnova_sellers').select('user_id',{count:'exact',head:true}).eq('status','pending')),
    count(db.from('shopnova_sellers').select('user_id',{count:'exact',head:true}).eq('status','suspended')),
    count(db.from('products').select('id',{count:'exact',head:true}).eq('is_active',false)),
    count(db.from('products').select('id',{count:'exact',head:true}).eq('is_active',true)),
    count(db.from('shopnova_product_reports').select('id',{count:'exact',head:true}).not('status','in','("resolved","rejected")')),
    count(db.from('shopnova_return_requests').select('id',{count:'exact',head:true}).in('status',['requested','approved','received'])),
    count(db.from('orders').select('id',{count:'exact',head:true}).eq('customer_delivery_status','disputed')),
    count(db.from('shopnova_support_tickets').select('id',{count:'exact',head:true}).not('status','in','("resolved","closed")')),
    db.rpc('bazarika_owner_list_fraud_cases',{p_limit:200}).then(({data,error})=>{if(error)throw error;return (Array.isArray(data)?data:[]).filter(x=>['open','under_review'].includes(x.status)).length}),
    count(db.from('shopnova_seller_kyc').select('id',{count:'exact',head:true}).eq('status','pending'))
   ]);
   const totalQueue=pendingSellers+awaitingProducts+openReports+activeReturns+deliveryDisputes+openTickets+openCases+pendingKyc;
   host.innerHTML='<div class="stat"><span class="muted">Pending seller applications</span><b>'+pendingSellers+'</b></div><div class="stat"><span class="muted">Pending KYC reviews</span><b>'+pendingKyc+'</b></div><div class="stat"><span class="muted">Suspended sellers</span><b>'+suspendedSellers+'</b></div><div class="stat"><span class="muted">Products awaiting approval</span><b>'+awaitingProducts+'</b></div><div class="stat"><span class="muted">Published products</span><b>'+publishedProducts+'</b></div><div class="stat"><span class="muted">Unresolved product reports</span><b>'+openReports+'</b></div><div class="stat"><span class="muted">Active return requests</span><b>'+activeReturns+'</b></div><div class="stat"><span class="muted">Delivery disputes</span><b>'+deliveryDisputes+'</b></div><div class="stat"><span class="muted">Open support tickets</span><b>'+openTickets+'</b></div><div class="stat"><span class="muted">Open fraud investigations</span><b>'+openCases+'</b></div><div class="stat"><span class="muted">Total review queue</span><b>'+totalQueue+'</b></div><div class="notice" style="grid-column:1/-1">A queue count is a workload indicator, not a finding of fraud. Review original evidence and record a reason before taking action. Identity fingerprints and raw NID data are never displayed here.</div>';
  }catch(e){host.innerHTML='<div class="notice danger">Control center could not load all protected queues: '+escapeHTML(e.message||'Owner access required')+'. Complete Owner MFA/AAL2 and refresh.</div>'}
  return;
 }
 if(which==='audit'){
  body.innerHTML='<h3>Owner & Staff Activity Audit Log</h3><p class="muted">Owner-only activity history covering account creation, successful sign-ins, email/phone verification changes, staff access, product moderation, support, payout, return/refund, delivery-proof, seller KYC and account-deletion reviews. Sensitive message contents, customer contact details, IP addresses, payout credentials and identity documents are not displayed.</p><button class="navbtn" data-action="admin-tab" data-tab="audit">Refresh log</button><div id="staffAuditRows">Loading audit records…</div>';
  const host=document.getElementById('staffAuditRows');
  const {data,error}=await db.rpc('bazarika_owner_staff_action_audit',{p_limit:150});
  if(!host)return;
  if(error){host.innerHTML='<div class="notice danger">Audit log could not be loaded: '+escapeHTML(error.message)+'</div>';return}
  const rows=Array.isArray(data)?data:[];
  host.innerHTML=rows.map(a=>'<div class="panel"><div class="row"><b>'+escapeHTML(a.action||'Action')+'</b><span class="muted">'+(a.created_at?new Date(a.created_at).toLocaleString():'—')+'</span></div><div class="muted">Actor ID: '+escapeHTML(a.actor_user_id||'—')+' · Target: '+escapeHTML(a.target_table||'—')+' / '+escapeHTML(String(a.target_id||'—').slice(0,12))+'</div><div class="muted">Before: '+escapeHTML(JSON.stringify(a.before_state||{}))+'</div><div class="muted">After: '+escapeHTML(JSON.stringify(a.after_state||{}))+'</div></div>').join('')||'<div class="empty">No staff actions recorded yet.</div>';
  return;
 }
 if(which==='deletions'){
  body.innerHTML='<h3>Account deletion requests</h3><p class="muted">Review requests. Approval and erasure are deliberately unavailable until legal retention, storage ownership, order and payment dependencies are reconciled.</p><button class="navbtn" data-action="admin-tab" data-tab="deletions">Refresh requests</button><div id="adminDeletionRows">Loading…</div>';
  const {data,error}=await db.from('bazarika_account_deletion_requests').select('id,user_id,status,reason,requested_at,admin_note').order('requested_at',{ascending:false}).limit(200);
  const host=document.getElementById('adminDeletionRows');if(!host)return;
  if(error){host.textContent='Could not load deletion requests: '+error.message;return}
  host.innerHTML=(data||[]).map(r=>'<div class="panel"><b>'+escapeHTML(r.status.replaceAll('_',' '))+'</b><div class="muted">User: '+escapeHTML(r.user_id)+' · '+new Date(r.requested_at).toLocaleString()+'</div><p>'+escapeHTML(r.reason||'No reason supplied')+'</p><textarea id="deletionNote-'+r.id+'" maxlength="1000" rows="2" placeholder="Admin review note">'+escapeHTML(r.admin_note||'')+'</textarea><div class="row" style="margin-top:8px">'+(r.status==='pending'?'<button class="navbtn" data-action="review-deletion" data-id="'+r.id+'" data-status="under_review">Start review</button>':'')+(['pending','under_review'].includes(r.status)?'<button class="navbtn" data-action="review-deletion" data-id="'+r.id+'" data-status="rejected">Reject request</button>':'')+'</div></div>').join('')||'<div class="empty">No account deletion requests.</div>';
  return;
 }


 if(which==='customerDisputes'){
  body.innerHTML='<h3>Customer delivery disputes</h3><p class="muted">Review customer reports against seller proof, courier tracking and support evidence. Every customer/admin action is retained with the actor identity. Releasing payout marks the dispute as admin-resolved; keeping the hold blocks the disputed order amount from seller payout.</p><button class="navbtn" data-action="admin-tab" data-tab="customerDisputes">Refresh disputes</button><div id="customerDeliveryDisputeRows">Loading…</div>';
  const host=document.getElementById('customerDeliveryDisputeRows');
  const {data:rows,error}=await db.from('orders').select('id,order_number,user_id,customer_delivery_dispute_reason,customer_delivery_disputed_at,payment_status,total_amount,order_items(product_name,seller_id)').eq('customer_delivery_status','disputed').order('customer_delivery_disputed_at',{ascending:true}).limit(200);
  if(!host)return;
  if(error){host.innerHTML='<div class="notice danger">Delivery disputes could not be loaded: '+escapeHTML(error.message)+'</div>';return}
  const ids=(rows||[]).map(o=>o.id);
  const {data:events,error:eventError}=ids.length?await db.from('shopnova_customer_delivery_events').select('order_id,event_type,actor_user_id,note,created_at').in('order_id',ids).order('created_at',{ascending:false}):{data:[],error:null};
  const grouped={};
  for(const ev of (events||[])){(grouped[ev.order_id]||(grouped[ev.order_id]=[])).push(ev)}
  host.innerHTML=(rows||[]).map(o=>{
   const history=(grouped[o.id]||[]).map(ev=>'<li><b>'+escapeHTML(ev.event_type.replaceAll('_',' '))+'</b> · '+(ev.created_at?new Date(ev.created_at).toLocaleString():'—')+' · Actor '+escapeHTML(String(ev.actor_user_id||'system').slice(0,12))+(ev.note?'<p>'+escapeHTML(ev.note)+'</p>':'')+'</li>').join('');
   return '<div class="panel"><div class="row"><b>Order '+escapeHTML(o.order_number||String(o.id).slice(0,8))+'</b><span class="badge">Disputed</span></div><p class="muted">Customer: '+escapeHTML(String(o.user_id).slice(0,8))+' · Submitted: '+(o.customer_delivery_disputed_at?new Date(o.customer_delivery_disputed_at).toLocaleString():'—')+' · Payment: '+escapeHTML(o.payment_status)+'</p><div class="notice danger">'+escapeHTML(o.customer_delivery_dispute_reason||'No reason provided')+'</div><p class="muted">Items: '+(o.order_items||[]).map(i=>escapeHTML(i.product_name||'Item')+' · Seller '+escapeHTML(String(i.seller_id||'').slice(0,8))).join(' | ')+'</p><details><summary>Delivery audit history</summary><ol>'+(history||'<li>No recorded events</li>')+'</ol></details><button class="primary" data-action="resolve-delivery-dispute" data-id="'+o.id+'" data-status="release_payout">Resolve for seller · Release payout</button> <button class="navbtn" data-action="resolve-delivery-dispute" data-id="'+o.id+'" data-status="keep_hold">Keep payout on hold</button></div>';
  }).join('')||'<div class="empty">No customer delivery disputes are waiting.</div>';
  if(eventError)host.insertAdjacentHTML('afterbegin','<div class="notice danger">Audit history could not be loaded: '+escapeHTML(eventError.message)+'</div>');
  return;
 }
 if(which==='deliveryProofs'){
  body.innerHTML='<h3>Delivery proof review</h3><p class="muted">Review seller-submitted evidence. Approving one item marks the order delivered only after every item in that order has an approved proof. Rejected sellers can submit replacement evidence.</p><button class="navbtn" data-action="admin-tab" data-tab="deliveryProofs">Refresh queue</button><div id="deliveryProofRows">Loading…</div>';
  const {data:rows,error}=await db.from('shopnova_seller_fulfillments').select('id,order_item_id,seller_id,status,delivery_proof_path,delivery_proof_submitted_at,courier_name,tracking_number,proof_review_status,admin_review_note,order_items!inner(product_name,order_id,orders!inner(order_number,user_id,status))').not('delivery_proof_path','is',null).in('proof_review_status',['pending','rejected']).order('delivery_proof_submitted_at',{ascending:true}).limit(200);
  const host=document.getElementById('deliveryProofRows');if(!host)return;
  if(error){host.textContent='Delivery proof queue could not be loaded: '+error.message;return}
  const cards=[];
  for(const r of (rows||[])){
   const signed=await db.storage.from('bazarika-delivery-proofs').createSignedUrl(r.delivery_proof_path,1800);
   const url=signed.error?'':signed.data?.signedUrl||'';
   const isPdf=/\.pdf$/i.test(r.delivery_proof_path||'');
   const preview=!url?'<p class="notice danger">Private proof file is unavailable or access was denied.</p>':isPdf?'<a href="'+escapeHTML(url)+'" target="_blank" rel="noopener noreferrer">Open submitted PDF</a>':'<a href="'+escapeHTML(url)+'" target="_blank" rel="noopener noreferrer"><img decoding="async" src="'+escapeHTML(url)+'" alt="Delivery proof" loading="lazy" style="max-width:240px;max-height:190px;object-fit:contain;border:1px solid var(--line);border-radius:10px;background:#fff;padding:4px"></a>';
   const oi=r.order_items||{},ord=oi.orders||{};
   cards.push('<div class="panel"><div class="row"><div><b>Order '+escapeHTML(ord.order_number||String(oi.order_id||'').slice(0,8))+'</b><div class="muted">Product: '+escapeHTML(oi.product_name||'—')+'</div><div class="muted">Customer: '+escapeHTML(String(ord.user_id||'').slice(0,8))+' · Seller: '+escapeHTML(String(r.seller_id).slice(0,8))+'</div></div><b>'+escapeHTML(r.proof_review_status||'pending')+'</b></div><p class="muted">Submitted: '+(r.delivery_proof_submitted_at?new Date(r.delivery_proof_submitted_at).toLocaleString():'—')+(r.courier_name?' · '+escapeHTML(r.courier_name):'')+(r.tracking_number?' · '+escapeHTML(r.tracking_number):'')+'</p>'+preview+(r.admin_review_note?'<p class="notice danger">Previous review: '+escapeHTML(r.admin_review_note)+'</p>':'')+'<div class="field"><label>Review note (required when rejecting, optional when approving)</label><textarea id="proof-review-note-'+r.id+'" maxlength="1000" rows="2" placeholder="Reason / verification note"></textarea></div><button class="primary" data-action="review-delivery-proof" data-id="'+r.id+'" data-status="approved">Approve proof</button> <button class="navbtn" data-action="review-delivery-proof" data-id="'+r.id+'" data-status="rejected">Reject & request new proof</button></div>');
  }
  host.innerHTML=cards.join('')||'<div class="empty">No delivery proofs are waiting for review.</div>';
  return;
 }
 if(which==='security'){
  body.innerHTML='<h3>Security & Fraud Monitor</h3><p class="muted">Owner-only review of account and seller-verification signals. Identity documents, passwords and tokens are not exposed in this queue.</p><div id="securityMetrics" class="adminstats">Loading security summary…</div><h3 style="margin-top:20px">Recent account security events · Owner only</h3><p class="muted">Recent successful sign-ins, account creation and credential/verification changes. Device details are best-effort metadata, not proof of identity or compromise. Failed-login attempts are not included in this database audit stream.</p><div id="ownerRecentAuthEvents" class="panel muted">Loading recent account events…</div><h3 style="margin-top:20px">Customer identity resubmission &amp; review monitor</h3><p class="muted">Shows aggregate verification status, repeat submissions and recent submission history. Multiple submissions are review context only, not proof of fraud. Document files and full identity numbers are never displayed here.</p><div id="customerIdentityRiskOverview" class="panel muted">Loading customer identity risk overview…</div><button class="navbtn" data-action="admin-tab" data-tab="security">Refresh summary</button><button class="navbtn" data-action="load-seller-kyc-admin">Review seller identity documents</button><div id="sellerKycReview" style="margin-top:14px"></div><h3 style="margin-top:22px">Account takeover signals · Manual review</h3><p class="muted">Shows accounts with three or more distinct browser/device profiles in 24 hours and recent sensitive account changes. Browser fingerprints can change or be shared; these signals are not proof of compromise. No automatic blocking.</p><div id="accountTakeoverRiskOverview" class="panel muted">Loading account takeover signals…</div><h3 style="margin-top:22px">Possible identity reuse · Manual review</h3><p class="muted">Accounts with a matching keyed NID fingerprint are listed as review leads only. A match is a manual-review signal, not proof of fraud. Verify original evidence before taking action.</p><div id="identityReuseQueue">Loading review leads…</div><h3 style="margin-top:22px">Suspicious product signals · Manual review</h3><p class="muted">Products are flagged for three or more independent pending reports or an advertised discount of 80% or more. These are review signals, not proof of counterfeit goods or fraud.</p><div id="suspiciousProductQueue">Loading product review signals…</div><h3 style="margin-top:22px">Order risk signals · Manual review</h3><p class="muted">Flags include repeated orders in 10 minutes, repeated cancellation requests, and high-value unpaid cash-on-delivery orders. These are not proof of abuse.</p><div id="orderRiskQueue">Loading order risk signals…</div><h3 style="margin-top:22px">Seller performance &amp; trust · 90 days</h3><p class="muted">Score is available only after at least five completed/cancelled/refunded order items. It uses delivery outcome, published verified-order reviews and reviewed delivery proofs. Low sample sizes are marked insufficient, not penalized.</p><div id="sellerPerformanceQueue">Loading seller performance…</div><h3 style="margin-top:22px">Customer review trust signals · Verified purchases only</h3><p class="muted">Looks for unusually concentrated review activity and repeated review text among published reviews linked to delivered orders. Signals are leads only; no customer is scored, blocked or penalized automatically. Legacy reviews without verified-order linkage are excluded.</p><div id="customerReviewTrustQueue">Loading customer review signals…</div><h3 style="margin-top:22px">Fraud investigation cases &amp; decision history</h3><p class="muted">Cases are opened from identity-reuse signals for owner review. A signal is not proof. Every decision requires a reason and is recorded in an append-only audit trail. A confirmed restriction decision suspends the matched seller; review evidence before acting.</p><div id="fraudInvestigationCases">Loading investigation cases…</div>';
  const [{data,error},{data:reuse,error:reuseError},{data:suspicious,error:suspiciousError},{data:orderRisks,error:orderRiskError},{data:sellerPerformance,error:sellerPerformanceError},{data:reviewTrust,error:reviewTrustError}]=await Promise.all([db.rpc('bazarika_admin_security_summary'),db.rpc('bazarika_owner_identity_review_queue',{p_limit:50}),db.rpc('bazarika_owner_suspicious_product_queue',{p_limit:50}),db.rpc('bazarika_owner_order_risk_queue',{p_limit:50}),db.rpc('bazarika_owner_seller_performance',{p_limit:100}),db.rpc('bazarika_owner_customer_review_trust_queue',{p_limit:50})]);
  const host=document.getElementById('securityMetrics');if(!host)return;
  if(error){host.textContent='Security summary unavailable.';}else{
   const labels={audit_events_24h:'Audit events · 24h',sign_ins_24h:'Successful sign-ins · 24h',new_accounts_7d:'New accounts · 7d',seller_kyc_pending:'Seller KYC awaiting review',seller_kyc_rejected:'Rejected seller KYC'};
   host.innerHTML=(data||[]).map(x=>'<div class="stat"><span class="muted">'+escapeHTML(labels[x.metric]||x.metric)+'</span><b>'+Number(x.metric_count||0).toLocaleString()+'</b></div>').join('')||'<div class="empty">No security metrics available.</div>';
  }
  const authEventHost=document.getElementById('ownerRecentAuthEvents');
  if(authEventHost){
   authEventHost.textContent='Loading recent account security events…';
   const {data:authEvents,error:authEventError}=await db.rpc('bazarika_owner_recent_auth_events');
   if(authEventError){
    authEventHost.innerHTML='<div class="notice danger">Recent account events unavailable. Owner access and MFA verification may be required.</div>';
   }else{
    const eventLabels={sign_in:'Successful sign-in',new_device_session:'New device session',account_created:'Account created',email_verified:'Email verified',email_unverified:'Email verification removed',email_changed:'Email address changed',phone_verified:'Phone verified',phone_unverified:'Phone verification removed',password_changed:'Password changed'};
    authEventHost.innerHTML=(authEvents||[]).length?(authEvents||[]).map(x=>'<article class="panel" style="margin:8px 0"><b>'+escapeHTML(eventLabels[x.event_type]||x.event_type)+'</b><div class="muted">'+escapeHTML(x.account_email||x.user_id||'Account')+' · '+escapeHTML(new Date(x.event_at).toLocaleString())+'</div><div class="muted">'+escapeHTML([x.device_class||x.screen_class,x.platform].filter(Boolean).join(' · ')||'Device details unavailable')+'</div>'+(x.user_agent?'<div class="muted">'+escapeHTML(x.user_agent)+'</div>':'')+'</article>').join(''):'<div class="empty">No account security events recorded yet.</div>';
   }
  }
  const customerRiskHost=document.getElementById('customerIdentityRiskOverview');
  if(customerRiskHost){
   const {data:risk,error:riskError}=await db.rpc('bazarika_owner_customer_identity_risk_overview',{p_limit:50});
   if(riskError){customerRiskHost.innerHTML='<div class="notice danger">Customer identity overview unavailable. Owner authorization is required.</div>';}
   else{
    const sm=risk?.summary||{},repeat=risk?.repeat_submitters||[],recent=risk?.recent_submissions||[];
    customerRiskHost.innerHTML='<div class="adminstats"><div class="stat"><span class="muted">Total applications</span><b>'+Number(sm.total||0)+'</b></div><div class="stat"><span class="muted">Pending</span><b>'+Number(sm.pending||0)+'</b></div><div class="stat"><span class="muted">Under review</span><b>'+Number(sm.under_review||0)+'</b></div><div class="stat"><span class="muted">Verified</span><b>'+Number(sm.verified||0)+'</b></div><div class="stat"><span class="muted">Rejected</span><b>'+Number(sm.rejected||0)+'</b></div><div class="stat"><span class="muted">Repeat submitters</span><b>'+Number(sm.repeat_submitters||0)+'</b></div></div><h4>Repeat submissions · manual review only</h4>'+(repeat.length?repeat.map(x=>'<article class="panel"><b>'+escapeHTML(x.full_name||'Customer')+'</b><div class="muted">User: '+escapeHTML(x.user_id)+' · Applications: '+Number(x.submission_count||0)+' · Rejected: '+Number(x.rejected_count||0)+' · Latest: '+escapeHTML(x.latest_status||'unknown')+'</div><div class="muted">Latest submission: '+(x.latest_submission?new Date(x.latest_submission).toLocaleString():'—')+'</div></article>').join(''):'<div class="empty">No repeat submissions recorded.</div>')+'<h4>Recent customer identity submissions</h4>'+(recent.length?recent.map(x=>'<article class="panel"><b>'+escapeHTML(x.full_name||'Customer')+'</b><div class="muted">User: '+escapeHTML(x.user_id)+' · '+escapeHTML(x.document_type)+' · document ending '+escapeHTML(x.document_last4)+' · '+escapeHTML(x.status)+'</div><div class="muted">Submitted: '+(x.submitted_at?new Date(x.submitted_at).toLocaleString():'—')+' · Reviewed: '+(x.reviewed_at?new Date(x.reviewed_at).toLocaleString():'Not reviewed')+'</div></article>').join(''):'<div class="empty">No customer identity applications yet.</div>');
   }
  }
  const takeoverHost=document.getElementById('accountTakeoverRiskOverview');
  if(takeoverHost){
   const {data:takeover,error:takeoverError}=await db.rpc('bazarika_owner_account_takeover_overview',{p_limit:50});
   if(takeoverError){takeoverHost.innerHTML='<div class="notice danger">Account takeover overview unavailable. Owner authorization is required.</div>';}
   else{
    const sm=takeover?.summary||{},leads=takeover?.device_review_leads||[],changes=takeover?.sensitive_changes||[];
    const eventLabels={password_changed:'Password changed or reset',email_changed:'Sign-in email changed',phone_verified:'Phone number verified',phone_unverified:'Phone verification removed',email_verified:'Email verified',email_unverified:'Email verification removed'};
    takeoverHost.innerHTML='<div class="adminstats"><div class="stat"><span class="muted">New sign-in sessions · 24h</span><b>'+Number(sm.sessions_24h||0)+'</b></div><div class="stat"><span class="muted">Accounts with 3+ device profiles · 24h</span><b>'+Number(sm.accounts_with_3plus_device_profiles_24h||0)+'</b></div><div class="stat"><span class="muted">Sensitive account changes · 30d</span><b>'+Number(sm.sensitive_account_changes_30d||0)+'</b></div></div><h4>Multiple device profiles · review leads</h4>'+(leads.length?leads.map(x=>'<article class="panel"><b>'+escapeHTML(x.full_name||'Customer')+'</b><div class="muted">User: '+escapeHTML(x.user_id)+' · Distinct browser/device profiles: '+Number(x.distinct_device_profiles||0)+'</div><div class="muted">Latest session: '+(x.latest_seen?new Date(x.latest_seen).toLocaleString():'—')+'</div><div class="notice">Check with the account holder before taking action. Different browsers, updates or shared devices can create false positives.</div></article>').join(''):'<div class="empty">No accounts currently meet the review threshold.</div>')+'<h4>Recent sensitive account changes</h4>'+(changes.length?changes.map(x=>'<article class="panel"><b>'+escapeHTML(eventLabels[x.event_type]||x.event_type)+'</b><div class="muted">'+escapeHTML(x.full_name||'Customer')+' · '+escapeHTML(x.user_id)+'</div><div class="muted">'+(x.created_at?new Date(x.created_at).toLocaleString():'—')+'</div></article>').join(''):'<div class="empty">No sensitive account changes recorded in this period.</div>');
   }
  }
  const queue=document.getElementById('identityReuseQueue');if(!queue)return;
  if(reuseError){queue.innerHTML='<div class="notice danger">Identity review queue unavailable. Owner access is required.</div>';return}
  const rows=Array.isArray(reuse)?reuse:[];
  queue.innerHTML=rows.length?'<p class="muted">Potential duplicate signals only. A shared verified phone or matching keyed NID fingerprint is not proof of fraud. Review evidence manually; no account is automatically blocked.</p>'+rows.map(x=>'<article class="panel"><b>'+escapeHTML(x.legal_name||'Name not supplied')+'</b><div class="muted">Signal: '+escapeHTML(x.signal||'review')+' · Confidence: '+escapeHTML(x.confidence||'unrated')+' · Other matching accounts: '+Number(x.matched_accounts||0)+'</div><div class="muted">User: '+escapeHTML(x.user_id)+' · KYC: '+escapeHTML(x.kyc_status||'unknown')+' · Seller: '+escapeHTML(x.seller_status||'No seller application')+'</div><div class="muted">Buyer profile: '+(x.has_buyer_profile?'Yes':'No')+' · Submitted: '+(x.submitted_at?new Date(x.submitted_at).toLocaleString():'—')+'</div><div class="notice">Review signal: same keyed NID fingerprint as another account. Verify documents manually; do not auto-reject.</div></article>').join(''):'<div class="empty">No matching NID fingerprint review leads found.</div>';
  const productQueue=document.getElementById('suspiciousProductQueue');
  if(productQueue){
   if(suspiciousError) productQueue.innerHTML='<div class="notice danger">Product risk queue unavailable. Owner access is required.</div>';
   else { const items=Array.isArray(suspicious)?suspicious:[]; productQueue.innerHTML=items.length?items.map(x=>'<article class="panel"><b>'+escapeHTML(x.name||'Unnamed product')+'</b><div class="muted">Signal: '+escapeHTML(x.signal)+' · Priority: '+escapeHTML(x.review_priority)+' · Reports: '+Number(x.report_count||0)+' from '+Number(x.distinct_reporters||0)+' people</div><div class="muted">Price: ৳'+Number(x.price||0).toLocaleString()+' · Compare-at: ৳'+Number(x.compare_at_price||0).toLocaleString()+' · Active: '+(x.is_active?'Yes':'No')+' · Seller: '+escapeHTML(x.seller_id||'—')+'</div><div class="muted">Product ID: '+escapeHTML(x.product_id)+'</div><div class="notice">Manual review required. No automatic suspension.</div></article>').join(''):'<div class="empty">No suspicious product signals found.</div>'; }
  }
  const orderQueue=document.getElementById('orderRiskQueue');
  if(orderQueue){
   if(orderRiskError) orderQueue.innerHTML='<div class="notice danger">Order risk queue unavailable. Owner access is required.</div>';
   else { const items=Array.isArray(orderRisks)?orderRisks:[]; orderQueue.innerHTML=items.length?items.map(x=>'<article class="panel"><b>Order '+escapeHTML(x.order_number||x.order_id)+'</b><div class="muted">Signal: '+escapeHTML(x.signal)+' · Priority: '+escapeHTML(x.review_priority)+'</div><div class="muted">Amount: ৳'+Number(x.total_amount||0).toLocaleString()+' · Payment: '+escapeHTML(x.payment_method)+' / '+escapeHTML(x.payment_status)+' · Status: '+escapeHTML(x.status)+'</div><div class="muted">Customer account: '+escapeHTML(x.user_id)+' · Created: '+(x.created_at?new Date(x.created_at).toLocaleString():'—')+'</div><div class="notice">Manual review required. No automatic order cancellation or customer blocking.</div></article>').join(''):'<div class="empty">No order risk signals found.</div>'; }
  }
  const sellerQueue=document.getElementById('sellerPerformanceQueue');
  if(sellerQueue){
   if(sellerPerformanceError) sellerQueue.innerHTML='<div class="notice danger">Seller performance unavailable. Owner access is required.</div>';
   else { const items=Array.isArray(sellerPerformance)?sellerPerformance:[]; sellerQueue.innerHTML=items.length?items.map(x=>'<article class="panel"><b>'+escapeHTML(x.store_name||'Unnamed store')+'</b><div class="muted">Seller: '+escapeHTML(x.user_id)+' · Status: '+escapeHTML(x.status)+'</div><div class="muted">90-day score: '+(x.performance_score===null?'Insufficient data':Number(x.performance_score)+'/100')+' · Completed: '+Number(x.delivered_items||0)+' · Cancelled/refunded: '+Number(x.cancelled_or_refunded_items||0)+' · Open: '+Number(x.open_items||0)+'</div><div class="muted">Published verified-order reviews: '+Number(x.published_reviews||0)+' · Average: '+(x.average_rating===null?'—':Number(x.average_rating).toFixed(2)+'/5')+' · Delivery proofs approved/rejected: '+Number(x.approved_proofs||0)+'/'+Number(x.rejected_proofs||0)+'</div><div class="muted">Review signals: '+(Array.isArray(x.review_signals)&&x.review_signals.length?x.review_signals.map(escapeHTML).join(', '):'None')+'</div><div class="notice">Score is an internal review aid, not proof of misconduct or an automatic suspension decision.</div></article>').join(''):'<div class="empty">No seller performance records found.</div>'; }
  }
  const caseHost=document.getElementById('fraudInvestigationCases');
  if(caseHost) await loadFraudInvestigationCases();
  const reviewQueue=document.getElementById('customerReviewTrustQueue');
  if(reviewQueue){
   if(reviewTrustError) reviewQueue.innerHTML='<div class="notice danger">Customer review trust queue unavailable. Owner access is required.</div>';
   else { const items=Array.isArray(reviewTrust)?reviewTrust:[]; reviewQueue.innerHTML=items.length?items.map(x=>'<article class="panel"><b>Review signal: '+escapeHTML(x.signal||'review activity')+'</b><div class="muted">Priority: '+escapeHTML(x.review_priority||'low')+' · Related reviews: '+Number(x.related_review_count||0)+' · Products: '+Number(x.related_product_count||0)+' · Accounts: '+Number(x.related_account_count||0)+'</div><div class="muted">Customer account: '+escapeHTML(x.user_id)+' · Product: '+escapeHTML(x.product_id)+' · Order: '+escapeHTML(x.order_id)+'</div><div class="muted">Rating: '+Number(x.rating||0)+'/5 · Review: '+escapeHTML(x.review_id)+' · Published: '+(x.created_at?new Date(x.created_at).toLocaleString():'—')+'</div><div class="notice">Manual investigation only. Similar wording or rapid reviews can have innocent explanations; do not remove reviews or restrict accounts based on this signal alone.</div></article>').join(''):'<div class="empty">No customer review trust signals found in the last 90 days.</div>'; }
  }
  return;
 }
 if(which==='campaignAnalytics'){
  body.innerHTML='<h3>Campaign Performance</h3><p class="muted">Coupon-attributed orders and platform-funded discount spend. This is attribution, not proof that a campaign caused incremental sales. Pending/unpaid redemptions reserve campaign budget until the order is resolved.</p><div class="fieldrow"><div class="field"><label for="artCampaignFrom">From date</label><input id="artCampaignFrom" type="date"></div><div class="field"><label for="artCampaignTo">To date</label><input id="artCampaignTo" type="date"></div><button class="primary" data-action="load-owner-campaign-analytics">Apply date range</button></div><div id="artCampaignReport"><div class="notice">Loading protected campaign analytics…</div></div>';
  const fmt=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
  document.getElementById('artCampaignTo').value=fmt(new Date());
  document.getElementById('artCampaignFrom').value=fmt(new Date(Date.now()-29*86400000));
  await loadOwnerCampaignAnalytics();
 }else if(which==='coupons'){
  const {data,error}=await db.from('shopnova_coupons').select('*').order('created_at',{ascending:false});
  if(error){body.textContent=error.message;return}
  const couponIds=(data||[]).map(x=>x.id),{data:redeems,error:redeemError}=couponIds.length?await db.from('shopnova_coupon_redemptions').select('coupon_id,discount_amount').in('coupon_id',couponIds):{data:[],error:null};
  if(redeemError){body.textContent='Coupon budget usage could not be loaded: '+redeemError.message;return}
  const couponSpent={};(redeems||[]).forEach(r=>couponSpent[r.coupon_id]=(couponSpent[r.coupon_id]||0)+Number(r.discount_amount||0));
  body.innerHTML='<h3>Create discount coupon</h3><div class="field"><label>Coupon code</label><input id="couponCode" maxlength="32" placeholder="WELCOME10"></div><div class="row"><div class="field" style="flex:1"><label>Discount type</label><select id="couponType"><option value="percent">Percentage (%)</option><option value="fixed">Fixed amount (৳)</option></select></div><div class="field" style="flex:1"><label>Discount value</label><input id="couponValue" type="number" min="1" step="0.01"></div></div><div class="row"><div class="field" style="flex:1"><label>Minimum order (৳)</label><input id="couponMin" type="number" min="0" value="0"></div><div class="field" style="flex:1"><label>Maximum discount (৳, optional)</label><input id="couponMax" type="number" min="1" placeholder="No limit"></div></div><div class="row"><div class="field" style="flex:1"><label>Total uses (blank = unlimited)</label><input id="couponLimit" type="number" min="1"></div><div class="field" style="flex:1"><label>Uses per customer</label><input id="couponPerUser" type="number" min="1" value="1"></div></div><div class="field"><label>A.R.T BAZAR campaign budget (৳, optional; blank = unlimited)</label><input id="couponBudget" type="number" min="0.01" step="0.01" placeholder="e.g. 5000"><small class="muted">Total coupon discounts cannot exceed this budget. Checkout rechecks the remaining budget before order creation.</small></div><div class="row"><div class="field" style="flex:1"><label>Start date (optional)</label><input id="couponStart" type="datetime-local"></div><div class="field" style="flex:1"><label>Expiry date (optional)</label><input id="couponExpiry" type="datetime-local"></div></div><button class="primary" data-action="create-coupon">Create coupon</button><h3 style="margin-top:24px">Existing coupons</h3><div class="tablewrap"><table><thead><tr><th>Code</th><th>Discount</th><th>Usage</th><th>Budget spent / cap</th><th>Status</th><th>Action</th></tr></thead><tbody>'+(data||[]).map(x=>'<tr><td><b>'+escapeHTML(x.code)+'</b></td><td>'+(x.discount_type==='percent'?x.discount_value+'%':money(x.discount_value))+'</td><td>'+x.per_user_limit+' per customer' +(x.usage_limit?' · max '+x.usage_limit:'')+'</td><td>'+(x.campaign_budget_amount?money(couponSpent[x.id]||0)+' / '+money(x.campaign_budget_amount):'No budget cap')+'</td><td>'+(x.is_active?'Active':'Inactive')+'</td><td>'<button data-action="toggle-coupon" data-id="'+escapeHTML(x.id)+'" data-active="'+(!x.is_active)+'">'+(x.is_active?'Deactivate':'Activate')+'</button>' '<button data-action="delete-coupon" data-id="'+escapeHTML(x.id)+'">Delete</button>'</td></tr>').join('')+'</tbody></table></div>';
 }else if(which==='shipping'){
  const {data,error}=await db.from('shopnova_delivery_zones').select('*').order('city').order('area');
  if(error){body.textContent=error.message;return}
  body.innerHTML='<h3>Add delivery zone</h3><div class="row"><div class="field" style="flex:1"><label>Zone name</label><input id="zoneName" placeholder="Dhaka - Mirpur"></div><div class="field" style="flex:1"><label>City / District</label><input id="zoneCity" placeholder="Dhaka"></div></div><div class="row"><div class="field" style="flex:1"><label>Area / Thana (blank = whole city)</label><input id="zoneArea" placeholder="Mirpur"></div><div class="field" style="flex:1"><label>Delivery fee (BDT)</label><input id="zoneFee" type="number" min="0" step="1" value="60"></div><div class="field" style="flex:1"><label>Free delivery above (BDT, optional)</label><input id="zoneFree" type="number" min="0" step="1" placeholder="e.g. 1500"></div></div><button class="primary" data-action="create-delivery-zone">Save delivery zone</button><p class="muted">Area-specific zones take priority over city-wide zones. Checkout uses the server-calculated fee.</p><h3>Delivery zones</h3><div class="tablewrap"><table><thead><tr><th>Zone</th><th>City / Area</th><th>Fee</th><th>Free delivery</th><th>Status</th><th>Action</th></tr></thead><tbody>'+(data||[]).map(z=>'<tr><td>'+escapeHTML(z.zone_name)+'</td><td>'+escapeHTML(z.city)+(z.area?' / '+escapeHTML(z.area):' / All areas')+'</td><td>'+money(z.delivery_fee)+'</td><td>'+(z.free_delivery_minimum===null?'—':money(z.free_delivery_minimum))+'</td><td>'+(z.is_active?'Active':'Inactive')+'</td><td>'<button data-action="toggle-delivery-zone" data-id="'+escapeHTML(z.id)+'" data-active="'+(!z.is_active)+'">'+(z.is_active?'Deactivate':'Activate')+'</button>'</td></tr>').join('')+'</tbody></table></div>';
 }else if(which==='reviews'){
  const {data,error}=await db.from('shopnova_product_reviews').select('id,product_id,user_id,rating,review_text,status,created_at,products(name)').order('created_at',{ascending:false}).limit(150);
  if(error){body.textContent=error.message;return}
  body.innerHTML='<div class="tablewrap"><table><thead><tr><th>Product / Customer</th><th>Rating</th><th>Review</th><th>Status</th><th>Moderation</th></tr></thead><tbody>'+(data||[]).map(r=>'<tr><td>'+escapeHTML(r.products?.name||String(r.product_id).slice(0,8))+'<br><small>'+escapeHTML(String(r.user_id).slice(0,8))+'</small></td><td>'+Number(r.rating)+'/5</td><td>'+escapeHTML(r.review_text||'')+'</td><td>'+escapeHTML(r.status)+'</td><td>'+(r.status!=='published'?'<button type="button" data-action="moderate-product-review" data-id="'+escapeHTML(r.id)+'" data-status="published">Publish</button> ':'')+(r.status!=='rejected'?'<button type="button" data-action="moderate-product-review" data-id="'+escapeHTML(r.id)+'" data-status="rejected">Reject</button>':'')+'</td></tr>').join('')+'</tbody></table></div>'+((data||[]).length?'':'<div class="empty">No product reviews yet.</div>');
 }else if(which==='reports'){
  const {data,error}=await db.from('shopnova_product_reports').select('id,product_id,user_id,reason,details,status,admin_note,created_at,products(name)').order('created_at',{ascending:false}).limit(200);
  if(error){body.textContent=error.message;return}
  body.innerHTML='<p class="muted">Customer identities are shown only as short IDs. Review reports and record an admin note when resolving them.</p><div class="tablewrap"><table><thead><tr><th>Product / Reporter</th><th>Reason / Details</th><th>Submitted</th><th>Status</th><th>Admin note / action</th></tr></thead><tbody>'+(data||[]).map(r=>'<tr><td><b>'+escapeHTML(r.products?.name||String(r.product_id).slice(0,8))+'</b><br><small>'+escapeHTML(String(r.user_id).slice(0,8))+'</small></td><td>'+escapeHTML(r.reason)+'<br>'+escapeHTML(r.details||'—')+'</td><td>'+new Date(r.created_at).toLocaleString()+'</td><td>'+escapeHTML(r.status)+'</td><td><textarea id="reportNote-'+r.id+'" maxlength="1200" rows="2" placeholder="Internal admin note">'+escapeHTML(r.admin_note||'')+'</textarea><br><button data-action="update-product-report" data-id="'+r.id+'" data-status="reviewing">Reviewing</button> <button data-action="update-product-report" data-id="'+r.id+'" data-status="resolved">Resolve</button> <button data-action="update-product-report" data-id="'+r.id+'" data-status="rejected">Reject</button></td></tr>').join('')+'</tbody></table></div>'+((data||[]).length?'':'<div class="empty">No product reports yet.</div>');
 }else if(which==='support'){
  const {data,error}=await db.from('shopnova_support_tickets').select('id,user_id,subject,category,message,status,admin_reply,created_at').order('created_at',{ascending:false}).limit(100);
  if(error){body.textContent=error.message;return}
  body.innerHTML='<p class="muted">Review customer issues, write a clear reply, then update the ticket status. Closed tickets are read-only.</p><div class="field"><label>Search tickets</label><input id="adminSupportSearch" placeholder="Ticket, customer, subject or message..." data-action="filter-admin-support"></div><div class="field"><label>Status</label><select id="adminSupportFilter" data-action="filter-admin-support"><option value="all">All tickets</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="answered">Answered</option><option value="closed">Closed</option></select></div><div class="tablewrap"><table><thead><tr><th>Ticket / Customer</th><th>Issue</th><th>Message</th><th>Status</th><th>Reply / Action</th></tr></thead><tbody id="adminSupportRows">'+(data||[]).map(t=>'<tr data-status="'+t.status+'" data-search="'+escapeHTML([t.id,t.user_id,t.subject,t.category,t.message].join(' ').toLowerCase())+'"><td><small>'+escapeHTML(t.id.slice(0,8))+'</small><br>'+escapeHTML(String(t.user_id).slice(0,8))+'<br><small>'+new Date(t.created_at).toLocaleString()+'</small></td><td>'+escapeHTML(t.subject)+'<br><small>'+escapeHTML(t.category)+'</small></td><td>'+escapeHTML(t.message)+'</td><td><b>'+escapeHTML(t.status.replaceAll('_',' '))+'</b></td><td>'+(t.status!=='closed'?'<textarea id="supportReply-'+t.id+'" maxlength="3000" rows="3" placeholder="Write customer reply (max 3,000 chars)">'+escapeHTML(t.admin_reply||'')+'</textarea><br><button data-action="review-support-ticket" data-id="'+t.id+'" data-status="in_progress">In progress</button> <button data-action="review-support-ticket" data-id="'+t.id+'" data-status="answered">Send reply</button> <button data-action="review-support-ticket" data-id="'+t.id+'" data-status="closed">Close</button>':'<small>Ticket closed</small>')+'</td></tr>').join('')+'</tbody></table></div>'+((data||[]).length?'':'<p class="empty">No support tickets yet.</p>');
 }else if(which==='returns'){
  const {data,error}=await db.from('shopnova_return_requests').select('id,order_id,user_id,reason,customer_note,status,admin_note,refund_amount,refund_reference,created_at,orders(order_number,total_amount,payment_method,payment_status)').order('created_at',{ascending:false});
  if(error){body.textContent=error.message;return}
  body.innerHTML='<div class="tablewrap"><table><thead><tr><th>Order / Customer</th><th>Reason / Details</th><th>Amount</th><th>Status</th><th>Admin action</th></tr></thead><tbody>'+(data||[]).map(r=>'<tr><td>'+escapeHTML(r.orders?.order_number||String(r.order_id).slice(0,8))+'<br><small>'+escapeHTML(String(r.user_id).slice(0,8))+'</small></td><td>'+escapeHTML(r.reason)+'<br>'+escapeHTML(r.customer_note||'')+'</td><td>'+money(r.orders?.total_amount||0)+'</td><td>'+escapeHTML(r.status)+(r.status==='refunded'?' · '+money(r.refund_amount):'')+'</td><td>'+(r.status==='requested'?'<button data-action="review-return" data-id="'+r.id+'" data-status="approved">Approve</button> <button data-action="review-return" data-id="'+r.id+'" data-status="rejected">Reject</button>':r.status==='approved'?'<button data-action="review-return" data-id="'+r.id+'" data-status="received">Mark received</button> <button data-action="review-return" data-id="'+r.id+'" data-status="rejected">Reject</button>':r.status==='received'?'<button data-action="review-return" data-id="'+r.id+'" data-status="refunded">Record manual refund</button>':'—')+'</td></tr>').join('')+'</tbody></table></div><p class="muted">Refunds are recorded only after the admin has manually sent the money to the customer.</p>';
 }else if(which==='analytics'){
  body.innerHTML='<h3>Marketplace Analytics & Business Intelligence</h3><p class="muted">Ledger-based sales and commission analytics. Amounts use Bangladesh time (Asia/Dhaka). Payout liability is lifetime; sales, refunds, sellers and products follow the selected ledger-entry period.</p><div class="fieldrow"><div class="field"><label for="artAnalyticsFrom">From date</label><input id="artAnalyticsFrom" type="date"></div><div class="field"><label for="artAnalyticsTo">To date</label><input id="artAnalyticsTo" type="date"></div><button class="primary" data-action="load-owner-marketplace-analytics">Apply date range</button></div><div id="artAnalyticsReport"><div class="notice">Loading protected analytics…</div></div>';
  const fmt=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
  const to=new Date(),from=new Date(Date.now()-29*86400000);
  document.getElementById('artAnalyticsFrom').value=fmt(from);
  document.getElementById('artAnalyticsTo').value=fmt(to);
  await loadOwnerMarketplaceAnalytics();
 }else if(which==='finance'){
  body.innerHTML='<h3>Financial Reconciliation · BDT</h3><p class="muted">Immutable ledger-based financial report. Sale, refund adjustment and confirmed payout entries are reconciled separately. Pending and approved payouts are shown as reservations, not completed transfers.</p><button class="navbtn" data-action="admin-tab" data-tab="finance">Refresh reconciliation</button><div id="ownerFinancialReport"><div class="notice">Loading financial ledger…</div></div>';
  const host=document.getElementById('ownerFinancialReport');
  const {data,error}=await db.rpc('bazarika_owner_financial_reconciliation');
  if(!host)return;
  if(error){host.innerHTML='<div class="notice danger">Financial reconciliation could not be loaded. Verify owner access and MFA, then retry.</div>';return}
  const report=data||{},totals=report.totals||{},sellers=Array.isArray(report.sellers)?report.sellers:[];
  host.innerHTML='<div class="adminstats"><div class="stat"><span class="muted">Gross seller merchandise sales</span><b>'+money(totals.gross_sales||0)+'</b></div><div class="stat"><span class="muted">Refund adjustments</span><b>'+money(totals.refund_gross_adjustments||0)+'</b></div><div class="stat"><span class="muted">Net platform contribution after coupons</span><b>'+money(totals.platform_commission_earned||0)+'</b></div><div class="stat"><span class="muted">A.R.T BAZAR-funded coupon discounts</span><b>'+money(totals.platform_promotion_expense||0)+'</b></div><div class="stat"><span class="muted">Coupon cost reversed on refunds</span><b>'+money(totals.platform_promotion_refund_reversed||0)+'</b></div><div class="stat"><span class="muted">Seller net earnings</span><b>'+money(totals.seller_net_earned||0)+'</b></div><div class="stat"><span class="muted">Payouts confirmed paid</span><b>'+money(totals.seller_payouts_paid||0)+'</b></div><div class="stat"><span class="muted">Ledger entries</span><b>'+Number(totals.ledger_entries||0)+'</b></div></div><h3>Seller-by-seller reconciliation</h3><div class="tablewrap"><table><thead><tr><th>Seller ID</th><th>Gross sales</th><th>Refund adjustment</th><th>Commission</th><th>Seller net</th><th>Paid</th><th>Pending</th><th>Approved</th><th>Available after reservations</th></tr></thead><tbody>'+sellers.map(x=>'<tr><td>'+escapeHTML(String(x.seller_id||'').slice(0,12))+'</td><td>'+money(x.gross_sales||0)+'</td><td>'+money(x.refund_adjustments||0)+'</td><td>'+money(x.platform_commission||0)+'</td><td>'+money(x.seller_net_earned||0)+'</td><td>'+money(x.payouts_paid||0)+'</td><td>'+money(x.payouts_pending||0)+'</td><td>'+money(x.payouts_approved||0)+'</td><td><b>'+money(x.available_after_reservations||0)+'</b></td></tr>').join('')+'</tbody></table></div>'+(sellers.length?'':'<div class="empty">No seller ledger activity recorded yet. New eligible sales will appear here automatically.')+'</div><p class="muted">Report generated: '+(report.generated_at?new Date(report.generated_at).toLocaleString():'—')+'. Coupons are funded by A.R.T BAZAR: seller commission and net earnings remain based on the original merchandise price. Coupon discounts are recorded as platform marketing expense and reversed proportionally on merchandise refunds. Delivery fees are not allocated as seller merchandise revenue. Manual refunds and payouts require independent transaction evidence.</p><button class="navbtn" data-action="admin-tab" data-tab="payouts">Review payout requests</button>';
  await renderOwnerPaymentReconciliation(host);
  host.insertAdjacentHTML('beforeend','<section class="panel" id="ownerRefundReconciliation"><h3>Refund & Seller Ledger Reconciliation</h3><p class="muted">Owner-only checks for missing refund ledger entries, excess adjustments, invalid request links, cumulative over-refunds and payment states that remain successful after full refund.</p><div class="notice">Loading refund reconciliation…</div></section>');
  const refundPanel=document.getElementById('ownerRefundReconciliation');
  if(refundPanel){
   const {data:refundCheck,error:refundCheckError}=await db.rpc('bazarika_owner_refund_reconciliation');
   if(refundCheckError){refundPanel.innerHTML='<h3>Refund & Seller Ledger Reconciliation</h3><div class="notice danger">Could not load protected refund checks. Verify Owner MFA and retry.</div>';}
   else{
    const m=refundCheck?.metrics||{},issues=Array.isArray(refundCheck?.exceptions)?refundCheck.exceptions:[];
    const issueNames={refunded_request_missing_ledger:'Refunded request has no financial-ledger entry',refund_ledger_exceeds_request:'Ledger adjustment exceeds refund request',ledger_linked_to_non_refunded_request:'Refund ledger linked to a request not marked refunded',cumulative_refund_exceeds_order_total:'Cumulative refunds exceed original order total',fully_refunded_order_payment_still_successful:'Fully refunded order still has successful payment status'};
    const rows=issues.map(x=>'<tr><td>'+escapeHTML(issueNames[x.issue]||x.issue)+'</td><td>'+escapeHTML(String(x.order_id||'').slice(0,12))+'</td><td>'+escapeHTML(String(x.request_id||'').slice(0,12)||'—')+'</td><td>'+money(x.refund_amount||0)+'</td><td>'+money(x.ledger_gross||0)+'</td><td>'+money(x.order_total||0)+'</td><td><code>'+escapeHTML(x.refund_reference||'—')+'</code></td></tr>').join('');
    refundPanel.innerHTML='<h3>Refund & Seller Ledger Reconciliation</h3><div class="adminstats"><div class="stat"><span class="muted">Refunded requests</span><b>'+Number(m.refunded_requests||0)+'</b></div><div class="stat"><span class="muted">Recorded refunds</span><b>'+money(m.recorded_refund_amount||0)+'</b></div><div class="stat"><span class="muted">Refund ledger entries</span><b>'+Number(m.refund_ledger_entries||0)+'</b></div><div class="stat"><span class="muted">Ledger gross adjustments</span><b>'+money(m.refund_ledger_gross||0)+'</b></div><div class="stat"><span class="muted">Exceptions</span><b>'+Number(m.exception_count||0)+'</b></div></div><h4>Exceptions requiring review</h4>'+(issues.length?'<div class="tablewrap"><table><thead><tr><th>Issue</th><th>Order</th><th>Request</th><th>Refund</th><th>Ledger gross</th><th>Order total</th><th>Reference</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<p class="muted">No refund reconciliation exceptions found.</p>')+'<p class="muted">Generated: '+(refundCheck.generated_at?new Date(refundCheck.generated_at).toLocaleString():'—')+'. This report is read-only and does not issue refunds or alter ledger entries.</p>';
   }
  }
  const [{data:payoutAudit,error:payoutAuditError},{data:refundAudit,error:refundAuditError}]=await Promise.all([
   db.from('shopnova_payout_audit').select('payout_request_id,seller_id,actor_id,old_status,new_status,amount,payout_method,payout_reference,admin_note,created_at').order('created_at',{ascending:false}).limit(50),
   db.from('shopnova_return_request_audit').select('request_id,order_id,customer_id,actor_id,event_type,old_status,new_status,refund_amount,refund_reference,admin_note,created_at').order('created_at',{ascending:false}).limit(50)
  ]);
  const auditEvents=[
   ...(payoutAudit||[]).map(x=>({...x,audit_kind:'Payout',entity_id:x.payout_request_id,related_id:x.seller_id,method:x.payout_method})),
   ...(refundAudit||[]).map(x=>({...x,audit_kind:'Refund',entity_id:x.request_id,related_id:x.order_id,method:'Manual refund'}))
  ].sort((a,b)=>new Date(b.created_at).getTime()-new Date(a.created_at).getTime()).slice(0,100);
  const auditRows=auditEvents.map(x=>'<tr><td>'+escapeHTML(new Date(x.created_at).toLocaleString())+'</td><td><b>'+escapeHTML(x.audit_kind)+'</b><div class="muted">'+escapeHTML(String(x.entity_id||'').slice(0,8))+'</div></td><td>'+escapeHTML(String(x.related_id||'—').slice(0,12))+'</td><td>'+escapeHTML((x.old_status||'—')+' → '+(x.new_status||x.event_type||'—'))+'</td><td>'+money(x.amount??x.refund_amount??0)+'</td><td>'+escapeHTML(x.method||'—')+'</td><td><code>'+escapeHTML(x.payout_reference||x.refund_reference||'—')+'</code></td><td>'+escapeHTML(x.admin_note||'—')+'</td><td>'+escapeHTML(String(x.actor_id||'—').slice(0,12))+'</td></tr>').join('');
  host.insertAdjacentHTML('beforeend','<h3>Finance activity & evidence history</h3><p class="muted">Unified timeline of the latest 50 payout and 50 refund audit events, sorted newest first. IDs are shortened for readability. Transaction references are evidence records; they do not initiate transfers.</p>'+(payoutAuditError||refundAuditError?'<div class="notice danger">Some finance audit history could not be loaded. '+escapeHTML(payoutAuditError?'Payout audit unavailable. ':'')+escapeHTML(refundAuditError?'Refund audit unavailable.':'')+'Check Owner access and audit-table permissions.</div>':'')+'<div class="tablewrap"><table><thead><tr><th>Time</th><th>Type / Request</th><th>Seller / Order</th><th>Status transition</th><th>Amount</th><th>Method</th><th>Transaction reference</th><th>Admin note</th><th>Actor</th></tr></thead><tbody>'+auditRows+'</tbody></table></div>'+(!auditEvents.length?'<div class="empty">No payout or refund audit events recorded yet.</div>':''));

  host.insertAdjacentHTML('beforeend','<h3 style="margin-top:24px">Payment gateway reconciliation</h3><p class="muted">Owner-only operational review of gateway records against order payment status. Verified-but-unsettled callbacks, amount differences and payment/order state mismatches are highlighted. This screen does not mark payments successful or initiate refunds.</p><div id="gatewayReconciliation"><div class="notice">Loading gateway records…</div></div>');
  const gatewayHost=document.getElementById('gatewayReconciliation');
  const [{data:paymentRows,error:paymentError},{data:onlineOrders,error:orderPayError}]=await Promise.all([
   db.from('payments').select('id,order_id,provider,provider_reference,amount,status,paid_at,metadata,created_at,orders!inner(order_number,status,payment_status,total_amount,payment_method)').order('created_at',{ascending:false}).limit(200),
   db.from('orders').select('id,order_number,status,payment_status,total_amount,payment_method,created_at').in('payment_method',['sslcommerz','moneybag']).eq('payment_status','paid').order('created_at',{ascending:false}).limit(200)
  ]);
  if(!gatewayHost)return;
  if(paymentError||orderPayError){gatewayHost.innerHTML='<div class="notice danger">Gateway reconciliation could not be loaded. Verify owner access and MFA. '+escapeHTML((paymentError||orderPayError).message||'')+'</div>';return}
  const gatewayPayments=paymentRows||[],paidOrders=onlineOrders||[];
  const successfulByOrder={};
  for(const p of gatewayPayments){if(p.status==='successful')successfulByOrder[p.order_id]=(successfulByOrder[p.order_id]||0)+1;}
  const flags=[];
  for(const p of gatewayPayments){
   const o=p.orders||{},m=p.metadata||{};
   if(m.verified_success_requires_review===true)flags.push({level:'danger',title:'Verified payment needs manual settlement',detail:'Gateway verified, but automatic settlement did not complete.',ref:p.provider_reference||p.id,order:o.order_number,amount:p.amount});
   if(p.status==='successful'&&o.payment_status!=='paid')flags.push({level:'danger',title:'Successful payment / order status mismatch',detail:'Payment is successful but order is not marked paid.',ref:p.provider_reference||p.id,order:o.order_number,amount:p.amount});
   if(p.status==='successful'&&Math.abs(Number(p.amount)-Number(o.total_amount))>=0.01)flags.push({level:'danger',title:'Payment amount mismatch',detail:'Successful payment amount differs from order total.',ref:p.provider_reference||p.id,order:o.order_number,amount:p.amount});
   if(m.manual_review_required===true)flags.push({level:'warning',title:'Gateway risk review required',detail:'Gateway validation reported a risk level requiring manual review.',ref:p.provider_reference||p.id,order:o.order_number,amount:p.amount});
  }
  for(const o of paidOrders){if(!successfulByOrder[o.id])flags.push({level:'warning',title:'Paid online order has no successful payment row',detail:'Check provider settlement evidence before further financial action.',ref:'—',order:o.order_number,amount:o.total_amount});}
  const flagHtml=flags.length?flags.map(x=>'<div class="notice '+(x.level==='danger'?'danger':'')+'"><b>'+escapeHTML(x.title)+'</b><div>'+escapeHTML(x.detail)+'</div><small>Order '+escapeHTML(x.order||'—')+' · Ref '+escapeHTML(x.ref)+' · '+money(x.amount||0)+'</small></div>').join(''):'<div class="notice">No payment/order reconciliation flags found in the latest records.</div>';
  const paymentHtml=gatewayPayments.map(p=>{const o=p.orders||{},m=p.metadata||{};return '<tr><td>'+escapeHTML(o.order_number||String(p.order_id).slice(0,8))+'</td><td>'+escapeHTML(p.provider||'—')+'</td><td><code>'+escapeHTML(p.provider_reference||'—')+'</code></td><td>'+money(p.amount)+'</td><td><b>'+escapeHTML(p.status)+'</b></td><td>'+escapeHTML(o.payment_status||'—')+'</td><td>'+escapeHTML(o.status||'—')+'</td><td>'+(m.verified_success_requires_review?'Manual settlement review':m.manual_review_required?'Risk review':m.validation_status?escapeHTML(m.validation_status):'—')+'</td><td>'+new Date(p.created_at).toLocaleString()+'</td></tr>';}).join('');
  gatewayHost.innerHTML='<div class="adminstats"><div class="stat"><span class="muted">Gateway records shown</span><b>'+gatewayPayments.length+'</b></div><div class="stat"><span class="muted">Successful</span><b>'+gatewayPayments.filter(p=>p.status==='successful').length+'</b></div><div class="stat"><span class="muted">Pending</span><b>'+gatewayPayments.filter(p=>p.status==='pending').length+'</b></div><div class="stat"><span class="muted">Failed</span><b>'+gatewayPayments.filter(p=>p.status==='failed').length+'</b></div><div class="stat"><span class="muted">Review flags</span><b>'+flags.length+'</b></div></div><h4>Exceptions requiring review</h4>'+flagHtml+'<h4>Latest gateway payment records · max 200</h4><div class="tablewrap"><table><thead><tr><th>Order</th><th>Provider</th><th>Gateway reference</th><th>Amount</th><th>Payment</th><th>Order payment</th><th>Order state</th><th>Review marker</th><th>Created</th></tr></thead><tbody>'+paymentHtml+'</tbody></table></div>'+(gatewayPayments.length?'':'<div class="empty">No gateway payment records exist yet. This is expected until a customer completes an online checkout.</div>')+'<p class="muted">Read-only reconciliation. A manual reviewer must verify provider dashboard evidence before changing any financial state. Older records beyond the latest 200 are not shown.</p>';
 }else if(which==='payouts'){
  const {data,error}=await db.from('shopnova_payout_requests').select('id,seller_id,amount,payout_method,payout_account,status,admin_note,payout_reference,created_at').order('created_at',{ascending:false});
  if(error){body.textContent=error.message;return}
  const rows=data||[];
  const summary={pending:rows.filter(x=>x.status==='pending').length,approved:rows.filter(x=>x.status==='approved').length,paid:rows.filter(x=>x.status==='paid').length,rejected:rows.filter(x=>x.status==='rejected').length};
  body.innerHTML='<p class="muted">Review payout requests in controlled stages. Mark a request as paid only after the money has actually been sent outside A.R.T BAZAR. A transaction/reference note is required for payment confirmation.</p><div class="adminstats"><div class="stat"><span class="muted">Pending review</span><b>'+summary.pending+'</b></div><div class="stat"><span class="muted">Approved</span><b>'+summary.approved+'</b></div><div class="stat"><span class="muted">Paid</span><b>'+summary.paid+'</b></div><div class="stat"><span class="muted">Rejected</span><b>'+summary.rejected+'</b></div></div><div class="tablewrap"><table><thead><tr><th>Seller</th><th>Amount</th><th>Method / account</th><th>Status</th><th>Admin note</th><th>Transaction reference</th><th>Action</th></tr></thead><tbody>'+rows.map(p=>'<tr><td><small>'+escapeHTML(String(p.seller_id).slice(0,8))+'</small></td><td><b>'+money(p.amount)+'</b></td><td>'+escapeHTML(p.payout_method)+' / '+escapeHTML(p.payout_account)+'</td><td><b>'+escapeHTML(p.status)+'</b></td><td><input id="payout-note-'+p.id+'" maxlength="1200" value="'+escapeHTML(p.admin_note||'')+'" placeholder="Internal note / rejection reason" style="min-width:160px;width:100%"></td><td>'+(p.payout_reference?'<code>'+escapeHTML(p.payout_reference)+'</code>':(p.status==='approved'?'<input id="payout-ref-'+p.id+'" maxlength="160" placeholder="Actual transfer reference" style="min-width:170px;width:100%">':'—'))+'</td><td>'+(p.status==='pending'?'<button class="primary" data-action="review-payout" data-id="'+p.id+'" data-status="approved">Approve</button> <button class="navbtn" data-action="review-payout" data-id="'+p.id+'" data-status="rejected">Reject</button>':p.status==='approved'?'<button class="primary" data-action="review-payout" data-id="'+p.id+'" data-status="paid">Confirm paid</button> <button class="navbtn" data-action="review-payout" data-id="'+p.id+'" data-status="rejected">Reject</button>':'<span class="muted">Final</span>')+'</td></tr>').join('')+'</tbody></table></div>'+(rows.length?'':'<div class="empty">No payout requests yet.</div>');
 }else if(which==='sellers'){
  const {data,error}=await db.from('shopnova_sellers').select('user_id,store_name,description,status,created_at').order('created_at',{ascending:false});
  if(error){body.textContent=error.message;return}
  const rows=data||[];
  body.innerHTML='<p class="muted">Approve or reject applications. You can also suspend an approved seller or restore a suspended seller.</p><div class="adminstats"><div class="stat"><span class="muted">Total sellers</span><b>'+rows.length+'</b></div><div class="stat"><span class="muted">Pending review</span><b>'+rows.filter(x=>x.status==='pending').length+'</b></div><div class="stat"><span class="muted">Approved</span><b>'+rows.filter(x=>x.status==='approved').length+'</b></div></div><button class="navbtn" data-action="load-seller-kyc-admin">Load seller identity verification</button><div id="sellerKycReview" style="margin:14px 0"></div><div class="field"><label>Search store / seller ID</label><input id="adminSellerSearch" placeholder="Search sellers..." data-action="filter-admin-sellers"></div><div class="tablewrap"><table><thead><tr><th>Store / Seller</th><th>Contact privacy</th><th>Description</th><th>Applied</th><th>Status / action</th></tr></thead><tbody id="adminSellerRows">'+rows.map(x=>'<tr data-search="'+escapeHTML([x.store_name,x.user_id].join(' ').toLowerCase())+'"><td><b>'+escapeHTML(x.store_name)+'</b><br><small>'+escapeHTML(x.user_id)+'</small></td><td>Verified contact · private</td><td>'+escapeHTML(x.description||'—')+'</td><td>'+new Date(x.created_at).toLocaleDateString()+'</td><td><b>'+escapeHTML(x.status)+'</b><br>'+(x.status==='pending'?'<button data-action="review-seller" data-id="'+x.user_id+'" data-status="approved">Approve</button> <button data-action="review-seller" data-id="'+x.user_id+'" data-status="rejected">Reject</button>':x.status==='approved'?'<button data-action="review-seller" data-id="'+x.user_id+'" data-status="suspended">Suspend</button>':x.status==='suspended'?'<button data-action="review-seller" data-id="'+x.user_id+'" data-status="approved">Restore seller</button>':'<button data-action="review-seller" data-id="'+x.user_id+'" data-status="approved">Approve again</button>')+' <button class="navbtn" data-action="seller-status-history" data-id="'+x.user_id+'">Status history</button><div id="sellerHistory-'+x.user_id+'" class="muted" style="margin-top:6px"></div></td></tr>').join('')+'</tbody></table></div>'+(rows.length?'':'<div class="empty">No seller applications yet.</div>');
 }else if(which==='customers'){
  const {data,error}=await db.from('profiles').select('id,full_name,phone,created_at').order('created_at',{ascending:false}).limit(500);
  if(error){body.textContent='Customer directory could not be loaded: '+error.message;return}
  const rows=data||[];
  body.innerHTML='<p class="muted">Only customer-provided profile details are shown. Login email, password, tokens and private authentication metadata are not exposed.</p><div class="adminstats"><div class="stat"><span class="muted">Profiles shown</span><b>'+rows.length+'</b></div><div class="stat"><span class="muted">With phone number</span><b>'+rows.filter(x=>x.phone).length+'</b></div><div class="stat"><span class="muted">With display name</span><b>'+rows.filter(x=>x.full_name).length+'</b></div></div><div class="field"><label>Search customer name / phone / ID</label><input id="adminCustomerSearch" placeholder="Search customers..." data-action="filter-admin-customers"></div><div class="tablewrap"><table><thead><tr><th>Customer</th><th>Phone</th><th>Joined</th></tr></thead><tbody id="adminCustomerRows">'+rows.map(x=>'<tr data-search="'+escapeHTML([x.full_name,x.phone,x.id].join(' ').toLowerCase())+'"><td>'+escapeHTML(x.full_name||'Name not provided')+'<br><small>'+safeJsArg(x.id)+'</small></td><td>'+escapeHTML(x.phone||'—')+'</td><td>'+new Date(x.created_at).toLocaleDateString()+'</td></tr>').join('')+'</tbody></table></div>'+(rows.length?'':'<div class="empty">No customer profiles yet.</div>');
 }else if(which==='tracking'){
  const [{data:orders,error:oe},{data:shipments,error:se}]=await Promise.all([db.from('orders').select('id,order_number,status,created_at').order('created_at',{ascending:false}).limit(100),db.from('shopnova_shipments').select('*')]);
  if(oe||se){body.textContent=(oe||se).message;return}
  const byOrder=Object.fromEntries((shipments||[]).map(s=>[s.order_id,s]));
  const states=['pending','booked','picked_up','in_transit','out_for_delivery','delivered','failed','returned'];
  body.innerHTML='<p class="muted">Manually record courier bookings and tracking details. Customers can view these in My Orders.</p><div class="tablewrap"><table><thead><tr><th>Order</th><th>Courier</th><th>Tracking ID</th><th>Status</th><th>Tracking URL</th><th>Save</th></tr></thead><tbody>'+(orders||[]).map(o=>{const s=byOrder[o.id]||{};return '<tr><td>'+escapeHTML(o.order_number||String(o.id).slice(0,8))+'</td><td><input id="sc-'+o.id+'" value="'+escapeHTML(s.courier_name||'')+'" placeholder="Pathao / RedX"></td><td><input id="st-'+o.id+'" value="'+escapeHTML(s.tracking_number||'')+'" placeholder="Tracking ID"></td><td><select id="ss-'+o.id+'">'+states.map(x=>'<option value="'+x+'" '+(x===(s.shipment_status||'pending')?'selected':'')+'>'+x.replaceAll('_',' ')+'</option>').join('')+'</select></td><td><input id="su-'+o.id+'" type="url" value="'+escapeHTML(s.tracking_url||'')+'" placeholder="https://..."></td><td><button class="primary" data-action="save-bazarika-shipment" data-order-id="'+escapeHTML(o.id)+'"Save</button></td></tr>'}).join('')+'</tbody></table></div><p class="muted">Courier API booking is not connected; this screen stores manual booking and tracking information.</p>';
 }else if(which==='orders'){
  const {data:rows,error}=await db.from('orders').select('id,order_number,user_id,status,payment_method,payment_status,subtotal,discount_amount,delivery_fee,total_amount,customer_note,created_at,order_items(id,product_name,quantity,unit_price,line_total,seller_id)').order('created_at',{ascending:false}).limit(100);
  if(error){body.textContent='Orders could not be loaded: '+error.message;return}
  const states=['pending','confirmed','processing','shipped','delivered','cancelled'];
  const total=(rows||[]).reduce((n,o)=>n+Number(o.total_amount||0),0);
  body.innerHTML='<div class="adminstats"><div class="stat"><span class="muted">Orders shown</span><b>'+(rows||[]).length+'</b></div><div class="stat"><span class="muted">Order value shown</span><b>'+money(total)+'</b></div><div class="stat"><span class="muted">Awaiting action</span><b>'+(rows||[]).filter(o=>['pending','confirmed','processing'].includes(o.status)).length+'</b></div></div><div class="field"><label>Find order / customer / product</label><input id="adminOrderSearch" placeholder="Search by order number, customer ID or product" data-action="filter-admin-orders"></div><div class="field"><label>Filter by status</label><select id="adminOrderFilter" data-action="filter-admin-orders"><option value="">All statuses</option>'+states.map(x=>'<option value="'+x+'">'+x.replaceAll('_',' ')+'</option>').join('')+'</select></div><div class="tablewrap"><table><thead><tr><th>Order details</th><th>Items</th><th>Payment</th><th>Amount</th><th>Status / update</th></tr></thead><tbody id="adminOrderRows">'+(rows||[]).map(o=>'<tr data-search="'+escapeHTML([o.order_number,o.user_id,...(o.order_items||[]).map(x=>x.product_name)].join(' ').toLowerCase())+'" data-status="'+escapeHTML(o.status)+'"><td><b>'+escapeHTML(o.order_number||String(o.id).slice(0,8))+'</b><br><small>Customer: '+escapeHTML(String(o.user_id).slice(0,8))+'</small><br><small>'+new Date(o.created_at).toLocaleString()+'</small>'+(o.customer_note?'<br><small>Note: '+escapeHTML(o.customer_note)+'</small>':'')+'</td><td>'+((o.order_items||[]).map(x=>'<div>'+escapeHTML(x.product_name)+' × '+x.quantity+'<br><small>'+money(x.unit_price)+' each · '+money(x.line_total)+'</small></div>').join('<hr style="border:0;border-top:1px solid var(--line)">')||'—')+'</td><td>'+escapeHTML(o.payment_method||'—')+'<br><b>'+escapeHTML(o.payment_status||'—')+'</b></td><td>Subtotal: '+money(o.subtotal)+'<br>Discount: '+money(o.discount_amount)+'<br>Delivery: '+money(o.delivery_fee)+'<br><b>Total: '+money(o.total_amount)+'</b></td><td><b>'+escapeHTML(o.status)+'</b><br><select id="orderStatus-'+o.id+'">'+states.map(st=>'<option value="'+st+'" '+(st===o.status?'selected':'')+'>'+st.replaceAll('_',' ')+'</option>').join('')+'</select><br><button class="primary" style="margin-top:6px" data-action="update-admin-order" data-order-id="'+escapeHTML(o.id)+'"Save status</button></td></tr>').join('')+'</tbody></table></div>'+((rows||[]).length?'':'<div class="empty">No orders have been placed yet. New customer orders will appear here.</div>');

 }else if(which==='products'){
  const {data,error}=await db.from('products').select('id,name,description,price,compare_at_price,sku,stock_quantity,image_url,is_active,is_featured,seller_id,brand,model,condition,warranty,origin_country,specifications,return_policy,shipping_info,created_at,categories(name)').order('created_at',{ascending:false}).limit(500);
  if(error){body.textContent='Product moderation could not load: '+error.message;return}
  const rows=data||[];
function adminProductModerate(button){const id=button.dataset.productId,action=button.dataset.moderation;if(action==="hide")return moderateBazarikaProduct(id,{is_active:false,is_featured:false});if(action==="publish")return moderateBazarikaProduct(id,{is_active:true});if(action==="feature")return moderateBazarikaProduct(id,{is_featured:button.dataset.featured!=="true"});}
async function loadProductModerationHistory(productId){const target=document.getElementById("productHistory-"+productId);if(!target)return;target.textContent="Loading moderation history…";const {data,error}=await db.rpc("bazarika_owner_product_moderation_history",{p_product_id:productId,p_limit:50});if(error){target.textContent="History unavailable: "+error.message;return}const rows=Array.isArray(data)?data:[];if(!rows.length){target.textContent="No moderation changes recorded yet.";return}target.innerHTML=rows.map(r=>{const changes=[];if(r.old_is_active!==r.new_is_active)changes.push("Visibility: "+(r.old_is_active?"Published":"Hidden")+" → "+(r.new_is_active?"Published":"Hidden"));if(r.old_is_featured!==r.new_is_featured)changes.push("Featured: "+(r.old_is_featured?"Yes":"No")+" → "+(r.new_is_featured?"Yes":"No"));return '<div style="padding:6px 0;border-top:1px solid var(--line)"><b>'+escapeHTML(changes.join(" · ")||"Moderation state updated")+'</b><br><small>'+escapeHTML(r.changed_at?new Date(r.changed_at).toLocaleString():"Unknown time")+' · Actor: '+escapeHTML(r.actor_id||"System")+'</small></div>'}).join("")}
   body.innerHTML='<p class="muted">Review every seller listing before publication. Approve safe listings, hide problematic products, and feature selected products. Seller submissions remain hidden until approved.</p><div class="adminstats"><div class="stat"><span class="muted">Products shown</span><b>'+rows.length+'</b></div><div class="stat"><span class="muted">Awaiting approval</span><b>'+rows.filter(x=>!x.is_active).length+'</b></div><div class="stat"><span class="muted">Published</span><b>'+rows.filter(x=>x.is_active).length+'</b></div><div class="stat"><span class="muted">Featured</span><b>'+rows.filter(x=>x.is_featured).length+'</b></div></div><div class="field"><label>Search product / seller / category</label><input id="adminProductSearch" placeholder="Search listings..." data-action="filter-admin-products"></div><div class="field"><label>Moderation filter</label><select id="adminProductFilter" data-action="filter-admin-products"><option value="all">All listings</option><option value="pending">Awaiting approval</option><option value="active">Published</option><option value="featured">Featured</option></select></div><div class="tablewrap"><table><thead><tr><th>Product</th><th>Category / seller</th><th>Price / stock</th><th>Status</th><th>Moderation</th></tr></thead><tbody id="adminProductRows">'+rows.map(x=>'<tr data-search="'+escapeHTML([x.name,x.seller_id,x.categories?.name].join(' ').toLowerCase())+'" data-status="'+(x.is_active?'active':'pending')+'" data-featured="'+(x.is_featured?'yes':'no')+'"><td>'+(x.image_url?'<img decoding="async" src="'+escapeHTML(x.image_url)+'" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:8px;display:block;margin-bottom:6px">':'')+'<b>'+escapeHTML(x.name)+'</b><br><small>'+escapeHTML((x.description||'').slice(0,180))+'</small><br><small>Brand / model: '+escapeHTML([x.brand,x.model].filter(Boolean).join(' / ')||'Not provided')+' · '+escapeHTML(({new:'New',used:'Used',refurbished:'Refurbished'})[x.condition]||'Condition missing')+'</small><br><small>SKU: '+escapeHTML(x.sku||'—')+' · Warranty: '+escapeHTML(x.warranty||'Not stated')+' · Origin: '+escapeHTML(x.origin_country||'Not stated')+'</small><br><small>Specifications: '+escapeHTML(Object.entries(x.specifications||{}).map(([k,v])=>k+': '+v).join(' · ').slice(0,400)||'Not provided')+'</small><br><small>Return: '+escapeHTML(x.return_policy||'Not stated')+' · Shipping: '+escapeHTML(x.shipping_info||'Not stated')+'</small></td><td>'+escapeHTML(x.categories?.name||'Uncategorized')+'<br><small>Seller: '+escapeHTML(x.seller_id||'Platform')+'</small></td><td>'+money(x.price)+'<br><small>Stock: '+x.stock_quantity+'</small></td><td><b>'+(x.is_active?'Published':'Pending / hidden')+'</b><br><small>'+(x.is_featured?'Featured':'Not featured')+'</small></td><td>'+(x.is_active?'<button data-product-id="'+x.id+'" data-action="product-moderation" data-moderation="hide">Hide listing</button>':'<button data-product-id="'+x.id+'" data-action="product-moderation" data-moderation="publish">Approve & publish</button>')+'<br><button style="margin-top:5px" data-product-id="'+x.id+'" data-action="product-moderation" data-moderation="feature" data-featured="'+x.is_featured+'">'+(x.is_featured?'Remove featured':'Mark featured')+'</button><br><button class="navbtn" style="margin-top:5px" data-action="product-moderation-history" data-id="'+escapeHTML(x.id)+'">Moderation history</button><div id="productHistory-'+x.id+'" class="muted" style="font-size:12px;margin-top:6px"></div></td></tr>').join('')+'</tbody></table></div>'+(rows.length?'':'<div class="empty">No product listings yet.</div>');
 }else{
  const {data,error}=await db.from('products').select('id,name,price,stock_quantity,is_active,categories(name)').order('created_at',{ascending:false});
  if(error){body.textContent=error.message;return}
  body.innerHTML='<p class="muted">New seller listings start hidden until you approve them. Review product details before publishing.</p><div class="tablewrap"><table><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Visibility</th><th>Action</th></tr></thead><tbody>'+(data||[]).map(p=>'<tr><td>'+escapeHTML(p.name)+'</td><td>'+escapeHTML(p.categories?.name||'General')+'</td><td>'+money(p.price)+'</td><td><span>'+Number(p.stock_quantity||0)+'</span><br><small class="muted">Seller-managed stock</small></td><td>'+(p.is_active?'Published':'Pending review')+'</td><td><button data-action="set-product-active" data-id="'+escapeHTML(p.id)+'" data-active="'+(!p.is_active)+'">'+(p.is_active?'Unpublish':'Approve & publish')+'</button></td></tr>').join('')+'</tbody></table></div>'+((data||[]).length?'':'<div class="empty">No seller products have been submitted yet.</div>');
 }
}
async function saveBazarikaShipment(orderId){
 const courier_name=document.getElementById('sc-'+orderId)?.value.trim()||'Manual',tracking_number=document.getElementById('st-'+orderId)?.value.trim()||null,raw=document.getElementById('su-'+orderId)?.value.trim()||'',shipment_status=document.getElementById('ss-'+orderId)?.value||'pending';
 let tracking_url=null;if(raw){try{const u=new URL(raw);if(u.protocol!=='https:')throw Error();tracking_url=u.href}catch{alert('Enter a valid HTTPS tracking URL.');return}}
 const changes={order_id:orderId,courier_name,tracking_number,tracking_url,shipment_status,updated_at:new Date().toISOString(),created_by:user.id};
 if(['picked_up','in_transit','out_for_delivery','delivered'].includes(shipment_status))changes.shipped_at=new Date().toISOString();if(shipment_status==='delivered')changes.delivered_at=new Date().toISOString();
 const {error}=await db.from('shopnova_shipments').upsert(changes,{onConflict:'order_id'});if(error){alert('Shipment save failed: '+error.message);return}toast('Tracking saved');await adminTab('tracking');
}

async function adminResolveCustomerDeliveryDispute(orderId,decision){
 const note=(window.prompt('Enter an investigation note (10–1000 characters):')||'').trim();
 if(note.length<10||note.length>1000){alert('Please enter an investigation note between 10 and 1000 characters.');return}
 const action=decision==='release_payout'?'release the seller payout':'keep the seller payout on hold';
 if(!confirm('Confirm decision: '+action+'?'))return;
 const {data,error}=await db.rpc('shopnova_admin_resolve_delivery_dispute',{p_order_id:orderId,p_decision:decision,p_admin_note:note});
 if(error){alert('Dispute resolution failed: '+error.message);return}
 toast(decision==='release_payout'?'Dispute resolved; payout eligibility recalculated':'Dispute reviewed; payout remains on hold');
 await adminTab('customerDisputes');
}
async function reviewSellerDeliveryProof(id,decision){
 const note=document.getElementById("proof-review-note-"+id)?.value.trim()||null;
 if(decision==="rejected"&&!note){alert("Please explain why the proof is rejected so the seller can correct it.");return}
 const promptText=decision==="approved"?"Approve this delivery proof? The order becomes Delivered only when every item has approved evidence.":"Reject this proof and request a replacement from the seller?";
 if(!confirm(promptText))return;
 const {data,error}=await db.rpc("shopnova_admin_review_delivery_proof",{p_fulfillment_id:id,p_decision:decision,p_admin_note:note});
 if(error){alert("Delivery proof review failed: "+error.message);return}
 if(!data?.success){alert("Delivery proof could not be reviewed.");return}
 toast(decision==="approved"?(data.order_delivery?.success?"Proof approved; all order items verified and order marked delivered.":"Proof approved; waiting for the remaining order items."):"Proof rejected; seller can submit a replacement.");
 await adminTab("deliveryProofs");
}
async function reviewReturnRequest(id,status){
 let amount=null,reference=null;
 if(status==='refunded'){
  amount=Number(prompt("Enter the amount actually refunded (BDT):",""));
  if(!Number.isFinite(amount)||amount<=0){alert("Enter a valid refund amount.");return}
  reference=prompt("Enter manual refund transaction/reference number:","");
  if(!reference||!reference.trim()){alert("Refund reference is required.");return}
  if(!confirm("Confirm that you have already sent BDT "+amount.toFixed(2)+" to the customer? This only records the manual refund."))return;
 }
 const {data,error}=await db.rpc("shopnova_admin_review_return_request",{
  p_request_id:id,p_new_status:status,p_refund_amount:amount,
  p_refund_reference:reference,p_admin_note:null
 });
 if(error){alert("Return request update failed: "+error.message);return}
 if(!data?.success){alert("Return request could not be updated.");return}
 toast(status==='refunded'?"Manual refund recorded":("Return request "+status));
 await adminTab("returns");
}

async function loadSellerStatusHistory(sellerId){
 const host=document.getElementById('sellerHistory-'+sellerId);if(!host||!db)return;
 host.textContent='Loading seller status history…';
 const {data,error}=await db.rpc('bazarika_owner_seller_status_history',{p_seller_id:sellerId,p_limit:50});
 if(error){host.textContent='History unavailable. Complete Owner MFA verification and try again.';return}
 const rows=Array.isArray(data)?data:[];
 host.innerHTML=rows.length?'<div class="panel"><b>Seller status history</b>'+rows.map(a=>'<div class="notice">'+escapeHTML(a.old_status||'—')+' → <b>'+escapeHTML(a.new_status||'—')+'</b><br><small>'+ (a.changed_at?new Date(a.changed_at).toLocaleString():'—')+' · Actor: '+escapeHTML(a.actor_id||'—')+'</small></div>').join('')+'</div>':'<div class="notice">No status changes have been recorded yet.</div>';
}
function filterAdminSellers(){const q=(document.getElementById('adminSellerSearch')?.value||'').toLowerCase();document.querySelectorAll('#adminSellerRows tr').forEach(r=>r.style.display=r.dataset.search.includes(q)?'':'none')}
function filterAdminCustomers(){const q=(document.getElementById('adminCustomerSearch')?.value||'').toLowerCase();document.querySelectorAll('#adminCustomerRows tr').forEach(r=>r.style.display=r.dataset.search.includes(q)?'':'none')}
function filterAdminProducts(){const q=(document.getElementById('adminProductSearch')?.value||'').toLowerCase(),f=document.getElementById('adminProductFilter')?.value||'all';document.querySelectorAll('#adminProductRows tr').forEach(r=>{const okq=r.dataset.search.includes(q),oks=f==='all'||(f==='pending'&&r.dataset.status==='pending')||(f==='active'&&r.dataset.status==='active')||(f==='featured'&&r.dataset.featured==='yes');r.style.display=okq&&oks?'':'none'})}
async function moderateBazarikaProduct(id,changes){if(changes.is_active===true&&!confirm('Approve and publish this product listing? Please confirm the product details and image are appropriate.'))return;if(changes.is_active===false&&!confirm('Hide this listing and remove its featured status?'))return;const {error}=await db.from('products').update({...changes,updated_at:new Date().toISOString()}).eq('id',id);if(error){alert('Product moderation failed: '+error.message);return}toast('Product listing updated');await adminTab('products')}
async function reviewSeller(id,status){if(status==='suspended'&&!confirm('Suspend this seller?'))return;const {error}=await db.from('shopnova_sellers').update({status,updated_at:new Date().toISOString()}).eq('user_id',id);if(error){alert('Seller status update failed: '+error.message);return}toast('Seller status: '+status);await adminTab('sellers')}
async function updateOrder(id){
 const status=document.getElementById("orderStatus-"+id)?.value;
 if(!status)return;
 if(status==="cancelled"&&!confirm("Cancel this unpaid order? Reserved stock will be restored automatically."))return;
 const {data,error}=await db.rpc("shopnova_admin_update_order_status",{p_order_id:id,p_new_status:status});
 if(error){alert("Order status update failed: "+error.message);return}
 if(!data?.success){alert("Order status could not be updated.");return}
 toast(data.unchanged?"Order already has this status":"Order status updated and audit history saved");
 await adminTab("orders");
}

function filterAdminOrders(){
 const q=(document.getElementById("adminOrderSearch")?.value||"").trim().toLowerCase();
 const status=document.getElementById("adminOrderFilter")?.value||"";
 document.querySelectorAll("#adminOrderRows tr").forEach(row=>{
  row.style.display=(!q||row.dataset.search.includes(q))&&(!status||row.dataset.status===status)?"":"none";
 });
}
async function addProductForm(){const {data:cats,error}=await db.from("categories").select("id,name").eq("is_active",true).order("sort_order");if(error){alert(error.message);return}modal(`<h2>Add product</h2><div class="field"><label>Product name</label><input id="pName"></div><div class="field"><label>Category</label><select id="pCat">${(cats||[]).map(c=>`<option value="${c.id}">${escapeHTML(c.name)}</option>`).join("")}</select></div><div class="row"><div class="field"><label>Price (BDT)</label><input id="pPrice" type="number" min="1"></div><div class="field"><label>Stock</label><input id="pStock" type="number" min="0" value="1"></div></div><div class="field"><label>Product image (optional, JPG/PNG/WEBP/AVIF, max 5 MB)</label><input id="pImageFile" type="file" accept="image/jpeg,image/png,image/webp,image/avif"></div><div class="field"><label>Or image URL (optional)</label><input id="pImage" type="url"></div><div class="field"><label>Description</label><textarea id="pDesc"></textarea></div><button class="primary" data-action="save-product">Save product</button>`);}
async function saveProduct(){const name=document.getElementById("pName").value.trim(),category_id=document.getElementById("pCat").value,price=Number(document.getElementById("pPrice").value),stock_quantity=Number(document.getElementById("pStock").value),description=document.getElementById("pDesc").value.trim();if(!name||!category_id||!Number.isFinite(price)||price<=0||!Number.isInteger(stock_quantity)||stock_quantity<0){alert("Please enter a name, category, valid price and stock.");return}try{const uploaded=await uploadBazarikaProductImage("pImageFile"),image_url=uploaded||document.getElementById("pImage").value.trim()||null;const slug=name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"-"+Math.random().toString(36).slice(2,7);const {error}=await db.from("products").insert({name,slug,category_id,price,stock_quantity,image_url,description,is_active:true,seller_id:null});if(error)throw error;closeModal();await loadProducts();await adminTab("products");toast("Product added");}catch(e){alert("Product could not be saved: "+e.message)}}

async function openSupport(){
 if(!user){openAuth();return}
 const {data,error}=await db.from("shopnova_support_tickets").select("id,subject,category,message,status,admin_reply,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(30);
 if(error){alert("Support history could not be loaded: "+error.message);return}
 modal('<h2>Customer support</h2><p class="muted">Send a message to A.R.T BAZAR support and track replies here. Keep your ticket ID for reference.</p><button class="primary" data-action="open-support-form">Create support ticket</button>'+(data||[]).map(t=>'<div class="panel"><b>'+escapeHTML(t.subject)+'</b><p class="muted">Ticket #'+escapeHTML(t.id.slice(0,8))+' · '+escapeHTML(t.category)+' · <b>'+escapeHTML(t.status.replaceAll('_',' '))+'</b> · '+new Date(t.created_at).toLocaleDateString()+'</p><p>'+escapeHTML(t.message)+'</p>'+(t.admin_reply?'<div class="notice"><b>Bazarika reply</b><p>'+escapeHTML(t.admin_reply)+'</p></div>':'<p class="muted">Waiting for Bazarika response.</p>')+'</div>').join('')||'<p class="empty">No support tickets yet.</p>');
}
function openSupportForm(){
 modal('<h2>Contact A.R.T BAZAR</h2><div class="field"><label>Subject</label><input id="supportSubject" maxlength="120" placeholder="How can we help?"></div><div class="field"><label>Category</label><select id="supportCategory"><option>Order problem</option><option>Payment</option><option>Return / Refund</option><option>Product issue</option><option>Seller issue</option><option>Account</option><option>Other</option></select></div><div class="field"><label>Message</label><textarea id="supportMessage" maxlength="3000" rows="5" placeholder="Describe your issue (at least 10 characters)"></textarea></div><button class="primary" data-action="submit-support-ticket">Send message</button>');
}
async function submitSupportTicket(){
 const subject=document.getElementById("supportSubject")?.value||"",category=document.getElementById("supportCategory")?.value||"",message=document.getElementById("supportMessage")?.value||"";
 const {data,error}=await db.rpc("shopnova_create_support_ticket",{p_subject:subject,p_category:category,p_message:message});
 if(error){alert("Support ticket failed: "+error.message);return}
 if(!data?.success){alert("Support ticket could not be created.");return}
 toast("Support ticket submitted");await openSupport();
}
function filterAdminSupport(){const q=(document.getElementById('adminSupportSearch')?.value||'').trim().toLowerCase(),status=document.getElementById('adminSupportFilter')?.value||'all';document.querySelectorAll('#adminSupportRows tr').forEach(r=>{r.style.display=r.dataset.search.includes(q)&&(status==='all'||r.dataset.status===status)?'':'none'});}
async function reviewSupportTicket(id,status){
 const input=document.getElementById("supportReply-"+id),reply=input?.value.trim()||"";
 if(reply.length>3000){alert("Reply must be 3,000 characters or fewer.");return}
 if(status==='answered'&&!reply){alert("Write a reply before marking this ticket answered.");return}
 if(status==='closed'&&!confirm("Close this support ticket?"))return;
 const changes={status,updated_at:new Date().toISOString()};
 if(reply)changes.admin_reply=reply;
 const {error}=await db.from("shopnova_support_tickets").update(changes).eq("id",id);
 if(error){alert("Support ticket update failed: "+error.message);return}
 toast(status==='answered'?"Customer reply sent":("Support ticket "+status.replaceAll('_',' ')));
 await adminTab("support");
}
async function openProductReviews(productId){
 const {data,error}=await db.from("shopnova_product_reviews").select("rating,review_text,created_at,admin_reply").eq("product_id",productId).eq("status","published").order("created_at",{ascending:false}).limit(30);
 if(error){alert("Reviews could not be loaded: "+error.message);return}
 const avg=data?.length?(data.reduce((n,r)=>n+Number(r.rating),0)/data.length).toFixed(1):"—";
 modal('<h2>Product reviews</h2><p><b>'+avg+' / 5</b> · '+(data?.length||0)+' published reviews</p>'+(data||[]).map(r=>'<div class="panel"><b>'+('★'.repeat(r.rating))+'</b><p>'+escapeHTML(r.review_text)+'</p>'+(r.admin_reply?'<div class="notice">A.R.T BAZAR reply: '+escapeHTML(r.admin_reply)+'</div>':'')+'<small class="muted">'+new Date(r.created_at).toLocaleDateString()+'</small></div>').join('')||'<p class="empty">No published reviews yet.</p>');
}
function openReviewForm(orderItemId,productId){
 modal('<h2>Write a product review</h2><p class="muted">Only reviews from delivered purchases are accepted. Your review will be published after moderation.</p><div class="field"><label>Rating</label><select id="reviewRating"><option value="5">★★★★★ — Excellent</option><option value="4">★★★★ — Good</option><option value="3">★★★ — Average</option><option value="2">★★ — Poor</option><option value="1">★ — Very poor</option></select></div><div class="field"><label>Your review</label><textarea id="reviewText" maxlength="1200" rows="5" placeholder="Share your experience (at least 5 characters)"></textarea></div><button class="primary" type="button" data-action="submit-product-review" data-order-item-id="'+escapeHTML(orderItemId)+'">Submit review</button>');
}
async function submitProductReview(orderItemId){
 if(!user||!db){alert("Please sign in to submit a review.");return}
 const rating=Number(document.getElementById("reviewRating")?.value),review=(document.getElementById("reviewText")?.value||"").trim();
 if(!Number.isInteger(rating)||rating<1||rating>5){alert("Please select a rating from 1 to 5.");return}
 if(review.length<5||review.length>1200){alert("Review must be between 5 and 1200 characters.");return}
 const {data,error}=await db.rpc("shopnova_submit_product_review",{p_order_item_id:orderItemId,p_rating:rating,p_review_text:review});
 if(error){alert("Review submission failed: "+error.message);return}
 if(!data?.success){alert("Review could not be submitted.");return}
 toast("Review submitted for approval");await customerOrders();
}
async function moderateProductReview(id,status){
 if(!["published","rejected"].includes(status)){alert("Invalid review status.");return}
 if(!confirm(status==="published"?"Publish this customer review?":"Reject this customer review?"))return;
 const {data,error}=await db.rpc("bazarika_staff_moderate_product_review",{p_review_id:id,p_status:status});
 if(error){alert("Review moderation failed. Check staff permission and complete MFA verification: "+error.message);return}
 if(!data?.success){alert("Review could not be moderated.");return}
 toast("Review "+status);await adminTab("reviews");
}
function openProductReport(productId){
 if(!user){alert("Please sign in to report a product.");openAuth();return}
 modal('<h2>Report this product</h2><p class="muted">Reports are private and reviewed by A.R.T BAZAR admins.</p><div class="field"><label>Reason</label><select id="productReportReason"><option>Prohibited or unsafe item</option><option>Counterfeit or misleading listing</option><option>Wrong or misleading information</option><option>Spam or suspicious activity</option><option>Other</option></select></div><div class="field"><label>Details (optional)</label><textarea id="productReportDetails" maxlength="1200" rows="4" placeholder="Tell us what is wrong"></textarea></div><button class="primary" data-action="submit-product-report" data-product-id="'+escapeHTML(productId)+'"Submit report</button>');
}
async function submitProductReport(productId){
 const reason=document.getElementById("productReportReason")?.value,details=(document.getElementById("productReportDetails")?.value||"").trim();
 const {error}=await db.from("shopnova_product_reports").insert({product_id:productId,user_id:user.id,reason,details:details||null});
 if(error){alert("Report could not be submitted: "+error.message);return}
 closeModal();toast("Report submitted privately for admin review");
}
async function updateProductReport(id,status){
 const admin_note=(document.getElementById("reportNote-"+id)?.value||"").trim()||null;
 const {error}=await db.from("shopnova_product_reports").update({status,admin_note,updated_at:new Date().toISOString()}).eq("id",id);
 if(error){alert("Report update failed: "+error.message);return}
 toast("Product report updated");await adminTab("reports");
}
async function customerOrders(){
 if(!user){openAuth();return}
 const {data:orders,error}=await db.from("orders").select("id,order_number,status,payment_method,payment_status,customer_delivery_status,customer_delivery_confirmed_at,customer_delivery_disputed_at,customer_delivery_dispute_reason,subtotal,discount_amount,delivery_fee,total_amount,customer_note,delivery_address_snapshot,created_at,order_items(id,product_id,product_name,quantity,unit_price,line_total)").eq("user_id",user.id).order("created_at",{ascending:false}).limit(50);
 if(error){alert("Orders could not be loaded: "+error.message);return}
 customerOrderCache=orders||[];
 const ids=(orders||[]).map(o=>o.id);
 let paymentByOrder={};
 if(ids.length){
  const paymentResult=await db.from("payments").select("order_id,provider,provider_reference,amount,status,paid_at,created_at").in("order_id",ids).order("created_at",{ascending:true});
  if(paymentResult.error){alert("Payment evidence could not be loaded: "+paymentResult.error.message);return}
  (paymentResult.data||[]).forEach(p=>(paymentByOrder[p.order_id]??=[]).push(p));
 }
 customerOrderCache.forEach(o=>{o.payment_evidence=paymentByOrder[o.id]||[]});
 let returns=[];
 if(ids.length){const result=await db.from("shopnova_return_requests").select("order_id,status,admin_note,refund_amount,refund_reference").in("order_id",ids);if(result.error){alert("Return requests could not be loaded: "+result.error.message);return}returns=result.data||[]}
 const returnByOrder=Object.fromEntries(returns.map(r=>[r.order_id,r]));
 let shipmentByOrder={};if(ids.length){const sr=await db.from('shopnova_shipments').select('order_id,courier_name,tracking_number,tracking_url,shipment_status,updated_at').in('order_id',ids);if(sr.error){alert('Tracking could not be loaded: '+sr.error.message);return}shipmentByOrder=Object.fromEntries((sr.data||[]).map(s=>[s.order_id,s]))}
 let historyByOrder={};if(ids.length){const hr=await db.from('shopnova_order_status_history').select('order_id,old_status,new_status,changed_at').in('order_id',ids).order('changed_at',{ascending:true});if(hr.error){alert('Order history could not be loaded: '+hr.error.message);return}(hr.data||[]).forEach(h=>(historyByOrder[h.order_id]??=[]).push(h))}
 let deliveryEventsByOrder={};if(ids.length){const dr=await db.from('shopnova_customer_delivery_events').select('order_id,event_type,note,created_at').in('order_id',ids).order('created_at',{ascending:true});if(dr.error){alert('Delivery confirmation history could not be loaded: '+dr.error.message);return}(dr.data||[]).forEach(e=>(deliveryEventsByOrder[e.order_id]??=[]).push(e))}
 const orderItemIds=(orders||[]).flatMap(o=>(o.order_items||[]).map(i=>i.id));
 let reviewByItem={};
 if(orderItemIds.length){
  const rr=await db.from('shopnova_product_reviews').select('order_item_id,status,created_at,rating').in('order_item_id',orderItemIds);
  if(rr.error){alert('Your review status could not be loaded: '+rr.error.message);return}
  reviewByItem=Object.fromEntries((rr.data||[]).map(r=>[r.order_item_id,r]));
 }
 let fulfillmentAuditByItem={};
 if(orderItemIds.length){const ar=await db.from('shopnova_seller_fulfillment_audit').select('order_item_id,event_type,new_status,courier_name,tracking_number,tracking_url,created_at').in('order_item_id',orderItemIds).order('created_at',{ascending:true});if(ar.error){alert('Seller fulfillment timeline could not be loaded: '+ar.error.message);return}(ar.data||[]).forEach(e=>(fulfillmentAuditByItem[e.order_item_id]??=[]).push(e))}
 let deliveryProofByItem={};
 if(orderItemIds.length){
  const pr=await db.from('shopnova_seller_fulfillments').select('order_item_id,status,delivery_proof_path,delivery_proof_submitted_at,courier_name,tracking_number,proof_review_status').in('order_item_id',orderItemIds);
  if(pr.error){alert('Delivery proof details could not be loaded: '+pr.error.message);return}
  for(const proof of (pr.data||[])){
   if(!proof.delivery_proof_path)continue;
   const signed=await db.storage.from('bazarika-delivery-proofs').createSignedUrl(proof.delivery_proof_path,3600);
   if(signed.error){console.warn('A delivery proof could not be opened:',signed.error.message);continue}
   deliveryProofByItem[proof.order_item_id]={...proof,signedUrl:signed.data?.signedUrl||''};
  }
 }
 modal('<h2>My orders</h2>'+(orders||[]).map(o=>{const rs=returnByOrder[o.id],ship=shipmentByOrder[o.id],history=historyByOrder[o.id]||[],deliveryEvents=deliveryEventsByOrder[o.id]||[],paymentEvidence=paymentByOrder[o.id]||[];const deliveryEventHtml=deliveryEvents.length?'<div class="notice"><b>Delivery confirmation & dispute history</b>'+deliveryEvents.map(e=>'<p>✓ '+escapeHTML((e.event_type||'update').replaceAll('_',' '))+(e.note?' · '+escapeHTML(e.note):'')+'<br><small class="muted">'+new Date(e.created_at).toLocaleString()+'</small></p>').join('')+'</div>':'';const paymentHtml=paymentEvidence.length?'<div class="notice"><b>Payment transaction evidence</b>'+paymentEvidence.map(p=>'<p>'+escapeHTML(p.provider||o.payment_method||'Gateway')+' · '+escapeHTML(p.status)+' · '+money(p.amount)+'<br><small>Reference: '+escapeHTML(p.provider_reference||'Not supplied')+(p.paid_at?' · Paid: '+new Date(p.paid_at).toLocaleString():' · Recorded: '+new Date(p.created_at).toLocaleString())+'</small></p>').join('')+'</div>':'<p class="muted">No gateway transaction record is available for this order yet. This may be normal for cash on delivery or an unpaid/failed attempt.</p>';const timeline=history.length?'<div class="notice"><b>Order status history</b>'+history.map(h=>'<p>✓ '+escapeHTML((h.old_status||'created').replaceAll('_',' '))+' → <b>'+escapeHTML(h.new_status.replaceAll('_',' '))+'</b><br><small class="muted">'+new Date(h.changed_at).toLocaleString()+'</small></p>').join('')+'</div>':'<p class="muted">Status updates will appear here as your order progresses.</p>';const sellerProgress=(o.order_items||[]).map(i=>{const events=fulfillmentAuditByItem[i.id]||[];if(!events.length)return '';const latest=events[events.length-1];return '<div class="notice"><b>Seller progress · '+escapeHTML((latest.new_status||latest.event_type).replaceAll('_',' '))+'</b>'+events.map(e=>'<p>✓ '+escapeHTML((e.new_status||e.event_type).replaceAll('_',' '))+(e.courier_name?' · '+escapeHTML(e.courier_name):'')+(e.tracking_number?' · Tracking '+escapeHTML(e.tracking_number):'')+'<br><small class="muted">'+new Date(e.created_at).toLocaleString()+'</small></p>').join('')+(safeTrackingHref(latest.tracking_url)?'<a href="'+escapeHTML(safeTrackingHref(latest.tracking_url))+'" target="_blank" rel="noopener noreferrer">Track this item</a>':'')+'</div>'}).join('');const proofHtml=(o.order_items||[]).map(i=>{const p=deliveryProofByItem[i.id];if(!p||!p.signedUrl)return '';const url=escapeHTML(p.signedUrl);const isPdf=/\.pdf(?:$|\?)/i.test(p.delivery_proof_path||'');return '<div class="notice"><b>Seller delivery proof · '+escapeHTML(i.product_name)+'</b><p class="muted">Submitted '+(p.delivery_proof_submitted_at?new Date(p.delivery_proof_submitted_at).toLocaleString():'')+' · Review: '+escapeHTML(p.proof_review_status||'pending')+'</p>'+(p.courier_name?'<p>Courier: '+escapeHTML(p.courier_name)+(p.tracking_number?' · Tracking: '+escapeHTML(p.tracking_number):'')+'</p>':'')+(isPdf?'<a href="'+url+'" target="_blank" rel="noopener noreferrer">Open delivery document (PDF)</a>':'<a href="'+url+'" target="_blank" rel="noopener noreferrer"><img decoding="async" src="'+url+'" alt="Seller delivery proof" loading="lazy" style="display:block;max-width:220px;max-height:180px;object-fit:contain;border:1px solid #dce9e2;border-radius:10px;background:#fff;padding:4px"></a>')+'<p class="muted">This is seller-submitted evidence and does not by itself mean Bazarika has confirmed delivery.</p></div>'}).join('');return '<div class="panel"><b>Order '+escapeHTML(o.order_number||String(o.id).slice(0,8))+'</b><div class="muted">'+new Date(o.created_at).toLocaleString()+'</div><p>Status: <b>'+escapeHTML(o.status)+'</b> · Payment: '+escapeHTML(o.payment_status)+'</p>'+(o.status==='delivered'&&o.customer_delivery_status==='awaiting_confirmation'?'<div class="notice"><b>পণ্য হাতে পেয়েছেন?</b><p>পণ্য ঠিকভাবে পেয়ে থাকলে confirmation দিন। কোনো সমস্যা থাকলে delivery-এর ৭ দিনের মধ্যে report করুন।</p><button class="primary" data-action="confirm-customer-delivery" data-order-id="'+escapeHTML(o.id)+'"পণ্য পেয়েছি</button> <button class="navbtn" data-action="open-customer-delivery-dispute" data-order-id="'+escapeHTML(o.id)+'"সমস্যা রিপোর্ট</button></div>':o.customer_delivery_status==='disputed'?'<div class="notice danger"><b>Delivery dispute under review</b><p>'+escapeHTML(o.customer_delivery_dispute_reason||'Your report has been recorded.')+'</p></div>':o.customer_delivery_status==='confirmed'?'<div class="notice success">Delivery confirmed by you on '+(o.customer_delivery_confirmed_at?new Date(o.customer_delivery_confirmed_at).toLocaleString():'')+'</div>':'')+paymentHtml+timeline+deliveryEventHtml+sellerProgress+proofHtml+(o.status==='pending'&&['unpaid','pending','failed'].includes(o.payment_status)&&['moneybag','sslcommerz'].includes(o.payment_method)?'<button class="primary" data-action="retry-online-payment" data-order-id="'+escapeHTML(o.id)+'" data-method="'+escapeHTML(o.payment_method)+'"Pay now</button>':'')+(o.status==='pending'&&o.payment_method==='cash_on_delivery'&&o.payment_status==='unpaid'?'<button class="danger" data-action="cancel-customer-order" data-order-id="'+escapeHTML(o.id)+'"Cancel order</button>':'')+(o.status==='delivered'&&!rs?'<button data-action="open-return-request" data-order-id="'+escapeHTML(o.id)+'"Request return</button>':rs?'<div class="notice">Return request: <b>'+escapeHTML(rs.status)+'</b>'+(rs.admin_note?'<p>Bazarika update: '+escapeHTML(rs.admin_note)+'</p>':'')+(rs.status==='refunded'?'<p>Refund recorded: '+money(rs.refund_amount)+' · Reference: '+escapeHTML(rs.refund_reference||'—')+'</p>':'')+'</div>':'')+((o.order_items||[]).map(i=>'<div class="cartline"><span>'+escapeHTML(i.product_name)+' × '+i.quantity+'</span><b>'+money(i.line_total)+'</b></div>'+(o.status==='delivered'&&i.product_id?(reviewByItem[i.id]?'<div class="muted">Review: <b>'+escapeHTML(reviewByItem[i.id].status.replaceAll('_',' '))+'</b> · '+Number(reviewByItem[i.id].rating)+'/5'+(reviewByItem[i.id].status==='pending'?' · awaiting moderation':reviewByItem[i.id].status==='published'?' · visible to shoppers':' · not published')+'</div>':'<button class="navbtn" data-action="open-review-form" data-item-id="'+escapeHTML(i.id)+'" data-product-id="'+escapeHTML(i.product_id)+'"Write a review</button>'):'')).join(''))+(ship?'<div class="notice"><b>Courier tracking</b><p>'+escapeHTML(ship.courier_name)+' · '+escapeHTML(ship.shipment_status.replaceAll('_',' '))+'</p>'+(ship.tracking_number?'<p>Tracking ID: <b>'+escapeHTML(ship.tracking_number)+'</b></p>':'')+(safeTrackingHref(ship.tracking_url)?'<a href="'+escapeHTML(safeTrackingHref(ship.tracking_url))+'" target="_blank" rel="noopener noreferrer">Track parcel</a>':'')+'<small class="muted">Updated '+new Date(ship.updated_at).toLocaleString()+'</small></div>':'')+'<p><b>Total: '+money(o.total_amount)+'</b></p><button class="navbtn" data-action="print-order-invoice" data-order-id="'+escapeHTML(o.id)+'"View / Print invoice</button></div>'}).join('')||'<div class="empty">You have not placed any orders yet.</div>');
}
async function confirmCustomerDelivery(orderId){
 if(!user){openAuth();return}
 if(!confirm('আপনি কি নিশ্চিত যে অর্ডারের পণ্য হাতে পেয়েছেন?'))return;
 const {data,error}=await db.rpc('shopnova_customer_confirm_delivery',{p_order_id:orderId});
 if(error){alert('Delivery confirmation failed: '+error.message);return}
 toast(data?.already_confirmed?'Delivery was already confirmed':'পণ্য পাওয়ার বিষয়টি নিশ্চিত হয়েছে');
 await customerOrders();
}
function openCustomerDeliveryDispute(orderId){
 if(!user){openAuth();return}
 modal('<h2>Report a delivery problem</h2><p class="muted">পণ্য না পাওয়া, ভুল পণ্য বা ক্ষতিগ্রস্ত পণ্য—সমস্যাটি বিস্তারিত লিখুন। Delivery-এর ৭ দিনের মধ্যে report করতে হবে।</p><div class="field"><label>Problem details</label><textarea id="customerDeliveryDisputeReason" maxlength="1000" rows="5" placeholder="Describe the delivery issue (at least 10 characters)"></textarea></div><button class="primary" data-action="submit-customer-delivery-dispute" data-order-id="'+escapeHTML(orderId)+'">Submit dispute</button>');
}
async function submitCustomerDeliveryDispute(orderId){
 const reason=(document.getElementById('customerDeliveryDisputeReason')?.value||'').trim();
 if(reason.length<10||reason.length>1000){alert('Please describe the problem in 10 to 1000 characters.');return}
 if(!confirm('Submit this delivery dispute? The related seller payout will be put on hold while it is reviewed.'))return;
 const {data,error}=await db.rpc('shopnova_customer_dispute_delivery',{p_order_id:orderId,p_reason:reason});
 if(error){alert('Dispute could not be submitted: '+error.message);return}
 closeModal();toast('Delivery dispute submitted. Related seller payout is on hold.');
 await customerOrders();
}
function printOrderInvoice(orderId){
 const order=customerOrderCache.find(o=>String(o.id)===String(orderId));
 if(!order){alert("Order details are unavailable. Please reopen My Orders.");return}
 const w=window.open("","_blank","width=900,height=720");
 if(!w){alert("Please allow pop-ups to print your invoice.");return}
 w.opener=null;
 const items=(order.order_items||[]).map(i=>'<tr><td>'+escapeHTML(i.product_name)+'</td><td>'+Number(i.quantity||0)+'</td><td>'+money(i.unit_price)+'</td><td>'+money(i.line_total)+'</td></tr>').join("");
 const paymentEvidence=(order.payment_evidence||[]).map(p=>'<p>'+escapeHTML(p.provider||order.payment_method||'Gateway')+' · '+escapeHTML(p.status)+' · '+money(p.amount)+' · Reference: '+escapeHTML(p.provider_reference||'Not supplied')+(p.paid_at?' · '+new Date(p.paid_at).toLocaleString():'')+'</p>').join('')||'<p>No gateway transaction record is available.</p>';
 const subtotal=order.subtotal??(order.order_items||[]).reduce((n,i)=>n+Number(i.line_total||0),0),discount=Number(order.discount_amount||0),delivery=Number(order.delivery_fee||0),address=order.delivery_address_snapshot||{};
 w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>A.R.T BAZAR invoice</title><style>body{font:14px Arial;color:#172033;margin:36px;line-height:1.5}.head{display:flex;justify-content:space-between;border-bottom:2px solid #222;padding-bottom:18px}.brand{font-size:26px;font-weight:800;color:#4f46e5}.muted{color:#667085}table{width:100%;border-collapse:collapse;margin-top:28px}th,td{padding:12px 8px;border-bottom:1px solid #ddd;text-align:left}th{background:#f4f5f8}.totals{margin:24px 0 0 auto;width:320px}.totals div{display:flex;justify-content:space-between;padding:6px 0}.grand{font-size:18px;font-weight:bold;border-top:2px solid #222;padding-top:12px}@media print{body{margin:12mm}.actions{display:none}}</style></head><body><div class="head"><div><div class="brand">A.R.T BAZAR</div><div class="muted">Marketplace invoice</div></div><div><b>Invoice</b><br>'+escapeHTML(order.order_number||String(order.id).slice(0,8))+'<br>'+new Date(order.created_at).toLocaleString()+'</div></div><p><b>Customer:</b> '+escapeHTML(user?.email||"A.R.T BAZAR customer")+'<br><b>Status:</b> '+escapeHTML(order.status)+'<br><b>Payment:</b> '+escapeHTML(order.payment_method||"—")+' · '+escapeHTML(order.payment_status||"—")+'</p><h3>Delivery address</h3><p>'+escapeHTML(address.recipient_name||'—')+'<br>'+escapeHTML(address.phone||'—')+'<br>'+escapeHTML([address.address_line,address.area,address.city,address.postal_code,address.country].filter(Boolean).join(', ')||'Address snapshot unavailable')+'</p><h3>Payment transaction evidence</h3>'+paymentEvidence+'<table><thead><tr><th>Product</th><th>Qty</th><th>Unit price</th><th>Line total</th></tr></thead><tbody>'+items+'</tbody></table><div class="totals"><div><span>Subtotal</span><b>'+money(subtotal)+'</b></div><div><span>Discount</span><b>− '+money(discount)+'</b></div><div><span>Delivery</span><b>'+money(delivery)+'</b></div><div class="grand"><span>Total</span><span>'+money(order.total_amount)+'</span></div></div>'+(order.customer_note?'<p><b>Delivery instructions:</b> '+escapeHTML(order.customer_note)+'</p>':"")+'<p class="muted">Thank you for shopping with A.R.T BAZAR.</p><div class="actions"><button data-action="print-invoice">Print / Save as PDF</button></div></body></html>');
 w.document.close();
}
async function openReturnRequest(orderId){
 if(!user){openAuth();return}
 modal('<h2>Request a return</h2><p class="muted">Return requests are reviewed by A.R.T BAZAR. Refunds are not automatic.</p><div class="field"><label>Reason</label><select id="returnReason"><option value="Damaged item">Damaged item</option><option value="Wrong item received">Wrong item received</option><option value="Missing parts">Missing parts</option><option value="Item not as described">Item not as described</option><option value="Other">Other</option></select></div><div class="field"><label>Details (optional)</label><textarea id="returnNote" maxlength="1500" placeholder="Describe the issue"></textarea></div><button class="primary" data-action="submit-return-request" data-order-id="'+escapeHTML(orderId)+'">Submit return request</button>');
}
async function submitReturnRequest(orderId){
 const reason=document.getElementById("returnReason")?.value,note=document.getElementById("returnNote")?.value||"";
 if(!reason){alert("Select a return reason.");return}
 const {data,error}=await db.rpc("shopnova_request_return",{p_order_id:orderId,p_reason:reason,p_customer_note:note});
 if(error){alert("Return request failed: "+error.message);return}
 if(!data?.success){alert("Return request could not be submitted.");return}
 toast("Return request submitted");
 await customerOrders();
}
const bazarikaPaymentRetryBusy=new Set();
async function retryOnlinePayment(orderId,provider){
 if(!user){openAuth();return}
 if(!['moneybag','sslcommerz'].includes(provider)){alert('Invalid payment provider.');return}
 if(bazarikaPaymentRetryBusy.has(orderId))return;
 bazarikaPaymentRetryBusy.add(orderId);
 try{
  const functionName=provider==='moneybag'?'shopnova-moneybag-payment':'shopnova-payment';
  const {data,error}=await db.functions.invoke(functionName,{body:{order_id:orderId}});
  if(error||!data?.payment_url){alert(data?.error||error?.message||'Payment could not be started. Your order remains unpaid.');return}
  const gatewayUrl=safeHttpsUrl(data.payment_url);
  if(!gatewayUrl){alert("The payment provider returned an invalid secure checkout link. Your order remains unpaid.");return}
  // Remove only quantities already reserved by this order; preserve newer cart additions.
  const order=(customerOrderCache||[]).find(o=>String(o.id)===String(orderId));
  if(order?.order_items?.length){
   for(const item of order.order_items){
    const line=cart.find(x=>String(x.id)===String(item.product_id));
    if(!line)continue;
    line.qty=Math.max(0,Number(line.qty||0)-Number(item.quantity||0));
   }
   cart=cart.filter(x=>Number(x.qty)>0);
   saveCart();
  }
  window.location.assign(gatewayUrl);
 }catch(e){alert(e?.message||'Payment could not be started. Your order remains unpaid.')}
 finally{bazarikaPaymentRetryBusy.delete(orderId)}
}
async function cancelCustomerOrder(orderId){
 if(!user){openAuth();return}
 if(!confirm("Cancel this pending order? The reserved stock will be returned."))return;
 const {data,error}=await db.rpc("shopnova_cancel_order",{p_order_id:orderId});
 if(error){alert("Order cancellation failed: "+error.message);return}
 if(!data?.success){alert("Order could not be cancelled.");return}
 toast("Order cancelled and stock restored");
 await customerOrders();
}
async function openSeller(){
 if(!user){openAuth();return}
 if(!isBazarikaEmailVerified()){
  modal("<h2>Verify your email first</h2><p class='muted'>Seller applications require a verified email address.</p><button class='primary' data-action="resend-email-verification"Resend verification email</button><button class='navbtn' data-action="open-customer-account"Account security</button><div id='emailVerifyMessage' class='muted' role='status'></div>");
  return;
 }
 const {data:profile,error:profileError}=await db.from("profiles").select("phone,phone_verified_at").eq("id",user.id).maybeSingle();
 if(profileError){alert("Account verification status could not be loaded. Please try again.");return}
 if(!profile?.phone||!profile.phone_verified_at){
  modal("<h2>Verify your phone first</h2><p class='muted'>A verified phone number is required before applying as a seller. This helps protect seller accounts and buyers.</p><button class='primary' data-action="open-customer-account">Open account &amp; verify phone</button>");
  return;
 }
 const {data,error}=await db.from("shopnova_sellers").select("user_id,store_name,description,status").eq("user_id",user.id).maybeSingle();
 if(error){alert("Seller profile could not be loaded: "+error.message);return}
 if(data){document.getElementById("sellerStatus").textContent="Seller application: "+data.status+" · "+data.store_name;await openSellerKyc();return}
 modal(`<h2>Apply to become a seller</h2><p class="muted">Your store will be reviewed by A.R.T BAZAR before you can publish products. Your verified account phone will be used; it cannot be replaced with an unverified number.</p><div class="field"><label>Store name</label><input id="sName" maxlength="80" placeholder="Your store name"></div><div class="field"><label>Verified phone number</label><input id="sPhone" value="${escapeHTML(profile.phone)}" readonly aria-readonly="true"></div><div class="field"><label>Store description</label><textarea id="sDesc" maxlength="500" placeholder="What will you sell?"></textarea></div><div class="panel" style="margin:14px 0"><h3>Seller Agreement · v1.0</h3><p><b>10% commission:</b> charged on seller product item subtotal recorded at checkout; A.R.T-owned products have no seller commission. Approved refunds may adjust proceeds proportionately.</p><p><b>Payout:</b> eligible delivered and paid orders only, after customer confirmation or configured 7-day release condition, subject to return/dispute and payout checks. No instant payout promise.</p><p><b>Your responsibilities:</b> truthful identity and listings, lawful goods, accurate stock/prices, safe packaging, timely courier handover, customer-data protection, and cooperation with returns and complaints.</p><p><b>Risk:</b> you bear ordinary business losses attributable to your seller activity. This does not remove A.R.T’s own legal duties or customers’ statutory rights.</p><p class="muted">Complete agreement: <a href="/policies.html#seller-agreement" target="_blank" rel="noopener">Seller Agreement &amp; Commission Policy</a>.</p><label style="display:flex;gap:10px;align-items:flex-start"><input id="sellerAgreementAccepted" type="checkbox" style="margin-top:6px"><span>I have read and agree to the current A.R.T BAZAR Seller Agreement (v1.0).</span></label></div><button class="primary" style="width:100%" data-action="submit-seller-application">Accept agreement &amp; submit application</button>`);
}
async function openSellerKyc(){
 const {data,error}=await db.from("shopnova_seller_kyc").select("status,admin_note,submitted_at,legal_name,business_type,business_address").eq("user_id",user.id).maybeSingle();
 if(error){alert("Verification status could not be loaded: "+error.message);return}
 const isResubmission=data?.status==="rejected";
 if(data&&!isResubmission){modal("<h2>Seller identity verification</h2><div class='notice'>Your verification status: <b>"+escapeHTML(data.status)+"</b></div>"+(data.admin_note?"<p>Admin note: "+escapeHTML(data.admin_note)+"</p>":"")+"<p class='muted'>Submitted: "+new Date(data.submitted_at).toLocaleString()+"</p>");return}
 const intro=isResubmission?"Your previous application was rejected. Review the admin note, correct the details and submit updated evidence. Earlier documents remain in the review history.":"Submit your identity details for seller review.";
 modal(`<h2>Seller identity verification</h2><p class="muted">${intro}</p>`+(isResubmission&&data.admin_note?"<div class='notice danger'>Admin feedback: "+escapeHTML(data.admin_note)+"</div>":"")+ (isResubmission?"<input id='kycResubmission' type='hidden' value='true'>":"")+`
 <div class="field"><label>Legal name</label><input id="kycLegalName" maxlength="120" value="${isResubmission?escapeHTML(data.legal_name):""}"></div>
 <div class="field"><label>Business type</label><select id="kycBusinessType"><option value="individual" ${isResubmission&&data.business_type==="individual"?"selected":""}>Individual</option><option value="sole_proprietor" ${isResubmission&&data.business_type==="sole_proprietor"?"selected":""}>Sole proprietor</option><option value="company" ${isResubmission&&data.business_type==="company"?"selected":""}>Registered company</option></select></div>
 <div class="field"><label>Business address</label><textarea id="kycAddress" maxlength="500">${isResubmission?escapeHTML(data.business_address):""}</textarea></div>
 <div class="field"><label>National ID number (10, 13 or 17 digits)</label><input id="kycNidNumber" inputmode="numeric" autocomplete="off" maxlength="24" value=""><p class="muted">Used only to create a one-way keyed duplicate-check fingerprint. The full number is processed only for this check and is not stored in profile or KYC records; only the last four digits and protected fingerprint are retained.</p></div>
 <div class="field"><label>New identity document (PDF/JPG/PNG/WEBP, max 5 MB)</label><input id="kycNidFile" type="file" accept="image/jpeg,image/png,image/webp,application/pdf"></div>
 <div class="field"><label>New trade license (optional)</label><input id="kycTradeFile" type="file" accept="image/jpeg,image/png,image/webp,application/pdf"></div>
 <p class="muted">Documents are private. Previously submitted evidence is preserved in the review history.</p>
 <button class="primary" data-action="submit-seller-kyc">${isResubmission?"Submit corrected application":"Submit verification"}</button><div id="kycMessage" class="muted"></div>`);
}
async function uploadSellerKycFile(file,label){
 if(!file)return null;
 if(!user?.id)throw new Error("Please sign in again before uploading verification documents.");
 if(!["image/jpeg","image/png","image/webp","application/pdf"].includes(file.type)||file.size>5242880)throw new Error(label+" must be PDF/JPG/PNG/WEBP under 5 MB.");
 const ext=file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g,"");
 if(!["jpg","jpeg","png","webp","pdf"].includes(ext))throw new Error(label+" has an unsupported file extension.");
 const path=user.id+"/"+crypto.randomUUID()+"."+ext;
 const {error}=await db.storage.from("bazarika-seller-kyc").upload(path,file,{upsert:false,contentType:file.type});
 if(error)throw error;return path;
}
async function cleanupUnsubmittedSellerKycFiles(paths){
 const safePaths=[...new Set((paths||[]).filter(path=>typeof path==="string"&&user?.id&&path.startsWith(user.id+"/")&&!path.includes("..")))];
 if(!safePaths.length)return null;
 const {error}=await db.storage.from("bazarika-seller-kyc").remove(safePaths);
 return error||null;
}
async function submitSellerKyc(){
 const msg=document.getElementById("kycMessage");
 const legal_name=document.getElementById("kycLegalName")?.value.trim()||"";
 const business_type=document.getElementById("kycBusinessType")?.value||"individual";
 const business_address=document.getElementById("kycAddress")?.value.trim()||"";
 const nid_number=(document.getElementById("kycNidNumber")?.value||"").replace(/\D/g,"");
 const nidFile=document.getElementById("kycNidFile")?.files?.[0],tradeFile=document.getElementById("kycTradeFile")?.files?.[0];
 if(legal_name.length<2||!business_address||![10,13,17].includes(nid_number.length)||!nidFile){msg.textContent="Enter a valid 10, 13 or 17 digit NID number and attach your ID document.";return}
 const button=document.querySelector("#modal .primary");if(button)button.disabled=true;msg.textContent="Uploading securely…";
 const uploadedPaths=[];
 try{
  const nid_document_path=await uploadSellerKycFile(nidFile,"Identity document");
  if(nid_document_path)uploadedPaths.push(nid_document_path);
  const trade_license_path=await uploadSellerKycFile(tradeFile,"Trade license");
  if(trade_license_path)uploadedPaths.push(trade_license_path);
  const isResubmission=document.getElementById("kycResubmission")?.value==="true";
  if(isResubmission){
   const {data,error}=await db.rpc("bazarika_resubmit_seller_kyc_v2",{p_legal_name:legal_name,p_business_type:business_type,p_business_address:business_address,p_nid_number:nid_number,p_nid_document_path:nid_document_path,p_trade_license_path:trade_license_path});
   if(error)throw error;if(!data?.success)throw new Error("Resubmission could not be confirmed.");
  }else{
   const {error}=await db.rpc("bazarika_submit_seller_kyc_v2",{p_legal_name:legal_name,p_business_type:business_type,p_business_address:business_address,p_nid_number:nid_number,p_nid_document_path:nid_document_path,p_trade_license_path:trade_license_path});
   if(error)throw error;
  }
  modal("<h2>Verification submitted</h2><p>Your documents are submitted for admin review. Product publishing remains locked until seller approval.</p>");
 }catch(error){
  const cleanupError=await cleanupUnsubmittedSellerKycFiles(uploadedPaths);
  msg.textContent="Submission failed: "+(error?.message||"Please try again.")+(cleanupError?" Some temporary files could not be removed automatically; please contact support.":" Temporary uploads were cleaned up where safe.");
  if(cleanupError)console.warn("Bazarika KYC temporary-file cleanup failed:",cleanupError);
 }finally{if(button)button.disabled=false}
}
async function openSellerKycDocument(path){
 if(user?.app_metadata?.role!=="admin")return;
 const {data,error}=await db.storage.from("bazarika-seller-kyc").createSignedUrl(path,60);
 if(error){alert(error.message);return}window.open(data.signedUrl,"_blank","noopener");
}
async function reviewSellerKyc(userId,status){
 const note=document.getElementById("kyc-admin-note-"+userId)?.value.trim()||"";
 if(!["under_review","approved","rejected"].includes(status))return;
 if(status==="rejected"&&note.length<5){alert("Add a reason before rejecting.");return}
 const buttons=[...document.querySelectorAll("#sellerKycReview button")];
 buttons.forEach(button=>button.disabled=true);
 try{
  const {data,error}=await db.rpc("bazarika_review_seller_kyc",{p_user_id:userId,p_status:status,p_admin_note:note||null});
  if(error)throw error;
  if(!data?.success)throw new Error("The review could not be confirmed.");
  toast("Verification updated");adminTab("sellers");
 }catch(error){
  alert("Verification update failed: "+error.message);
  buttons.forEach(button=>button.disabled=false);
 }
}
async function loadSellerKycAdmin(){
 if(user?.app_metadata?.role!=="admin"){alert("Admin access required.");return}
 const host=document.getElementById("sellerKycReview");if(!host)return;
 host.textContent="Loading…";
 const {data,error}=await db.from("shopnova_seller_kyc").select("user_id,legal_name,business_type,business_address,nid_last4,nid_document_path,trade_license_path,status,admin_note,submitted_at").order("submitted_at",{ascending:false});
 if(error){host.textContent=error.message;return}
 const rows=data||[];
 const [{data:verification,error:verificationError},{data:identitySignals,error:identityError}]=await Promise.all([
  db.rpc("bazarika_owner_verification_dashboard",{p_limit:100}),
  db.rpc("bazarika_owner_identity_review_queue",{p_limit:100})
 ]);
 if(verificationError){host.textContent="Unified verification dashboard could not be loaded: "+verificationError.message;return}
 if(identityError){host.textContent="Identity duplicate-review signals could not be loaded: "+identityError.message;return}
 const verificationSummary=verification?.summary||{};
 const verificationAccounts=verification?.accounts||[];
 const duplicateSignals=identitySignals||[];
 const {data:customerIdentityRows,error:customerIdentityError}=await db.from("shopnova_customer_identity_submissions").select("id,user_id,document_type,legal_name,document_last4,document_front_path,document_back_path,status,admin_note,submitted_at").in("status",["pending","under_review"]).order("submitted_at",{ascending:true}).limit(100);
 if(customerIdentityError){host.textContent="Customer identity review queue could not be loaded: "+customerIdentityError.message;return}
 const customerIdentityCards=[];
 for(const r of (customerIdentityRows||[])){
  const front=await db.storage.from("bazarika-customer-identity").createSignedUrl(r.document_front_path,600);
  const back=r.document_back_path?await db.storage.from("bazarika-customer-identity").createSignedUrl(r.document_back_path,600):null;
  const preview=(result,path,label)=>{const url=result?.data?.signedUrl||"";if(!url)return "<p class='notice danger'>"+label+" unavailable or access denied.</p>";return /\.pdf$/i.test(path)?"<a href='"+escapeHTML(url)+"' target='_blank' rel='noopener noreferrer'>Open "+label+" PDF</a>":"<a href='"+escapeHTML(url)+"' target='_blank' rel='noopener noreferrer'><img decoding="async" src='"+escapeHTML(url)+"' alt='"+label+"' loading='lazy' style='max-width:220px;max-height:180px;object-fit:contain'></a>"};
  customerIdentityCards.push("<div class='panel'><b>"+escapeHTML(r.legal_name)+"</b><p>"+escapeHTML(r.document_type)+" · document ending "+escapeHTML(r.document_last4)+" · "+escapeHTML(r.user_id)+"</p><p>Submitted: "+new Date(r.submitted_at).toLocaleString()+" · "+escapeHTML(r.status)+"</p>"+preview(front,r.document_front_path,"Front document")+(r.document_back_path?preview(back,r.document_back_path,"Back document"):"")+"<div class='field'><label>Required review note</label><textarea id='customer-identity-note-"+r.id+"' maxlength='1000' rows='2'>"+escapeHTML(r.admin_note||"")+"</textarea></div><button data-action='review-customer-identity' data-id='"+escapeHTML(r.id)+"' data-status='under_review'>Mark under review</button> <button class='primary' data-action='review-customer-identity' data-id='"+escapeHTML(r.id)+"' data-status='verified'>Verify identity</button> <button data-action='review-customer-identity' data-id='"+escapeHTML(r.id)+"' data-status='rejected'>Reject</button></div>");
 }
 const {data:history,error:historyError}=await db.from("shopnova_seller_kyc_history").select("user_id,submission_version,legal_name,status,admin_note,nid_document_path,trade_license_path,archived_at").order("archived_at",{ascending:false}).limit(200);
 if(historyError){host.textContent="KYC history could not be loaded: "+historyError.message;return}
 host.innerHTML="<h3>Customer identity review queue</h3>"+(customerIdentityCards.length?customerIdentityCards.join(""):"<div class='empty'>No customer identity submissions awaiting review.</div>")+"<h3 style='margin-top:20px'>Customer & Seller Verification Overview</h3><div class='grid grid-3'><div class='panel'><b>"+(verificationSummary.total_accounts||0)+"</b><p>Accounts</p></div><div class='panel'><b>"+(verificationSummary.email_verified||0)+" / "+(verificationSummary.total_accounts||0)+"</b><p>Email verified</p></div><div class='panel'><b>"+(verificationSummary.phone_verified||0)+" / "+(verificationSummary.total_accounts||0)+"</b><p>Phone verified</p></div><div class='panel'><b>"+(verificationSummary.customer_identity_pending||0)+"</b><p>Customer identity pending</p></div><div class='panel'><b>"+(verificationSummary.customer_identity_verified||0)+"</b><p>Customer identity verified</p></div><div class='panel'><b>"+(verificationSummary.seller_kyc_pending||0)+"</b><p>Seller KYC pending</p></div><div class='panel'><b>"+(verificationSummary.seller_kyc_approved||0)+"</b><p>Seller KYC approved</p></div><div class='panel'><b>"+duplicateSignals.length+"</b><p>Possible duplicate NID matches</p></div></div><h4>Account verification records (latest 100)</h4>"+(verificationAccounts.length?verificationAccounts.map(a=>"<div class='panel'><b>"+escapeHTML(a.full_name)+"</b><p>Account: "+escapeHTML(a.user_id)+" · Created "+new Date(a.account_created_at).toLocaleString()+"</p><p>Email: "+(a.email_verified?"Verified":"Not verified")+" · Phone: "+(a.phone_verified?"Verified":"Not verified")+"</p><p>Customer identity: "+escapeHTML(a.customer_identity_status)+" · Seller: "+escapeHTML(a.seller_status||"Not a seller")+" · Seller KYC: "+escapeHTML(a.seller_kyc_status||"Not submitted")+"</p>"+(a.nid_last4?"<p>NID ending "+escapeHTML(a.nid_last4)+"</p>":"")+"</div>").join(""):"<div class='empty'>No account records.</div>")+"<h4>Potential duplicate identity matches</h4>"+(duplicateSignals.length?duplicateSignals.map(x=>"<div class='notice'>"+escapeHTML(x.legal_name||"Seller")+" · "+escapeHTML(x.user_id)+" · "+escapeHTML(x.signal)+" · "+x.matched_accounts+" matched accounts — manual review required.</div>").join(""):"<div class='empty'>No duplicate NID signals found.</div>")+"<h3 style='margin-top:20px'>Seller identity verification</h3>"+(rows.length?rows.map(x=>"<div class='panel'><b>"+escapeHTML(x.legal_name)+"</b> · "+escapeHTML(x.business_type)+"<p>"+escapeHTML(x.business_address)+" · NID ending "+escapeHTML(x.nid_last4)+"</p><p>Status: <b>"+escapeHTML(x.status)+"</b></p><button data-action='open-seller-kyc-document' data-path='"+escapeHTML(x.nid_document_path)+"'>Open ID document</button>"+(x.trade_license_path?" <button data-action='open-seller-kyc-document' data-path='"+escapeHTML(x.trade_license_path)+"'>Open trade license</button>":"")+"<div class='field'><label>Admin note</label><input id='kyc-admin-note-"+x.user_id+"' maxlength='1000' value='"+escapeHTML(x.admin_note||"")+"'></div>"+(x.status==="pending"||x.status==="under_review"?"<button data-action='review-seller-kyc' data-id='"+escapeHTML(x.user_id)+"' data-status='under_review'>Reviewing</button> <button class='primary' data-action='review-seller-kyc' data-id='"+escapeHTML(x.user_id)+"' data-status='approved'>Approve KYC & seller</button> <button data-action='review-seller-kyc' data-id='"+escapeHTML(x.user_id)+"' data-status='rejected'>Reject</button>":"")+"</div>").join(""):"<div class='empty'>No submissions yet.</div>")+"<h3 style='margin-top:20px'>Previous KYC submissions (audit history)</h3>"+(history?.length?history.map(h=>"<div class='panel'><b>"+escapeHTML(h.legal_name)+"</b> · "+escapeHTML(h.user_id)+"<p>Version "+h.submission_version+" · "+escapeHTML(h.status)+" · Archived "+new Date(h.archived_at).toLocaleString()+"</p><p>Admin note: "+escapeHTML(h.admin_note||"—")+"</p><button data-action='open-seller-kyc-document' data-path='"+escapeHTML(h.nid_document_path)+"'>Open archived ID</button>"+(h.trade_license_path?" <button data-action='open-seller-kyc-document' data-path='"+escapeHTML(h.trade_license_path)+"'>Open archived trade license</button>":"")+"</div>").join(""):"<div class='empty'>No previous submissions.</div>");
}
async function loadCustomerIdentityStatus(){
 const host=document.getElementById("customerIdentityStatus");if(!host||!user||!db)return;
 const {data,error}=await db.rpc("my_customer_identity_history");
 if(error){host.textContent="Identity history unavailable: "+error.message;return}
 const rows=Array.isArray(data)?data:[];
 if(!rows.length){host.innerHTML="<b>No identity document submitted yet.</b><p class='muted'>Submit your document below to begin verification.</p>";return}
 const latest=rows[0];
 host.innerHTML="<b>Latest status: "+escapeHTML(latest.status)+"</b><p>"+escapeHTML(latest.document_type)+" · ending "+escapeHTML(latest.document_last4)+" · submitted "+new Date(latest.submitted_at).toLocaleString()+"</p>"+(latest.admin_note?"<p>Latest admin note: "+escapeHTML(latest.admin_note)+"</p>":"")+(latest.status==="rejected"?"<p class='notice danger'>Your application was rejected. Correct the details and submit a new application below. Previous records remain in history.</p>":latest.status==="verified"?"<p class='notice'>Your identity has been verified. Do not submit another application unless A.R.T BAZAR requests it.</p>":"");
 host.innerHTML+="<h4 style='margin-top:14px'>Identity verification history</h4>"+rows.map((r,i)=>"<div class='panel'><b>Application "+(rows.length-i)+" · "+escapeHTML(r.status)+"</b><p>"+escapeHTML(r.document_type)+" · ending "+escapeHTML(r.document_last4)+" · "+new Date(r.submitted_at).toLocaleString()+"</p>"+(r.admin_note?"<p>Review note: "+escapeHTML(r.admin_note)+"</p>":"")+"<div class='muted'>"+(r.events||[]).map(e=>escapeHTML(e.event_type.replace(/_/g," "))+" · "+new Date(e.created_at).toLocaleString()+(e.admin_note?" — "+escapeHTML(e.admin_note):"")).join("<br>")+"</div></div>").join("");
}
async function submitCustomerIdentity(){
 const msg=document.getElementById("customerIdentityMessage"),btn=document.getElementById("customerIdentitySubmitBtn");
 if(!user||!db){if(msg)msg.textContent="Please sign in first.";return}
 const type=document.getElementById("customerIdentityType")?.value,name=document.getElementById("customerIdentityLegalName")?.value.trim(),last4=document.getElementById("customerIdentityLast4")?.value.trim(),front=document.getElementById("customerIdentityFront")?.files?.[0],back=document.getElementById("customerIdentityBack")?.files?.[0];
 if(!name||name.length<2||!/^[0-9A-Za-z]{4}$/.test(last4||"")||!front){if(msg)msg.textContent="Enter legal name, last 4 document characters and choose the front document.";return}
 const allowed=["image/jpeg","image/png","image/webp","application/pdf"];
 if(!allowed.includes(front.type)||front.size>5242880||(back&&(!allowed.includes(back.type)||back.size>5242880))){if(msg)msg.textContent="Each document must be JPEG, PNG, WebP or PDF and no larger than 5 MB.";return}
 if(!confirm("Submit your identity document for manual A.R.T BAZAR review?"))return;
 if(btn)btn.disabled=true;if(msg)msg.textContent="Uploading documents securely…";
 const extensionForType={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","application/pdf":"pdf"};const frontPath=user.id+"/"+crypto.randomUUID()+"."+extensionForType[front.type];
 const up1=await db.storage.from("bazarika-customer-identity").upload(frontPath,front,{upsert:false,contentType:front.type});
 if(up1.error){if(msg)msg.textContent="Front document upload failed: "+up1.error.message;if(btn)btn.disabled=false;return}
 let backPath=null;
 if(back){backPath=user.id+"/"+crypto.randomUUID()+"."+extensionForType[back.type];const up2=await db.storage.from("bazarika-customer-identity").upload(backPath,back,{upsert:false,contentType:back.type});if(up2.error){await db.storage.from("bazarika-customer-identity").remove([frontPath]);if(msg)msg.textContent="Back document upload failed: "+up2.error.message;if(btn)btn.disabled=false;return}}
 const {data,error}=await db.rpc("submit_customer_identity",{p_document_type:type,p_legal_name:name,p_document_last4:last4,p_front_path:frontPath,p_back_path:backPath});
 if(error){await db.storage.from("bazarika-customer-identity").remove([frontPath,...(backPath?[backPath]:[])]);if(msg)msg.textContent="Submission failed: "+error.message;if(btn)btn.disabled=false;return}
 if(msg)msg.textContent="Identity submitted successfully. A.R.T BAZAR will review it manually.";
 if(btn)btn.disabled=false;await loadCustomerIdentityStatus();
}
async function reviewCustomerIdentity(id,status){
 const note=document.getElementById("customer-identity-note-"+id)?.value.trim();
 if(!note||note.length<3){alert("Add a review note of at least 3 characters.");return}
 if(!confirm("Set customer identity status to "+status+"?"))return;
 const {data,error}=await db.rpc("review_customer_identity",{p_submission_id:id,p_status:status,p_admin_note:note});
 if(error){alert("Identity review failed: "+error.message);return}
 toast("Customer identity "+status);await loadAdminKyc();
}
async function submitSellerApplication(){
 const store_name=document.getElementById("sName")?.value.trim()||"",description=document.getElementById("sDesc")?.value.trim()||"";
 if(!user?.id||!store_name){alert("A store name is required. Please sign in and try again.");return}
 if(!document.getElementById("sellerAgreementAccepted")?.checked){alert("Please read and accept the Seller Agreement before submitting.");return}
 const button=document.querySelector("#modal .primary");if(button)button.disabled=true;
 const {data:agreement,error:agreementError}=await db.rpc("bazarika_accept_current_seller_agreement");
 if(agreementError||!agreement?.success){if(button)button.disabled=false;alert("Agreement acceptance could not be recorded: "+(agreementError?.message||"Please try again."));return}
 const {error}=await db.from("shopnova_sellers").insert({user_id:user.id,store_name,description,status:"pending"});
 if(error){if(button)button.disabled=false;alert("Application failed: "+(error.message||"Please verify your email and phone, then try again."));return}
 closeModal();document.getElementById("sellerStatus").textContent="Application submitted. A.R.T BAZAR admin approval is required.";toast("Seller application submitted");
}
async function saveSellerStock(productId){
 const input=document.getElementById("sellerStock-"+productId),value=Number(input?.value),expectedVersion=Number(input?.dataset.stockVersion);
 if(!input||!Number.isInteger(value)||value<0||value>1000000||!Number.isInteger(expectedVersion)||expectedVersion<1){alert("Inventory version is missing. Refresh the dashboard and try again.");return}
 const {data,error}=await db.rpc("shopnova_seller_update_inventory",{p_product_id:productId,p_stock_quantity:value,p_expected_stock_version:expectedVersion});
 if(error){alert("Stock was not changed: "+error.message+" Refreshing your inventory now.");await sellerDashboard();return}
 toast("Inventory updated safely");await sellerDashboard();
}
async function sellerDashboard(){
 if(!user){openAuth();return}
 const {data:seller,error}=await db.from("shopnova_sellers").select("store_name,status").eq("user_id",user.id).maybeSingle();
 if(error){alert(error.message);return}
 if(!seller){openSeller();return}
 if(seller.status!=="approved"){modal("<h2>Seller application</h2><div class='notice'>Your store <b>"+escapeHTML(seller.store_name)+"</b> is currently <b>"+escapeHTML(seller.status)+"</b>. Product publishing unlocks after admin approval.</div>");return}
 const {data:items,error:itemsError}=await db.from("products").select("id,name,category_id,description,price,stock_quantity,stock_version,is_active").eq("seller_id",user.id).order("created_at",{ascending:false});
 if(itemsError){alert(itemsError.message);return}
 const [{data:sellerOrders,error:sellerOrdersError},{data:payouts,error:payoutError},{data:inventoryHistory,error:inventoryHistoryError},{data:sellerReputation,error:sellerReputationError}]=await Promise.all([
  db.rpc("bazarika_my_seller_order_workspace"),
  db.from("shopnova_payout_requests").select("id,amount,payout_method,payout_account,status,admin_note,payout_reference,created_at").eq("seller_id",user.id).order("created_at",{ascending:false}),
  db.rpc("bazarika_my_seller_inventory_movements",{p_limit:50}),
  db.rpc("bazarika_my_seller_reputation")
 ]);
 if(sellerOrdersError||payoutError||inventoryHistoryError||sellerReputationError){alert((sellerOrdersError||payoutError||inventoryHistoryError||sellerReputationError).message);return}
 const sales=sellerOrders||[];
 const {data:financialSummary,error:financialSummaryError}=await db.rpc("bazarika_my_financial_summary");
 if(financialSummaryError){alert("Financial ledger summary could not be loaded. Please refresh and try again.");return}
 const sellerOrderItemIds=(sellerOrders||[]).map(x=>x.id);
 let sellerFulfillmentHistory={};
 if(sellerOrderItemIds.length){
  const auditResult=await db.from("shopnova_seller_fulfillment_audit").select("order_item_id,event_type,old_status,new_status,seller_note,courier_name,tracking_number,tracking_url,created_at").in("order_item_id",sellerOrderItemIds).order("created_at",{ascending:true});
  if(auditResult.error){alert("Order activity history could not be loaded: "+auditResult.error.message);return}
  (auditResult.data||[]).forEach(event=>(sellerFulfillmentHistory[event.order_item_id]??=[]).push(event));
 }
 const delivered=(sales||[]).filter(x=>x.orders?.status==="delivered");
 const gross=Number(financialSummary.seller_net_earned||0);
 const reserved=Number(financialSummary.payouts_pending||0)+Number(financialSummary.payouts_approved||0)+Number(financialSummary.payouts_paid||0);
 const available=Number(financialSummary.available_after_reservations||0);
 const eligibleBeforePayouts=available+reserved;
 const heldForReview=Math.max(0,gross-eligibleBeforePayouts);
 const orderRows=sellerOrders||[];
 const uniqueOrders=new Set(orderRows.map(x=>x.order_id));
 const deliveredRows=orderRows.filter(x=>x.orders?.status==="delivered");
 const openRows=orderRows.filter(x=>!["delivered","cancelled"].includes(x.orders?.status));
 const cancelledRows=orderRows.filter(x=>x.orders?.status==="cancelled");
 const productPerformance=Object.values(orderRows.reduce((acc,x)=>{
  const key=x.product_name||"Unnamed product";
  if(!acc[key])acc[key]={name:key,units:0,orders:new Set(),sales:0};
  if(x.orders?.status!=="cancelled"){acc[key].units+=Number(x.quantity||0);acc[key].orders.add(x.order_id);acc[key].sales+=Number(x.line_total||0);}
  return acc;
 },{})).filter(p=>p.units>0).sort((a,b)=>b.units-a.units).slice(0,5);
 const maxUnits=Math.max(1,...productPerformance.map(x=>x.units));
 modal(`<h2>Seller dashboard</h2><p class="muted">${escapeHTML(seller.store_name)} · Approved seller</p>
 <div class="adminstats"><div class="stat"><span class="muted">Seller net earned (after refunds)</span><b>${money(gross)}</b></div><div class="stat"><span class="muted">Payouts confirmed paid</span><b>${money(financialSummary.payouts_paid||0)}</b></div><div class="stat"><span class="muted">Pending payout requests</span><b>${money(financialSummary.payouts_pending||0)}</b></div><div class="stat"><span class="muted">Approved, awaiting payment</span><b>${money(financialSummary.payouts_approved||0)}</b></div><div class="stat"><span class="muted">Available after reservations</span><b>${money(available)}</b></div><div class="stat"><span class="muted">Eligible before payout deductions</span><b>${money(eligibleBeforePayouts)}</b></div><div class="stat"><span class="muted">On hold (delivery / return review)</span><b>${money(heldForReview)}</b></div><div class="stat"><span class="muted">Platform commission</span><b>${money(financialSummary.platform_commission||0)}</b></div></div>
 <p class="muted">Figures come from your private financial ledger. Refund adjustments are included; pending and approved payouts reserve funds, while paid payouts are recorded separately. No automatic bank transfer is initiated.</p>
 <h3>Sales & order analytics</h3><div class="adminstats"><div class="stat"><span class="muted">Unique orders</span><b>${uniqueOrders.size}</b></div><div class="stat"><span class="muted">Delivered items</span><b>${deliveredRows.reduce((n,x)=>n+Number(x.quantity||0),0)}</b></div><div class="stat"><span class="muted">In progress</span><b>${openRows.length}</b></div><div class="stat"><span class="muted">Cancelled items</span><b>${cancelledRows.reduce((n,x)=>n+Number(x.quantity||0),0)}</b></div></div>
 <h3>Store reputation</h3><div class="adminstats"><div class="stat"><span class="muted">Reputation score</span><b>${sellerReputation.reputation_score===null?"Building history":Number(sellerReputation.reputation_score)+"/100"}</b></div><div class="stat"><span class="muted">Order completion</span><b>${sellerReputation.completion_rate===null?"—":Number(sellerReputation.completion_rate)+"%"}</b></div><div class="stat"><span class="muted">Verified reviews</span><b>${Number(sellerReputation.published_review_count||0)}</b></div><div class="stat"><span class="muted">Average rating</span><b>${sellerReputation.average_rating===null?"—":Number(sellerReputation.average_rating).toFixed(2)+"/5"}</b></div><div class="stat"><span class="muted">Open return requests</span><b>${Number(sellerReputation.open_return_requests||0)}</b></div><div class="stat"><span class="muted">Delivery proof rejected</span><b>${Number(sellerReputation.rejected_delivery_proofs||0)} / ${Number(sellerReputation.reviewed_delivery_proofs||0)}</b></div></div><p class="muted">${sellerReputation.score_status==="insufficient_order_history"?"At least 5 completed or cancelled/refunded orders are needed before a score is shown.":sellerReputation.score_status==="limited_review_sample"?"Score is provisional until at least 5 published verified-purchase reviews are available.":"Order completion and delivery proof metrics cover the last 90 days; published verified-purchase ratings are lifetime."} A score is an indicator, not an automatic penalty.</p>
 <h3>Top products by units sold</h3><div class="panel" style="padding:14px">${productPerformance.length?productPerformance.map(p=>`<div style="margin:10px 0"><div style="display:flex;justify-content:space-between;gap:12px"><b>${escapeHTML(p.name)}</b><span>${p.units} units</span></div><div style="height:8px;background:var(--line,#e5e7eb);border-radius:99px;overflow:hidden;margin-top:6px"><div style="height:100%;width:${Math.max(4,p.units/maxUnits*100)}%;background:var(--primary,#2563eb);border-radius:99px"></div></div><small class="muted">${p.orders.size} orders · ${money(p.sales)} non-cancelled order value</small></div>`).join(""):"<p class='muted'>Product performance will appear when customers place orders.</p>"}</div>
 <button class="primary" data-action="seller-payout-form" data-available="${available}"Request payout</button>
 <h3>Inventory overview</h3><div class="adminstats"><div class="stat"><span class="muted">Total products</span><b>${(items||[]).length}</b></div><div class="stat"><span class="muted">Out of stock</span><b>${(items||[]).filter(p=>Number(p.stock_quantity)<=0).length}</b></div><div class="stat"><span class="muted">Low stock (1–5)</span><b>${(items||[]).filter(p=>Number(p.stock_quantity)>0&&Number(p.stock_quantity)<=5).length}</b></div></div><h3>My products & inventory</h3><button class="navbtn" data-action="seller-add-product">Add a product</button><p class="muted">Update stock quantities for your own listings. Published status and featured placement remain controlled by Bazarika admin.</p><div class="tablewrap" style="margin-top:12px"><table><thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Live</th><th>Inventory action</th></tr></thead><tbody>${(items||[]).map(p=>`<tr><td>${escapeHTML(p.name)}</td><td>${money(p.price)}</td><td>${Number(p.stock_quantity)<=0?"Out of stock":Number(p.stock_quantity)<=5?"Low: ":""}${p.stock_quantity}</td><td>${p.is_active?"Published":"Pending review"}</td><td><input type="number" min="0" max="1000000" step="1" id="sellerStock-${p.id}" data-stock-version="${p.stock_version}" value="${p.stock_quantity}" style="width:85px"><button class="navbtn" data-action="save-seller-stock" data-product-id="${p.id}"Save stock</button>${!p.is_active?` <button class="navbtn" data-action="seller-edit-product" data-product-id="${p.id}"Edit listing</button>`:""}</td></tr>`).join("")||"<tr><td colspan='5'>No products yet.</td></tr>"}</tbody></table></div>
 <h3>Inventory activity history</h3><p class="muted">Your latest stock changes only. This log is read from the private inventory audit and cannot be edited by sellers.</p><div class="tablewrap"><table><thead><tr><th>Date</th><th>Product</th><th>Previous stock</th><th>New stock</th><th>Change</th></tr></thead><tbody>${(inventoryHistory||[]).map(ev=>'<tr><td>'+new Date(ev.created_at).toLocaleString()+'</td><td>'+escapeHTML(ev.product_name||"Product")+'</td><td>'+Number(ev.old_stock)+'</td><td>'+Number(ev.new_stock)+'</td><td>'+(Number(ev.quantity_delta)>0?"+":"")+Number(ev.quantity_delta)+'</td></tr>').join("")||"<tr><td colspan='5'>No stock changes recorded yet.</td></tr>"}</tbody></table></div>
 <h3>Customer orders for my products</h3><p class="muted">Update only your own product's preparation and handover status. After courier handover, submit delivery evidence for customer/admin review. Seller proof submission does not automatically mark an order delivered.</p><div class="field"><label>Search order or product</label><input id="sellerOrderSearch" placeholder="Search order number, product or status..." data-action="filter-seller-orders"></div><div class="tablewrap"><table><thead><tr><th>Order</th><th>Product</th><th>Qty</th><th>Item gross</th><th>Commission</th><th>Your net</th><th>Order status</th><th>Your fulfilment</th><th>Action</th></tr></thead><tbody id="sellerOrderRows">${(sellerOrders||[]).map(x=>{const fs=x.shopnova_seller_fulfillments?.status||"pending";const next=({pending:["accepted","rejected"],accepted:["preparing"],preparing:["ready_for_pickup"],ready_for_pickup:["handed_to_courier"],handed_to_courier:[],delivery_proof_submitted:[],rejected:[]})[fs]||[];return `<tr data-search="${escapeHTML([x.orders?.order_number,x.product_name,x.orders?.status,fs].join(" ").toLowerCase())}"><td>${escapeHTML(x.orders?.order_number||String(x.order_id).slice(0,8))}</td><td>${escapeHTML(x.product_name)}${(sellerFulfillmentHistory[x.id]||[]).length?'<div class="notice" style="margin-top:8px;padding:8px"><b>Activity timeline</b>'+sellerFulfillmentHistory[x.id].map(ev=>'<p style="margin:6px 0">✓ '+escapeHTML((ev.new_status||ev.event_type).replaceAll("_"," "))+(ev.courier_name?' · '+escapeHTML(ev.courier_name):'')+(ev.tracking_number?' · '+escapeHTML(ev.tracking_number):'')+'<br><small class="muted">'+new Date(ev.created_at).toLocaleString()+'</small>'+(ev.seller_note?'<br><small>'+escapeHTML(ev.seller_note)+'</small>':'')+(safeTrackingHref(ev.tracking_url)?'<br><a href="'+escapeHTML(safeTrackingHref(ev.tracking_url))+'" target="_blank" rel="noopener noreferrer">Open courier tracking</a>':'')+'</p>').join("")+'</div>':''}</td><td>${x.quantity}</td><td>${money(x.line_total)}</td><td>${money(x.platform_commission||0)}</td><td><b>${money(x.seller_net_amount||0)}</b></td><td>${escapeHTML(x.orders?.status||"")}</td><td>${escapeHTML(fs.replaceAll("_"," "))}</td><td>${next.length?`<select id="fulfillmentStatus-${x.id}">${next.map(st=>`<option value="${st}">${st.replaceAll("_"," ")}</option>`).join("")}</select> <input id="fulfillmentCourier-${x.id}" maxlength="80" placeholder="Courier name (required at handover)" value="${escapeHTML(x.shopnova_seller_fulfillments?.courier_name||"")}" style="width:100%;margin-top:6px"><input id="fulfillmentTracking-${x.id}" maxlength="100" placeholder="Tracking number (required at handover)" value="${escapeHTML(x.shopnova_seller_fulfillments?.tracking_number||"")}" style="width:100%;margin-top:6px"><input id="fulfillmentUrl-${x.id}" maxlength="500" type="url" placeholder="HTTPS tracking link (optional)" value="${escapeHTML(x.shopnova_seller_fulfillments?.tracking_url||"")}" style="width:100%;margin-top:6px"><textarea id="fulfillmentNote-${x.id}" maxlength="500" rows="2" placeholder="Optional seller note (max 500 chars)" style="width:100%;margin-top:6px"></textarea> <button class="navbtn" data-action="update-seller-fulfillment" data-fulfillment-id="${x.id}"Save</button>${fs==="handed_to_courier"||fs==="delivery_proof_submitted"?`<div class="field" style="margin-top:8px"><label>Delivery proof (JPG, PNG, WEBP or PDF · max 5 MB)</label><input id="deliveryProof-${x.id}" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" ${fs==="delivery_proof_submitted"&&x.shopnova_seller_fulfillments?.proof_review_status!=="rejected"?"disabled":""}></div>${x.shopnova_seller_fulfillments?.delivery_proof_path?"<small class='tag'>Proof submitted · "+new Date(x.shopnova_seller_fulfillments.delivery_proof_submitted_at||"").toLocaleString()+" · Review: "+escapeHTML(x.shopnova_seller_fulfillments.proof_review_status||"pending")+"</small>"+(x.shopnova_seller_fulfillments.proof_review_status==="rejected"?"<p class='notice danger'>Admin feedback: "+escapeHTML(x.shopnova_seller_fulfillments.admin_review_note||"Please submit clearer proof.")+"</p>":""):""}${fs==="handed_to_courier"||(fs==="delivery_proof_submitted"&&x.shopnova_seller_fulfillments?.proof_review_status==="rejected")?`<button class="primary" style="margin-top:6px" data-action="submit-seller-delivery-proof" data-fulfillment-id="${x.id}"${fs==="handed_to_courier"?"Submit delivery proof":"Resubmit delivery proof"}</button>`:""}`:""}`:"—"}</td></tr>`}).join("")||"<tr><td colspan='7'>No customer orders yet.</td></tr>"}</tbody></table></div>
 <h3>Payout history</h3><div class="tablewrap"><table><thead><tr><th>Amount</th><th>Method</th><th>Status</th><th>Admin feedback</th><th>Transfer reference</th><th>Date</th></tr></thead><tbody>${(payouts||[]).map(p=>`<tr><td>${money(p.amount)}</td><td>${escapeHTML(p.payout_method)}</td><td>${escapeHTML(p.status)}</td><td>${escapeHTML(p.admin_note||"—")}</td><td>${escapeHTML(p.payout_reference||"Not recorded")}</td><td>${new Date(p.created_at).toLocaleDateString()}</td></tr>`).join("")||"<tr><td colspan='6'>No payout requests yet.</td></tr>"}</tbody></table></div>`);
}
function sellerPayoutForm(maximum){
 modal(`<h2>Request payout</h2><p class="muted">Available balance: ${money(maximum)}</p><div class="field"><label>Amount (BDT)</label><input id="payAmount" type="number" min="1" max="${maximum}" step="0.01"></div><div class="field"><label>Payout method</label><select id="payMethod"><option value="bKash">bKash</option><option value="Nagad">Nagad</option><option value="Bank transfer">Bank transfer</option></select></div><div class="field"><label>Account number</label><input id="payAccount" maxlength="100" placeholder="Your wallet / bank account"></div><div class="notice">Submitting a request does not send money automatically. Admin must review and mark it paid.</div><button class="primary" data-action="submit-seller-payout" data-maximum="${maximum}"Submit request</button>`);
}
function filterSellerOrders(){const q=(document.getElementById("sellerOrderSearch")?.value||"").trim().toLowerCase();document.querySelectorAll("#sellerOrderRows tr[data-search]").forEach(row=>{row.style.display=row.dataset.search.includes(q)?"":"none"});}
async function updateSellerFulfillment(orderItemId){
 const status=document.getElementById('fulfillmentStatus-'+orderItemId)?.value;
 const note=document.getElementById('fulfillmentNote-'+orderItemId)?.value.trim()||'';
 const courier=document.getElementById('fulfillmentCourier-'+orderItemId)?.value.trim()||null;
 const tracking=document.getElementById('fulfillmentTracking-'+orderItemId)?.value.trim()||null;
 const trackingUrl=document.getElementById('fulfillmentUrl-'+orderItemId)?.value.trim()||null;
 if(!status)return;
 if(note.length>500){alert('Seller note must be 500 characters or fewer.');return}
 if(status==='handed_to_courier'&&(!courier||!tracking)){alert('কুরিয়ারে হস্তান্তরের আগে কুরিয়ারের নাম ও ট্র্যাকিং নম্বর দিন।');return}
 if(trackingUrl&&!/^https:\/\//i.test(trackingUrl)){alert('Tracking link must start with https://');return}
 const {error}=await db.rpc('shopnova_update_seller_fulfillment_v2',{p_order_item_id:orderItemId,p_status:status,p_seller_note:note||null,p_courier_name:courier,p_tracking_number:tracking,p_tracking_url:trackingUrl});
 if(error){alert('Could not update order fulfilment: '+error.message);return}
 toast('Order fulfilment updated');await sellerDashboard();
}

async function submitSellerDeliveryProof(orderItemId){
 const input=document.getElementById("deliveryProof-"+orderItemId);
 const file=input?.files?.[0];
 if(!file){alert("Please select a delivery proof file.");return}
 const allowed=["image/jpeg","image/png","image/webp","application/pdf"];
 if(!allowed.includes(file.type)){alert("Only JPG, PNG, WEBP or PDF files are allowed.");return}
 if(file.size>5*1024*1024){alert("File must be 5 MB or smaller.");return}
 const ext=({ "image/jpeg":"jpg","image/png":"png","image/webp":"webp","application/pdf":"pdf"})[file.type];
 const path=user.id+"/"+orderItemId+"/"+crypto.randomUUID()+"."+ext;
 const {error:uploadError}=await db.storage.from("bazarika-delivery-proofs").upload(path,file,{contentType:file.type,upsert:false});
 if(uploadError){alert("Proof upload failed: "+uploadError.message);return}
 const note=document.getElementById("fulfillmentNote-"+orderItemId)?.value.trim()||null;
 const {data,error}=await db.rpc("shopnova_submit_delivery_proof",{p_order_item_id:orderItemId,p_storage_path:path,p_seller_note:note});
 if(error){
  await db.storage.from("bazarika-delivery-proofs").remove([path]);
  alert("Could not submit delivery proof: "+error.message);return
 }
 toast("Delivery proof submitted for review");
 await sellerDashboard();
}
async function submitSellerPayout(maximum){
 const amount=Number(document.getElementById("payAmount").value),payout_method=document.getElementById("payMethod").value,payout_account=document.getElementById("payAccount").value.trim();
 if(!Number.isFinite(amount)||amount<=0||amount>maximum||!payout_account){alert("Enter a valid amount and payout account.");return}
 const {error}=await db.from("shopnova_payout_requests").insert({seller_id:user.id,amount,payout_method,payout_account,status:"pending"});
 if(error){alert("Payout request failed: "+error.message);return}
 closeModal();toast("Payout request submitted");sellerDashboard();
}
async function reviewPayout(id,status){
 if(!["approved","paid","rejected"].includes(status)){alert("Invalid payout action.");return}
 const note=document.getElementById("payout-note-"+id)?.value.trim()||"";
 if(note.length>1200){alert("Admin note must be 1,200 characters or fewer.");return}
 if(status==="rejected"&&!note){alert("A rejection reason is required so the seller understands the decision.");return}
 const payout_reference=status==="paid"?(document.getElementById("payout-ref-"+id)?.value||"").trim():null;
 if(status==="paid"&&(!payout_reference||payout_reference.length<3||payout_reference.length>160)){alert("Enter the actual transfer reference (3–160 characters) in the separate reference field.");return}
 const messages={
  approved:"Approve this payout request? No money will be sent automatically.",
  rejected:"Reject this payout request? The seller will receive your reason.",
  paid:"Confirm that the payout has ALREADY been sent to the seller outside Bazarika. This only records the completed payment."
 };
 if(!confirm(messages[status]))return;
 const {data,error}=await db.rpc("bazarika_owner_review_payout_request",{p_request_id:id,p_status:status,p_admin_note:note||null,p_payout_reference:payout_reference});
 if(error){alert("Payout update failed: "+error.message);return}
 if(!data?.id){alert("No payout was updated. Check Owner access, MFA and the current request status.");return}
 toast("Payout "+status);await adminTab("payouts");
}
async function sellerAddProductForm(){
 const {data:cats,error}=await db.from("categories").select("id,name").eq("is_active",true).order("sort_order");
 if(error){alert(error.message);return}
 modal(`<h2>List a product</h2><p class="muted">Give customers complete, honest information. Required fields are marked *; your listing stays hidden until review.</p>
 <div class="field"><label>Product name *</label><input id="spName" maxlength="120" placeholder="Example: Samsung Galaxy A55"></div>
 <div class="row"><div class="field"><label>Category *</label><select id="spCat">${(cats||[]).map(c=>`<option value="${c.id}">${escapeHTML(c.name)}</option>`).join("")}</select></div><div class="field"><label>Brand</label><input id="spBrand" maxlength="80" placeholder="Brand name"></div></div>
 <div class="row"><div class="field"><label>Model</label><input id="spModel" maxlength="80"></div><div class="field"><label>SKU / Seller code</label><input id="spSku" maxlength="80"></div></div>
 <div class="row"><div class="field"><label>Price (BDT) *</label><input id="spPrice" type="number" min="1" step="0.01"></div><div class="field"><label>Previous price (optional)</label><input id="spCompare" type="number" min="1" step="0.01" placeholder="Must be higher than current price"></div><div class="field"><label>Stock *</label><input id="spStock" type="number" min="0" max="1000000" value="1"></div></div>
 <div class="row"><div class="field"><label>Condition</label><select id="spCondition"><option value="new">New</option><option value="used">Used</option><option value="refurbished">Refurbished</option></select></div><div class="field"><label>Warranty</label><input id="spWarranty" maxlength="120" placeholder="Example: 6 months / No warranty"></div></div>
 <div class="field"><label>Product images (up to 8 photos, JPG/PNG/WEBP/AVIF, max 5 MB each)</label><input id="spImageFile" type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" data-action="preview-seller-gallery" data-preview-target="spGalleryPreview"><div id="spGalleryPreview" class="gallery-preview" aria-live="polite"></div><small class="muted">The first uploaded photo becomes the cover image.</small></div><div class="field"><label>Or primary image URL (optional)</label><input id="spImage" type="url"></div>
 <div class="field"><label>Full description *</label><textarea id="spDesc" maxlength="4000" rows="5" placeholder="Explain features, included items, compatibility, size, materials and any limitations."></textarea></div>
 <div class="field"><label>Specifications (one per line: Feature: Value)</label><textarea id="spSpecs" maxlength="3000" rows="4" placeholder="Color: Black&#10;RAM: 8 GB&#10;Storage: 128 GB"></textarea></div>
 <div class="row"><div class="field"><label>Country of origin</label><input id="spOrigin" maxlength="80"></div><div class="field"><label>Return policy</label><input id="spReturn" maxlength="300" placeholder="State the actual return terms"></div></div>
 <div class="field"><label>Shipping information</label><textarea id="spShipping" maxlength="500" rows="2" placeholder="Processing time, delivery coverage, shipping notes"></textarea></div>
 <div class="notice">Do not list counterfeit, unsafe, prohibited or misleading products. Product claims and warranty details may be reviewed before publication.</div>
 <button class="primary" data-action="seller-save-product">Submit for review</button>`);
}
async function setBazarikaProductActive(id,is_active){
 const {error}=await db.from("products").update({is_active}).eq("id",id);
 if(error){alert("Product status could not be updated: "+error.message);return}
 toast(is_active?"Product approved and published":"Product unpublished");
 await adminTab("products");
}

let currentSellerEditGallery=[];
function renderSellerEditGallery(){
 return currentSellerEditGallery.map((url,index)=>'<div class="gallery-edit-item">'+
  '<img decoding="async" src="'+safeImageUrl(url)+'" alt="Product photo '+(index+1)+'">'+
  (index===0?'<span class="cover-label">COVER PHOTO</span>':'<button type="button" data-action="set-seller-gallery-cover" data-index="'+index+'"Make cover</button>')+
  '<div class="row" style="gap:4px"><button type="button" '+(index===0?'disabled':'')+' data-action="move-seller-gallery-photo" data-index="'+index+'" data-delta="-1"←</button><button type="button" '+(index===currentSellerEditGallery.length-1?'disabled':'')+' data-action="move-seller-gallery-photo" data-index="'+index+'" data-delta="1"→</button></div>'+
  '<button type="button" data-action="remove-seller-gallery-photo" data-index="'+index+'"Remove</button></div>').join("");
}
function refreshSellerEditGallery(){const box=document.getElementById("seCurrentGallery");if(box)box.innerHTML=renderSellerEditGallery()||'<span class="muted">No saved gallery photos.</span>';}
function setSellerGalleryCover(index){if(index<0||index>=currentSellerEditGallery.length)return;const [photo]=currentSellerEditGallery.splice(index,1);currentSellerEditGallery.unshift(photo);refreshSellerEditGallery();}
function moveSellerGalleryPhoto(index,delta){const next=index+delta;if(index<0||next<0||next>=currentSellerEditGallery.length)return;[currentSellerEditGallery[index],currentSellerEditGallery[next]]=[currentSellerEditGallery[next],currentSellerEditGallery[index]];refreshSellerEditGallery();}
function removeSellerGalleryPhoto(index){if(currentSellerEditGallery.length<=1){alert("At least one product photo is required.");return;}currentSellerEditGallery.splice(index,1);refreshSellerEditGallery();}
async function sellerEditProduct(id){
 const {data:p,error}=await db.from("products").select("id,name,category_id,description,price,compare_at_price,sku,stock_quantity,stock_version,image_url,gallery_images,brand,model,condition,warranty,origin_country,specifications,return_policy,shipping_info,is_active").eq("id",id).eq("seller_id",user.id).maybeSingle();
 if(error||!p){alert(error?.message||"Product not found.");return}
 if(p.is_active){alert("Ask admin to unpublish this product before editing.");return}
 const specs=Object.entries(p.specifications||{}).map(([k,v])=>k+": "+v).join("\n");
 currentSellerEditGallery=Array.isArray(p.gallery_images)&&p.gallery_images.length?p.gallery_images.slice(0,8):[p.image_url].filter(Boolean);
 const currentGalleryHTML=renderSellerEditGallery();
 modal(`<h2>Edit product listing</h2><p class="muted">Changes will be sent for review. Your listing remains hidden until approved.</p>
 <div class="field"><label>Product name *</label><input id="seName" maxlength="120" value="${escapeHTML(p.name)}"></div>
 <div class="row"><div class="field"><label>Brand</label><input id="seBrand" maxlength="80" value="${escapeHTML(p.brand||"")}"></div><div class="field"><label>Model</label><input id="seModel" maxlength="80" value="${escapeHTML(p.model||"")}"></div></div>
 <div class="row"><div class="field"><label>Price (BDT) *</label><input id="sePrice" type="number" min="1" step="0.01" value="${Number(p.price)}"></div><div class="field"><label>Previous price</label><input id="seCompare" type="number" min="1" step="0.01" value="${p.compare_at_price??""}"></div><div class="field"><label>Stock</label><input id="seStock" type="number" min="0" max="1000000" value="${p.stock_quantity}"></div></div>
 <div class="row"><div class="field"><label>SKU</label><input id="seSku" maxlength="80" value="${escapeHTML(p.sku||"")}"></div><div class="field"><label>Condition</label><select id="seCondition"><option value="new" ${p.condition==="new"?"selected":""}>New</option><option value="used" ${p.condition==="used"?"selected":""}>Used</option><option value="refurbished" ${p.condition==="refurbished"?"selected":""}>Refurbished</option></select></div></div>
 <div class="row"><div class="field"><label>Warranty</label><input id="seWarranty" maxlength="120" value="${escapeHTML(p.warranty||"")}"></div><div class="field"><label>Country of origin</label><input id="seOrigin" maxlength="80" value="${escapeHTML(p.origin_country||"")}"></div></div>
 <div class="field"><label>Manage product photos (choose cover, reorder or remove)</label><div id="seCurrentGallery" class="gallery-preview">${currentGalleryHTML||'<span class="muted">No saved gallery photos.</span>'}</div></div>
 <div class="field"><label>Add product photos (up to 8 total, max 5 MB each)</label><input id="seImageFile" type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" data-action="preview-seller-gallery" data-preview-target="seGalleryPreview"><div id="seGalleryPreview" class="gallery-preview" aria-live="polite"></div><small class="muted">New photos are added to the gallery. You can choose a new cover above.</small></div>
 <div class="field"><label>Description *</label><textarea id="seDesc" maxlength="4000" rows="4">${escapeHTML(p.description||"")}</textarea></div>
 <div class="field"><label>Specifications (Feature: Value per line)</label><textarea id="seSpecs" maxlength="3000" rows="4">${escapeHTML(specs)}</textarea></div>
 <div class="field"><label>Return policy</label><input id="seReturn" maxlength="300" value="${escapeHTML(p.return_policy||"")}"></div>
 <div class="field"><label>Shipping information</label><textarea id="seShipping" maxlength="500" rows="2">${escapeHTML(p.shipping_info||"")}</textarea></div>
 <button class="primary" data-action="seller-update-product" data-product-id="${p.id}"Save changes for review</button>`);
}
async function sellerUpdateProduct(id){
 const val=k=>document.getElementById(k)?.value?.trim()||"";
 const name=val("seName"),price=Number(val("sePrice")),compareRaw=val("seCompare"),compare_at_price=compareRaw?Number(compareRaw):null,stock_quantity=Number(val("seStock")),description=val("seDesc");
 const specifications={};val("seSpecs").split("\n").forEach(line=>{const i=line.indexOf(":");if(i>0){const k=line.slice(0,i).trim(),v=line.slice(i+1).trim();if(k&&v)specifications[k]=v;}});
 if(name.length<3||!Number.isFinite(price)||price<=0||!Number.isInteger(stock_quantity)||stock_quantity<0||stock_quantity>1000000||description.length<20){alert("Check product name, price, stock and description.");return}
 if(compare_at_price!==null&&(!Number.isFinite(compare_at_price)||compare_at_price<=price)){alert("Previous price must be greater than current price.");return}
 let productSaved=false,uploadedGallery=[];
 try{
  const {data:currentProduct,error:currentError}=await db.from("products").select("gallery_images,image_url,stock_version").eq("id",id).eq("seller_id",user.id).single();
  if(currentError)throw currentError;
  const selectedNewPhotos=Array.from(document.getElementById("seImageFile")?.files||[]);
  if(currentSellerEditGallery.length+selectedNewPhotos.length>8)throw new Error("Gallery can contain no more than 8 photos.");
  uploadedGallery=await uploadBazarikaProductImages("seImageFile");
  const mergedGallery=[...new Set([...currentSellerEditGallery,...uploadedGallery])];
  if(mergedGallery.length>8)throw new Error("Gallery can contain no more than 8 photos.");
  if(!mergedGallery.length)throw new Error("Keep at least one product photo.");
  const changes={name,price,compare_at_price,sku:val("seSku")||null,description,brand:val("seBrand")||null,model:val("seModel")||null,condition:val("seCondition"),warranty:val("seWarranty")||null,origin_country:val("seOrigin")||null,specifications,return_policy:val("seReturn")||null,shipping_info:val("seShipping")||null};
  changes.gallery_images=mergedGallery;changes.image_url=mergedGallery[0];
  const {error}=await db.from("products").update(changes).eq("id",id).eq("seller_id",user.id).eq("is_active",false).eq("stock_version",currentProduct.stock_version);
  if(error)throw error;
  productSaved=true;
  const {error:stockError}=await db.rpc("shopnova_seller_update_inventory",{p_product_id:id,p_stock_quantity:stock_quantity,p_expected_stock_version:currentProduct.stock_version});
  if(stockError){alert("Product details were saved, but stock was not changed because inventory may have been updated elsewhere. Refreshing your dashboard.");await sellerDashboard();return}
  toast("Product details and stock saved safely for admin review");await sellerDashboard();
 }catch(e){if(!productSaved&&uploadedGallery.length)try{await deleteBazarikaProductImages(uploadedGallery)}catch(cleanupError){console.error("Unattached gallery cleanup failed",cleanupError)}alert("Product update failed: "+e.message)}
}
let bazarikaSellerProductSubmitInFlight=false;
async function sellerSaveProduct(){
 if(bazarikaSellerProductSubmitInFlight)return;
 bazarikaSellerProductSubmitInFlight=true;
 const submitButton=document.querySelector("#modal button.primary");
 if(submitButton){submitButton.disabled=true;submitButton.textContent="Submitting…";}
 const val=id=>document.getElementById(id)?.value?.trim()||"";
 const name=val("spName"),category_id=val("spCat"),price=Number(val("spPrice")),compareRaw=val("spCompare"),compare_at_price=compareRaw?Number(compareRaw):null,stock_quantity=Number(val("spStock"));
 const description=val("spDesc"),brand=val("spBrand")||null,model=val("spModel")||null,sku=val("spSku")||null,condition=val("spCondition")||"new",warranty=val("spWarranty")||null,origin_country=val("spOrigin")||null,return_policy=val("spReturn")||null,shipping_info=val("spShipping")||null;
 const specifications={};
 val("spSpecs").split("\n").forEach(line=>{const i=line.indexOf(":");if(i>0){const k=line.slice(0,i).trim(),v=line.slice(i+1).trim();if(k&&v)specifications[k]=v;}});
 const resetSubmit=()=>{bazarikaSellerProductSubmitInFlight=false;if(submitButton){submitButton.disabled=false;submitButton.textContent="Submit for review";}};
 if(!name||name.length<3||!category_id||!Number.isFinite(price)||price<=0||!Number.isInteger(stock_quantity)||stock_quantity<0||stock_quantity>1000000||description.length<20){resetSubmit();alert("Enter a product name (at least 3 characters), category, valid price, stock and a useful description (at least 20 characters).");return}
 if(compare_at_price!==null&&(!Number.isFinite(compare_at_price)||compare_at_price<=price)){resetSubmit();alert("Previous price must be greater than current price.");return}
 if(Object.keys(specifications).length>30){resetSubmit();alert("Add no more than 30 specification rows.");return}
 let productSaved=false,uploadedGallery=[];
 try{
  uploadedGallery=await uploadBazarikaProductImages("spImageFile");
  const image_url=uploadedGallery[0]||val("spImage")||null;
  if(!image_url)throw new Error("Please add at least one clear product image.");
  const gallery_images=uploadedGallery.length?uploadedGallery:[image_url];
  const slug=name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"-"+Math.random().toString(36).slice(2,7);
  const {error}=await db.from("products").insert({name,slug,category_id,price,compare_at_price,sku,stock_quantity,image_url,gallery_images,description,brand,model,condition,warranty,origin_country,specifications,return_policy,shipping_info,is_active:false,is_featured:false,seller_id:user.id});
  if(error)throw error;
  productSaved=true;
  closeModal();await loadProducts();toast("Product submitted for admin review");
 }catch(e){if(!productSaved&&uploadedGallery.length)try{await deleteBazarikaProductImages(uploadedGallery)}catch(cleanupError){console.error("Unattached gallery cleanup failed",cleanupError)}alert("Product could not be listed: "+e.message)}
 finally{bazarikaSellerProductSubmitInFlight=false;if(submitButton){submitButton.disabled=false;submitButton.textContent="Submit for review";}}
}

function previewBazarikaGallery(input,targetId){
 const box=document.getElementById(targetId);if(!box)return;box.innerHTML="";
 const files=Array.from(input?.files||[]);files.slice(0,8).forEach(file=>{if(!file.type.startsWith("image/"))return;const img=document.createElement("img");img.alt=file.name;const url=URL.createObjectURL(file);img.src=url;img.addEventListener("load",()=>URL.revokeObjectURL(url),{once:true});box.appendChild(img)});
}
async function deleteBazarikaProductImages(urls){
 const prefix="/storage/v1/object/public/shopnova-products/";
 const paths=(urls||[]).map(url=>{try{const path=new URL(url).pathname,at=path.indexOf(prefix);return at>=0?decodeURIComponent(path.slice(at+prefix.length)):null}catch(_){return null}}).filter(Boolean);
 if(!paths.length)return;
 const {error}=await db.storage.from("shopnova-products").remove(paths);
 if(error)throw error;
}
async function uploadBazarikaProductImages(inputId){
 const input=document.getElementById(inputId),files=Array.from(input?.files||[]);
 if(files.length>8)throw new Error("Choose no more than 8 photos.");
 for(const file of files){
  if(!["image/jpeg","image/png","image/webp","image/avif"].includes(file.type))throw new Error("Use JPG, PNG, WEBP or AVIF images.");
  if(file.size>5*1024*1024)throw new Error("Each image must be 5 MB or smaller.");
 }
 const urls=[];
 try{
  for(const file of files){
   const ext=({"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/avif":"avif"})[file.type];
   const path=(user?.id||"admin")+"/"+Date.now()+"-"+Math.random().toString(36).slice(2,8)+"."+ext;
   const {data,error}=await db.storage.from("shopnova-products").upload(path,file,{contentType:file.type,upsert:false});
   if(error)throw error;
   const {data:pub}=db.storage.from("shopnova-products").getPublicUrl(data.path);urls.push(pub.publicUrl);
  }
  return urls;
 }catch(error){
  if(urls.length)try{await deleteBazarikaProductImages(urls)}catch(cleanupError){console.error("Gallery upload cleanup failed",cleanupError)}
  throw error;
 }
}
async function uploadBazarikaProductImage(inputId){
 const input=document.getElementById(inputId),file=input?.files?.[0];
 if(!file)return null;
 const allowed=["image/jpeg","image/png","image/webp","image/avif"];
 if(!allowed.includes(file.type)){throw new Error("Use JPG, PNG, WEBP or AVIF image.");}
 if(file.size>5*1024*1024){throw new Error("Image must be 5 MB or smaller.");}
 const ext=({ "image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/avif":"avif"})[file.type];
 const path=(user?.id||"admin")+"/"+Date.now()+"-"+Math.random().toString(36).slice(2,8)+"."+ext;
 const {data,error}=await db.storage.from("shopnova-products").upload(path,file,{contentType:file.type,upsert:false});
 if(error)throw error;
 const {data:pub}=db.storage.from("shopnova-products").getPublicUrl(data.path);
 return pub.publicUrl;
}
function toast(s){let t=document.createElement("div");t.textContent=s;t.style="position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#172033;color:white;padding:12px 18px;border-radius:10px;z-index:50";document.body.appendChild(t);setTimeout(()=>t.remove(),1800)}

const BAZARIKA_LANG_KEY="bazarika_language";
const BAZARIKA_TRANSLATIONS={
"বাংলার হাট, সবার বাজার · Discover more, shop smarter with Bazarika":["বাংলার হাট, সবার বাজার · আরও খুঁজুন, স্মার্টভাবে কিনুন","বাংলার হাট, সবার বাজার · Discover more, shop smarter with Bazarika","Banglar haat, shobar bazar · aro khujun, smart shopping korun"],
"Search products, brands and more...":["পণ্য, ব্র্যান্ড ও আরও কিছু খুঁজুন...","Search products, brands and more...","Product, brand aro kichu search korun..."],
"Alerts":["নোটিফিকেশন","Alerts","Notification"],"Wishlist":["পছন্দের তালিকা","Wishlist","Pochonder talika"],"Account":["অ্যাকাউন্ট","Account","Account"],"Cart":["কার্ট","Cart","Cart"],"Admin":["অ্যাডমিন","Admin","Admin"],
"Skip to products":["পণ্যের তালিকায় যান","Skip to products","Product list-e jan"],"THE EVERYDAY MARKETPLACE":["প্রতিদিনের অনলাইন বাজার","THE EVERYDAY MARKETPLACE","Protidiner online bazar"],"Find your next favourite thing.":["আপনার পরের পছন্দের জিনিসটি খুঁজে নিন।","Find your next favourite thing.","Apnar porer pochonder jinishti khuje nin."],"Great finds. Fair prices. A smoother way to shop.":["দারুণ পণ্য। ন্যায্য দাম। সহজ কেনাকাটা।","Great finds. Fair prices. A smoother way to shop.","Darun product. Nyajjo dam. Shohoj shopping."],"Explore products →":["পণ্য দেখুন →","Explore products →","Product dekhen →"],
"Shop by category":["ক্যাটাগরি অনুযায়ী কিনুন","Shop by category","Category onujayi kinun"],"Discover something for every day":["প্রতিদিনের প্রয়োজনীয় কিছু খুঁজে নিন","Discover something for every day","Protidiner proyojonio kichu khuje nin"],"Shop products":["পণ্য কিনুন","Shop products","Product kinun"],"Discover products from A.R.T BAZAR sellers":["A.R.T BAZAR-এর বিক্রেতাদের পণ্য দেখুন","Discover products from A.R.T BAZAR sellers","A.R.T BAZAR seller-der product dekhen"],
"Sort by":["সাজান","Sort by","Sajan"],"Newest first":["নতুন আগে","Newest first","Notun age"],"Price: low to high":["দাম: কম থেকে বেশি","Price: low to high","Dam: kom theke beshi"],"Price: high to low":["দাম: বেশি থেকে কম","Price: high to low","Dam: beshi theke kom"],"Name: A–Z":["নাম: A–Z","Name: A–Z","Nam: A–Z"],"Minimum price (৳)":["সর্বনিম্ন দাম (৳)","Minimum price (৳)","Minimum dam (৳)"],"Maximum price (৳)":["সর্বোচ্চ দাম (৳)","Maximum price (৳)","Maximum dam (৳)"],"No limit":["সীমা নেই","No limit","Shima nei"],"Availability":["পণ্যের প্রাপ্যতা","Availability","Product available kina"],"All products":["সব পণ্য","All products","Shob product"],"In stock":["স্টকে আছে","In stock","Stock-e ache"],"Out of stock":["স্টকে নেই","Out of stock","Stock-e nei"],"Listing type":["তালিকার ধরন","Listing type","Listing-er dhoron"],"All listings":["সব তালিকা","All listings","Shob listing"],"Featured only":["শুধু নির্বাচিত পণ্য","Featured only","Featured product shudhu"],"Reset filters":["ফিল্টার মুছুন","Reset filters","Filter reset korun"],
"Recently viewed":["সম্প্রতি দেখা","Recently viewed","Recently dekha"],"Pick up where you left off":["যেখান থেকে দেখেছিলেন, সেখান থেকে শুরু করুন","Pick up where you left off","Jekhane dekha bondho korechilen sekhan theke shuru korun"],"Clear history":["ইতিহাস মুছুন","Clear history","History clear korun"],"Product comparison":["পণ্যের তুলনা","Product comparison","Product tulona"],"Compare up to three products side by side":["পাশাপাশি সর্বোচ্চ তিনটি পণ্যের তুলনা করুন","Compare up to three products side by side","Pasapashi 3-ti product compare korun"],"Compare now":["এখন তুলনা করুন","Compare now","Ekhoni compare korun"],
"Your Bazarika account":["আপনার Bazarika অ্যাকাউন্ট","Your Bazarika account","Apnar Bazarika account"],"Sign in to view your orders and manage your profile.":["অর্ডার দেখতে ও প্রোফাইল পরিচালনা করতে লগইন করুন।","Sign in to view your orders and manage your profile.","Order dekhte profile manage korte login korun."],"Sign in / Register":["লগইন / নিবন্ধন","Sign in / Register","Login / Registration"],"Sign in":["লগইন","Sign in","Login"],"My orders":["আমার অর্ডার","My orders","Amar order"],"Profile & addresses":["প্রোফাইল ও ঠিকানা","Profile & addresses","Profile o thikana"],"Customer support":["কাস্টমার সাপোর্ট","Customer support","Customer support"],"Sell on Bazarika":["Bazarika-তে বিক্রি করুন","Sell on Bazarika","Bazarika-te sell korun"],"Seller dashboard":["বিক্রেতা ড্যাশবোর্ড","Seller dashboard","Seller dashboard"],"Become a seller and reach customers across Bangladesh.":["বিক্রেতা হয়ে সারা বাংলাদেশের ক্রেতাদের কাছে পৌঁছান।","Become a seller and reach customers across Bangladesh.","Seller hoye Bangladesh-er customer-der kache pouchhan."],"Owner dashboard":["মালিকের ড্যাশবোর্ড","Owner dashboard","Owner dashboard"],"Bazarika management centre":["Bazarika পরিচালনা কেন্দ্র","Bazarika management centre","Bazarika management centre"],"Close":["বন্ধ করুন","Close","Bondho korun"],"Shopping made simple.":["কেনাকাটা হোক সহজ।","Shopping made simple.","Shopping hok shohoj."],"A marketplace for customers and independent sellers across Bangladesh.":["সারা বাংলাদেশের ক্রেতা ও স্বতন্ত্র বিক্রেতাদের মার্কেটপ্লেস।","A marketplace for customers and independent sellers across Bangladesh.","Bangladesh-er customer o seller-der marketplace."],
"Home":["হোম","Home","Home"],"Shop":["শপ","Shop","Shop"],"Email":["ইমেইল","Email","Email"],"Password":["পাসওয়ার্ড","Password","Password"],"Create account":["অ্যাকাউন্ট তৈরি করুন","Create account","Account khulun"],"Welcome to Bazarika":["Bazarika-তে স্বাগতম","Welcome to Bazarika","Bazarika-te shagotom"],"Sign in or create your customer account.":["লগইন করুন অথবা নতুন ক্রেতা অ্যাকাউন্ট তৈরি করুন।","Sign in or create your customer account.","Login korun ba notun customer account khulun."],"Apply to become a seller":["বিক্রেতা হওয়ার আবেদন করুন","Apply to become a seller","Seller howar jonno apply korun"],"Store name":["দোকানের নাম","Store name","Dokaner nam"],"Phone number":["মোবাইল নম্বর","Phone number","Mobile number"],"Store description":["দোকানের বিবরণ","Store description","Dokaner biboron"],"Submit application":["আবেদন জমা দিন","Submit application","Application submit korun"],"List a product":["পণ্য তালিকাভুক্ত করুন","List a product","Product list korun"],"Product name":["পণ্যের নাম","Product name","Product-er nam"],"Category":["ক্যাটাগরি","Category","Category"],"Price (BDT)":["দাম (টাকা)","Price (BDT)","Dam (BDT)"],"Stock":["স্টক","Stock","Stock"],"Description":["বিবরণ","Description","Biboron"],"Submit product":["পণ্য জমা দিন","Submit product","Product submit korun"],"Request payout":["পেমেন্ট উত্তোলনের অনুরোধ","Request payout","Payout request korun"],"Amount (BDT)":["পরিমাণ (টাকা)","Amount (BDT)","Poriman (BDT)"],"Payout method":["পেমেন্ট পদ্ধতি","Payout method","Payout method"],"Account number":["অ্যাকাউন্ট নম্বর","Account number","Account number"],"Send message":["মেসেজ পাঠান","Send message","Message pathan"],"Contact A.R.T BAZAR":["Bazarika-র সাথে যোগাযোগ","Contact A.R.T BAZAR","Bazarika-r sathe jogajog"],"Subject":["বিষয়","Subject","Bishoy"],"Message":["বার্তা","Message","Barta"],"Reason":["কারণ","Reason","Karon"],"Details (optional)":["বিস্তারিত (ঐচ্ছিক)","Details (optional)","Bistarito (optional)"],"Request a return":["রিটার্নের অনুরোধ করুন","Request a return","Return request korun"],"View my orders":["আমার অর্ডার দেখুন","View my orders","Amar order dekhen"],"Continue shopping":["কেনাকাটা চালিয়ে যান","Continue shopping","Shopping chaliye jan"],"Save changes":["পরিবর্তন সংরক্ষণ করুন","Save changes","Change save korun"],"Logout":["লগআউট","Logout","Logout"],
"Your cart":["আপনার কার্ট","Your cart","Apnar cart"],"Your cart is empty.":["আপনার কার্ট খালি।","Your cart is empty.","Apnar cart khali."],"Total:":["মোট:","Total:","Mot:"],"Proceed to checkout":["চেকআউটে যান","Proceed to checkout","Checkout-e jan"],"Checkout":["চেকআউট","Checkout","Checkout"],"Delivery and payment details":["ডেলিভারি ও পেমেন্টের তথ্য","Delivery and payment details","Delivery o payment-er details"],"Choose a saved address":["সংরক্ষিত ঠিকানা বেছে নিন","Choose a saved address","Saved address select korun"],"Enter a new address":["নতুন ঠিকানা লিখুন","Enter a new address","Notun address likhun"],"No saved address yet. Your address will be saved for future orders.":["এখনো কোনো ঠিকানা সংরক্ষিত নেই। অর্ডারের জন্য দেওয়া ঠিকানা ভবিষ্যতে ব্যবহারের জন্য সংরক্ষিত হবে।","No saved address yet. Your address will be saved for future orders.","Ekhono kono saved address nei. Order-er address pore use korar jonno save hobe."],"Full name":["পূর্ণ নাম","Full name","Purno nam"],"Your name":["আপনার নাম","Your name","Apnar nam"],"Delivery address":["ডেলিভারির ঠিকানা","Delivery address","Delivery address"],"House, road, street":["বাড়ি, রোড, রাস্তা","House, road, street","Bari, road, street"],"Area / Thana":["এলাকা / থানা","Area / Thana","Elaka / Thana"],"City / District":["শহর / জেলা","City / District","Shohor / Jela"],"Delivery instructions / order note (optional)":["ডেলিভারি নির্দেশনা / অর্ডার নোট (ঐচ্ছিক)","Delivery instructions / order note (optional)","Delivery instruction / order note (optional)"],"Payment method":["পেমেন্ট পদ্ধতি","Payment method","Payment method"],"Cash on Delivery":["ক্যাশ অন ডেলিভারি","Cash on Delivery","Cash on Delivery"],"Place order":["অর্ডার নিশ্চিত করুন","Place order","Order confirm korun"],"Save profile":["প্রোফাইল সংরক্ষণ করুন","Save profile","Profile save korun"],"My profile":["আমার প্রোফাইল","My profile","Amar profile"],"Manage the contact details used for your A.R.T BAZAR account.":["আপনার Bazarika অ্যাকাউন্টের যোগাযোগের তথ্য পরিচালনা করুন।","Manage the contact details used for your A.R.T BAZAR account.","Apnar Bazarika account-er contact details manage korun."],"Saved addresses":["সংরক্ষিত ঠিকানা","Saved addresses","Saved address"],"Your saved delivery locations":["আপনার সংরক্ষিত ডেলিভারি ঠিকানা","Your saved delivery locations","Apnar saved delivery address"],"Add address":["ঠিকানা যোগ করুন","Add address","Address add korun"],"No saved addresses yet. Add one to make checkout easier.":["এখনো কোনো ঠিকানা নেই। সহজে অর্ডার করতে একটি ঠিকানা যোগ করুন।","No saved addresses yet. Add one to make checkout easier.","Ekhono address nei. Shohoje order korte address add korun."],"Default":["ডিফল্ট","Default","Default"],"Edit":["সম্পাদনা","Edit","Edit"],"Make default":["ডিফল্ট করুন","Make default","Default korun"],"Delete":["মুছুন","Delete","Delete korun"],"Notifications":["নোটিফিকেশন","Notifications","Notification"],"Mark all read":["সব পড়া হয়েছে হিসেবে চিহ্নিত করুন","Mark all read","Shob read mark korun"],"Mark read":["পড়া হয়েছে চিহ্নিত করুন","Mark read","Read mark korun"],"You have no notifications yet.":["এখনো কোনো নোটিফিকেশন নেই।","You have no notifications yet.","Ekhono kono notification nei."],"Order update":["অর্ডারের আপডেট","Order update","Order update"],"Seller application":["বিক্রেতার আবেদন","Seller application","Seller application"],"New seller order":["নতুন বিক্রেতা অর্ডার","New seller order","Notun seller order"],"Fulfillment update":["অর্ডার পূরণের আপডেট","Fulfillment update","Fulfillment update"],"Payout update":["পাওনা টাকার আপডেট","Payout update","Payout update"],"Payout review":["পাওনা টাকা পর্যালোচনা","Payout review","Payout review"],"Bazarika update":["Bazarika আপডেট","Bazarika update","Bazarika update"],"Seller application":["বিক্রেতার আবেদন","Seller application","Seller application"],"Products":["পণ্য","Products","Product"],"Orders":["অর্ডার","Orders","Order"],"Latest orders":["সর্বশেষ অর্ডার","Latest orders","Latest order"],"Seller management":["বিক্রেতা ব্যবস্থাপনা","Seller management","Seller management"],"Customers":["ক্রেতা","Customers","Customer"],"Payout requests":["পাওনা টাকা উত্তোলনের অনুরোধ","Payout requests","Payout request"],"Finance & Commission":["অর্থ ও কমিশন","Finance & Commission","Finance o commission"],"Return requests":["রিটার্নের অনুরোধ","Return requests","Return request"],"Support tickets":["সাপোর্ট টিকিট","Support tickets","Support ticket"],"Product reviews":["পণ্যের রিভিউ","Product reviews","Product review"],"Product reports":["পণ্যের রিপোর্ট","Product reports","Product report"],"Coupons & Discounts":["কুপন ও ছাড়","Coupons & Discounts","Coupon o discount"],"Shipping & Delivery":["শিপিং ও ডেলিভারি","Shipping & Delivery","Shipping o delivery"],"Courier Tracking":["কুরিয়ার ট্র্যাকিং","Courier Tracking","Courier tracking"],"Create discount coupon":["ডিসকাউন্ট কুপন তৈরি করুন","Create discount coupon","Discount coupon create korun"],"Coupon code":["কুপন কোড","Coupon code","Coupon code"],"Discount type":["ছাড়ের ধরন","Discount type","Discount-er dhoron"],"Access denied. This account does not have the Bazarika admin role.":["প্রবেশাধিকার নেই। এই অ্যাকাউন্টে Bazarika অ্যাডমিন অনুমতি নেই।","Access denied. This account does not have the Bazarika admin role.","Access denied. Ei account-e Bazarika admin permission nei."],"Owner dashboard: sign in with the A.R.T BAZAR owner account.":["Owner dashboard: Bazarika মালিকের অ্যাকাউন্ট দিয়ে লগইন করুন।","Owner dashboard: sign in with the A.R.T BAZAR owner account.","Owner dashboard: Bazarika owner account diye login korun."],"Products could not be loaded":["পণ্য লোড করা যায়নি","Products could not be loaded","Product load kora jayni"],"Please check your name and phone number.":["আপনার নাম ও মোবাইল নম্বর পরীক্ষা করুন।","Please check your name and phone number.","Apnar nam o mobile number check korun."],"Save address":["ঠিকানা সংরক্ষণ করুন","Save address","Address save korun"],"Add a new address":["নতুন ঠিকানা যোগ করুন","Add a new address","Notun address add korun"],"Recipient name":["প্রাপকের নাম","Recipient name","Recipient-er nam"],"Postal code":["পোস্টাল কোড","Postal code","Postal code"],"Country":["দেশ","Country","Desh"],"Set as default address":["ডিফল্ট ঠিকানা হিসেবে সেট করুন","Set as default address","Default address hisebe set korun"],"Update address":["ঠিকানা আপডেট করুন","Update address","Address update korun"],"Cancel":["বাতিল","Cancel","Cancel korun"],"Payment":["পেমেন্ট","Payment","Payment"],"Order summary":["অর্ডারের সারাংশ","Order summary","Order summary"],"Subtotal":["সাবটোটাল","Subtotal","Subtotal"],"Delivery fee":["ডেলিভারি চার্জ","Delivery fee","Delivery charge"],"Discount":["ছাড়","Discount","Discount"],"Grand total":["সর্বমোট","Grand total","Grand total"],"Apply coupon":["কুপন প্রয়োগ করুন","Apply coupon","Coupon apply korun"],"Coupon code":["কুপন কোড","Coupon code","Coupon code"],"Cash on delivery":["ক্যাশ অন ডেলিভারি","Cash on delivery","Cash on delivery"],"Online payment":["অনলাইন পেমেন্ট","Online payment","Online payment"],"Order details":["অর্ডারের বিবরণ","Order details","Order details"],"Order status":["অর্ডারের অবস্থা","Order status","Order status"],"Payment status":["পেমেন্টের অবস্থা","Payment status","Payment status"],"No orders found.":["কোনো অর্ডার পাওয়া যায়নি।","No orders found.","Kono order pawa jayni."],"Seller dashboard":["বিক্রেতা ড্যাশবোর্ড","Seller dashboard","Seller dashboard"],"Your store":["আপনার দোকান","Your store","Apnar dokan"],"Product publishing unlocks after admin approval.":["অ্যাডমিন অনুমোদনের পর পণ্য প্রকাশ করতে পারবেন।","Product publishing unlocks after admin approval.","Admin approval-er por product publish korte parben."],"Pending":["অপেক্ষমাণ","Pending","Pending"],"Approved":["অনুমোদিত","Approved","Approved"],"Rejected":["প্রত্যাখ্যাত","Rejected","Rejected"],"Available balance":["উত্তোলনযোগ্য ব্যালেন্স","Available balance","Available balance"],"Gross sales":["মোট বিক্রি","Gross sales","Gross sales"],"Payout history":["পাওনা টাকার ইতিহাস","Payout history","Payout history"],"Product performance":["পণ্যের পারফরম্যান্স","Product performance","Product performance"],"Update product":["পণ্য আপডেট করুন","Update product","Product update korun"],"Save product":["পণ্য সংরক্ষণ করুন","Save product","Product save korun"],"Remove product":["পণ্য সরান","Remove product","Product remove korun"],"No products yet.":["এখনো কোনো পণ্য নেই।","No products yet.","Ekhono kono product nei."],"Check your email to confirm your account.":["অ্যাকাউন্ট নিশ্চিত করতে আপনার ইমেইল দেখুন।","Check your email to confirm your account.","Account confirm korte email check korun."],"Signed in successfully.":["সফলভাবে লগইন হয়েছে।","Signed in successfully.","Successfully login hoyeche."],"Email address":["ইমেইল ঠিকানা","Email address","Email address"],"At least 6 characters":["কমপক্ষে ৬টি অক্ষর","At least 6 characters","Minimum 6 character"],"Sign out":["সাইন আউট","Sign out","Sign out korun"],"Your account is ready.":["আপনার অ্যাকাউন্ট প্রস্তুত।","Your account is ready.","Apnar account ready."],"Please sign in to continue.":["চালিয়ে যেতে লগইন করুন।","Please sign in to continue.","Continue korte login korun."]

};
function getBazarikaLanguage(){try{return localStorage.getItem(BAZARIKA_LANG_KEY)||"en"}catch(_){return "en"}}
function translateBazarikaNode(node,lang){
 const idx=lang==="bn"?0:lang==="bl"?2:1;
 if(node.nodeType===Node.TEXT_NODE){
  if(node.parentElement?.closest("script,style,textarea,code,[data-no-translate]"))return;
  if(node.__bazarikaOriginal===undefined)node.__bazarikaOriginal=node.nodeValue;
  const original=node.__bazarikaOriginal,entry=BAZARIKA_TRANSLATIONS[original.trim()];
  if(entry){const start=original.match(/^\s*/)?.[0]||"",end=original.match(/\s*$/)?.[0]||"";node.nodeValue=start+entry[idx]+end}
 }else if(node.nodeType===Node.ELEMENT_NODE){
  ["placeholder","aria-label","title"].forEach(attr=>{if(!node.hasAttribute(attr))return;const key="__bazarika_"+attr;if(node[key]===undefined)node[key]=node.getAttribute(attr);const entry=BAZARIKA_TRANSLATIONS[node[key]];if(entry)node.setAttribute(attr,entry[idx])});
  node.childNodes.forEach(child=>translateBazarikaNode(child,lang));
 }
}
function applyBazarikaLanguage(lang){if(!["bn","en","bl"].includes(lang))lang="en";document.documentElement.lang=lang==="bn"?"bn":"en";translateBazarikaNode(document.body,lang);const select=document.getElementById("languageSelect");if(select)select.value=lang}
function setBazarikaLanguage(lang){try{localStorage.setItem(BAZARIKA_LANG_KEY,lang)}catch(_){}applyBazarikaLanguage(lang)}
(function initBazarikaLanguage(){const lang=getBazarikaLanguage();applyBazarikaLanguage(lang);const observer=new MutationObserver(records=>{const current=getBazarikaLanguage();records.forEach(record=>{record.addedNodes?.forEach(node=>translateBazarikaNode(node,current));if(record.type==="characterData")translateBazarikaNode(record.target,current)})});observer.observe(document.body,{childList:true,subtree:true,characterData:true})})();

if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(error=>console.warn("Bazarika offline support:",error)));}
document.addEventListener("input",event=>{const el=event.target;if(!(el instanceof Element))return;const a=el.dataset.action;if(a==="filter-admin-support")filterAdminSupport();else if(a==="filter-admin-sellers")filterAdminSellers();else if(a==="filter-admin-customers")filterAdminCustomers();else if(a==="filter-admin-orders")filterAdminOrders();else if(a==="filter-admin-products")filterAdminProducts();else if(a==="filter-seller-orders")filterSellerOrders()});
document.addEventListener("change",event=>{const el=event.target;if(!(el instanceof Element))return;const a=el.dataset.action;if(a==="checkout-address-select")selectCheckoutAddress(el.value);else if(a==="filter-admin-support")filterAdminSupport();else if(a==="filter-admin-orders")filterAdminOrders();else if(a==="filter-admin-products")filterAdminProducts();else if(a==="preview-seller-gallery")previewBazarikaGallery(el,el.dataset.previewTarget)});
document.addEventListener("click",event=>{
 const target=event.target instanceof Element?event.target:null;if(!target)return;
 const button=target.closest("[data-action]");if(!button)return;
 const action=button.dataset.action,productId=button.dataset.product;
 if(action==="run-smart-match"){runSmartMatch();return}
 if(action==="scroll-top"){window.scrollTo({top:0,behavior:"smooth"});return}
 if(action==="scroll-products"){document.getElementById("products")?.scrollIntoView({behavior:"smooth"});return}
 if(action==="set-language"){setBazarikaLanguage(button.dataset.value||document.getElementById("languageSelect")?.value||"bn");return}
 if(action==="modal-backdrop"&&event.target===button){closeModal();return}
 if(action==="open-notifications"){openNotifications();return}
 if(action==="open-wishlist"){openWishlist();return}
 if(action==="open-cart"){openCart();return}
 if(action==="open-admin"){openAdmin();return}
 if(action==="open-staff-portal"){openStaffPortal();return}
 if(action==="clear-recently-viewed"){clearRecentlyViewed();return}
 if(action==="open-product-comparison"){openProductComparison();return}
 if(action==="open-customer-account"){openCustomerAccount();return}
 if(action==="open-support"){openSupport();return}
 if(action==="open-referral-center"){openReferralCenter();return}
 if(action==="seller-dashboard"){sellerDashboard();return}
 if(action==="close-admin"){closeAdmin();return}
 if(action==="close-staff-portal"){closeStaffPortal();return}
 if(action==="submit-seller-application"){submitSellerApplication();return}
 if(action==="submit-seller-kyc"){submitSellerKyc();return}
 if(action==="seller-add-product"){sellerAddProductForm();return}
 if(action==="seller-save-product"){sellerSaveProduct();return}
 if(action==="apply-referral-code"){applyBazarikaReferralCode();return}
 if(action==="admin-tab"&&button.dataset.tab){adminTab(button.dataset.tab);return}
 if(action==="product-moderation"){adminProductModerate(Object.assign(button,{dataset:{...button.dataset,action:button.dataset.moderation||button.dataset.action}}));return}
 if(action==="product-moderation-history"&&button.dataset.id){loadProductModerationHistory(button.dataset.id);return}
 if(action==="set-product-active"&&button.dataset.id&&["true","false"].includes(button.dataset.active)){setBazarikaProductActive(button.dataset.id,button.dataset.active==="true");return}
 if(action==="seller-status-history"&&button.dataset.id){loadSellerStatusHistory(button.dataset.id);return}
 if(action==="review-deletion"&&button.dataset.id&&button.dataset.status){reviewBazarikaDeletion(button.dataset.id,button.dataset.status);return}
 if(action==="cancel-account-deletion"&&button.dataset.id){cancelBazarikaAccountDeletion(button.dataset.id);return}
 if(action==="resolve-delivery-dispute"&&button.dataset.id&&button.dataset.status){adminResolveCustomerDeliveryDispute(button.dataset.id,button.dataset.status);return}
 if(action==="review-customer-identity"&&button.dataset.id&&button.dataset.status){reviewCustomerIdentity(button.dataset.id,button.dataset.status);return}
 if(action==="review-return"&&button.dataset.id&&button.dataset.status){reviewReturnRequest(button.dataset.id,button.dataset.status);return}
 if(action==="review-payout"&&button.dataset.id&&button.dataset.status){reviewPayout(button.dataset.id,button.dataset.status);return}
 if(action==="update-product-report"&&button.dataset.id&&button.dataset.status){updateProductReport(button.dataset.id,button.dataset.status);return}
 if(action==="review-delivery-proof"&&button.dataset.id&&button.dataset.status){reviewSellerDeliveryProof(button.dataset.id,button.dataset.status);return}
 if(action==="review-support-ticket"&&button.dataset.id&&button.dataset.status){reviewSupportTicket(button.dataset.id,button.dataset.status);return}
 if(action==="review-critical-request"&&button.dataset.id&&button.dataset.status){reviewBazarikaCriticalRequest(button.dataset.id,button.dataset.status);return}
 if(action==="save-fraud-case"&&button.dataset.id){saveFraudInvestigationCase(button.dataset.id);return}
 if(action==="view-fraud-audit"&&button.dataset.id){viewFraudCaseAudit(button.dataset.id);return}
 if(action==="review-seller"&&button.dataset.id&&button.dataset.status){reviewSeller(button.dataset.id,button.dataset.status);return}
 if(action==="clear-shop-filters"){clearShopFilters();return}
 if(action==="open-seller"){openSeller();return}
 if(action==="load-more-products"){loadMoreProducts();return}
 if(action==="load-seller-store-products"&&button.dataset.sellerId&&/^\d+$/.test(button.dataset.page||"")){loadSellerStoreProducts(button.dataset.sellerId,Number(button.dataset.page),true);return}
 if(action==="preview-coupon"){previewBazarikaCoupon();return}
 if(action==="place-order"){placeOrder();return}
 if(action==="open-auth"){openAuth();return}
 if(action==="open-support-form"){openSupportForm();return}
 if(action==="submit-support-ticket"){submitSupportTicket();return}
 if(action==="save-product"){saveProduct();return}
 if(action==="submit-staff-critical-request"){submitBazarikaCriticalRequest();return}
 if(action==="search-staff-account"){searchBazarikaStaffAccount();return}
 if(action==="assign-staff"){assignBazarikaStaff();return}
 if(action==="lookup-owner-staff"){lookupOwnerStaffAccount();return}
 if(action==="render-owner-staff"){renderOwnerStaffManagement();return}
 if(action==="start-owner-mfa"){startBazarikaOwnerMfaEnrollment();return}
 if(action==="verify-owner-mfa"){verifyBazarikaOwnerMfaEnrollment();return}
 if(action==="open-owner-mfa"){openBazarikaOwnerMfa();return}
 if(action==="review-seller-kyc"&&button.dataset.id&&["under_review","approved","rejected"].includes(button.dataset.status)){reviewSellerKyc(button.dataset.id,button.dataset.status);return}
 if(action==="open-seller-kyc-document"&&button.dataset.path){openSellerKycDocument(button.dataset.path);return}
 if(action==="revoke-staff"&&button.dataset.userId){revokeBazarikaStaff(button.dataset.userId);return}
 if(action==="revoke-owner-staff"&&button.dataset.userId){revokeOwnerStaffAccess(button.dataset.userId);return}
 if(action==="assign-owner-staff"&&button.dataset.userId){assignOwnerStaffRole(button.dataset.userId);return}
 if(action==="toggle-coupon"&&button.dataset.id&&["true","false"].includes(button.dataset.active)){toggleBazarikaCoupon(button.dataset.id,button.dataset.active==="true");return}
 if(action==="delete-coupon"&&button.dataset.id){deleteBazarikaCoupon(button.dataset.id);return}
 if(action==="toggle-delivery-zone"&&button.dataset.id&&["true","false"].includes(button.dataset.active)){toggleBazarikaDeliveryZone(button.dataset.id,button.dataset.active==="true");return}
 if(action==="revoke-staff"&&button.dataset.userId){revokeBazarikaStaff(button.dataset.userId);return}
 if(action==="revoke-owner-staff"&&button.dataset.userId){revokeOwnerStaffAccess(button.dataset.userId);return}
 if(action==="assign-owner-staff"&&button.dataset.userId){assignOwnerStaffRole(button.dataset.userId);return}
 if(action==="toggle-coupon"&&button.dataset.id&&["true","false"].includes(button.dataset.active)){toggleBazarikaCoupon(button.dataset.id,button.dataset.active==="true");return}
 if(action==="delete-coupon"&&button.dataset.id){deleteBazarikaCoupon(button.dataset.id);return}
 if(action==="toggle-delivery-zone"&&button.dataset.id&&["true","false"].includes(button.dataset.active)){toggleBazarikaDeliveryZone(button.dataset.id,button.dataset.active==="true");return}
 if(action==="confirm-customer-delivery"&&button.dataset.orderId){confirmCustomerDelivery(button.dataset.orderId);return}
 if(action==="open-customer-delivery-dispute"&&button.dataset.orderId){openCustomerDeliveryDispute(button.dataset.orderId);return}
 if(action==="retry-online-payment"&&button.dataset.orderId&&["moneybag","sslcommerz"].includes(button.dataset.method)){retryOnlinePayment(button.dataset.orderId,button.dataset.method);return}
 if(action==="cancel-customer-order"&&button.dataset.orderId){cancelCustomerOrder(button.dataset.orderId);return}
 if(action==="open-return-request"&&button.dataset.orderId){openReturnRequest(button.dataset.orderId);return}
 if(action==="open-review-form"&&button.dataset.itemId&&button.dataset.productId){openReviewForm(button.dataset.itemId,button.dataset.productId);return}
 if(action==="print-order-invoice"&&button.dataset.orderId){printOrderInvoice(button.dataset.orderId);return}
 if(action==="update-seller-fulfillment"&&button.dataset.fulfillmentId){updateSellerFulfillment(button.dataset.fulfillmentId);return}
 if(action==="submit-seller-delivery-proof"&&button.dataset.fulfillmentId){submitSellerDeliveryProof(button.dataset.fulfillmentId);return}
 if(action==="submit-staff-support-reply"&&button.dataset.ticketId){submitStaffSupportReply(button.dataset.ticketId);return}
 if(action==="update-staff-order-status"&&button.dataset.orderId){updateStaffOrderStatus(button.dataset.orderId);return}
 if(action==="save-bazarika-shipment"&&button.dataset.orderId){saveBazarikaShipment(button.dataset.orderId);return}
 if(action==="update-admin-order"&&button.dataset.orderId){updateOrder(button.dataset.orderId);return}
 if(action==="submit-product-report"&&button.dataset.productId){submitProductReport(button.dataset.productId);return}
 if(action==="resend-email-verification"){resendBazarikaEmailVerification();return}
 if(action==="open-customer-account"){openCustomerAccount();return}
 if(action==="seller-payout-form"&&Number.isFinite(Number(button.dataset.available))){sellerPayoutForm(Number(button.dataset.available));return}
 if(action==="save-seller-stock"&&button.dataset.productId){saveSellerStock(button.dataset.productId);return}
 if(action==="seller-edit-product"&&button.dataset.productId){sellerEditProduct(button.dataset.productId);return}
 if(action==="submit-seller-payout"&&Number.isFinite(Number(button.dataset.maximum))){submitSellerPayout(Number(button.dataset.maximum));return}
 if(action==="set-seller-gallery-cover"&&Number.isInteger(Number(button.dataset.index))){setSellerGalleryCover(Number(button.dataset.index));return}
 if(action==="move-seller-gallery-photo"&&Number.isInteger(Number(button.dataset.index))&&["-1","1"].includes(button.dataset.delta)){moveSellerGalleryPhoto(Number(button.dataset.index),Number(button.dataset.delta));return}
 if(action==="remove-seller-gallery-photo"&&Number.isInteger(Number(button.dataset.index))){removeSellerGalleryPhoto(Number(button.dataset.index));return}
 if(action==="seller-update-product"&&button.dataset.productId){sellerUpdateProduct(button.dataset.productId);return}
 if(action==="copy-bazarika-referral"&&button.dataset.value){copyBazarikaReferral(button.dataset.value);return}
 if(action==="refresh-owner-payment-reconciliation"){renderOwnerPaymentReconciliation(document.getElementById("ownerFinancialReport"));return}
 if(action==="print-invoice"){window.print();return}
 if(action==="load-seller-kyc-admin"){loadSellerKycAdmin();return}
 if(action==="load-owner-campaign-analytics"){loadOwnerCampaignAnalytics();return}
 if(action==="create-coupon"){createBazarikaCoupon();return}
 if(action==="create-delivery-zone"){createBazarikaDeliveryZone();return}
 if(action==="load-owner-marketplace-analytics"){loadOwnerMarketplaceAnalytics();return}
 if(action==="add-address"){customerAddressForm();return}
 if(action==="edit-address"&&button.dataset.id){customerAddressForm(button.dataset.id);return}
 if(action==="set-default-address"&&button.dataset.id){setDefaultCustomerAddress(button.dataset.id);return}
 if(action==="delete-address"&&button.dataset.id){deleteCustomerAddress(button.dataset.id);return}
 if(action==="save-customer-address"){saveCustomerAddress(button.dataset.addressId||null);return}
 if(action==="revoke-session"&&button.dataset.id){revokeOneBazarikaSession(button.dataset.id);return}
 if(action==="revoke-other-sessions"){revokeOtherBazarikaSessions();return}
 if(action==="refresh-staff-reviews"){renderProductModeratorWorkspace(document.getElementById("staffPortalContent"));return}
 if(action==="refresh-staff-sellers"){renderSellerManagerWorkspace(document.getElementById("staffPortalContent"));return}
 if(action==="refresh-staff-support"){renderSupportStaffWorkspace(document.getElementById("staffPortalContent"));return}
 if(action==="refresh-staff-finance"){renderFinanceStaffWorkspace(document.getElementById("staffPortalContent"));return}
 if(action==="refresh-staff-operations"){renderOperationsStaffWorkspace(document.getElementById("staffPortalContent"));return}
 if(action==="load-login-history"){loadMyLoginHistory();return}
 if(action==="load-profile-history"){loadMyProfileHistory();return}
 if(action==="load-account-security"){loadAccountSecurityCenter();return}
 if(action==="load-my-devices"){loadMyDevices();return}
 if(action==="manage-mfa"){manageBazarikaMfa();return}
 if(action==="open-password-change"){openBazarikaPasswordChange();return}
 if(action==="open-email-change"){openBazarikaEmailChange();return}
 if(action==="sign-out-other-sessions"){signOutOtherBazarikaSessions();return}
 if(action==="request-account-deletion"){requestBazarikaAccountDeletion();return}
 if(action==="verify-mfa-enrollment"){verifyBazarikaMfaEnrollment();return}
 if(action==="cancel-mfa-enrollment"){cancelBazarikaMfaEnrollment();return}
 if(action==="begin-mfa-enrollment"){beginBazarikaMfaEnrollment();return}
 if(action==="submit-email-change"){submitBazarikaEmailChange();return}
 if(action==="verify-sensitive-step-up"){verifyBazarikaSensitiveStepUp();return}
 if(action==="verify-login-mfa"&&button.dataset.factorId){verifyBazarikaLoginMfa(button.dataset.factorId);return}
 if(action==="recheck-login-mfa"&&button.dataset.factorId){startBazarikaMfaRecheck(button.dataset.factorId);return}
 if(action==="start-login-mfa"){startBazarikaLoginMfaChallenge();return}
 if(action==="retry-auth-assurance"){retryBazarikaAuthAssurance();return}
 if(action==="start-backup-mfa-enrollment"){startBazarikaBackupMfaEnrollment();return}
 if(action==="save-password-change"){saveBazarikaPasswordChange();return}
 if(action==="notifications-read-all"){markAllNotificationsRead();return}
 if(action==="notification-read"&&button.dataset.id){markNotificationRead(button.dataset.id);return}
 if(action==="resend-account-verification"){resendBazarikaEmailVerification();return}
 if(action==="save-customer-profile"){saveCustomerProfile();return}
 if(action==="submit-customer-identity"){submitCustomerIdentity();return}
 if(action==="send-customer-phone-otp"){sendCustomerPhoneOtp();return}
 if(action==="verify-customer-phone-otp"){verifyCustomerPhoneOtp();return}
 if(action==="auth"&&button.dataset.authMode){auth(button.dataset.authMode);return}
 if(action==="save-recovered-password"){saveRecoveredPassword();return}
 if(action==="customer-orders"){customerOrders();return}
 if(action==="close-modal"){closeModal();return}
 if(action==="close-modal-scroll-products"){closeModal();document.getElementById("products")?.scrollIntoView({behavior:"smooth"});return}
 if(action==="change-qty"&&button.dataset.id){changeQty(button.dataset.id,Number(button.dataset.delta)||0);return}
 if(action==="checkout"){checkout();return}
 if(action==="auth"&&button.dataset.authMode){auth(button.dataset.authMode);return}
 if(action==="password-recovery"){openPasswordRecovery();return}
 if(action==="resend-verification"){resendSignupVerification();return}
 if(action==="send-password-recovery"){sendPasswordRecovery();return}
 if(action==="select-category"&&button.dataset.category){activeCategory=button.dataset.category||"All";renderCategories();renderProducts();return}
 if(action==="toggle-wishlist"&&productId){toggleWishlist(productId);return}
 if(action==="wishlist-remove-refresh"&&productId){toggleWishlist(productId).then(openWishlist);return}
 if(action==="add-cart"&&productId){addCart(productId);return}
 if(action==="open-product"&&productId){openProductDetails(productId);return}
 if(action==="toggle-compare"&&productId){toggleCompareProduct(productId);return}
 if(action==="submit-product-review"&&button.dataset.orderItemId){submitProductReview(button.dataset.orderItemId);return}
 if(action==="submit-return-request"&&/^[0-9a-f-]{36}$/i.test(button.dataset.orderId||"")){submitReturnRequest(button.dataset.orderId);return}
 if(action==="submit-customer-delivery-dispute"&&/^[0-9a-f-]{36}$/i.test(button.dataset.orderId||"")){submitCustomerDeliveryDispute(button.dataset.orderId);return}
 if(action==="moderate-product-review"&&button.dataset.id&&button.dataset.status){moderateProductReview(button.dataset.id,button.dataset.status);return}
 if(action==="moderate-staff-product-review"&&button.dataset.id&&button.dataset.status){moderateStaffProductReview(button.dataset.id,button.dataset.status);return}
 if(action==="open-reviews"&&productId){openProductReviews(productId);return}
 if(action==="open-report"&&productId){openProductReport(productId);return}
 if(action==="visit-seller"&&button.dataset.seller){openSellerStorefront(button.dataset.seller);return}
 if(action==="select-image"){selectProductImage(button);return}
});

document.addEventListener("input",event=>{const el=event.target;if(el instanceof Element&&el.matches('[data-render-products="input"]'))renderProducts()});
document.addEventListener("change",event=>{const el=event.target;if(!(el instanceof Element))return;if(el.matches('[data-render-products="change"]'))renderProducts();if(el.id==="languageSelect")setBazarikaLanguage(el.value)});

init();

/* A.R.T BAZAR Smart Assistant — guided support widget (FAQ + secure human handoff). */
(function initArtSmartAssistant(){
 if(document.getElementById("artSmartAssistant"))return;
 const style=document.createElement("style");
 style.textContent=`
 #artSmartAssistant{position:fixed;right:18px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:9998;font-family:inherit}
 #artBotToggle{width:58px;height:58px;border:0;border-radius:50%;background:linear-gradient(145deg,#182b55,#3567bd);color:#fff;box-shadow:0 10px 30px #142b5540;display:grid;place-items:center;font-size:25px;cursor:pointer}
 #artBotPanel{display:none;position:absolute;right:0;bottom:70px;width:min(370px,calc(100vw - 28px));height:min(540px,calc(100dvh - 115px));background:var(--card,#fff);color:var(--text,#172033);border:1px solid var(--border,#dce2eb);border-radius:20px;box-shadow:0 18px 60px #07152b38;overflow:hidden;flex-direction:column}
 #artBotPanel.open{display:flex}
 #artBotHead{padding:15px 16px;background:linear-gradient(120deg,#17294f,#3567bd);color:white;display:flex;align-items:center;gap:10px}
 #artBotAvatar{width:38px;height:38px;border-radius:13px;background:#ffffff24;display:grid;place-items:center;font-size:21px}
 #artBotHead small{display:block;opacity:.8;font-size:11px;margin-top:2px}
 #artBotClose{margin-left:auto;border:0;background:#ffffff20;color:white;border-radius:10px;padding:7px 10px;cursor:pointer}
 #artBotMessages{padding:14px;overflow:auto;flex:1;display:flex;flex-direction:column;gap:10px;background:var(--bg,#f6f8fc)}
 .art-bot-msg{max-width:88%;padding:11px 13px;border-radius:15px;font-size:13px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}
 .art-bot-msg.bot{background:var(--card,#fff);border:1px solid var(--border,#e0e5ed);border-top-left-radius:5px;align-self:flex-start}
 .art-bot-msg.user{background:#2856a5;color:white;border-top-right-radius:5px;align-self:flex-end}
 #artBotQuick{display:flex;flex-wrap:wrap;gap:7px;padding:0 13px 10px;background:var(--bg,#f6f8fc)}
 #artBotQuick button{border:1px solid var(--border,#dce2eb);background:var(--card,#fff);border-radius:20px;padding:7px 10px;font-size:11px;cursor:pointer;color:inherit}
 #artBotForm{display:flex;gap:8px;padding:11px 12px;border-top:1px solid var(--border,#e0e5ed);background:var(--card,#fff)}
 #artBotInput{min-width:0;flex:1;border:1px solid var(--border,#dce2eb);border-radius:12px;padding:11px;font:inherit;font-size:14px}
 #artBotSend{border:0;border-radius:12px;background:#2856a5;color:white;padding:0 15px;font-weight:700}
 #artBotTools{display:flex;gap:6px;padding:0 12px 8px;background:var(--bg,#f6f8fc)}
 #artBotTools button{border:1px solid var(--border,#dce2eb);background:var(--card,#fff);border-radius:10px;padding:6px 9px;font-size:11px;color:inherit}
 .art-bot-typing{display:flex;gap:4px;align-items:center}
 .art-bot-typing i{width:6px;height:6px;border-radius:50%;background:#6d82a5;animation:artBotPulse 1s infinite ease-in-out}
 .art-bot-typing i:nth-child(2){animation-delay:.15s}.art-bot-typing i:nth-child(3){animation-delay:.3s}
 @keyframes artBotPulse{0%,60%,100%{opacity:.35;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}
 @media(prefers-reduced-motion:reduce){.art-bot-typing i{animation:none}}
 @media(max-width:480px){#artSmartAssistant{right:13px;bottom:calc(13px + env(safe-area-inset-bottom))}#artBotPanel{right:-5px;width:calc(100vw - 26px);height:min(590px,calc(100dvh - 100px))}}
 `;
 document.head.appendChild(style);
 const root=document.createElement("div");root.id="artSmartAssistant";
 root.innerHTML='<section id="artBotPanel" aria-label="A.R.T BAZAR Smart Assistant" aria-live="polite"><header id="artBotHead"><div id="artBotAvatar">✦</div><div><b>A.R.T BAZAR Smart Assistant</b><small><span style="color:#8ff0c2">●</span> Automated help · Human support available</small></div><button id="artBotClose" type="button" aria-label="Close assistant">×</button></header><div id="artBotMessages"></div><div id="artBotQuick"><button type="button" data-q="order">📦 Order help</button><button type="button" data-q="payment">💳 Payment</button><button type="button" data-q="refund">↩ Refund</button><button type="button" data-q="seller">🏪 Become a seller</button><button type="button" data-q="account">🔐 Account</button><button type="button" data-q="human">👤 Talk to support</button></div><div id="artBotTools"><button type="button" id="artBotVoice" aria-label="Voice input">🎙 Voice</button><button type="button" id="artBotSpeak" aria-pressed="false">🔊 Read replies: Off</button><button type="button" id="artBotLanguage">বাংলা / English</button></div><form id="artBotForm"><input id="artBotInput" maxlength="500" autocomplete="off" placeholder="Ask A.R.T BAZAR anything…" aria-label="Message the assistant"><button id="artBotSend" type="submit">Send</button></form></section><button id="artBotToggle" type="button" aria-label="Open A.R.T BAZAR Smart Assistant" title="A.R.T BAZAR Smart Assistant">✦</button>';
 document.body.appendChild(root);
 const panel=root.querySelector("#artBotPanel"),messages=root.querySelector("#artBotMessages"),input=root.querySelector("#artBotInput");
 let speakReplies=false,banglaMode=false;
 function add(text,who){const bubble=document.createElement("div");bubble.className="art-bot-msg "+who;bubble.textContent=text;messages.appendChild(bubble);messages.scrollTop=messages.scrollHeight;if(who==="bot"&&speakReplies&&"speechSynthesis"in window){const utterance=new SpeechSynthesisUtterance(text);utterance.lang=/[\\u0980-\\u09FF]/.test(text)?"bn-BD":"en-US";window.speechSynthesis.cancel();window.speechSynthesis.speak(utterance)}}
 function typing(){const bubble=document.createElement("div");bubble.className="art-bot-msg bot art-bot-typing";bubble.innerHTML="<i></i><i></i><i></i>";messages.appendChild(bubble);messages.scrollTop=messages.scrollHeight;return bubble}
 function open(){panel.classList.add("open");root.querySelector("#artBotToggle").setAttribute("aria-expanded","true");if(!messages.childElementCount)add("Hi! I’m A.R.T BAZAR’s virtual assistant. I can guide you with orders, payments, refunds, seller registration and account safety. What would you like help with?","bot");input.focus()}
 function answer(key){
  const en={
   order:"For order updates, sign in and open My Orders. Review the order status there. If something looks wrong, contact support with your order reference.",
   payment:"If a payment fails, open My Orders and use Retry Payment when available. Never share your OTP, PIN or full card details with anyone.",
   refund:"Open My Orders and submit a return/refund request for an eligible order. The A.R.T BAZAR team reviews requests; refunds are not automatic.",
   seller:"Create an account, open Seller registration and submit your identity details. KYC and products are reviewed before selling is enabled.",
   account:"Sign in with your registered email/phone. Never share your password or OTP. If you suspect account misuse, change your password and contact support.",
   human:"I can open A.R.T BAZAR’s secure support ticket form. Sign in first so your private conversation is linked to your account."
  };
  const bn={
   order:"অর্ডারের আপডেট দেখতে Sign in করে My Orders খুলুন। কোনো সমস্যা হলে Order Reference দিয়ে Support-এ জানান।",
   payment:"পেমেন্ট ব্যর্থ হলে My Orders থেকে Retry Payment ব্যবহার করুন। OTP, PIN বা কার্ডের সম্পূর্ণ তথ্য কাউকে দেবেন না।",
   refund:"My Orders থেকে যোগ্য অর্ডারের Return/Refund request জমা দিন। A.R.T BAZAR টিম যাচাই করে সিদ্ধান্ত জানাবে; রিফান্ড স্বয়ংক্রিয় নয়।",
   seller:"বিক্রেতা হতে Account তৈরি করে Seller Registration থেকে পরিচয় ও প্রয়োজনীয় তথ্য জমা দিন। KYC এবং পণ্য যাচাইয়ের পর বিক্রি চালু হবে।",
   account:"নিবন্ধিত Email/Phone দিয়ে Sign in করুন। Password বা OTP কাউকে দেবেন না। সন্দেহজনক প্রবেশ দেখলে Password পরিবর্তন করে Support-এ জানান।",
   human:"আমি A.R.T BAZAR-এর নিরাপদ Support Ticket ফর্ম খুলে দিতে পারি। ব্যক্তিগতভাবে যোগাযোগ করতে আগে Sign in করুন।"
  };
  return (banglaMode?bn:en)[key]||(banglaMode?"আমি অর্ডার, পেমেন্ট, রিফান্ড, বিক্রেতা নিবন্ধন ও অ্যাকাউন্ট নিরাপত্তায় সাহায্য করতে পারি। নিচের বিষয় বেছে নিন।":"I can help with orders, payments, refunds, seller onboarding and account safety. Choose a topic below.");
 }
 function route(text){
  const q=text.toLowerCase();
  if(/human|agent|person|support|ticket|কর্মী|মানুষ|সাপোর্ট/.test(q))return "human";
  if(/refund|return|ফেরত|রিফান্ড/.test(q))return "refund";
  if(/pay|payment|card|ssl|moneybag|পেমেন্ট|টাকা/.test(q))return "payment";
  if(/seller|sell|shop|kyc|nid|বিক্রি|বিক্রেতা/.test(q))return "seller";
  if(/order|delivery|track|অর্ডার|ডেলিভারি/.test(q))return "order";
  if(/account|login|password|otp|নিরাপত্তা|লগইন/.test(q))return "account";
  return "general";
 }
 function handoff(){if(typeof user!=="undefined"&&user&&typeof openSupportForm==="function"){add("Opening your private A.R.T BAZAR support ticket form…","bot");openSupportForm();}else if(typeof openAuth==="function"){add("Please sign in first. Your support request will then be linked to your account.","bot");openAuth();}else add("Please sign in and open Customer support to create a private ticket.","bot");}
 function send(text){const value=String(text||"").trim();if(!value)return;add(value,"user");const key=route(value);const wait=typing();window.setTimeout(()=>{wait.remove();add(answer(key),"bot");if(key==="human"){const b=document.createElement("button");b.type="button";b.textContent="Create support ticket →";b.style.cssText="align-self:flex-start;border:0;border-radius:18px;padding:9px 13px;background:#2856a5;color:white;cursor:pointer";b.addEventListener("click",handoff);messages.appendChild(b);messages.scrollTop=messages.scrollHeight;}},360)}
 root.querySelector("#artBotVoice").addEventListener("click",()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){add("Voice input is not supported in this browser. You can type your message instead.","bot");return}const rec=new SR();rec.lang=banglaMode?"bn-BD":"en-US";rec.interimResults=false;rec.addEventListener("result",e=>{input.value=e.results[0][0].transcript;input.focus()},{once:true});rec.addEventListener("error",()=>add("Voice input could not start. Please type your message.","bot"),{once:true});rec.start()});
 root.querySelector("#artBotSpeak").addEventListener("click",e=>{speakReplies=!speakReplies;e.currentTarget.textContent=speakReplies?"🔊 Read replies: On":"🔊 Read replies: Off";e.currentTarget.setAttribute("aria-pressed",String(speakReplies));if(!speakReplies&&"speechSynthesis"in window)window.speechSynthesis.cancel()});
 root.querySelector("#artBotLanguage").addEventListener("click",()=>{banglaMode=!banglaMode;add(banglaMode?"বাংলা সহায়তা চালু হয়েছে। কী বিষয়ে সাহায্য লাগবে?":"English help is now active. How can I help?","bot")});
 root.querySelector("#artBotToggle").addEventListener("click",open);
 root.querySelector("#artBotClose").addEventListener("click",()=>panel.classList.remove("open"));
 root.querySelector("#artBotForm").addEventListener("submit",e=>{e.preventDefault();send(input.value);input.value=""});
 root.querySelectorAll("[data-q]").forEach(b=>b.addEventListener("click",()=>{const key=b.dataset.q;add(b.textContent,"user");add(answer(key),"bot");if(key==="human"){const c=document.createElement("button");c.type="button";c.textContent="Create support ticket →";c.style.cssText="align-self:flex-start;border:0;border-radius:18px;padding:9px 13px;background:#2856a5;color:white;cursor:pointer";c.data-action="refresh-owner-payment-reconciliation"<h3>Payment Gateway Reconciliation</h3><p class="muted">Owner-only checks for stale sessions, successful-payment/order mismatches and orphan payment records. No customer contact or credential data is displayed.</p><div class="notice">Loading payment reconciliation…</div></section>');
 const panel=document.getElementById('ownerPaymentReconciliation');if(!panel)return;
 const {data,error}=await db.rpc('bazarika_owner_payment_reconciliation');
 if(error){panel.innerHTML='<h3>Payment Gateway Reconciliation</h3><div class="notice danger">Could not load protected payment checks. Verify Owner MFA and retry.</div>';return}
 const metrics=data?.metrics||{},rows=Array.isArray(data?.exceptions)?data.exceptions:[];
 const labels={stale_pending_payment:'Pending session older than 30 minutes',successful_payment_order_not_paid:'Successful payment but order not marked paid',successful_payment_amount_mismatch:'Payment/order amount mismatch',online_order_paid_without_successful_payment:'Online order paid without successful payment record',orphan_payment_record:'Payment record without linked order'};
 const issueRows=rows.map(x=>'<tr><td>'+escapeHTML(labels[x.issue]||x.issue)+'</td><td>'+escapeHTML(x.order_number||'—')+'</td><td>'+escapeHTML(x.provider||'—')+'</td><td>'+money(x.payment_amount||0)+'</td><td>'+money(x.order_amount||0)+'</td><td>'+escapeHTML(x.payment_status||'—')+'</td><td>'+escapeHTML(x.order_payment_status||'—')+'</td></tr>').join('');
 panel.innerHTML='<h3>Payment Gateway Reconciliation</h3><div class="adminstats"><div class="stat"><span class="muted">Payment attempts</span><b>'+Number(metrics.payment_attempts||0)+'</b></div><div class="stat"><span class="muted">Successful</span><b>'+Number(metrics.successful_payments||0)+'</b></div><div class="stat"><span class="muted">Pending</span><b>'+Number(metrics.pending_payments||0)+'</b></div><div class="stat"><span class="muted">Failed</span><b>'+Number(metrics.failed_payments||0)+'</b></div><div class="stat"><span class="muted">Stale pending</span><b>'+Number(metrics.stale_pending_payments||0)+'</b></div><div class="stat"><span class="muted">Paid orders</span><b>'+Number(metrics.paid_orders||0)+'</b></div><div class="stat"><span class="muted">Online paid missing success record</span><b>'+Number(metrics.online_paid_without_success||0)+'</b></div><div class="stat"><span class="muted">Exceptions</span><b>'+Number(metrics.exception_count||0)+'</b></div></div><h4>Exceptions requiring review</h4>'+(rows.length?'<div class="tablewrap"><table><thead><tr><th>Issue</th><th>Order</th><th>Provider</th><th>Payment</th><th>Order total</th><th>Payment status</th><th>Order status</th></tr></thead><tbody>'+issueRows+'</tbody></table></div>':'<p class="muted">No payment reconciliation exceptions found.</p>')+'<p class="muted">Generated: '+(data.generated_at?new Date(data.generated_at).toLocaleString():'—')+'. This report detects issues; it does not automatically alter payment or payout records.</p><button class="navbtn" type="button" data-action="refresh-owner-payment-reconciliation">Refresh payment checks</button>';
}
