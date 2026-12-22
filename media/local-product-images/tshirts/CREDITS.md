# Photos t-shirt — fond blanc pur (dérogation temporaire)

Photos produits fournies (sources dans `media/tshirts-white/`), détourées du fond d'origine
et posées sur blanc pur `#ffffff`, centrées sur un canevas 4:5 (même cadre que `coloris/`) :

- `01-tshirt-noir.png` — t-shirt noir, fond d'origine blanc nettoyé (564 × 705) ;
- `02-tshirt-ecru.png` — t-shirt écru, fond gris neutre détouré (alpha par saturation) puis
  composé sur blanc, ombre douce conservée (1024 × 1280) ;
- `03-polo-gris.png` — polo gris chiné, fond d'origine blanc nettoyé (660 × 825).

Générées localement par `tools/process_tshirt_photos.py` (aucun service externe).
Référencées chacune par une fiche produit de la catégorie T-shirts :
« T-shirt coton noir Lebssa » (`t-shirt-coton-noir-lebssa`), « T-shirt coton écru Lebssa »
(`t-shirt-coton-ecru-lebssa`) et « Polo gris chiné Lebssa » (`polo-gris-chine-lebssa`),
dans `backend_lebssa/src/scripts/seed-fake-data.ts` (dérogation temporaire
`public/images/products/`, cf. `../CREDITS.md`).
