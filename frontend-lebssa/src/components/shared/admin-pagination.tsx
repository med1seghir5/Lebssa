"use client";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/provider";
import { interpolate } from "@/lib/utils";

/** Pagination des listes d'administration (précédent / page x sur y / suivant). */
export function AdminPagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  const { dict } = useI18n();
  const copy = dict.admin.common;

  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav
      aria-label={copy.paginationLabel}
      className="mt-6 flex items-center justify-between gap-4 border-t border-line pt-4"
    >
      <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        {copy.previous}
      </Button>
      <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
        {interpolate(copy.page, { page, total: totalPages })}
      </p>
      <Button
        variant="outline"
        size="sm"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        {copy.next}
      </Button>
    </nav>
  );
}
