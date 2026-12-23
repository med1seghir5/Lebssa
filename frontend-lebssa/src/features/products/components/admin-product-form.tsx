"use client";

import Image from "next/image";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { ZodError } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, TextareaField } from "@/components/ui/field";
import { SelectField } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useI18n } from "@/i18n/provider";
import { apiErrorMessage } from "@/lib/error-message";
import type {
  Category,
  Product,
  ProductCreateInput,
  ProductStatus,
  ProductUpdateInput,
} from "@/types/catalog";
import { createAdminProductSchema } from "../schemas/product.schema";
import { productsService } from "../services/products.service";

const STATUSES: ProductStatus[] = ["DRAFT", "PUBLISHED", "ARCHIVED"];
const MAX_IMAGE_FILES = 5;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

interface VariantRow {
  key: number;
  size: string;
  color: string;
  sku: string;
  stock: string;
}

function collectFieldErrors(error: ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!(key in fields)) {
      fields[key] = issue.message;
    }
  }
  return fields;
}

/**
 * Formulaire article (Admin) : création avec variantes, édition des champs,
 * gestion des images Cloudinary (upload multipart / suppression).
 */
export function AdminProductForm({
  product,
  categories,
  onSaved,
  onCancel,
}: {
  product: Product | null;
  categories: Category[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { dict } = useI18n();
  const copy = dict.admin.products;
  const common = dict.admin.common;
  const errors = dict.admin.errors;
  const isEdit = product !== null;

  const [current, setCurrent] = useState<Product | null>(product);
  const [values, setValues] = useState({
    name: product?.name ?? "",
    slug: product?.slug ?? "",
    description: product?.description ?? "",
    price: product?.price ?? "",
    categoryId: product?.category?.id ?? "",
    status: (product?.status ?? "DRAFT") as ProductStatus,
  });
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const nextKey = useRef(1);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [files, setFiles] = useState<File[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deletingImageId, setDeletingImageId] = useState<string | null>(null);

  const productErrorMessages = {
    PRODUCT_SLUG_TAKEN: errors.slugTaken,
    PRODUCT_SKU_TAKEN: errors.skuTaken,
    VARIANT_EXISTS: errors.variantExists,
    CATEGORY_NOT_FOUND: errors.categoryNotFound,
    VALIDATION_ERROR: errors.validation,
    INVALID_SLUG: errors.validation,
    NETWORK_ERROR: errors.network,
    FORBIDDEN: errors.forbidden,
  };

  const handleChange =
    (field: "name" | "slug" | "description" | "price" | "categoryId" | "status") =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const value = event.target.value;
      setValues((prev) => ({ ...prev, [field]: value }));
      if (fieldErrors[field]) {
        setFieldErrors((prev) => {
          const next = { ...prev };
          delete next[field];
          return next;
        });
      }
    };

  const updateVariant = (key: number, field: keyof Omit<VariantRow, "key">, value: string) => {
    setVariants((prev) =>
      prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    );
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[`variants.${key}.${field}`];
      return next;
    });
  };

  const addVariant = () => {
    const key = nextKey.current;
    nextKey.current += 1;
    setVariants((prev) => [...prev, { key, size: "", color: "", sku: "", stock: "0" }]);
  };

  const removeVariant = (key: number) => {
    setVariants((prev) => prev.filter((row) => row.key !== key));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const schema = createAdminProductSchema({
      required: dict.common.required,
      invalid: errors.validation,
      tooLong: errors.validation,
    });
    const parsed = schema.safeParse({
      ...values,
      variants: isEdit
        ? []
        : variants.map((row) => ({
            size: row.size,
            color: row.color,
            sku: row.sku,
            stock: row.stock,
          })),
    });
    if (!parsed.success) {
      // Les lignes de variantes sont indexées par `key`, pas par position : on remappe.
      const raw = collectFieldErrors(parsed.error);
      const mapped: Record<string, string> = {};
      for (const [path, message] of Object.entries(raw)) {
        const match = /^variants\.(\d+)\.(\w+)$/.exec(path);
        const row = match ? variants[Number(match[1])] : undefined;
        mapped[match && row ? `variants.${row.key}.${match[2]}` : path] = message;
      }
      setFieldErrors(mapped);
      return;
    }
    setFieldErrors({});
    setSaving(true);

    const base = {
      name: parsed.data.name,
      ...(parsed.data.slug ? { slug: parsed.data.slug } : {}),
      description: parsed.data.description || null,
      price: parsed.data.price,
      categoryId: parsed.data.categoryId,
      status: parsed.data.status,
    };

    try {
      if (isEdit && current) {
        const input: ProductUpdateInput = base;
        const updated = await productsService.update(current.id, input);
        setCurrent(updated);
      } else {
        const input: ProductCreateInput = {
          ...base,
          ...(parsed.data.variants.length > 0
            ? {
                variants: parsed.data.variants.map((variant) => ({
                  size: variant.size,
                  color: variant.color,
                  sku: variant.sku || null,
                  stock: Number(variant.stock),
                })),
              }
            : {}),
        };
        await productsService.create(input);
      }
      onSaved();
    } catch (error) {
      setFormError(apiErrorMessage(error, productErrorMessages, errors.generic));
    } finally {
      setSaving(false);
    }
  };

  const handleFilesChange = (event: ChangeEvent<HTMLInputElement>) => {
    setImageError(null);
    const selected = Array.from(event.target.files ?? []);
    if (selected.length === 0) {
      setFiles([]);
      return;
    }
    if (selected.some((file) => !ALLOWED_IMAGE_TYPES.includes(file.type))) {
      setFiles([]);
      setImageError(errors.imageType);
      return;
    }
    if (selected.some((file) => file.size > MAX_IMAGE_BYTES)) {
      setFiles([]);
      setImageError(errors.imageSize);
      return;
    }
    if (selected.length > MAX_IMAGE_FILES) {
      setFiles([]);
      setImageError(errors.imageUpload);
      return;
    }
    setFiles(selected);
  };

  const handleUpload = async () => {
    if (!current || files.length === 0) {
      return;
    }
    setUploading(true);
    setImageError(null);
    try {
      const updated = await productsService.uploadImages(current.id, files);
      setCurrent(updated);
      setFiles([]);
    } catch (error) {
      setImageError(
        apiErrorMessage(
          error,
          {
            IMAGE_TOO_LARGE: errors.imageSize,
            UNSUPPORTED_IMAGE_TYPE: errors.imageType,
            INVALID_IMAGE_UPLOAD: errors.imageUpload,
            IMAGE_UPLOAD_FAILED: errors.imageUpload,
            VALIDATION_ERROR: errors.validation,
          },
          errors.generic,
        ),
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteImage = async (imageId: string) => {
    if (!current) {
      return;
    }
    setDeletingImageId(imageId);
    setImageError(null);
    try {
      const updated = await productsService.deleteImage(current.id, imageId);
      setCurrent(updated);
    } catch (error) {
      setImageError(apiErrorMessage(error, {}, errors.generic));
    } finally {
      setDeletingImageId(null);
    }
  };

  const categoryOptions = [
    { value: "", label: copy.chooseCategory },
    ...categories.map((category) => ({ value: category.id, label: category.name })),
  ];

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-8">
      <div className="grid gap-6 sm:grid-cols-2">
        <Field
          label={copy.name}
          value={values.name}
          onChange={handleChange("name")}
          error={fieldErrors.name}
          required
        />
        <Field
          label={copy.slug}
          value={values.slug}
          onChange={handleChange("slug")}
          error={fieldErrors.slug}
          hint={copy.slugHint}
          dir="ltr"
        />
        <SelectField
          label={copy.category}
          options={categoryOptions}
          value={values.categoryId}
          onChange={handleChange("categoryId")}
          error={fieldErrors.categoryId}
        />
        <Field
          label={copy.price}
          value={values.price}
          onChange={handleChange("price")}
          error={fieldErrors.price}
          hint={copy.priceHint}
          inputMode="decimal"
          dir="ltr"
        />
        <SelectField
          label={copy.statusLabel}
          options={STATUSES.map((status) => ({ value: status, label: copy.status[status] }))}
          value={values.status}
          onChange={handleChange("status")}
        />
      </div>

      <TextareaField
        label={copy.description}
        value={values.description}
        onChange={handleChange("description")}
        error={fieldErrors.description}
        rows={4}
      />

      {!isEdit ? (
        <section aria-label={copy.variants}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="eyebrow text-ink-muted">{copy.variants}</h3>
            <Button type="button" variant="outline" size="sm" onClick={addVariant}>
              {copy.addVariant}
            </Button>
          </div>
          <p className="mt-2 text-xs text-ink-muted">{copy.variantsCreateHint}</p>
          {variants.length > 0 ? (
            <div className="mt-4 space-y-4">
              {variants.map((row, index) => (
                <div key={row.key} className="grid gap-4 border-b border-line pb-4 sm:grid-cols-12 sm:items-end sm:gap-3">
                  <Field
                    label={copy.size}
                    containerClassName="sm:col-span-3"
                    value={row.size}
                    onChange={(event) => updateVariant(row.key, "size", event.target.value)}
                    error={fieldErrors[`variants.${row.key}.size`]}
                  />
                  <Field
                    label={copy.color}
                    containerClassName="sm:col-span-3"
                    value={row.color}
                    onChange={(event) => updateVariant(row.key, "color", event.target.value)}
                    error={fieldErrors[`variants.${row.key}.color`]}
                  />
                  <Field
                    label={copy.sku}
                    containerClassName="sm:col-span-2"
                    value={row.sku}
                    onChange={(event) => updateVariant(row.key, "sku", event.target.value)}
                    error={fieldErrors[`variants.${row.key}.sku`]}
                    dir="ltr"
                  />
                  <Field
                    label={copy.stock}
                    containerClassName="sm:col-span-2"
                    type="number"
                    min={0}
                    value={row.stock}
                    onChange={(event) => updateVariant(row.key, "stock", event.target.value)}
                    error={fieldErrors[`variants.${row.key}.stock`]}
                  />
                  <div className="sm:col-span-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`${copy.removeVariant} ${index + 1}`}
                      onClick={() => removeVariant(row.key)}
                    >
                      {copy.removeVariant}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-xs text-ink-muted">{copy.canBeEmpty}</p>
          )}
        </section>
      ) : (
        <section aria-label={copy.variants}>
          <h3 className="eyebrow text-ink-muted">{copy.variants}</h3>
          <p className="mt-2 text-xs text-ink-muted">{copy.variantsReadonlyHint}</p>
          {current && current.variants.length > 0 ? (
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {current.variants.map((variant) => (
                <li key={variant.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm text-ink">
                  <span>
                    {variant.size} · {variant.color}
                    {variant.sku ? <span className="ms-3 font-mono text-xs text-ink-muted" dir="ltr">{variant.sku}</span> : null}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-ink-soft">
                    {copy.stock} : {variant.stock}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-xs text-ink-muted">{copy.noVariants}</p>
          )}
        </section>
      )}

      {isEdit && current ? (
        <section aria-label={copy.images}>
          <h3 className="eyebrow text-ink-muted">{copy.images}</h3>
          <p className="mt-2 text-xs text-ink-muted">{copy.imagesHint}</p>

          {current.images.length > 0 ? (
            <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
              {current.images.map((image) => (
                <li key={image.id} className="border border-line p-2">
                  <Image
                    src={image.url}
                    alt={image.alt ?? current.name}
                    width={160}
                    height={200}
                    className="h-32 w-full object-cover"
                  />
                  <div className="mt-2 flex justify-center">
                    <ConfirmButton
                      label={copy.removeImage}
                      confirmLabel={common.confirm}
                      cancelLabel={common.cancel}
                      pending={deletingImageId === image.id}
                      onConfirm={() => void handleDeleteImage(image.id)}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-xs text-ink-muted">{copy.noImages}</p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <input
              type="file"
              multiple
              accept={ALLOWED_IMAGE_TYPES.join(",")}
              onChange={handleFilesChange}
              aria-label={copy.uploadImages}
              className="max-w-full cursor-pointer text-xs text-ink-soft file:me-3 file:cursor-pointer file:rounded-xs file:border file:border-line-strong file:bg-canvas file:px-3 file:py-1.5 file:font-mono file:text-[11px] file:uppercase file:text-ink"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading || files.length === 0}
              onClick={() => void handleUpload()}
            >
              {uploading ? <Spinner /> : null}
              {uploading ? copy.uploading : copy.uploadImages}
            </Button>
          </div>
          {files.length > 0 ? (
            <p className="mt-2 text-xs text-ink-muted">
              {files.map((file) => file.name).join(", ")}
            </p>
          ) : null}
          {imageError ? (
            <Alert tone="error" className="mt-4">
              {imageError}
            </Alert>
          ) : null}
        </section>
      ) : null}

      {formError ? <Alert tone="error">{formError}</Alert> : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? <Spinner /> : null}
          {saving ? common.saving : common.save}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>
          {common.cancel}
        </Button>
      </div>
    </form>
  );
}
