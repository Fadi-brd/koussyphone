// Configuration centrale — seules valeurs à renseigner. Aucune clé secrète ici.
window.KP = {
  STORE: "KOUSSY PHONE",
  SUPABASE_URL: "https://xrwcivvhhfzbvvrkpniw.supabase.co",        // ex. https://xxxx.supabase.co
  SUPABASE_ANON_KEY: "sb_publishable_z-ABiHxb63_dV-kTv91fWg_PHuMXuiM",   // clé « anon / public » UNIQUEMENT — jamais la clé service_role
  WHATSAPP_NUMBER: "213675789248", // format international, chiffres seulement (ex. 213XXXXXXXXX)
  MAPS_URL: "https://maps.app.goo.gl/7zY4CzutvTswDjDK6", // lien Google Maps du magasin
  FACEBOOK_URL: "https://www.facebook.com/share/19BpBF91Kj/?mibextid=wwXIfr",        // liens des réseaux sociaux du magasin (laisser vide = icône masquée)
  INSTAGRAM_URL: "",
  TIKTOK_URL: ""
};
window.sb = window.supabase && KP.SUPABASE_URL && KP.SUPABASE_ANON_KEY
  ? window.supabase.createClient(KP.SUPABASE_URL, KP.SUPABASE_ANON_KEY) : null;
