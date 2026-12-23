# Baskets fond blanc — 6 visuels (dérogation temporaire)

- 6 photos fournies par le client (sources jointes à la session du 2026-12-22), détourées et
  recomposées localement sur fond blanc `#FFFFFF` (PNG 4:5, mêmes dimensions que les sources) ;
  sources dans `media/chaussures/` à la racine du projet.
  - `01-baskets-blanches-classiques.png`
  - `02-baskets-noires-semelle-blanche.png`
  - `03-baskets-grises-semelle-bleue.png`
  - `04-baskets-bicolores-marron-creme.png`
  - `05-baskets-creme-daim.png`
  - `06-baskets-blanches-massives.png`
- Détourage : rembg (`u2net`) ; reflet du sol retiré (02), ombres de contact naturelles conservées.
- Référencées par les 6 fiches produit « Baskets … Lebssa » de la catégorie **Chaussures**
  (`backend_lebssa/src/scripts/seed-fake-data.ts` et base locale) et par la tuile
  « Chaussures » de « Shop by category » (`src/components/sections/shop-by-category.tsx`).
- **Statut** : emplacement provisoire, comme `../coloris/` et `../studio-white/` ; à supprimer de
  `public/` dès que les visuels sont chargés sur Cloudinary et servis par l'API (`ProductImage.url`).
