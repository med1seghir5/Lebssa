# Doudounes fond blanc — 4 visuels (dérogation temporaire)

- 4 photos fournies par le client (session du 2026-12-22), fond retiré et recomposé sur blanc
  pur `#FFFFFF` (PNG 4:5, cadrage centré sans recadrage) ; sources dans `media/doudounes/`
  à la racine du projet.
  - `01-doudoune-noire-blanche.png` — doudoune noire et blanche, fond studio gris retiré (1229 × 1536)
  - `02-doudoune-blanche.png` — doudoune blanche sur fond blanc, fond blanchi (800 × 1000)
  - `03-doudoune-noire-fourrure.png` — doudoune noire à capuche fourrure (356 × 445)
  - `04-doudoune-marine.png` — doudoune marine à capuche (1536 × 1920)
- Détourage local par seuillage du fond relié au bord + nettoyage du liseré
  (`tools/process_doudoune_photos.py`, aucun service externe).
- Référencées chacune par une fiche produit de la catégorie **Doudounes**
  (`backend_lebssa/src/scripts/seed-fake-data.ts`) et par la tuile « Doudounes » de
  « Shop by category » (`src/components/sections/shop-by-category.tsx`).
- **Statut** : emplacement provisoire, comme `../coloris/` et `../studio-white/` ; à supprimer de
  `public/` dès que les visuels sont chargés sur Cloudinary et servis par l'API (`ProductImage.url`).
