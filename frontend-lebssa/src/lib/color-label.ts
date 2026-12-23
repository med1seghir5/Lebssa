import type { Locale } from "@/i18n/config";

interface ColorEntry {
  fr: string;
  en: string;
  ar: string;
  /** Valeurs possibles en base (FR / EN / AR, casse ignorée). */
  aliases: readonly string[];
}

/** Couleurs courantes du vestiaire : libellés localisés + synonymes stockés en base. */
const COLORS: readonly ColorEntry[] = [
  { fr: "Noir", en: "Black", ar: "أسود", aliases: ["noir", "noire", "black", "أسود", "اسود"] },
  { fr: "Blanc", en: "White", ar: "أبيض", aliases: ["blanc", "blanche", "white", "أبيض", "ابيض"] },
  { fr: "Rouge", en: "Red", ar: "أحمر", aliases: ["rouge", "red", "أحمر", "احمر"] },
  { fr: "Bleu", en: "Blue", ar: "أزرق", aliases: ["bleu", "bleue", "blue", "أزرق", "ازرق"] },
  { fr: "Vert", en: "Green", ar: "أخضر", aliases: ["vert", "verte", "green", "أخضر", "اخضر"] },
  { fr: "Gris", en: "Grey", ar: "رمادي", aliases: ["gris", "grise", "grey", "gray", "رمادي"] },
  { fr: "Jaune", en: "Yellow", ar: "أصفر", aliases: ["jaune", "yellow", "أصفر", "اصفر"] },
  { fr: "Beige", en: "Beige", ar: "بيج", aliases: ["beige", "بيج"] },
  { fr: "Marron", en: "Brown", ar: "بني", aliases: ["marron", "brown", "بني"] },
  { fr: "Rose", en: "Pink", ar: "وردي", aliases: ["rose", "pink", "وردي"] },
  { fr: "Violet", en: "Purple", ar: "بنفسجي", aliases: ["violet", "violette", "purple", "بنفسجي"] },
  { fr: "Orange", en: "Orange", ar: "برتقالي", aliases: ["orange", "برتقالي"] },
  { fr: "Kaki", en: "Khaki", ar: "كاكي", aliases: ["kaki", "khaki", "كاكي"] },
  { fr: "Écru", en: "Ecru", ar: "عاجي", aliases: ["écru", "ecru", "off-white", "off white", "عاجي"] },
  { fr: "Marine", en: "Navy", ar: "كحلي", aliases: ["marine", "navy", "bleu marine", "كحلي"] },
];

/** Libellé de la couleur dans la langue active ; valeur brute si la couleur est inconnue. */
export function localizeColor(raw: string, locale: Locale): string {
  const value = raw.trim().toLowerCase();
  const entry = COLORS.find((color) => color.aliases.includes(value));
  return entry ? entry[locale] : raw;
}
