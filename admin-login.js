(async () => {
  const $ = id => document.getElementById(id), say = m => $("er").textContent = m;
  if (!sb) return say("Supabase n’est pas configuré (js/config.js).");
  const isAdmin = async () => !!(await sb.from("admins").select("user_id").maybeSingle()).data; // vérifié par RLS
  const { data: { session } } = await sb.auth.getSession();
  if (session && await isAdmin()) return location.replace("/admin");
  $("f").addEventListener("submit", async e => {
    e.preventDefault(); say(""); $("go").disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email: $("em").value.trim(), password: $("pw").value });
    if (error) { say("E-mail ou mot de passe incorrect."); $("go").disabled = false; return; }
    if (!await isAdmin()) { await sb.auth.signOut(); say("Ce compte n’est pas autorisé."); $("go").disabled = false; return; }
    location.replace("/admin");
  });
})();
