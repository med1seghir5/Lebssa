"use client";

import { useState, type FormEvent } from "react";
import { AdminPageHeader } from "@/components/shared/admin-page-header";
import { AdminPagination } from "@/components/shared/admin-pagination";
import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, PasswordField } from "@/components/ui/field";
import { SelectField, SelectPill } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatePanel } from "@/components/ui/state-panel";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { formatDate } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";
import { apiErrorMessage } from "@/lib/error-message";
import type { User, UserRole } from "@/types/auth";
import { useAdminUsers } from "../hooks/use-admin-users";
import {
  USER_ROLES,
  createAccountSchema,
  createAccountUpdateSchema,
  type AccountFormMessages,
} from "../schemas/users.schema";
import { usersService } from "../services/users.service";

const ROLE_TONES: Record<UserRole, BadgeTone> = {
  CUSTOMER: "neutral",
  ADMIN: "dark",
  DELIVERY_DRIVER: "signal",
};

/** Auth & Roles — comptes, rôles & permissions : liste, création, modification, suppression. */
export function AdminAccountsView() {
  const { dict, locale } = useI18n();
  const copy = dict.admin.accounts;
  const common = dict.admin.common;
  const errors = dict.admin.errors;

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [roleFilter, setRoleFilter] = useState<UserRole | "all">("all");
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<User | "new" | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const resource = useAdminUsers({
    search: debouncedSearch || undefined,
    role: roleFilter === "all" ? undefined : roleFilter,
    page,
  });
  const items = resource.data?.items ?? [];

  const roleOptions = [
    { value: "all", label: copy.allRoles },
    ...USER_ROLES.map((role) => ({ value: role, label: dict.account.profile.roles[role] })),
  ];

  const handleDelete = async (id: string) => {
    setActionError(null);
    setDeletingId(id);
    try {
      await usersService.remove(id);
      resource.reload();
    } catch (error) {
      setActionError(
        apiErrorMessage(
          error,
          {
            LAST_ADMIN: errors.lastAdmin,
            USER_NOT_FOUND: errors.notFound,
            RELATED_RESOURCE_CONFLICT: errors.relatedConflict,
          },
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

  return (
    <div>
      <AdminPageHeader
        eyebrow={dict.admin.eyebrow}
        title={dict.admin.modules.accounts.title}
        description={dict.admin.modules.accounts.description}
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
            <AccountForm
              key={editing === "new" ? "new" : editing.id}
              account={editing === "new" ? null : editing}
              onSaved={handleSaved}
              onCancel={() => setEditing(null)}
            />
          </div>
        </div>
      ) : null}

      <div className="mt-8 flex flex-col gap-4 border-b border-line pb-6 lg:flex-row lg:items-end lg:justify-between">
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
        <SelectPill
          aria-label={copy.role}
          options={roleOptions}
          value={roleFilter}
          onChange={(event) => {
            setRoleFilter(event.target.value as UserRole | "all");
            setPage(1);
          }}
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
              <p className="eyebrow col-span-5 text-ink-muted">{copy.columns.name}</p>
              <p className="eyebrow col-span-3 text-ink-muted">{copy.columns.role}</p>
              <p className="eyebrow col-span-2 text-ink-muted">{copy.columns.created}</p>
              <span className="col-span-2" aria-hidden="true" />
            </div>
            <ul className="border-t border-line lg:border-t-0">
              {items.map((account) => (
                <li
                  key={account.id}
                  className="grid grid-cols-1 gap-2 border-b border-line py-4 lg:grid-cols-12 lg:items-center lg:gap-4"
                >
                  <div className="lg:col-span-5">
                    <p className="text-sm font-semibold text-ink">
                      {`${account.firstName} ${account.lastName}`.trim()}
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">
                      <bdi>{account.email}</bdi>
                    </p>
                  </div>
                  <div className="lg:col-span-3">
                    <Badge tone={ROLE_TONES[account.role]}>
                      {dict.account.profile.roles[account.role]}
                    </Badge>
                  </div>
                  <p className="text-xs tabular-nums text-ink-soft lg:col-span-2">
                    {formatDate(account.createdAt, locale)}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 lg:col-span-2 lg:justify-end">
                    <Button size="sm" variant="outline" onClick={() => setEditing(account)}>
                      {common.edit}
                    </Button>
                    <ConfirmButton
                      label={copy.deleteLabel}
                      confirmLabel={copy.deleteConfirm}
                      cancelLabel={common.cancel}
                      pending={deletingId === account.id}
                      onConfirm={() => void handleDelete(account.id)}
                    />
                  </div>
                </li>
              ))}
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

function AccountForm({
  account,
  onSaved,
  onCancel,
}: {
  account: User | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { dict } = useI18n();
  const copy = dict.admin.accounts;
  const common = dict.admin.common;
  const errors = dict.admin.errors;
  const authErrors = dict.auth.errors;
  const isEdit = account !== null;

  const messages: AccountFormMessages = {
    required: dict.common.required,
    email: authErrors.email,
    nameMax: authErrors.nameMax,
    passwordMin: authErrors.passwordMin,
    passwordMax: authErrors.passwordMax,
    passwordPolicy: authErrors.passwordPolicy,
  };

  const [firstName, setFirstName] = useState(account?.firstName ?? "");
  const [lastName, setLastName] = useState(account?.lastName ?? "");
  const [email, setEmail] = useState(account?.email ?? "");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>(account?.role ?? "CUSTOMER");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const roleOptions = USER_ROLES.map((value) => ({
    value,
    label: dict.account.profile.roles[value],
  }));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    if (isEdit) {
      const parsed = createAccountUpdateSchema(messages).safeParse({
        firstName,
        lastName,
        email,
        role,
      });
      if (!parsed.success) {
        setFieldErrors(firstIssues(parsed.error.issues));
        return;
      }
      setPending(true);
      try {
        await usersService.update(account.id, {
          firstName: parsed.data.firstName,
          lastName: parsed.data.lastName,
          email: parsed.data.email,
        });
        if (parsed.data.role !== account.role) {
          await usersService.updateRole(account.id, parsed.data.role);
        }
        onSaved();
      } catch (error) {
        setFormError(
          apiErrorMessage(
            error,
            {
              EMAIL_ALREADY_REGISTERED: errors.emailTaken,
              LAST_ADMIN: errors.lastAdmin,
              USER_NOT_FOUND: errors.notFound,
              VALIDATION_ERROR: errors.validation,
            },
            errors.generic,
          ),
        );
      } finally {
        setPending(false);
      }
      return;
    }

    const parsed = createAccountSchema(messages).safeParse({
      firstName,
      lastName,
      email,
      password,
      role,
    });
    if (!parsed.success) {
      setFieldErrors(firstIssues(parsed.error.issues));
      return;
    }
    setPending(true);
    try {
      await usersService.create(parsed.data);
      onSaved();
    } catch (error) {
      setFormError(
        apiErrorMessage(
          error,
          {
            EMAIL_ALREADY_REGISTERED: errors.emailTaken,
            LAST_ADMIN: errors.lastAdmin,
            VALIDATION_ERROR: errors.validation,
          },
          errors.generic,
        ),
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      {formError ? <Alert tone="error">{formError}</Alert> : null}

      <div className="grid gap-6 sm:grid-cols-2">
        <Field
          label={copy.firstName}
          value={firstName}
          onChange={(event) => setFirstName(event.target.value)}
          error={fieldErrors.firstName}
          autoComplete="off"
          required
        />
        <Field
          label={copy.lastName}
          value={lastName}
          onChange={(event) => setLastName(event.target.value)}
          error={fieldErrors.lastName}
          autoComplete="off"
          required
        />
        <Field
          label={copy.email}
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldErrors.email}
          autoComplete="off"
          dir="ltr"
          required
        />
        <SelectField
          label={copy.role}
          options={roleOptions}
          value={role}
          onChange={(event) => setRole(event.target.value as UserRole)}
          error={fieldErrors.role}
        />
        {isEdit ? null : (
          <PasswordField
            label={copy.password}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={fieldErrors.password}
            hint={copy.passwordHint}
            autoComplete="new-password"
            required
            containerClassName="sm:col-span-2"
          />
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" size="sm" disabled={pending}>
          {pending ? common.saving : isEdit ? common.save : common.create}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={pending}>
          {common.cancel}
        </Button>
      </div>
    </form>
  );
}

function firstIssues(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>) {
  const fields: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!(key in fields)) {
      fields[key] = issue.message;
    }
  }
  return fields;
}
