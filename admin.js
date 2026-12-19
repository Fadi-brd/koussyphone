(async () => {
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slug = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const BUCKET = "product-images", OK = /^image\/(jpeg|png|webp)$/;
const PRESETS = {
  phones: ["RAM", "Stockage interne", "Taille d’écran", "Processeur", "Appareil photo principal", "Appareil photo avant", "Batterie", "Système d’exploitation", "Couleurs", "Connectivité réseau"],
  computers: ["Processeur", "RAM", "Stockage", "Carte graphique", "Écran", "Système d’exploitation"]
};
let cats = [], prods = [], view = "overview", q = "", fc = "", imgs = [], gone = [], rows = [], editing = null, tt;
const toast = m => { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 3500); };

if (!sb) { document.body.hidden = false; $("#v").innerHTML = '<p class="none">Supabase n’est pas configuré : renseignez js/config.js.</p>'; return; }
const { data: { session } } = await sb.auth.getSession();
const adm = session ? (await sb.from("admins").select("user_id").maybeSingle()).data : null;
if (!adm) { if (session) await sb.auth.signOut(); location.replace("/admin/login"); return; }
document.body.hidden = false;
sb.auth.onAuthStateChange(ev => { if (ev === "SIGNED_OUT") location.replace("/admin/login"); });
$("#lo").onclick = () => sb.auth.signOut();

const ask = m => new Promise(r => { const d = $("#cd"); $("#ct").textContent = m; d.returnValue = ""; d.showModal(); d.addEventListener("close", () => r(d.returnValue === "yes"), { once: true }); });
const cn = id => (cats.find(c => c.id === id) || {}).name || "—";
const res = async (r, ok) => { if (r.error) toast(r.error.message); else { toast(ok); await load(); } };

async function load() {
  const [c, p] = await Promise.all([
    sb.from("categories").select("*").order("created_at"),
    sb.from("products").select("*,product_images(*)").order("created_at", { ascending: false })]);
  if (c.error || p.error) return toast("Erreur de chargement : " + (c.error || p.error).message);
  cats = c.data; prods = p.data;
  prods.forEach(x => x.product_images.sort((a, b) => a.display_order - b.display_order));
  render();
}

/* ── Vues ── */
function render() {
  document.querySelectorAll("[data-v]").forEach(b => b.setAttribute("aria-current", b.dataset.v === view));
  $("#v").innerHTML = ({ overview: vOverview, products: vProducts, categories: vCats })[view]();
  if (view === "products") fill();
}
const vOverview = () => {
  const act = prods.filter(p => p.is_active).length, oos = prods.filter(p => !p.is_available || p.stock_quantity <= 0).length;
  return `<div class="stats">${[["Produits", prods.length], ["Produits actifs", act], ["En rupture de stock", oos], ["Catégories", cats.length]]
    .map(([l, n]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join("")}</div>`;
};
const vProducts = () => `<div class="tool"><input id="q" type="search" placeholder="Rechercher un produit" aria-label="Rechercher" value="${esc(q)}">
  <select id="fc" aria-label="Catégorie"><option value="">Toutes les catégories</option>${cats.map(c => `<option value="${c.id}"${fc === c.id ? " selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
  <button class="btn" data-a="new" type="button">Ajouter un produit</button></div><div id="tb"></div>`;
function fill() {
  const n = q.trim().toLowerCase(), l = prods.filter(p => (!fc || p.category_id === fc) && `${p.name} ${p.brand} ${p.model}`.toLowerCase().includes(n));
  $("#tb").innerHTML = l.length ? `<table class="tbl"><thead><tr><th></th><th>Produit</th><th>Catégorie</th><th>Prix (DA)</th><th>Stock</th><th>Actif</th><th></th></tr></thead><tbody>${l.map(p => `
    <tr data-id="${p.id}"><td class="im">${p.product_images[0] ? `<img src="${esc(p.product_images[0].image_url)}" alt="">` : ""}</td>
    <td data-l="Produit"><b>${esc(p.name)}</b><br><small>${esc(p.brand)} · ${esc(p.model)}</small></td>
    <td data-l="Catégorie">${esc(cn(p.category_id))}</td>
    <td data-l="Prix"><input class="pr" type="number" min="0" step="1" value="${p.price}" aria-label="Prix en DA"></td>
    <td data-l="Stock">${p.stock_quantity}${p.is_available ? "" : " <small>(indisponible)</small>"}</td>
    <td data-l="Actif"><label class="sw"><input type="checkbox" class="act" aria-label="Visible sur le site" ${p.is_active ? "checked" : ""}><i></i></label></td>
    <td class="ac"><button class="btn out" data-a="edit" type="button">Modifier</button> <button class="btn out" data-a="del" type="button">Supprimer</button></td></tr>`).join("")}</tbody></table>`
    : `<p class="none">${prods.length ? "Aucun produit ne correspond." : "Aucun produit pour l’instant. Cliquez sur « Ajouter un produit »."}</p>`;
}
const vCats = () => `<form class="tool" id="cf"><input id="cn" placeholder="Nom de la nouvelle catégorie" aria-label="Nom" maxlength="60" required><button class="btn">Ajouter la catégorie</button></form>
  <ul class="cl">${cats.map(c => `<li data-id="${c.id}"><input class="cnm" value="${esc(c.name)}" aria-label="Nom de la catégorie"><label class="sw" title="Visible sur le site"><input type="checkbox" class="cact" aria-label="Visible" ${c.is_active ? "checked" : ""}><i></i></label>
  <button class="btn out sm" data-a="csave" type="button">Enregistrer</button><button class="btn out sm" data-a="cdel" type="button">Supprimer</button></li>`).join("")}</ul>`;

document.querySelectorAll("[data-v]").forEach(b => b.onclick = () => { view = b.dataset.v; render(); });
const V = $("#v");
V.addEventListener("click", async e => {
  const b = e.target.closest("[data-a]"); if (!b) return;
  const id = (b.closest("[data-id]") || {}).dataset?.id, a = b.dataset.a;
  if (a === "new") openForm();
  else if (a === "edit") openForm(prods.find(p => p.id === id));
  else if (a === "del") delProd(prods.find(p => p.id === id));
  else if (a === "csave") { const v = b.closest("li").querySelector(".cnm").value.trim(); if (!v) return toast("Le nom est obligatoire."); res(await sb.from("categories").update({ name: v }).eq("id", id), "Catégorie enregistrée"); }
  else if (a === "cdel") {
    if (!await ask(`Supprimer la catégorie « ${cn(id)} » ?`)) return;
    const r = await sb.from("categories").delete().eq("id", id);
    res(r.error && r.error.code === "23503" ? { error: { message: "Cette catégorie contient des produits : déplacez-les ou supprimez-les d’abord." } } : r, "Catégorie supprimée");
  }
});
V.addEventListener("input", e => { if (e.target.id === "q") { q = e.target.value; fill(); } });
V.addEventListener("change", async e => {
  const t = e.target, id = (t.closest("[data-id]") || {}).dataset?.id;
  if (t.id === "fc") { fc = t.value; fill(); }
  else if (t.classList.contains("pr")) { const v = Number(t.value); if (t.value === "" || !(v >= 0)) { toast("Prix invalide."); return load(); } res(await sb.from("products").update({ price: v }).eq("id", id), "Prix mis à jour"); }
  else if (t.classList.contains("act")) res(await sb.from("products").update({ is_active: t.checked }).eq("id", id), t.checked ? "Produit activé" : "Produit désactivé");
  else if (t.classList.contains("cact")) res(await sb.from("categories").update({ is_active: t.checked }).eq("id", id), "Catégorie mise à jour");
});
V.addEventListener("submit", async e => {
  if (e.target.id !== "cf") return; e.preventDefault();
  const n = $("#cn").value.trim(), s = slug(n); if (!s) return toast("Nom invalide.");
  res(await sb.from("categories").insert({ name: n, slug: s }), "Catégorie ajoutée");
});

/* ── Formulaire produit ── */
const D = $("#pd"), pe = m => $("#pe").textContent = m;
const readRows = () => [...document.querySelectorAll("#sr .sp")].map(r => [r.children[0].value, r.children[1].value]);
const drawRows = () => $("#sr").innerHTML = rows.map(([k, v], i) => `<div class="sp"><input value="${esc(k)}" placeholder="Caractéristique" aria-label="Caractéristique"><input value="${esc(v)}" placeholder="Valeur" aria-label="Valeur"><button type="button" class="x" data-r="${i}" aria-label="Retirer">×</button></div>`).join("");
function syncPreset() {
  const s = (cats.find(c => c.id === $("#fcat").value) || {}).slug, keep = readRows().filter(r => r[1].trim());
  rows = [...keep, ...(PRESETS[s] || []).filter(k => !keep.some(r => r[0] === k)).map(k => [k, ""])];
  if (!rows.length) rows = [["", ""]]; drawRows();
}
const drawImgs = () => $("#ig").innerHTML = imgs.map((m, i) => `<div class="ti"><img src="${esc(m.url)}" alt="Image ${i + 1}"><div><label class="btn out sm">Remplacer<input type="file" accept="image/jpeg,image/png,image/webp" hidden data-rep="${i}"></label><button type="button" class="btn out sm" data-rm="${i}">Retirer</button></div></div>`).join("");
const chk = f => {
  if (!OK.test(f.type)) { pe("Format non pris en charge (JPG, PNG ou WebP)."); return false; }
  if (f.size > 5242880) { pe("Image trop lourde (5 Mo maximum)."); return false; }
  pe(""); return true;
};
function openForm(p) {
  editing = p || null; gone = []; $("#pf").reset(); pe("");
  $("#pt").textContent = p ? "Modifier le produit" : "Nouveau produit";
  $("#fcat").innerHTML = cats.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
  const v = (id, x) => $(id).value = x ?? "";
  v("#fn", p?.name); v("#fb", p?.brand); v("#fm", p?.model); v("#fcat", p?.category_id || (cats[0] || {}).id); v("#fp", p?.price); v("#fs", p ? p.stock_quantity : 0); v("#fsd", p?.short_description); v("#fd", p?.description);
  $("#fav").checked = p ? p.is_available : true; $("#fact").checked = p ? p.is_active : true;
  imgs = (p?.product_images || []).map(i => ({ id: i.id, url: i.image_url, path: i.storage_path, order: i.display_order })); drawImgs();
  rows = []; drawRows();
  if (p) { rows = Object.entries(p.specifications || {}).map(([k, x]) => [k, String(x)]); if (!rows.length) rows = [["", ""]]; drawRows(); } else syncPreset();
  D.showModal();
}
D.addEventListener("click", e => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.rm != null) { const m = imgs.splice(+t.dataset.rm, 1)[0]; if (m.id) gone.push(m); drawImgs(); }
  else if (t.dataset.r != null) { rows = readRows(); rows.splice(+t.dataset.r, 1); drawRows(); }
  else if (t.id === "ar") { rows = readRows(); rows.push(["", ""]); drawRows(); }
  else if (t.id === "cn2") D.close();
});
D.addEventListener("change", e => {
  const t = e.target;
  if (t.id === "fi") { [...t.files].forEach(f => { if (chk(f)) imgs.push({ file: f, url: URL.createObjectURL(f) }); }); t.value = ""; drawImgs(); }
  else if (t.dataset.rep != null) { const f = t.files[0], i = +t.dataset.rep; if (f && chk(f)) { if (imgs[i].id) gone.push(imgs[i]); imgs[i] = { file: f, url: URL.createObjectURL(f) }; drawImgs(); } }
  else if (t.id === "fcat") syncPreset();
});
$("#pf").addEventListener("submit", async e => {
  e.preventDefault(); pe("");
  const g = id => $(id).value.trim(), price = Number(g("#fp")), stock = Number(g("#fs"));
  if (!g("#fn") || !g("#fb") || !g("#fm")) return pe("Le nom, la marque et le modèle sont obligatoires.");
  if (!$("#fcat").value) return pe("Choisissez une catégorie.");
  if (g("#fp") === "" || !Number.isFinite(price) || price < 0) return pe("Prix invalide : saisissez un nombre positif en DA.");
  if (g("#fs") === "" || !Number.isInteger(stock) || stock < 0) return pe("Stock invalide : saisissez un nombre entier positif.");
  const specifications = {}; readRows().forEach(([k, v]) => { if (k.trim() && v.trim()) specifications[k.trim()] = v.trim(); });
  const row = { name: g("#fn"), brand: g("#fb"), model: g("#fm"), category_id: $("#fcat").value, price, short_description: g("#fsd") || null, description: g("#fd") || null, specifications, stock_quantity: stock, is_available: $("#fav").checked, is_active: $("#fact").checked };
  $("#sv").disabled = true;
  try {
    let id = editing && editing.id;
    const r = id ? await sb.from("products").update(row).eq("id", id) : await sb.from("products").insert(row).select("id").single();
    if (r.error) throw r.error;
    if (!id) { id = r.data.id; editing = { id }; }
    if (gone.length) {
      const paths = gone.map(m => m.path).filter(Boolean);
      if (paths.length) await sb.storage.from(BUCKET).remove(paths);
      const d = await sb.from("product_images").delete().in("id", gone.map(m => m.id)); if (d.error) throw d.error; gone = [];
    }
    for (const [i, m] of imgs.entries()) {
      if (m.file) {
        const path = `${id}/${crypto.randomUUID()}.${m.file.type.split("/")[1].replace("jpeg", "jpg")}`;
        const u = await sb.storage.from(BUCKET).upload(path, m.file, { contentType: m.file.type }); if (u.error) throw u.error;
        const ins = await sb.from("product_images").insert({ product_id: id, image_url: sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl, storage_path: path, display_order: i }).select("id").single();
        if (ins.error) throw ins.error;
        Object.assign(m, { id: ins.data.id, path, order: i, file: null });
      } else if (m.id && m.order !== i) {
        const o = await sb.from("product_images").update({ display_order: i }).eq("id", m.id); if (o.error) throw o.error; m.order = i;
      }
    }
    D.close(); toast("Produit enregistré"); await load();
  } catch (err) { pe(err.message || "Une erreur est survenue. Réessayez."); }
  $("#sv").disabled = false;
});
async function delProd(p) {
  if (!await ask(`Supprimer « ${p.name} » définitivement ? Cette action est irréversible.`)) return;
  const paths = p.product_images.map(i => i.storage_path).filter(Boolean);
  if (paths.length) await sb.storage.from(BUCKET).remove(paths);
  res(await sb.from("products").delete().eq("id", p.id), "Produit supprimé");
}
await load();
})();
