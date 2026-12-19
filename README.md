# KOUSSY PHONE — site public + administration (Supabase)

Site statique (HTML/CSS/JS) : le design approuvé est inchangé. Les produits et catégories viennent de Supabase ;
l'administration est sur `/admin` (connexion : `/admin/login`).

## Fichiers
- Modifiés : `index.html` (scripts, message « introuvable », libellé WhatsApp), `js/app.js` (données Supabase, états chargement/erreur, rupture de stock, WhatsApp, rafraîchissement), `css/style.css` (bouton désactivé)
- Créés : `supabase/migrations/001_init.sql`, `js/config.js`, `admin/index.html`, `admin/login/index.html`, `js/admin.js`, `js/admin-login.js`, `css/admin.css`, `README.md`

## 1. Créer le projet Supabase
1. supabase.com → New project. 2. **SQL Editor** → collez et exécutez `supabase/migrations/001_init.sql` (tables, RLS, bucket `product-images`, 4 catégories, temps réel).
3. **Authentication → Providers → Email** : désactivez « Allow new users to sign up » (aucune inscription publique).

## 2. Configuration (équivalent des variables d'environnement)
Site sans étape de build : tout se règle dans `js/config.js`.
| Clé | Valeur |
|---|---|
| `SUPABASE_URL` | Settings → API → Project URL |
| `SUPABASE_ANON_KEY` | Settings → API → clé **anon / public** (publique par conception ; la sécurité repose sur la RLS) |
| `WHATSAPP_NUMBER` | numéro du magasin, format international, chiffres seulement (ex. `213…`) |
| `MAPS_URL` | lien Google Maps du magasin |

**Ne mettez jamais la clé `service_role` dans ce projet.** (Si vous passez plus tard à Vite : `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.)

## 3. Créer le compte du propriétaire (unique administrateur)
1. Authentication → Users → **Add user** → e-mail + mot de passe fort, cochez « Auto Confirm User ».
2. SQL Editor (remplacez l'e-mail) :
```sql
insert into public.admins (user_id) select id from auth.users where email = 'EMAIL_DU_PROPRIETAIRE';
```
Seule cette ligne donne les droits admin : la base vérifie `is_admin()` à chaque écriture, et personne ne peut s'ajouter dans `admins` depuis le site.

## 4. Mise en ligne / test local
Hébergez le dossier à la **racine** d'un domaine HTTPS (Netlify, Vercel, Cloudflare Pages, GitHub Pages…). En local : `npx serve .` puis http://localhost:3000 (ne pas ouvrir en `file://`, les pages `/admin` utilisent des chemins absolus).

## 5. Plan de test
1. `/admin` sans connexion → redirection vers `/admin/login`. Connexion avec un faux mot de passe → refus.
2. Créez un 2e utilisateur Supabase (non listé dans `admins`) : il ne peut pas entrer dans `/admin` (« compte non autorisé »).
3. Connexion propriétaire (ordinateur et smartphone) → déconnexion → `/admin` redirige de nouveau.
4. Catégories : ajouter, renommer, désactiver, supprimer (refusé si elle contient des produits).
5. Produit : créer un smartphone (spécifications préremplies), un accessoire (caractéristiques libres), un ordinateur ; ajouter 2-3 images, remplacer l'une, en retirer une ; modifier ; supprimer (confirmation).
6. Prix : modifier dans le tableau → le site public se met à jour (temps réel, sinon au retour sur l'onglet ou sous 60 s).
7. Site public : produit visible dans le catalogue et la recherche ; page produit avec seulement les caractéristiques renseignées ; désactiver → il disparaît ; « Disponible à la vente » décoché ou stock 0 → « Rupture de stock », bouton WhatsApp désactivé.
8. WhatsApp (après avoir renseigné le numéro) : le message contient KOUSSY PHONE, nom, modèle, prix, quantité, total.
9. Sécurité (console du navigateur, hors admin) : `sb.from('products').insert({...})`, `update`, `delete` et un upload dans `product-images` doivent être refusés ; `sb.from('admins').select()` renvoie vide.
10. Console : aucune erreur sur le site public ni dans l'admin.
