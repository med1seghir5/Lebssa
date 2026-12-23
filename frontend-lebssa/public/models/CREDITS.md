# 3D assets — crédits et licences

Les modèles de vêtements utilisés par les scènes 3D de Lebssa proviennent de
[Grab3D](https://grab3d.com) et sont dédiés au domaine public sous
**CC0 1.0 Universal** (utilisation commerciale et modification autorisées, sans attribution obligatoire).

| Fichier | Modèle source | Contenu | Triangles |
|---|---|---|---|
| `hoodie.glb` | [Hoodie](https://grab3d.com/models/props/hoodie/) (variante « light ») | Sweat à capuche rose, cordons et poche kangourou | ~12 500 |
| `jacket.glb` | [Denim Jacket](https://grab3d.com/models/props/jacket/) (variante « light ») | Veste en jean, col sherpa, boutons dorés | ~15 900 |
| `tshirt.glb` | [T-Shirt](https://grab3d.com/models/props/t-shirt/) (variante « light ») | T-shirt col rond en coton | ~10 300 |
| `sneaker.glb` | [Sneakers](https://grab3d.com/models/props/sneaker/) | Paire de baskets en toile | ~19 800 |

Textures PBR 2048 px intégrées (base color, rugosité, métal, normal).
Les teintes affichées dans l'interface sont calculées à la volée à partir de la
carte de couleur d'origine (aucune retouche des fichiers).

Licence : <https://creativecommons.org/publicdomain/zero/1.0/>

## Doudoune matelassée — modèle procédural (sans fichier)

Le modèle `puffer` (doudoune bleu marine à capuche : boudins horizontaux, fermeture
zippée, poches, bandes côtelées, cordons et écusson de manche) n'est pas un GLB :
il est généré par code à partir de la référence visuelle validée.

| Fichier | Contenu |
|---|---|
| `src/components/three/puffer-geometry.ts` | Géométrie procédurale (torse, manches, col, capuche, rubans, cordons, écusson) |
| `src/components/three/puffer-jacket.tsx` | Matériaux, teintes (marine / écru / noir) et trame tissée peinte à la volée |

Aucun asset externe ni texture tierce : pas de licence à mentionner. Les dimensions
sont identiques à l'ancienne veste (`jacket.glb`, conservée pour les articles
« vestes en jean »).

## Pièces streetwear — modèles procéduraux (sans fichier)

Les modèles `hoodie`, `tshirt`, `shorts` et `cap` ne sont pas des GLB : ils sont
générés par code. Les silhouettes (hoodie oversize, t-shirt boxy, short ample,
casquette à visière plate) s'inspirent du concept visuel du dépôt
[Hellstar-Store-Concept](https://github.com/9pvbloo/Hellstar-Store-Concept.git),
utilisé **uniquement comme référence de coupe** : aucun asset, logo, imprimé,
police ou fichier de ce dépôt n'est repris (il n'accorde aucune licence de
réutilisation). Les imprimés (mot-symbole LEBSSA, étoile à quatre branches,
libellés mono) sont dessinés à la volée dans un canvas côté client.

| Fichier | Contenu |
|---|---|
| `src/components/three/procedural/surface.ts` | Surfaces paramétriques, patchs posés sur une surface, rubans, disques de doublure |
| `src/components/three/procedural/fabric.ts` | Toile tissée peinte à la volée et fabriques de matériaux (tissu, côte, doublure, métal, imprimé) |
| `src/components/three/procedural/prints.ts` | Visuels d'imprimés Lebssa originaux (canvas transparent, encre adaptée à la teinte) |
| `src/components/three/procedural/hoodie.ts` | Hoodie oversize (capuche, poche kangourou, cordons, bords côtes) |
| `src/components/three/procedural/tee.ts` | T-shirt boxy (manches courtes larges, col côtes) |
| `src/components/three/procedural/shorts.ts` | Short ample (ceinture côtelée, cordon, écusson + mot-symbole) |
| `src/components/three/procedural/cap.ts` | Casquette (couronne six panneaux, visière cintrée, sangle arrière, écusson) |
| `src/components/three/procedural-garment.tsx` | Rendu générique des pièces procédurales (géométries en cache, matériaux par teinte) |

`hoodie.glb` et `tshirt.glb` (CC0 Grab3D, ci-dessus) restent dans `public/models/`
mais ne sont plus référencés par le registre `model-config.ts` depuis l'arrivée
des pièces procédurales.
