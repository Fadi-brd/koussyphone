let PRODUCTS=[],DBCATS=[],CATS={all:"Produits populaires"},status="loading";
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ic=n=>`<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const fmt=n=>new Intl.NumberFormat("fr-FR").format(n)+" DA";
const norm=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const frame=(src,alt)=>src?`<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async">`:ic("image");
let cat="all",cur=null,qty=1,tt,last;

function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>t.classList.remove("on"),3200)}

/* Recherche : noms (marque + modèle) uniquement */
function renderResults(q=""){
  const n=norm(q.trim()),l=PRODUCTS.filter(p=>norm(`${p.brand} ${p.model}`).includes(n));
  $("#res").innerHTML=l.length?l.map(p=>`<button type="button" data-id="${esc(p.id)}"><strong>${esc(p.brand)}</strong> ${esc(p.model)}</button>`).join(""):`<p class="none">${PRODUCTS.length?"Aucun résultat pour cette recherche.":"Les téléphones seront listés ici dès leur ajout au catalogue."}</p>`;
}
function openSearch(){last=document.activeElement;$("#ov").hidden=false;$("#q").value="";renderResults();$("#q").focus();document.body.style.overflow="hidden"}
function closeSearch(){$("#ov").hidden=true;document.body.style.overflow="";last&&last.focus()}

/* Catalogue + carte produit réutilisable */
function productCard(p){
  const n=$("#tpl-card").content.cloneNode(true),nm=`${p.brand} ${p.model}`;
  $(".ph",n).innerHTML=frame(p.images&&p.images[0],nm)+`<span class="badge">${esc(CATS[p.category]||"")}</span>`;
  $("h3",n).textContent=nm;$(".price",n).textContent=p.ok?fmt(p.price):"Rupture de stock";if(!p.ok)$(".price",n).classList.add("na");$(".sd",n).textContent=p.short||"";
  $("a",n).href="#produit-"+p.id;
  const w=$(".wc",n);if(p.ok&&waNum())w.href=waLink(p,1);else w.hidden=true;
  return n;
}
function renderCatalogue(){
  const l=PRODUCTS.filter(p=>cat==="all"||p.category===cat),g=$("#grid");
  $("#c-title").textContent=CATS[cat];$("#c-count").textContent=`${l.length} produit${l.length>1?"s":""}`;$("#reset").hidden=cat==="all";
  g.replaceChildren();
  if(status==="loading"){g.innerHTML='<p class="none">Chargement des produits…</p>';return}
  if(status!=="ok"){g.innerHTML=`<div class="empty">${ic("box")}<h3>Catalogue indisponible</h3><p>${status==="noconfig"?"La connexion à la base de données n’est pas configurée.":"Impossible de charger les produits. Vérifiez votre connexion."}</p><button class="btn out" type="button" id="retry">Réessayer</button></div>`;$("#retry").onclick=load;return}
  if(!l.length){g.innerHTML=`<div class="empty">${ic("box")}<h3>Les produits arrivent bientôt</h3><p>${cat==="all"?"Notre catalogue sera ajouté très prochainement.":`La catégorie « ${CATS[cat]} » sera bientôt disponible.`}</p></div>`;return}
  l.forEach(p=>g.append(productCard(p)));
}
function setCat(c){cat=c;document.querySelectorAll(".cat").forEach(b=>b.setAttribute("aria-pressed",b.dataset.cat===c));renderCatalogue()}
function goCat(){location.hash==="#catalogue"?$("#catalogue").scrollIntoView():location.hash="catalogue"}

/* Page produit (modèle si aucun produit) */
function renderProduct(p){
  cur=p;qty=1;$("#qty").textContent=1;
  $(".pd").hidden=!p;$(".desc").hidden=!p;$("#nf").hidden=!!p;$("#nf").textContent=status==="loading"?"Chargement du produit…":"Produit introuvable ou retiré du catalogue.";
  if(!p)return;
  const im=p&&p.images&&p.images.length?p.images:[null,null,null,null],nm=p?`${p.brand} ${p.model}`:"";
  $("#g-main").innerHTML=frame(im[0],nm);
  $("#g-th").innerHTML=im.slice(0,4).map((s,i)=>p?`<button type="button" class="th" data-i="${i}" aria-label="Image ${i+1}">${frame(s,"")}</button>`:`<span class="th">${ic("image")}</span>`).join("");
  $("#p-tag").textContent=(CATS[p.category]||"")+(p.ok?"":" · Rupture de stock");$("#wa").disabled=!p.ok;$("#wa").lastChild.textContent=p.ok?"Commander via WhatsApp":"Rupture de stock";
  const h=$("#p-name");h.textContent=p?nm:"Nom complet et modèle du produit";h.className=p?"":"na";
  const pr=$("#p-price");pr.textContent=p?fmt(p.price):"Prix affiché ici";pr.classList.toggle("na",!p);
  const sp=Object.entries(p.specs||{}).filter(([k,v])=>String(v??"").trim()&&!/^couleurs?$/i.test(k));
  $("#p-specs").innerHTML=sp.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("");$("#p-specs").hidden=!sp.length;
  const col=String((p.specs&&(p.specs.Couleurs||p.specs.Couleur))||"").split(",").map(s=>s.trim()).filter(Boolean);
  $("#p-colors").parentElement.hidden=!col.length;$("#p-colors").innerHTML=col.map(c=>`<span class="chip"><i></i>${esc(c)}</span>`).join("");
  $("#p-desc").innerHTML=p&&p.description?`<p>${esc(p.description)}</p>`:`<div class="sk"></div><div class="sk"></div><div class="sk"></div>`;
}

/* Commande WhatsApp : nom, prix, quantité */
const waNum=()=>String(KP.WHATSAPP_NUMBER||"").replace(/\D/g,"");
const waLink=(p,q)=>`https://wa.me/${waNum()}?text=${encodeURIComponent(`Bonjour ${KP.STORE}, je souhaite commander ${p.name} au prix de ${fmt(p.price)}. Quantité : ${q}. Total : ${fmt(p.price*q)}. Est-il disponible ?`)}`;

function route(){
  const h=location.hash.slice(1),pv=h.startsWith("produit");
  $("#home").hidden=pv;$("#product").hidden=!pv;
  if(pv)renderProduct(findCur());
  const el=!pv&&h&&document.getElementById(h);
  el?el.scrollIntoView():scrollTo(0,0);
}

$("#open-search").onclick=openSearch;
$("#q").addEventListener("input",e=>renderResults(e.target.value));
$("#ov").addEventListener("click",e=>{if(e.target.id==="ov"||e.target.closest("[data-close]"))closeSearch()});
$("#res").addEventListener("click",e=>{const b=e.target.closest("[data-id]");if(b){closeSearch();location.hash="produit-"+b.dataset.id}});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#ov").hidden)closeSearch()});
$(".cats").addEventListener("click",e=>{const b=e.target.closest("[data-cat]");if(!b)return;setCat(cat===b.dataset.cat?"all":b.dataset.cat);goCat()});
$("#reset").onclick=()=>setCat("all");
$("#g-th").addEventListener("click",e=>{const b=e.target.closest("[data-i]");if(b&&cur){const s=cur.images[b.dataset.i];if(s)$("#g-main").innerHTML=frame(s,`${cur.brand} ${cur.model}`)}});
$(".qty").addEventListener("click",e=>{const b=e.target.closest("[data-d]");if(b){qty=Math.max(1,Math.min(cur?Math.min(99,cur.stock):1,qty+Number(b.dataset.d)));$("#qty").textContent=qty}});
$("#wa").onclick=()=>{
  if(!waNum())return toast("Commande WhatsApp bientôt disponible.");
  if(!cur)return toast("Page modèle : aucun produit sélectionné.");
  window.open(waLink(cur,qty),"_blank","noopener");
};
$("#maps").onclick=()=>KP.MAPS_URL?window.open(KP.MAPS_URL,"_blank","noopener"):toast("Localisation bientôt disponible.");
/* Données Supabase : chargement, catégories dynamiques, rafraîchissement automatique */
const findCur=()=>PRODUCTS.find(p=>"produit-"+p.id===location.hash.slice(1))||null;
const iconFor=c=>{const k=c.slug+" "+c.name;return {phones:"phone",computers:"laptop",airpods:"audio",accessories:"plug"}[c.slug]||(/montre|watch/i.test(k)?"watch":/[ée]couteur|casque|airpod|audio|earbud/i.test(k)?"audio":/ordi|laptop|pc/i.test(k)?"laptop":/phone|t[ée]l[ée]ph/i.test(k)?"phone":"box")};
function renderCats(){
  const nav=$(".cats");nav.replaceChildren();
  DBCATS.forEach(c=>{const b=document.createElement("button");b.className="cat";b.type="button";b.dataset.cat=c.slug;b.setAttribute("aria-pressed",String(cat===c.slug));b.innerHTML=`${ic(iconFor(c))}<span>${esc(c.name)}</span>`;nav.append(b)});
  $("#categories").hidden=!DBCATS.length;
}
async function load(){
  if(!sb){status="noconfig";return renderCatalogue()}
  const [c,p]=await Promise.all([
    sb.from("categories").select("id,name,slug").eq("is_active",true).order("created_at"),
    sb.from("products").select("*,product_images(image_url,display_order)").eq("is_active",true).order("created_at",{ascending:false})]).catch(()=>[{error:1},{error:1}]);
  if(c.error||p.error)status="error";
  else{
    DBCATS=c.data;CATS={all:"Produits populaires"};const m={};c.data.forEach(x=>{CATS[x.slug]=x.name;m[x.id]=x.slug});
    PRODUCTS=p.data.filter(r=>m[r.category_id]).map(r=>({id:r.id,name:r.name,brand:r.brand,model:r.model,category:m[r.category_id],price:Number(r.price),short:r.short_description,description:r.description,specs:r.specifications||{},stock:r.stock_quantity,ok:r.is_available&&r.stock_quantity>0,images:(r.product_images||[]).sort((x,y)=>x.display_order-y.display_order).map(i=>i.image_url)}));
    status="ok";renderCats();
  }
  renderCatalogue();if(!$("#product").hidden)renderProduct(findCur());
}
if(sb){
  let t;const soon=()=>{clearTimeout(t);t=setTimeout(load,400)};
  const ch=sb.channel("kp-public");
  ["products","product_images","categories"].forEach(table=>ch.on("postgres_changes",{event:"*",schema:"public",table},soon));
  ch.subscribe();
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)load()});
  setInterval(load,60000);
}
/* Boutons WhatsApp de contact général : numéro central (js/config.js) */
document.querySelectorAll("[data-wa]").forEach(a=>{if(waNum())a.href=`https://wa.me/${waNum()}?text=${encodeURIComponent(a.dataset.wa)}`});
/* Menu mobile, réseaux sociaux (liens dans js/config.js), apparition des sections */
const bg=$("#burger"),mn=$("#mnav"),menu=o=>{mn.classList.toggle("open",o);bg.setAttribute("aria-expanded",String(o));bg.innerHTML=ic(o?"x":"menu")};
bg.onclick=()=>menu(!mn.classList.contains("open"));
mn.addEventListener("click",e=>{if(e.target.closest("a"))menu(false)});
document.addEventListener("keydown",e=>{if(e.key==="Escape")menu(false)});
document.querySelectorAll("[data-social]").forEach(s=>{const l=KP[s.dataset.social];if(l){s.href=l;s.target="_blank";s.rel="noopener noreferrer"}else s.hidden=true});
if(![...document.querySelectorAll("[data-social]")].some(s=>!s.hidden))$("#soc").hidden=true;
const rv=document.querySelectorAll(".rv");
if("IntersectionObserver" in window){const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}}),{threshold:.08});rv.forEach(el=>io.observe(el))}else rv.forEach(el=>el.classList.add("in"));
addEventListener("hashchange",route);
setCat("all");route();load();
