"use client";

import { useState } from "react";
import { AdminPageHeader } from "@/components/shared/admin-page-header";
import { AdminPagination } from "@/components/shared/admin-pagination";
import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field } from "@/components/ui/field";
import { SelectPill } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatePanel } from "@/components/ui/state-panel";
import { useAdminCategories } from "@/features/categories/hooks/use-categories";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { formatPrice } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";
import { apiErrorMessage } from "@/lib/error-message";
import type { Product, ProductStatus } from "@/types/catalog";
import { useAdminProductList } from "../hooks/use-products";
import { productsService } from "../services/products.service";
import { AdminProductForm } from "./admin-product-form";

const STATUS_TONES: Record<ProductStatus, BadgeTone> = {
  DRAFT: "warning",
  PUBLISHED: "success",
  ARCHIVED: "neutral",
};

const STATUS_VALUES: Array<ProductStatus | "all"> = ["all", "DRAFT", "PUBLISHED", "ARCHIVED"];

/** Catalog — gestion des articles : filtres, pagination, création, édition, images, suppression. */
export function AdminProductsView() {
  const { dict, locale } = useI18n();
  const copy = dict.admin.products;
  const common = dict.admin.common;
  const errors = dict.admin.errors;

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [status, setStatus] = useState<ProductStatus | "all">("all");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const categoriesResource = useAdminCategories();
  const categories = categoriesResource.data ?? [];

  const resource = useAdminProductList({
    search: debouncedSearch || undefined,
    status,
    category: category || undefined,
    page,
  });
  const result = resource.data;
  const items = result?.items ?? [];

  const handleDelete = async (id: string) => {
    setActionError(null);
    setDeletingId(id);
    try {
      await productsService.remove(id);
      resource.reload();
    } catch (error) {
      setActionError(
        apiErrorMessage(
          error,
          { RELATED_RESOURCE_CONFLICT: errors.relatedConflict, NOT_FOUND: errors.notFound },
          errors.generic,
        ),
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaved = () => {
    setEditing(null);
    resource.reload();
  };

  const statusOptions = STATUS_VALUES.map((value) => ({
    value,
    label: value === "all" ? copy.allStatuses : copy.status[value],
  }));

  const categoryOptions = [
    { value: "", label: copy.allCategories },
    ...categories.map((item) => ({ value: item.id, label: item.name })),
  ];

  return (
    <div>
      <AdminPageHeader
        eyebrow={dict.admin.eyebrow}
        title={dict.admin.modules.products.title}
        description={dict.admin.modules.products.description}
        actions={
          <Button
            variant="primary"
            size="sm"
            disabled={editing !== null}
            onClick={() => {
              setActionError(null);
              setEditing("new");
            }}
          >
            {copy.new}
          </Button>
        }
      />

      {editing !== null ? (
        <div className="mt-8 border border-line p-6">
          <h2 className="display display-sm text-ink">
            {editing === "new" ? copy.newTitle : copy.editTitle}
          </h2>
          <div className="mt-6">
            <AdminProductForm
              key={editing === "new" ? "new" : editing.id}
              product={editing === "new" ? null : editing}
              categories={categories}
              onSaved={handleSaved}
              onCancel={() => setEditing(null)}
            />
          </div>
        </div>
      ) : null}

      <div className="mt-8 flex flex-col gap-4 border-b border-line pb-6 lg:flex-row lg:items-end lg:justify-between">
        <Field
          label={dict.admin.common.searchPlaceholder}
          placeholder={copy.searchPlaceholder}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          containerClassName="w-full lg:max-w-xs"
          type="search"
        />
        <div className="flex flex-wrap items-center gap-3">
          <SelectPill
            aria-label={copy.statusLabel}
            options={statusOptions}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as ProductStatus | "all");
              setPage(1);
            }}
          />
          <SelectPill
            aria-label={copy.category}
            options={categoryOptions}
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {actionError ? (
        <Alert tone="error" className="mt-6">
          {actionError}
        </Alert>
      ) : null}

      <div className="mt-6">
        {resource.status === "loading" || resource.status === "idle" ? (
          <div role="status" aria-label={common.loading} className="space-y-3">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-12 w-full" />
            ))}
          </div>
        ) : null}

        {resource.status === "error" ? (
          <StatePanel
            framed={false}
            role="alert"
            eyebrow={dict.admin.eyebrow}
            title={common.loadErrorTitle}
            body={common.loadErrorBody}
            action={
              <Button variant="outline" onClick={resource.reload}>
                {common.retry}
              </Button>
            }
          />
        ) : null}

        {resource.status === "success" && items.length === 0 ? (
          <StatePanel
            framed={false}
            eyebrow={dict.admin.eyebrow}
            title={copy.emptyTitle}
            body={copy.emptyBody}
          />
        ) : null}

        {resource.status === "success" && items.length > 0 ? (
          <>
            <div className="hidden grid-cols-12 gap-4 border-b border-line pb-3 lg:grid">
              <p className="eyebrow col-span-4 text-ink-muted">{copy.columns.product}</p>
              <p className="eyebrow col-span-2 text-ink-muted">{copy.columns.category}</p>
              <p className="eyebrow col-span-1 text-ink-muted">{copy.columns.price}</p>
              <p className="eyebrow col-span-2 text-ink-muted">{copy.columns.status}</p>
              <p className="eyebrow col-span-1 text-ink-muted">{copy.columns.variants}</p>
              <span className="col-span-2" aria-hidden="true" />
            </div>
            <ul className="border-t border-line lg:border-t-0">
              {items.map((product) => (
                <li
                  key={product.id}
                  className="grid grid-cols-1 gap-2 border-b border-line py-4 lg:grid-cols-12 lg:items-center lg:gap-4"
                >
                  <div className="lg:col-span-4">
                    <p className="text-sm font-semibold text-ink">{product.name}</p>
                    <p className="mt-1 font-mono text-xs text-ink-muted" dir="ltr">
                      {product.slug}
                    </p>
                  </div>
                  <p className="text-xs text-ink-soft lg:col-span-2">
                    {product.category?.name ?? "—"}
                  </p>
                  <p className="font-mono text-xs tabular-nums text-ink-soft lg:col-span-1">
                    {formatPrice(product.price, locale)}
                  </p>
                  <div className="lg:col-span-2">
                    <Badge tone={STATUS_TONES[product.status]}>
                      {copy.status[product.status]}
                    </Badge>
                  </div>
                  <p className="font-mono text-xs tabular-nums text-ink-soft lg:col-span-1">
                    {product.variants.length}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 lg:col-span-2 lg:justify-end">
                    <Button size="sm" variant="outline" onClick={() => setEditing(product)}>
                      {common.edit}
                    </Button>
                    <ConfirmButton
                      label={copy.deleteLabel}
                      confirmLabel={copy.deleteConfirm}
                      cancelLabel={common.cancel}
                      pending={deletingId === product.id}
                      onConfirm={() => void handleDelete(product.id)}
                    />
                  </div>
                </li>
              ))}
            </ul>
            <AdminPagination
              page={result?.page ?? 1}
              totalPages={result?.totalPages ?? 1}
              onChange={setPage}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
