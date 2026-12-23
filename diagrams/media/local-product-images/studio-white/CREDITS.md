# Photos studio fond blanc — 14 visuels (dérogation temporaire)

- 12 photos fournies par le client (session du 2026-12-21) + 2 vestes (session du 2026-12-22),
  détourées et recomposées localement sur fond blanc `#FFFFFF` (1600 × 2000, 4:5) avec ombre portée + ombre de
  contact type studio ; scripts et sources dans `media/studio-white/` à la racine du projet.
  - `01-veste-bomber-noire.png` · `02-veste-bomber-marine.png` · `03-veste-bomber-ecrue.png`
  - `04-sweat-demi-zip-marine.png` · `05-sweat-demi-zip-noir.png` · `06-sweat-demi-zip-marron.png`
  - `07-jean-droit-delave.png` · `08-jean-indigo.png` · `09-hoodie-zippe-noir.png`
  - `10-look-homme-hoodie-noir.png` · `11-look-femme-hoodie-gris.png` · `12-look-homme-surchemise-grise.png`
  - `13-veste-zippee-marine.png` · `14-veste-velours-cotele-noire.png` (13–14 : fond gris/blanc retiré
    par seuillage local `_work/cut_local.py`, puis `compose.py` — pas de rembg ; référencées dans
    `src/scripts/seed-fake-data.ts`, catégorie `veste`)
- Détourage : modèles locaux rembg (`isnet-general-use`, `birefnet-general-lite`) ; le t-shirt
  blanc sous la veste de la 02 est retiré, les cintres des pièces suspendues (01–03) sont conservés.
- Seule `08-jean-indigo.png` est référencée pour l'instant (tuile « Pantalon » de « Shop by category »,
  `src/components/sections/shop-by-category.tsx`, avec les photos coloris pour chaussures, t-shirt et veste) ;
  `apercu-studio-white.png` est dans le dossier parent.
- **Statut** : emplacement provisoire, comme `../coloris/` et `../mannequins/` ; à supprimer de
  `public/` dès que les visuels sont chargés sur Cloudinary et servis par l'API (`ProductImage.url`).
