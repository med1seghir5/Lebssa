"use client";

import { useState } from "react";
import { AdminPageHeader } from "@/components/shared/admin-page-header";
import { AdminPagination } from "@/components/shared/admin-pagination";
import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { StatePanel } from "@/components/ui/state-panel";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useI18n } from "@/i18n/provider";
import { apiErrorMessage } from "@/lib/error-message";
import { interpolate } from "@/lib/utils";
import type { InventoryItem } from "@/types/admin";
import { useInventoryList } from "../hooks/use-inventory";
import { inventoryService } from "../services/inventory.service";

const MAX_STOCK = 1_000_000;

function stateOf(item: InventoryItem): { tone: BadgeTone; label: "inStock" | "outOfStock" | "inactive" } {
  if (!item.isActive) return { tone: "neutral", label: "inactive" };
  return item.inStock ? { tone: "success", label: "inStock" } : { tone: "danger", label: "outOfStock" };
}

/** Inventory — quantités par variante, recherche, mise à jour ligne par ligne. */
export function AdminStockView() {
  const { dict } = useI18n();
  const copy = dict.admin.stock;
  const common = dict.admin.common;
  const errors = dict.admin.errors;

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [page, setPage] = useState(1);

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const resource = useInventoryList({
    search: debouncedSearch || undefined,
    page,
  });
  const items = resource.data?.items ?? [];

  const handleSave = async (item: InventoryItem) => {
    const draft = drafts[item.variantId];
    const stock = Number(draft);
    if (!Number.isInteger(stock) || stock < 0 || stock > MAX_STOCK) {
      setActionError(errors.validation);
      return;
    }

    setActionError(null);
    setSavingId(item.variantId);
    try {
      await inventoryService.update(item.productId, [{ variantId: item.variantId, stock }]);
      setDrafts((current) => {
        const next = { ...current };
        delete next[item.variantId];
        return next;
      });
      resource.reload();
    } catch (error) {
      setActionError(
        apiErrorMessage(
          error,
          {
            VARIANT_NOT_FOUND: errors.variantNotFound,
            PRODUCT_NOT_FOUND: errors.notFound,
            VALIDATION_ERROR: errors.validation,
          },
          errors.generic,
        ),
      );
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div>
      <AdminPageHeader
        eyebrow={dict.admin.eyebrow}
        title={dict.admin.modules.stock.title}
        description={dict.admin.modules.stock.description}
      />

      <div className="mt-8 border-b border-line pb-6">
        <Field
          label={common.searchPlaceholder}
          placeholder={copy.searchPlaceholder}
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          containerClassName="w-full lg:max-w-xs"
        />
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
              <p className="eyebrow col-span-3 text-ink-muted">{copy.columns.product}</p>
              <p className="eyebrow col-span-3 text-ink-muted">{copy.columns.variant}</p>
              <p className="eyebrow col-span-2 text-ink-muted">{copy.columns.sku}</p>
              <p className="eyebrow col-span-2 text-ink-muted">{copy.columns.stock}</p>
              <p className="eyebrow col-span-2 text-ink-muted">{copy.columns.state}</p>
            </div>
            <ul className="border-t border-line lg:border-t-0">
              {items.map((item) => {
                const state = stateOf(item);
                const draft = drafts[item.variantId];
                const dirty = draft !== undefined && draft !== String(item.stock);
                return (
                  <li
                    key={item.variantId}
                    className="grid grid-cols-1 gap-3 border-b border-line py-4 lg:grid-cols-12 lg:items-center lg:gap-4"
                  >
                    <div className="lg:col-span-3">
                      <p className="text-sm font-semibold text-ink">{item.productName}</p>
                      <p className="mt-1 font-mono text-xs text-ink-muted" dir="ltr">
                        {item.productSlug}
                      </p>
                    </div>
                    <p className="text-xs text-ink-soft lg:col-span-3">
                      {interpolate(copy.variantLabel, { size: item.size, color: item.color })}
                    </p>
                    <p className="font-mono text-xs text-ink-soft lg:col-span-2" dir="ltr">
                      {item.sku ?? "—"}
                    </p>
                    <div className="flex items-end gap-2 lg:col-span-2">
                      <Field
                        label={copy.columns.stock}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={MAX_STOCK}
                        value={draft ?? String(item.stock)}
                        onChange={(event) =>
                          setDrafts((current) => ({
                            ...current,
                            [item.variantId]: event.target.value,
                          }))
                        }
                        containerClassName="w-24"
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!dirty || savingId !== null}
                        onClick={() => void handleSave(item)}
                      >
                        {savingId === item.variantId ? common.saving : copy.save}
                      </Button>
                    </div>
                    <div className="lg:col-span-2">
                      <Badge tone={state.tone}>{copy[state.label]}</Badge>
                    </div>
                  </li>
                );
              })}
            </ul>
            <AdminPagination
              page={resource.data?.page ?? 1}
              totalPages={resource.data?.totalPages ?? 1}
              onChange={setPage}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
