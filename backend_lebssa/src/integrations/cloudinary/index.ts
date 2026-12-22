import { v2 as cloudinary } from "cloudinary";
import { env } from "../../config/env";

// Intégration Cloudinary — utilisée UNIQUEMENT par le module products (Catalog).
// Aucune image produit n'est stockée sur le disque du backend ni dans public/.
cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

export { cloudinary };

const PRODUCT_IMAGE_FOLDER = "lebssa/products";

export interface UploadedProductImage {
  publicId: string;
  url: string;
}

/** Envoie une image produit (buffer mémoire, jamais de fichier disque) sur Cloudinary. */
export async function uploadProductImage(file: {
  buffer: Buffer;
  mimetype: string;
}): Promise<UploadedProductImage> {
  const result = await cloudinary.uploader.upload(
    `data:${file.mimetype};base64,${file.buffer.toString("base64")}`,
    { folder: PRODUCT_IMAGE_FOLDER, resource_type: "image" },
  );
  return { publicId: result.public_id, url: result.secure_url };
}

/** Supprime une image produit de Cloudinary (identifiant public stocké en base). */
export async function destroyProductImage(publicId: string): Promise<void> {
  await cloudinary.uploader.destroy(publicId, { resource_type: "image", invalidate: true });
}
