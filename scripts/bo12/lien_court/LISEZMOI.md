# Fonction « lien-court » (BO12) — écrite, NON déployée

Pourquoi : un lien court Deezer (link.deezer.com, deezer.page.link) ne contient pas l'identifiant de l'album. Essais faits depuis le poste (BO12) :
- `link.deezer.com` répond par une redirection 302 **sans aucun en-tête `Access-Control-Allow-Origin`** : un navigateur ne peut pas lire où elle mène (ni en `fetch`, ni en JSONP) ;
- l'API publique `api.deezer.com/oembed` (JSONP compris) ne lit que les adresses `www.deezer.com` : elle répond `400` pour `link.deezer.com` et `404` pour `deezer.page.link`.
(Aucun vrai lien court n'a pu être essayé : le poste n'a pas de compte Deezer. Les réponses ci-dessus sont celles d'adresses courtes factices.)

Ce que fait la fonction : suit la redirection côté serveur, à la main, seulement sur ces deux domaines (chaque saut est revérifié, 5 sauts au plus, 6 s), et renvoie uniquement `{ "genre": "album" | "piste", "id": 123 }`.
L'appli (`src/lienCourt.ts`) l'appelle sous le nom `lien-court` ; tant qu'elle n'est pas déployée, l'appli demande de coller l'adresse longue (message clair, rien ne casse).

Déploiement : geste du chat, avec l'accord de Luc (`supabase functions deploy lien-court`). La fonction est appelée avec la clé publique de la page (JWT vérifié par défaut).
