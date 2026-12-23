"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { AdminPageHeader } from "@/components/shared/admin-page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { CheckboxField, Field, TextareaField } from "@/components/ui/field";
import { SelectField } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { StatePanel } from "@/components/ui/state-panel";
import { toFieldErrors } from "@/features/auth/schemas/issues";
import { useI18n } from "@/i18n/provider";
import { apiErrorMessage } from "@/lib/error-message";
import type { Category } from "@/types/catalog";
import { useAdminCategories } from "../hooks/use-categories";
import { createAdminCategorySchema } from "../schemas/category.schema";
import { categoriesService } from "../services/categories.service";

/** Catalog — gestion des catégories : liste (masquées incluses), création, édition, suppression. */
export function AdminCategoriesView() {
  const { dict } = useI18n();
  const copy = dict.admin.categories;
  const common = dict.admin.common;
  const errors = dict.admin.errors;
  const resource = useAdminCategories();
  const categories = resource.data ?? [];

  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const errorMessages = {
    CATEGORY_SLUG_TAKEN: errors.slugTaken,
    CATEGORY_CYCLE: errors.categoryCycle,
    PARENT_NOT_FOUND: errors.parentNotFound,
    RELATED_RESOURCE_CONFLICT: errors.relatedConflict,
    VALIDATION_ERROR: errors.validation,
    NOT_FOUND: errors.notFound,
    NETWORK_ERROR: errors.network,
    FORBIDDEN: errors.forbidden,
  };

  const handleDelete = async (id: string) => {
    setActionError(null);
    setDeletingId(id);
    try {
      await categoriesService.remove(id);
      resource.reload();
    } catch (error) {
      setActionError(apiErrorMessage(error, errorMessages, errors.generic));
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaved = () => {
    setEditing(null);
    resource.reload();
  };

  const categoryName = (id: string | null) =>
    id ? (categories.find((category) => category.id === id)?.name ?? null) : null;

  return (
    <div>
      <AdminPageHeader
        eyebrow={dict.admin.eyebrow}
        title={dict.admin.modules.categories.title}
        description={dict.admin.modules.categories.description}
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
            <CategoryForm
              key={editing === "new" ? "new" : editing.id}
              category={editing === "new" ? null : editing}
              categories={categories}
              onSaved={handleSaved}
              onCancel={() => setEditing(null)}
            />
          </div>
        </div>
      ) : null}

      {actionError ? (
        <Alert tone="error" className="mt-6">
          {actionError}
        </Alert>
      ) : null}

      <div className="mt-8">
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

        {resource.status === "success" && categories.length === 0 ? (
          <StatePanel
            framed={false}
            eyebrow={dict.admin.eyebrow}
            title={copy.emptyTitle}
            body={copy.emptyBody}
          />
        ) : null}

        {resource.status === "success" && categories.length > 0 ? (
          <>
            <div className="hidden grid-cols-12 gap-4 border-b border-line pb-3 md:grid">
              <p className="eyebrow col-span-4 text-ink-muted">{copy.columns.name}</p>
              <p className="eyebrow col-span-3 text-ink-muted">{copy.columns.slug}</p>
              <p className="eyebrow col-span-1 text-ink-muted">{copy.columns.position}</p>
              <p className="eyebrow col-span-2 text-ink-muted">{copy.columns.visibility}</p>
              <span className="col-span-2" aria-hidden="true" />
            </div>
            <ul className="border-t border-line md:border-t-0">
              {categories.map((category) => {
                const parentName = categoryName(category.parentId);
                return (
                  <li
                    key={category.id}
                    className="grid grid-cols-1 gap-2 border-b border-line py-4 md:grid-cols-12 md:items-center md:gap-4"
                  >
                    <div className="md:col-span-4">
                      <p className="text-sm font-semibold text-ink">{category.name}</p>
                      {parentName ? (
                        <p className="mt-1 text-xs text-ink-muted">{parentName}</p>
                      ) : null}
                    </div>
                    <p className="font-mono text-xs text-ink-soft md:col-span-3" dir="ltr">
                      {category.slug}
                    </p>
                    <p className="font-mono text-xs tabular-nums text-ink-soft md:col-span-1">
                      {category.position}
                    </p>
                    <div className="md:col-span-2">
                      <Badge tone={category.isVisible ? "success" : "neutral"}>
                        {category.isVisible ? copy.badgeVisible : copy.badgeHidden}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 md:col-span-2 md:justify-end">
                      <Button size="sm" variant="outline" onClick={() => setEditing(category)}>
                        {common.edit}
                      </Button>
                      <ConfirmButton
                        label={copy.deleteLabel}
                        confirmLabel={copy.deleteConfirm}
                        cancelLabel={common.cancel}
                        pending={deletingId === category.id}
                        onConfirm={() => void handleDelete(category.id)}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}
      </div>
    </div>
  );
}

function CategoryForm({
  category,
  categories,
  onSaved,
  onCancel,
}: {
  category: Category | null;
  categories: Category[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { dict } = useI18n();
  const copy = dict.admin.categories;
  const common = dict.admin.common;
  const errors = dict.admin.errors;

  const [values, setValues] = useState({
    name: category?.name ?? "",
    slug: category?.slug ?? "",
    description: category?.description ?? "",
    parentId: category?.parentId ?? "",
    position: String(category?.position ?? 0),
    isVisible: category?.isVisible ?? true,
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleChange =
    (field: keyof typeof values) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const target = event.target;
      const value =
        target instanceof HTMLInputElement && target.type === "checkbox"
          ? target.checked
          : target.value;
      setValues((prev) => ({ ...prev, [field]: value }) as typeof prev);
      if (fieldErrors[field]) {
        setFieldErrors((prev) => {
          const next = { ...prev };
          delete next[field];
          return next;
        });
      }
    };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const schema = createAdminCategorySchema({
      required: dict.common.required,
      invalid: errors.validation,
      tooLong: errors.validation,
    });
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      setFieldErrors(toFieldErrors(parsed.error));
      return;
    }
    setFieldErrors({});
    setSaving(true);
    try {
      const input = {
        name: parsed.data.name,
        ...(parsed.data.slug ? { slug: parsed.data.slug } : {}),
        description: parsed.data.description || null,
        parentId: parsed.data.parentId || null,
        position: Number(parsed.data.position),
        isVisible: parsed.data.isVisible,
      };
      if (category) {
        await categoriesService.update(category.id, input);
      } else {
        await categoriesService.create(input);
      }
      onSaved();
    } catch (error) {
      setFormError(
        apiErrorMessage(
          error,
          {
            CATEGORY_SLUG_TAKEN: errors.slugTaken,
            CATEGORY_CYCLE: errors.categoryCycle,
            PARENT_NOT_FOUND: errors.parentNotFound,
            VALIDATION_ERROR: errors.validation,
          },
          errors.generic,
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  const parentOptions = [
    { value: "", label: copy.noParent },
    ...categories
      .filter((item) => item.id !== category?.id)
      .map((item) => ({ value: item.id, label: item.name })),
  ];

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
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
          label={copy.parent}
          options={parentOptions}
          value={values.parentId}
          onChange={handleChange("parentId")}
        />
        <Field
          label={copy.position}
          type="number"
          min={0}
          value={values.position}
          onChange={handleChange("position")}
          error={fieldErrors.position}
        />
      </div>
      <TextareaField
        label={copy.description}
        value={values.description}
        onChange={handleChange("description")}
        error={fieldErrors.description}
        rows={3}
      />
      <CheckboxField
        label={copy.visible}
        checked={values.isVisible}
        onChange={handleChange("isVisible")}
      />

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
