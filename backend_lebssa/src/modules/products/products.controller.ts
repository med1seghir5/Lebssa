// Catalog — contrôleurs HTTP du module products (req → service → utils/api-response).
import type { RequestHandler } from "express";
import multer from "multer";
import { getValidated } from "../../middlewares/validate";
import {
  ApiError,
  isApiError,
  sendSuccess,
  setCatalogCacheHeaders,
} from "../../utils/api-response";
import type { IdOrSlugParam, IdParam } from "../../utils/validation";
import * as productsService from "./products.service";
import type {
  CreateProductInput,
  ListProductsQuery,
  ProductImageParam,
  UpdateProductInput,
} from "./products.validation";

const MAX_IMAGES_PER_UPLOAD = 5;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: MAX_IMAGES_PER_UPLOAD, fileSize: MAX_IMAGE_BYTES },
  fileFilter: (_req, file, callback) => {
    if (ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      callback(null, true);
      return;
    }
    callback(
      ApiError.badRequest("UNSUPPORTED_IMAGE_TYPE", "Images must be JPEG, PNG, WebP or AVIF"),
    );
  },
});

function toUploadError(error: unknown): unknown {
  if (isApiError(error)) {
    return error;
  }
  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return new ApiError(413, "IMAGE_TOO_LARGE", "Each image must be at most 5 MB");
    }
    return ApiError.badRequest("INVALID_IMAGE_UPLOAD", "Invalid image upload");
  }
  return error;
}

function isAdminRequest(req: { auth?: { role: string } }): boolean {
  return req.auth?.role === "ADMIN";
}

export const list: RequestHandler = async (req, res) => {
  const query = getValidated<ListProductsQuery>(res, "query");
  const admin = isAdminRequest(req);
  setCatalogCacheHeaders(res, admin);
  sendSuccess(res, await productsService.listProducts(query, { includeUnpublished: admin }));
};

export const get: RequestHandler = async (req, res) => {
  const { id } = getValidated<IdOrSlugParam>(res, "params");
  const admin = isAdminRequest(req);
  setCatalogCacheHeaders(res, admin);
  sendSuccess(res, await productsService.getProduct(id, { includeUnpublished: admin }));
};

export const create: RequestHandler = async (_req, res) => {
  const input = getValidated<CreateProductInput>(res, "body");
  sendSuccess(res, await productsService.createProduct(input), 201);
};

export const update: RequestHandler = async (_req, res) => {
  const { id } = getValidated<IdParam>(res, "params");
  const input = getValidated<UpdateProductInput>(res, "body");
  sendSuccess(res, await productsService.updateProduct(id, input));
};

export const remove: RequestHandler = async (_req, res) => {
  const { id } = getValidated<IdParam>(res, "params");
  await productsService.deleteProduct(id);
  sendSuccess(res, { message: "Product deleted" });
};

export const uploadImages: RequestHandler = (req, res, next) => {
  upload.array("images", MAX_IMAGES_PER_UPLOAD)(req, res, (error: unknown) => {
    if (error) {
      next(toUploadError(error));
      return;
    }
    next();
  });
};

export const addImages: RequestHandler = async (req, res) => {
  const { id } = getValidated<IdParam>(res, "params");
  const files = Array.isArray(req.files) ? req.files : [];
  if (files.length === 0) {
    throw ApiError.badRequest("NO_IMAGES", "At least one image file is required");
  }

  const product = await productsService.addProductImages(
    id,
    files.map((file) => ({ buffer: file.buffer, mimetype: file.mimetype })),
  );
  sendSuccess(res, product, 201);
};

export const removeImage: RequestHandler = async (_req, res) => {
  const { id, imageId } = getValidated<ProductImageParam>(res, "params");
  sendSuccess(res, await productsService.deleteProductImage(id, imageId));
};
