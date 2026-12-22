# Variantes coloris — dérogation temporaire (avant Cloudinary / DB)

- `coloris/` — 21 déclinaisons **noir / rouge / bleu** des 7 visuels produits générés avec
  Higgsfield AI (sources dans `media/lebssa-products/` à la racine du projet) :
  `01-sweat-{noir|rouge|bleu}-sans-mannequin.png`, `02-…-avec-mannequin.png`,
  `03/04-veste-jean-…`, `05/06-tshirt-…`, `07-baskets-…-packshot-semelle-blanche.png`
  (PNG 4:5, 1817 × 2272 px, même cadrage que les sources).
- `apercu-coloris.png` — planche d'aperçu (7 lignes de pièces × 3 colonnes de coloris).
- Recoloration **locale** par `tools/recolor_product_variants.py` (aucun crédit Higgsfield) :
  masque du vêtement, mapping de luminance sur une palette 3 arrêts, fond et mannequin d'origine
  conservés ; pour les baskets, la semelle (dessus et dessous) et la zone de laçage (lacets,
  œillets) sont blanches, la tige et le bout en caoutchouc gardent le coloris.
  Détail dans `docs/higgsfield-product-media.md`.
- **Statut** : emplacement provisoire, le temps d'intégrer le catalogue en base et le
  chargement des images (upload Cloudinary via le module backend `products`, puis
  `ProductImage.url` / `ProductVariant.color`). À supprimer de `public/` dès que les URLs
  Cloudinary sont servies par l'API (règle par défaut : images produits hors `public/`).
