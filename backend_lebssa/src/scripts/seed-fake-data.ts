// Jeu de données FACTICES pour prévisualiser le frontend (hors API HTTP).
// Usage : npm run seed:fake — vide les tables métier puis réinsère des données de démo.
// Refusé en production. Visuels : URLs Cloudinary (res.cloudinary.com/daqvmqmji/.../lebssa/products/...).
import { prisma } from "../config/database";
import { env } from "../config/env";
import { hashPassword } from "../modules/auth/auth.password";

const DEMO_PASSWORD = "Lebassti2026!";

type VariantSeed = { size: string; color: string; stock: number };

interface ProductSeed {
  name: string;
  slug: string;
  description: string;
  price: string;
  categorySlug: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  daysAgo: number;
  images: string[];
  variants: VariantSeed[];
}

const CLOUDINARY_PRODUCTS = "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products";
const CLOUDINARY_PREFIX = CLOUDINARY_PRODUCTS + "/";
const COLORIS = `${CLOUDINARY_PRODUCTS}/coloris` as const;
const STUDIO = `${CLOUDINARY_PRODUCTS}/studio-white` as const;
const TSHIRTS = `${CLOUDINARY_PRODUCTS}/tshirts` as const;
const CHAUSSURES = `${CLOUDINARY_PRODUCTS}/chaussures` as const;
const DOUDOUNES = `${CLOUDINARY_PRODUCTS}/doudounes` as const;

function grid(
  colors: string[],
  sizes: string[],
  stock: (colorIndex: number, sizeIndex: number) => number,
): VariantSeed[] {
  return colors.flatMap((color, colorIndex) =>
    sizes.map((size, sizeIndex) => ({ color, size, stock: stock(colorIndex, sizeIndex) })),
  );
}

const CATEGORIES = [
  { name: "Vestes", slug: "veste", description: "Vestes en jean, bombers et surchemises.", position: 1 },
  { name: "T-shirts", slug: "t-shirt", description: "Coton épais, coupe droite.", position: 2 },
  { name: "Chaussures", slug: "chaussures", description: "Baskets en toile, semelle blanche.", position: 3 },
  { name: "Pantalons", slug: "pantalon", description: "Jeans droits, denim brut ou délavé.", position: 4 },
  { name: "Sweats", slug: "sweat", description: "Sweats à capuche et demi-zip.", position: 5 },
  { name: "Doudounes", slug: "doudoune", description: "Doudounes matelassées, col montant ou capuche.", position: 6 },
];

const PRODUCTS: ProductSeed[] = [
  {
    name: "Veste zippée col montant Lebassti",
    slug: "veste-zippee-col-montant-lebassti",
    description:
      "Veste marine à col montant, fermeture zippée, bas et poignets côtelés, poches latérales zippées.",
    price: "11500.00",
    categorySlug: "veste",
    status: "PUBLISHED",
    daysAgo: 0,
    images: [`${STUDIO}/13-veste-zippee-marine.png`],
    variants: grid(["marine"], ["S", "M", "L", "XL"], (_c, s) => 4 + s * 3),
  },
  {
    name: "Veste en velours côtelé Lebassti",
    slug: "veste-velours-cotele-lebassti",
    description:
      "Veste en velours côtelé noir, col et doublure sherpa gris, boutons pression, poches poitrine à rabat.",
    price: "12500.00",
    categorySlug: "veste",
    status: "PUBLISHED",
    daysAgo: 0,
    images: [`${STUDIO}/14-veste-velours-cotele-noire.png`],
    variants: grid(["noir"], ["S", "M", "L", "XL"], (_c, s) => 5 + s * 2),
  },
  {
    name: "Sweat à capuche Lebassti",
    slug: "sweat-a-capuche-lebassti",
    description:
      "Sweat à capuche oversize en coton gratté, poche kangourou et cordons assortis. Coupe unisexe.",
    price: "6000.00",
    categorySlug: "sweat",
    status: "PUBLISHED",
    daysAgo: 1,
    images: [
      `${COLORIS}/01-sweat-noir-sans-mannequin.png`,
      `${COLORIS}/02-sweat-noir-avec-mannequin.png`,
      `${COLORIS}/01-sweat-rouge-sans-mannequin.png`,
      `${COLORIS}/01-sweat-bleu-sans-mannequin.png`,
      `${COLORIS}/02-sweat-bleu-avec-mannequin.png`,
    ],
    variants: grid(["noir", "rouge", "bleu"], ["S", "M", "L", "XL"], (c, s) =>
      c === 1 && s === 0 ? 2 : c === 2 && s === 3 ? 0 : 6 + ((c * 3 + s * 5) % 14),
    ),
  },
  {
    name: "Veste en jean Lebassti",
    slug: "veste-en-jean-lebassti",
    description:
      "Veste en jean indigo, col sherpa crème et boutons dorés. Coupe trucker classique.",
    price: "10500.00",
    categorySlug: "veste",
    status: "PUBLISHED",
    daysAgo: 3,
    images: [
      `${COLORIS}/03-veste-jean-noir-sans-mannequin.png`,
      `${COLORIS}/04-veste-jean-noir-avec-mannequin.png`,
      `${COLORIS}/03-veste-jean-bleu-sans-mannequin.png`,
      `${COLORIS}/03-veste-jean-rouge-sans-mannequin.png`,
    ],
    variants: grid(["noir", "rouge", "bleu"], ["S", "M", "L", "XL"], (c, s) =>
      4 + ((c * 7 + s * 3) % 9),
    ),
  },
  {
    name: "T-shirt coton Lebassti",
    slug: "t-shirt-coton-lebassti",
    description: "T-shirt col rond en coton lourd, épaules tombantes, coupe droite.",
    price: "6000.00",
    categorySlug: "t-shirt",
    status: "PUBLISHED",
    daysAgo: 2,
    images: [
      `${COLORIS}/05-tshirt-noir-sans-mannequin.png`,
      `${COLORIS}/06-tshirt-noir-avec-mannequin.png`,
      `${COLORIS}/05-tshirt-rouge-sans-mannequin.png`,
      `${COLORIS}/05-tshirt-bleu-sans-mannequin.png`,
    ],
    variants: grid(["noir", "rouge", "bleu"], ["S", "M", "L", "XL"], (c, s) =>
      s === 0 && c === 0 ? 1 : 10 + ((c * 2 + s * 4) % 15),
    ),
  },
  {
    name: "T-shirt coton noir Lebassti",
    slug: "t-shirt-coton-noir-lebassti",
    description: "T-shirt col rond en coton lourd, épaules tombantes et coupe droite. Coloris noir.",
    price: "6000.00",
    categorySlug: "t-shirt",
    status: "PUBLISHED",
    daysAgo: 1,
    images: [`${TSHIRTS}/01-tshirt-noir.png`],
    variants: grid(["noir"], ["S", "M", "L", "XL"], (_c, s) => 8 + ((s * 3) % 10)),
  },
  {
    name: "T-shirt coton écru Lebassti",
    slug: "t-shirt-coton-ecru-lebassti",
    description: "T-shirt col rond en coton lourd, épaules tombantes et coupe droite. Coloris écru.",
    price: "6000.00",
    categorySlug: "t-shirt",
    status: "PUBLISHED",
    daysAgo: 2,
    images: [`${TSHIRTS}/02-tshirt-ecru.png`],
    variants: grid(["ecru"], ["S", "M", "L", "XL"], (_c, s) => 7 + ((s * 4) % 9)),
  },
  {
    name: "Polo gris chiné Lebassti",
    slug: "polo-gris-chine-lebassti",
    description: "Polo col chemise en coton gris chiné, deux boutons et manches courtes. Coupe droite.",
    price: "6500.00",
    categorySlug: "t-shirt",
    status: "PUBLISHED",
    daysAgo: 3,
    images: [`${TSHIRTS}/03-polo-gris.png`],
    variants: grid(["gris"], ["S", "M", "L", "XL"], (_c, s) => 5 + ((s * 3 + 2) % 9)),
  },
  {
    name: "Baskets en toile Lebassti",
    slug: "baskets-en-toile-lebassti",
    description: "Baskets basses en toile, œillets métalliques et semelle blanche vulcanisée.",
    price: "8500.00",
    categorySlug: "chaussures",
    status: "PUBLISHED",
    daysAgo: 4,
    images: [
      `${COLORIS}/07-baskets-noir-packshot-semelle-blanche.png`,
      `${COLORIS}/07-baskets-rouge-packshot-semelle-blanche.png`,
      `${COLORIS}/07-baskets-bleu-packshot-semelle-blanche.png`,
    ],
    variants: grid(["noir", "rouge", "bleu"], ["39", "40", "41", "42", "43", "44", "45"], (c, s) =>
      c === 0 && s === 2 ? 0 : 3 + ((c * 5 + s * 2) % 9),
    ),
  },
  {
    name: "Baskets blanches classiques Lebassti",
    slug: "baskets-blanches-classiques-lebassti",
    description: "Baskets basses en cuir blanc lisse, bout perforé et semelle blanche épaisse.",
    price: "8500.00",
    categorySlug: "chaussures",
    status: "PUBLISHED",
    daysAgo: 0,
    images: [`${CHAUSSURES}/01-baskets-blanches-classiques.png`],
    variants: grid(["blanc"], ["39", "40", "41", "42", "43", "44", "45"], (_c, s) => 4 + ((s * 3 + 1) % 8)),
  },
  {
    name: "Baskets noires semelle blanche Lebassti",
    slug: "baskets-noires-semelle-blanche-lebassti",
    description: "Baskets basses en cuir noir mat, lacets noirs et semelle plateau blanche.",
    price: "8500.00",
    categorySlug: "chaussures",
    status: "PUBLISHED",
    daysAgo: 1,
    images: [`${CHAUSSURES}/02-baskets-noires-semelle-blanche.png`],
    variants: grid(["noir"], ["39", "40", "41", "42", "43", "44", "45"], (_c, s) => 5 + ((s * 2) % 7)),
  },
  {
    name: "Baskets grises semelle bleue Lebassti",
    slug: "baskets-grises-semelle-bleue-lebassti",
    description: "Baskets montantes en daim gris et cuir blanc, signature bleu pâle et semelle blanche.",
    price: "8500.00",
    categorySlug: "chaussures",
    status: "PUBLISHED",
    daysAgo: 2,
    images: [`${CHAUSSURES}/03-baskets-grises-semelle-bleue.png`],
    variants: grid(["gris"], ["39", "40", "41", "42", "43", "44", "45"], (_c, s) => 3 + ((s * 4) % 9)),
  },
  {
    name: "Baskets bicolores marron et crème Lebassti",
    slug: "baskets-bicolores-marron-creme-lebassti",
    description: "Baskets basses en cuir bicolore marron et crème, semelle blanche et semelle extérieure crantée.",
    price: "8500.00",
    categorySlug: "chaussures",
    status: "PUBLISHED",
    daysAgo: 3,
    images: [`${CHAUSSURES}/04-baskets-bicolores-marron-creme.png`],
    variants: grid(["marron"], ["39", "40", "41", "42", "43", "44", "45"], (_c, s) => 4 + ((s * 5) % 8)),
  },
  {
    name: "Baskets crème en daim Lebassti",
    slug: "baskets-creme-daim-lebassti",
    description: "Baskets basses en daim écru, bandes blanches et semelle gomme.",
    price: "8500.00",
    categorySlug: "chaussures",
    status: "PUBLISHED",
    daysAgo: 4,
    images: [`${CHAUSSURES}/05-baskets-creme-daim.png`],
    variants: grid(["ecru"], ["39", "40", "41", "42", "43", "44", "45"], (_c, s) => 6 + ((s * 3) % 7)),
  },
  {
    name: "Baskets blanches massives Lebassti",
    slug: "baskets-blanches-massives-lebassti",
    description: "Baskets chunky blanches, empiècements superposés et semelle sculptée.",
    price: "8500.00",
    categorySlug: "chaussures",
    status: "PUBLISHED",
    daysAgo: 5,
    images: [`${CHAUSSURES}/06-baskets-blanches-massives.png`],
    variants: grid(["blanc"], ["39", "40", "41", "42", "43", "44", "45"], (_c, s) => 5 + ((s * 4 + 2) % 8)),
  },
  {
    name: "Veste bomber Lebassti",
    slug: "veste-bomber-lebassti",
    description: "Bomber matelassé, col rib et fermeture zippée. Trois coloris studio.",
    price: "12000.00",
    categorySlug: "veste",
    status: "PUBLISHED",
    daysAgo: 6,
    images: [
      `${STUDIO}/01-veste-bomber-noire.png`,
      `${STUDIO}/02-veste-bomber-marine.png`,
      `${STUDIO}/03-veste-bomber-ecrue.png`,
    ],
    variants: grid(["noir", "marine", "ecru"], ["S", "M", "L", "XL"], (c, s) =>
      5 + ((c * 4 + s * 3) % 10),
    ),
  },
  {
    name: "Sweat demi-zip Lebassti",
    slug: "sweat-demi-zip-lebassti",
    description: "Sweat col montant à demi-zip, molleton gratté, coupe régulière.",
    price: "7500.00",
    categorySlug: "sweat",
    status: "PUBLISHED",
    daysAgo: 5,
    images: [
      `${STUDIO}/05-sweat-demi-zip-noir.png`,
      `${STUDIO}/04-sweat-demi-zip-marine.png`,
      `${STUDIO}/06-sweat-demi-zip-marron.png`,
    ],
    variants: grid(["noir", "marine", "marron"], ["S", "M", "L", "XL"], (c, s) =>
      c === 2 && s === 1 ? 2 : 7 + ((c * 3 + s * 5) % 8),
    ),
  },
  {
    name: "Jean droit Lebassti",
    slug: "jean-droit-lebassti",
    description: "Jean droit en denim rigide, taille mi-haute, coupe décontractée.",
    price: "7000.00",
    categorySlug: "pantalon",
    status: "PUBLISHED",
    daysAgo: 7,
    images: [`${STUDIO}/08-jean-indigo.png`, `${STUDIO}/07-jean-droit-delave.png`],
    variants: grid(["indigo", "delave"], ["28", "30", "32", "34", "36"], (c, s) =>
      c === 1 && s === 4 ? 1 : 4 + ((c * 5 + s * 3) % 10),
    ),
  },
  {
    name: "Hoodie zippé Lebassti",
    slug: "hoodie-zippe-lebassti",
    description: "Hoodie zippé en molleton épais, capuche doublée, poches latérales.",
    price: "9000.00",
    categorySlug: "veste",
    status: "PUBLISHED",
    daysAgo: 8,
    images: [`${STUDIO}/09-hoodie-zippe-noir.png`],
    variants: grid(["noir"], ["S", "M", "L", "XL"], (_c, s) => (s === 3 ? 3 : 8 + s * 2)),
  },
  {
    name: "Doudoune noire et blanche Lebassti",
    slug: "doudoune-noire-et-blanche-lebassti",
    description:
      "Doudoune matelassée à empiècements noirs et blancs, col montant, fermeture zippée et poches latérales.",
    price: "18000.00",
    categorySlug: "doudoune",
    status: "PUBLISHED",
    daysAgo: 0,
    images: [`${DOUDOUNES}/01-doudoune-noire-blanche.png`],
    variants: grid(["noir-blanc"], ["S", "M", "L", "XL"], (_c, s) => 4 + ((s * 3 + 1) % 9)),
  },
  {
    name: "Doudoune blanche Lebassti",
    slug: "doudoune-blanche-lebassti",
    description:
      "Doudoune matelassée blanche, col montant et fermeture zippée. Coupe droite.",
    price: "17000.00",
    categorySlug: "doudoune",
    status: "PUBLISHED",
    daysAgo: 1,
    images: [`${DOUDOUNES}/02-doudoune-blanche.png`],
    variants: grid(["blanc"], ["S", "M", "L", "XL"], (_c, s) => 5 + ((s * 2 + 2) % 8)),
  },
  {
    name: "Doudoune noire à capuche fourrure Lebassti",
    slug: "doudoune-noire-capuche-fourrure-lebassti",
    description:
      "Doudoune noire ceinturée à capuche bordée de fourrure synthétique, fermeture zippée et col montant.",
    price: "19000.00",
    categorySlug: "doudoune",
    status: "PUBLISHED",
    daysAgo: 2,
    images: [`${DOUDOUNES}/03-doudoune-noire-fourrure.png`],
    variants: grid(["noir"], ["S", "M", "L", "XL"], (_c, s) => 3 + ((s * 4 + 3) % 9)),
  },
  {
    name: "Doudoune marine à capuche Lebassti",
    slug: "doudoune-marine-capuche-lebassti",
    description:
      "Doudoune bleu marine matelassée à capuche, fermeture zippée et poches latérales.",
    price: "18000.00",
    categorySlug: "doudoune",
    status: "PUBLISHED",
    daysAgo: 3,
    images: [`${DOUDOUNES}/04-doudoune-marine.png`],
    variants: grid(["marine"], ["S", "M", "L", "XL"], (_c, s) => 6 + ((s * 3 + 4) % 8)),
  },
  {
    name: "Doudoune Lebassti",
    slug: "doudoune-lebassti",
    description: "Doudoune matelassée légère, col montant. Brouillon — pas encore publiée.",
    price: "18000.00",
    categorySlug: "doudoune",
    status: "DRAFT",
    daysAgo: 0,
    images: [],
    variants: grid(["noir"], ["S", "M", "L", "XL"], () => 3),
  },
  {
    name: "Hoodie gris Lebassti",
    slug: "hoodie-gris-lebassti",
    description: "Ancien hoodie gris chiné, archivé du catalogue.",
    price: "6500.00",
    categorySlug: "sweat",
    status: "ARCHIVED",
    daysAgo: 30,
    images: [`${STUDIO}/11-look-femme-hoodie-gris.png`],
    variants: grid(["gris"], ["S", "M", "L"], () => 0),
  },
];

function daysAgo(days: number, hour = 10): Date {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 0, 0, 0);
  return date;
}

function orderNumber(date: Date, suffix: string): string {
  return `LB-${date.toISOString().slice(0, 10).replaceAll("-", "")}-${suffix}`;
}

async function wipe(): Promise<void> {
  await prisma.$transaction([
    prisma.orderStatusHistory.deleteMany(),
    prisma.orderItem.deleteMany(),
    prisma.order.deleteMany(),
    prisma.cartItem.deleteMany(),
    prisma.cart.deleteMany(),
    prisma.wishlistItem.deleteMany(),
    prisma.collectionProduct.deleteMany(),
    prisma.collection.deleteMany(),
    prisma.productImage.deleteMany(),
    prisma.productVariant.deleteMany(),
    prisma.product.deleteMany(),
    prisma.category.deleteMany(),
    prisma.address.deleteMany(),
    prisma.session.deleteMany(),
    prisma.passwordResetToken.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

async function main(): Promise<void> {
  if (env.NODE_ENV === "production") {
    throw new Error("Refusing to seed fake data in production");
  }

  await wipe();

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  // Compte admin personnel : recréé à chaque seed pour survivre aux resets de la base de dev.
  const ownerPasswordHash = await hashPassword("lebassti123");

  const [, , driver, salma, omar] = await Promise.all([
    prisma.user.create({
      data: {
        firstName: "Abdelmalek",
        lastName: "Medseghir",
        email: "abdelmalek.medseghir@gmail.com",
        passwordHash: ownerPasswordHash,
        role: "ADMIN",
      },
    }),
    prisma.user.create({
      data: { firstName: "Yasmine", lastName: "Berrada", email: "admin@lebassti.test", passwordHash, role: "ADMIN" },
    }),
    prisma.user.create({
      data: { firstName: "Karim", lastName: "El Fassi", email: "driver@lebassti.test", passwordHash, role: "DELIVERY_DRIVER" },
    }),
    prisma.user.create({
      data: { firstName: "Salma", lastName: "Bennani", email: "client@lebassti.test", passwordHash, role: "CUSTOMER" },
    }),
    prisma.user.create({
      data: { firstName: "Omar", lastName: "Idrissi", email: "client2@lebassti.test", passwordHash, role: "CUSTOMER" },
    }),
  ]);
  await prisma.address.createMany({
    data: [
      {
        userId: salma.id,
        label: "Domicile",
        recipientName: "Salma Bennani",
        phone: "+212600112233",
        line1: "12 rue des Orangers",
        city: "Casablanca",
        postalCode: "20000",
        country: "MA",
        isDefault: true,
      },
      {
        userId: omar.id,
        label: "Domicile",
        recipientName: "Omar Idrissi",
        phone: "+212600445566",
        line1: "45 avenue Mohammed V",
        line2: "Appartement 6",
        city: "Rabat",
        postalCode: "10000",
        country: "MA",
        isDefault: true,
      },
    ],
  });

  const categoryIds = new Map<string, string>();
  for (const category of CATEGORIES) {
    const created = await prisma.category.create({
      data: { ...category, isVisible: true },
    });
    categoryIds.set(category.slug, created.id);
  }

  type SeedVariant = { id: string; size: string; color: string };
  const variantsByProduct = new Map<string, SeedVariant[]>();
  const productBySlug = new Map<string, { id: string; name: string; slug: string; price: string }>();

  for (const seed of PRODUCTS) {
    const categoryId = categoryIds.get(seed.categorySlug);
    if (!categoryId) throw new Error(`Unknown category ${seed.categorySlug}`);

    const product = await prisma.product.create({
      data: {
        name: seed.name,
        slug: seed.slug,
        description: seed.description,
        price: seed.price,
        categoryId,
        status: seed.status,
        createdAt: daysAgo(seed.daysAgo, 9),
        images: {
          create: seed.images.map((url, position) => ({
            url,
            cloudinaryPublicId: "lebssa/products/" + url.slice(CLOUDINARY_PREFIX.length).replace(/\.[^.]+$/, ""),
            alt: seed.name,
            position,
          })),
        },
        variants: {
          create: seed.variants.map((variant) => ({
            size: variant.size,
            color: variant.color,
            sku: `${seed.slug}-${variant.color}-${variant.size}`.toUpperCase(),
            stock: variant.stock,
            isActive: true,
          })),
        },
      },
      include: { variants: { select: { id: true, size: true, color: true } } },
    });

    variantsByProduct.set(seed.slug, product.variants);
    productBySlug.set(seed.slug, { id: product.id, name: product.name, slug: product.slug, price: seed.price });
  }

  function pickVariant(productSlug: string, color: string, size: string): SeedVariant {
    const variant = variantsByProduct.get(productSlug)?.find((item) => item.color === color && item.size === size);
    if (!variant) throw new Error(`Missing variant ${productSlug} ${color}/${size}`);
    return variant;
  }

  function line(productSlug: string, color: string, size: string, quantity: number) {
    const product = productBySlug.get(productSlug);
    if (!product) throw new Error(`Missing product ${productSlug}`);
    const variant = pickVariant(productSlug, color, size);
    const lineTotal = (Number(product.price) * quantity).toFixed(2);
    return {
      productId: product.id,
      variantId: variant.id,
      productName: product.name,
      productSlug: product.slug,
      variantSize: variant.size,
      variantColor: variant.color,
      unitPrice: product.price,
      quantity,
      lineTotal,
    };
  }

  interface OrderSeed {
    userId: string;
    number: string;
    status: "CONFIRMED" | "DISPATCHED" | "DELIVERED" | "CANCELLED";
    createdAt: Date;
    items: ReturnType<typeof line>[];
    contact: { firstName: string; lastName: string; email: string; phone: string };
    shipping: { line1: string; line2?: string; city: string; postalCode: string };
    driver?: { id: string; dispatchedAt: Date; deliveredAt?: Date };
    cancelledAt?: Date;
    history: { status: "CONFIRMED" | "DISPATCHED" | "DELIVERED" | "CANCELLED"; at: Date; note?: string }[];
  }

  const orders: OrderSeed[] = [
    {
      userId: salma.id,
      number: orderNumber(daysAgo(20), "A1B2C3D4"),
      status: "DELIVERED",
      createdAt: daysAgo(20),
      items: [line("veste-bomber-lebassti", "marine", "XL", 1)],
      contact: { firstName: "Salma", lastName: "Bennani", email: "client@lebassti.test", phone: "+212600112233" },
      shipping: { line1: "12 rue des Orangers", city: "Casablanca", postalCode: "20000" },
      driver: { id: driver.id, dispatchedAt: daysAgo(19), deliveredAt: daysAgo(17) },
      history: [
        { status: "CONFIRMED", at: daysAgo(20) },
        { status: "DISPATCHED", at: daysAgo(19), note: "Commande remise au livreur" },
        { status: "DELIVERED", at: daysAgo(17), note: "Colis remis au client" },
      ],
    },
    {
      userId: salma.id,
      number: orderNumber(daysAgo(14), "B2C3D4E5"),
      status: "DELIVERED",
      createdAt: daysAgo(14),
      items: [line("sweat-a-capuche-lebassti", "noir", "M", 1), line("t-shirt-coton-lebassti", "rouge", "L", 2)],
      contact: { firstName: "Salma", lastName: "Bennani", email: "client@lebassti.test", phone: "+212600112233" },
      shipping: { line1: "12 rue des Orangers", city: "Casablanca", postalCode: "20000" },
      driver: { id: driver.id, dispatchedAt: daysAgo(13), deliveredAt: daysAgo(11) },
      history: [
        { status: "CONFIRMED", at: daysAgo(14) },
        { status: "DISPATCHED", at: daysAgo(13), note: "Commande remise au livreur" },
        { status: "DELIVERED", at: daysAgo(11), note: "Colis remis au client" },
      ],
    },
    {
      userId: salma.id,
      number: orderNumber(daysAgo(2), "C3D4E5F6"),
      status: "DISPATCHED",
      createdAt: daysAgo(2),
      items: [line("baskets-en-toile-lebassti", "bleu", "42", 1)],
      contact: { firstName: "Salma", lastName: "Bennani", email: "client@lebassti.test", phone: "+212600112233" },
      shipping: { line1: "12 rue des Orangers", city: "Casablanca", postalCode: "20000" },
      driver: { id: driver.id, dispatchedAt: daysAgo(1) },
      history: [
        { status: "CONFIRMED", at: daysAgo(2) },
        { status: "DISPATCHED", at: daysAgo(1), note: "Commande remise au livreur" },
      ],
    },
    {
      userId: omar.id,
      number: orderNumber(daysAgo(1), "D4E5F6A7"),
      status: "CONFIRMED",
      createdAt: daysAgo(1),
      items: [line("veste-en-jean-lebassti", "noir", "L", 1), line("jean-droit-lebassti", "indigo", "32", 1)],
      contact: { firstName: "Omar", lastName: "Idrissi", email: "client2@lebassti.test", phone: "+212600445566" },
      shipping: { line1: "45 avenue Mohammed V", line2: "Appartement 6", city: "Rabat", postalCode: "10000" },
      history: [{ status: "CONFIRMED", at: daysAgo(1) }],
    },
    {
      userId: omar.id,
      number: orderNumber(daysAgo(5), "E5F6A7B8"),
      status: "CANCELLED",
      createdAt: daysAgo(5),
      items: [line("hoodie-zippe-lebassti", "noir", "M", 1)],
      contact: { firstName: "Omar", lastName: "Idrissi", email: "client2@lebassti.test", phone: "+212600445566" },
      shipping: { line1: "45 avenue Mohammed V", line2: "Appartement 6", city: "Rabat", postalCode: "10000" },
      cancelledAt: daysAgo(4),
      history: [
        { status: "CONFIRMED", at: daysAgo(5) },
        { status: "CANCELLED", at: daysAgo(4), note: "Annulée à la demande du client" },
      ],
    },
    {
      userId: omar.id,
      number: orderNumber(daysAgo(10), "F6A7B8C9"),
      status: "DELIVERED",
      createdAt: daysAgo(10),
      items: [line("sweat-demi-zip-lebassti", "noir", "L", 1), line("t-shirt-coton-lebassti", "bleu", "M", 1)],
      contact: { firstName: "Omar", lastName: "Idrissi", email: "client2@lebassti.test", phone: "+212600445566" },
      shipping: { line1: "45 avenue Mohammed V", line2: "Appartement 6", city: "Rabat", postalCode: "10000" },
      driver: { id: driver.id, dispatchedAt: daysAgo(9), deliveredAt: daysAgo(8) },
      history: [
        { status: "CONFIRMED", at: daysAgo(10) },
        { status: "DISPATCHED", at: daysAgo(9), note: "Commande remise au livreur" },
        { status: "DELIVERED", at: daysAgo(8), note: "Colis remis au client" },
      ],
    },
  ];

  for (const seed of orders) {
    const subtotal = seed.items.reduce((sum, item) => sum + Number(item.lineTotal), 0).toFixed(2);
    await prisma.order.create({
      data: {
        number: seed.number,
        userId: seed.userId,
        status: seed.status,
        subtotal,
        total: subtotal,
        currency: "DZD",
        contactFirstName: seed.contact.firstName,
        contactLastName: seed.contact.lastName,
        contactEmail: seed.contact.email,
        contactPhone: seed.contact.phone,
        shippingRecipientName: `${seed.contact.firstName} ${seed.contact.lastName}`,
        shippingPhone: seed.contact.phone,
        shippingLine1: seed.shipping.line1,
        shippingLine2: seed.shipping.line2 ?? null,
        shippingCity: seed.shipping.city,
        shippingPostalCode: seed.shipping.postalCode,
        shippingCountry: "MA",
        deliveryDriverId: seed.driver?.id ?? null,
        dispatchedAt: seed.driver?.dispatchedAt ?? null,
        deliveredAt: seed.driver?.deliveredAt ?? null,
        cancelledAt: seed.cancelledAt ?? null,
        createdAt: seed.createdAt,
        items: { create: seed.items },
        statusHistory: {
          create: seed.history.map((entry) => ({
            status: entry.status,
            note: entry.note ?? null,
            createdAt: entry.at,
          })),
        },
      },
    });
  }

  console.log("Données factices insérées :");
  console.log(`- ${CATEGORIES.length} catégories, ${PRODUCTS.length} articles, ${orders.length} commandes, 5 comptes`);
  console.log(`- Comptes de démo (mot de passe commun : ${DEMO_PASSWORD}) :`);
  console.log("  abdelmalek.medseghir@gmail.com (ADMIN, mot de passe : lebassti123)");
  console.log("  admin@lebassti.test  (ADMIN)");
  console.log("  driver@lebassti.test (DELIVERY_DRIVER)");
  console.log("  client@lebassti.test (CUSTOMER)");
  console.log("  client2@lebassti.test (CUSTOMER)");
}

void main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
