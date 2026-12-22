# Médias produits — génération Higgsfield AI

> Statut au 2026-12-20 : **lot généré avec Higgsfield** (compte Free crédité de 10 crédits) —
> 7 images + 2 clips, 9,75 crédits dépensés, solde 0,25 crédit. Fichiers dans
> `media/lebssa-products/` (hors `public/`, à uploader sur Cloudinary via `products`).
>
> - **Images** (nano_banana_3 via `auto`, 4:5, 2k, 0,75 cr pièce, 1817 × 2272 px) :
>   `01` à `07` — sweat écru, veste en jean indigo, t-shirt écru (sans mannequin / avec mannequin)
>   et baskets en toile en packshot. Le lot a été soumis une image à la fois : le plan Free limite
>   à 1 génération simultanée (6 des 7 requêtes du batch initial ont été refusées en `rate_limit`).
> - **Vidéos** (Wan 3.0, 480p, 9:16, sans audio, 0,75 cr/s, à partir des images correspondantes en
>   `start_image`) : `08-video-sweat-sans-mannequin.mp4` (3 s) et
>   `09-video-sweat-avec-mannequin.mp4` (2 s). Le modèle vidéo `auto` (Seedance 2.6) coûtait 35 cr
>   pour 5 s et le premier choix Wan 3.0 3 s (2,25 cr) ne tenait plus dans le solde de 1,75 cr :
>   le second clip a été réduit à 2 s (1,5 cr). Une requête à 3 s a été refusée faute de crédit,
>   rien n'a été facturé.
> - **Repli Canva** abandonné : quota AI épuisé (`quota_exceeded`).
> - **Déclinaisons coloris** (noir, rouge, bleu) : 21 variantes (7 visuels × 3) dans
>   `media/lebssa-products/coloris/` (+ archive `coloris-lebssa.zip` et aperçu
>   `apercu-coloris.png`), recolorées localement par `tools/recolor_product_variants.py` —
>   aucun crédit Higgsfield dépensé (solde 0,25), aucun fichier du site modifié.

Objectif : visuels et clips courts des pièces Lebssa, **sans mannequin** (effet « mannequin
invisible » / packshot) et **avec mannequin** (mannequin couturier sans tête), pour la fiche produit
et les réseaux.

- Marque : Lebssa — « Vestiaire urbain », design « Urban Minimal ».
- Palette : `#faf9f6` (canvas), `#f0eee8` (paper), `#0c0c0d` (encre), accent `#ff3d00` (signal, rare).
- Pièces (cf. `frontend-lebssa/public/models/`) : sweat à capuche écru, veste en jean indigo
  (col sherpa crème, boutons dorés), t-shirt coton écru, baskets en toile écru.
- Cadre produit : portrait **4:5** (cf. `product-card.tsx`, `.media-frame`).
- Sortie : fichiers hors `public/` et hors backend (règle CLAUDE.md : images produits via
  Cloudinary), puis upload Cloudinary via le module `products` quand il sera implémenté.

## Images — réglages communs

`generate_image` (ou `generate_image_batch`) : `model: "auto"`, `use_case: "product"`,
`aspect_ratio: "4:5"`, `resolution: "2k"`, `count: 1`. Modèle résolu par défaut pour ce type de
demande : `nano_banana_3`.

### 1. Sweat à capuche écru — sans mannequin (mannequin invisible)

> Editorial e-commerce product photograph of an oversized ecru cotton hoodie with a kangaroo pocket
> and matching drawstrings, shot with an invisible ghost mannequin effect: the hoodie holds the
> volume of a worn torso, no visible mannequin, no hanger, no person, floating centred. Warm
> off-white seamless studio backdrop (#faf9f6), soft directional daylight from the upper left,
> subtle soft shadow beneath, minimalist urban fashion brand aesthetic, neutral ecru and ink black
> palette, crisp fleece texture, no text, no logo, vertical 4:5 composition.

### 2. Sweat à capuche écru — avec mannequin

> Editorial e-commerce product photograph of an oversized ecru cotton hoodie with a kangaroo pocket
> and matching drawstrings, displayed on a matte charcoal headless tailor mannequin (torso only, no
> head, no arms), three-quarter view centred. Warm off-white seamless studio backdrop (#faf9f6),
> soft directional daylight from the upper left, subtle soft shadow on the floor, minimalist urban
> fashion brand aesthetic, neutral ecru and ink black palette, crisp fleece texture, no text, no
> logo, vertical 4:5 composition.

### 3. Veste en jean indigo — sans mannequin (mannequin invisible)

> Editorial e-commerce product photograph of an indigo denim trucker jacket with a cream sherpa
> collar and brass buttons, shot with an invisible ghost mannequin effect: the jacket holds the
> volume of a worn torso, no visible mannequin, no hanger, no person, floating centred. Warm
> off-white seamless studio backdrop (#faf9f6), soft directional daylight from the upper left,
> subtle soft shadow beneath, minimalist urban fashion brand aesthetic, neutral indigo and ink
> black palette, crisp denim weave texture, no text, no logo, vertical 4:5 composition.

### 4. Veste en jean indigo — avec mannequin

> Editorial e-commerce product photograph of an indigo denim trucker jacket with a cream sherpa
> collar and brass buttons, displayed on a matte charcoal headless tailor mannequin (torso only, no
> head, no arms), three-quarter view centred. Warm off-white seamless studio backdrop (#faf9f6),
> soft directional daylight from the upper left, subtle soft shadow on the floor, minimalist urban
> fashion brand aesthetic, neutral indigo and ink black palette, crisp denim weave texture, no
> text, no logo, vertical 4:5 composition.

### 5. T-shirt coton écru — sans mannequin (mannequin invisible)

> Editorial e-commerce product photograph of a heavyweight ecru cotton crew-neck t-shirt, shot
> with an invisible ghost mannequin effect: the t-shirt holds the volume of a worn torso and short
> sleeves, no visible mannequin, no hanger, no person, floating centred. Warm off-white seamless
> studio backdrop (#faf9f6), soft directional daylight from the upper left, subtle soft shadow
> beneath, minimalist urban fashion brand aesthetic, neutral ecru and ink black palette, crisp
> jersey knit texture, no text, no logo, vertical 4:5 composition.

### 6. T-shirt coton écru — avec mannequin

> Editorial e-commerce product photograph of a heavyweight ecru cotton crew-neck t-shirt, displayed
> on a matte charcoal headless tailor mannequin (torso only, no head, no arms), three-quarter view
> centred. Warm off-white seamless studio backdrop (#faf9f6), soft directional daylight from the
> upper left, subtle soft shadow on the floor, minimalist urban fashion brand aesthetic, neutral
> ecru and ink black palette, crisp jersey knit texture, no text, no logo, vertical 4:5
> composition.

### 7. Baskets en toile écru — sans mannequin (packshot)

> Editorial e-commerce product photograph of a pair of low-top ecru canvas sneakers with cream
> rubber soles, angled three-quarter view, floating half a step above the surface with a soft
> shadow beneath. Warm off-white seamless studio backdrop (#faf9f6), soft directional daylight
> from the upper left, minimalist urban fashion brand aesthetic, neutral ecru and ink black
> palette, crisp canvas weave texture, no text, no logo, vertical 4:5 composition.

## Vidéos — réglages communs

`generate_video` (ou `generate_video_batch`) : `model: "auto"` (Seedance 2.6), `duration: 5`,
`aspect_ratio: "9:16"`, `generate_audio: false`, image de départ = l'image générée ci-dessus
(`medias: [{ value: <job_id image>, role: "start_image" }]`, mode `omni_reference`).

### A. Hoodie — mannequin invisible

> Slow cinematic 180-degree orbit around the floating ecru hoodie, soft studio key light gliding
> across the fleece, gentle fabric movement, seamless off-white studio backdrop, no text, no
> people.

### B. Hoodie — mannequin

> Slow push-in on the charcoal headless mannequin wearing the ecru hoodie, subtle parallax, light
> drifting from left to right, fabric moving slightly, calm editorial mood, no text, no people.

### C. Veste en jean — mannequin invisible

> Slow vertical tilt down the floating indigo denim jacket, soft studio key light sweeping across
> the denim and cream sherpa collar, gentle fabric movement, seamless off-white studio backdrop,
> no text, no people.

### D. Veste en jean — mannequin

> Slow orbit around the charcoal headless mannequin wearing the indigo denim jacket, subtle
> parallax, light drifting across the denim, gentle fabric movement, calm editorial mood, no text,
> no people.

### E. T-shirt — mannequin invisible

> Slow 180-degree orbit around the floating ecru t-shirt, soft studio key light grazing the jersey
> knit, gentle fabric movement, seamless off-white studio backdrop, no text, no people.

### F. T-shirt — mannequin

> Slow push-in on the charcoal headless mannequin wearing the ecru t-shirt, subtle parallax, soft
> light drifting across the cotton, calm editorial mood, no text, no people.

### G. Baskets — packshot

> Slow 90-degree orbit around the floating pair of ecru canvas sneakers, soft shadow moving
> beneath them, studio light sweeping across the canvas texture, seamless off-white backdrop, no
> text, no people.

## Déclinaisons coloris — noir, rouge, bleu

Recoloration locale des 7 visuels sources, sans appel réseau ni crédit Higgsfield.

- Générateur : `tools/recolor_product_variants.py` (Python, numpy / scipy / Pillow).
  `python tools/recolor_product_variants.py` réécrit les 21 PNG en une trentaine de secondes.
- Entrées : les images `01` à `07` de `media/lebssa-products/`. Le fond, le mannequin, le col
  sherpa et les ombres portées restent ceux de la source.
- Sorties : `media/lebssa-products/coloris/<n>-<pièce>-<coloris>-<pose>.png` en 4:5,
  1817 × 2272 px, mêmes dimensions que les sources (coloris : `noir`, `rouge`, `bleu`).
- Palettes (3 arrêts : ombre / médium / lumière) :
  - `noir` : `#0b0b0d`, `#202024`, `#56565e`
  - `rouge` : `#4d0c0f`, `#b02328`, `#ec6a5f`
  - `bleu` : `#0a2247`, `#2a58a8`, `#8db4e6`
- Méthode : masque du vêtement (texture locale pour les pièces écru, teinte HSV pour le denim),
  puis mapping de la luminance du vêtement sur la palette (percentiles 3–97 %, lissage σ 1,2 px)
  et composition alpha sur l'original.
- Réglages par image dans `CONFIGS` : cadrage (`xmin` / `xmax` / `ymin` / `ymax`) ; `02` :
  retrait du buste sombre, de l'ombre portée et du liseré autour du buste, coin d'ourlet
  protégé ; `05` : reprise par symétrie du côté gauche surexposé ; `06` : retrait du cou du
  mannequin (parties éclairées + liseré de fond) ; `07` : ajout du bout en caoutchouc blanc,
  contour bas des deux chaussures relevé point par point (`curve_trim`) pour recolorer aussi la
  semelle inférieure vue de dessous et couper l'ombre portée, jour entre les chaussures et flanc
  droit de la chaussure du dessus nettoyés (`box_trim`, seuil `b_max` sur le fond neutre).
  Zone `white` (palette neutre `#908c86`, `#dbd9d3`, `#ffffff`, polygones en coordonnées de
  référence restreints au masque du vêtement) : la semelle des deux chaussures (bande foxing,
  terrain diamanté, semelle inférieure) et les panneaux de laçage (lacets, nœuds, œillets,
  languette entre les lacets) sont rendus en blanc ; la tige (canvas, bout en caoutchouc) garde
  le coloris. Composition `coloris × (1 − wa) + blanc × wa`.
- Limites connues : bord du vêtement légèrement adouci (masque calculé à 1000 px de large puis
  ré-étalé en bicubique) ; pour `07`, la zone blanche de laçage suit des polygones (lacets,
  œillets et le canvas qu'ils recouvrent) : une détection automatique des seuls cordons a été
  testée puis écartée (bruit sur le canvas, lacets manquants) ; le liseré d'anti-crénelage du
  contour garde une trace de la teinte d'origine.
- Site : **non modifié** (choix « images seulement »). Les fichiers restent dans `media/`.
- **Copie frontend temporaire** : les 21 PNG sont copiés le 2026-12-21 dans
  `frontend-lebssa/public/images/products/coloris/` (+ `apercu-coloris.png` et `CREDITS.md`),
  dérogation ponctuelle à la règle « images produits hors `public/` » actée dans `CLAUDE.md` ;
  référencés par le Lookbook et le Promotional Banner de l'accueil. À supprimer de `public/` après
  upload Cloudinary (module `products`) et intégration en base.

## Suite — mise en ligne et crédits

1. Uploader sur Cloudinary via le module `products` (jamais dans `public/`) les 7 sources et les
   21 variantes, créer les `ProductVariant` par coloris (`noir`, `rouge`, `bleu`) et rattacher
   les images ; le frontend lit déjà `variant.color` sur la fiche produit.
2. Relancer les prompts vidéo C à G ci-dessus quand le compte a des crédits (seuls A et B sont
   générés ; solde restant : 0,25 crédit).
3. Conserver `coloris/` et `tools/recolor_product_variants.py` comme source des déclinaisons :
   toute retouche de cadrage se fait dans `CONFIGS`, pas sur les PNG.
