# Visuel du hero — modèle en studio (détouré)

- `model-cutout.webp` — image générée par IA avec **Higgsfield AI** (modèle `soul_2` / Soul 2.0,
  job `0c088b67-2763-4a11-9a1e-3a205b30f2cc`, 20/12/2026, source 1152 × 1536), puis **détourée**
  (fond transparent) avec `@imgly/background-removal-node` (modèle ISNet « medium ») et exportée
  en WebP 1152 × 1536 avec canal alpha (qualité 86, ~98 Ko) par `sharp`. Prompt : jeune femme aux
  cheveux bouclés bruns, sweat à capuche écru uni (sans impression) et pantalon noir à jambe large,
  lumière chaude à gauche, liseré orange sur le bord droit, grain argentique, sans texte ni logo.
  Ancien visuel du hero (détourage et retouches du 21/12/2026) ; conservé comme source de secours,
  non référencé par le code depuis le passage aux photos urbaines.
- `mannequin.webp` — image générée par IA avec **Higgsfield AI** (modèle `nano_banana_3`, 20/12/2026,
  format 4:5), convertie en WebP 1600 px (qualité 82) par `sharp`. Prompt : mannequin d'atelier
  sans tête en toile ivoire, sweat à capuche écru et pantalon noir, présentoir métal noir,
  studio charbon, lumière chaude + liseré orange, sans texte ni logo. Conservée comme variante
  de secours du visuel du hero (non référencée par le code).
- Fichiers d'interface uniquement : les images produits restent servies par Cloudinary.

- `hero-trio-v3.webp` — composite 1152 × 1536 (WebP RGBA, qualité 88, ~166 Ko) monté avec
  Pillow + NumPy à partir de **trois photos fournies par le client** (21/12/2026) : homme en sweat
  à capuche noir, lunettes de soleil et pantalon noir (à gauche) ; femme en sweat à capuche gris
  tenant un gobelet de café (au centre, au premier plan) ; homme en surchemise grise, t-shirt
  blanc, pantalon gris et sacoche (à droite). Les trois photos ont été **détourées** (fond
  transparent) avec `@imgly/background-removal-node`, puis étalonnées pour le fond encre du hero
  (`#262626`) : exposition légèrement baissée, dominante chaude, contraste et saturation ajustés,
  fin liseré lumineux orange sur le bord droit et grain argentique. Les sources ne sont pas
  conservées dans le dépôt. C'est le visuel affiché par défaut dans le hero (onglet « Photo »).
  L'ancien composite `hero-trio-v2.webp` (mannequin d'atelier, modèle femme et homme blond),
  retiré, reste documenté dans l'historique git.
