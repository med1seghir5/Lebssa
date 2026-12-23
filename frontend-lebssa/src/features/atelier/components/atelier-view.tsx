"use client";

import { useState, type ReactNode } from "react";
import { AccentTitle } from "@/components/shared/accent-title";
import { GarmentViewer } from "@/components/three/garment-viewer";
import { SHOWCASE_COLORWAYS, type GarmentModelKey, type ShowcaseColorwayKey } from "@/components/three/model-config";
import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { ArrowEnd } from "@/components/ui/icons";
import { SelectPill } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { StatePanel } from "@/components/ui/state-panel";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";

const SWATCHES: Array<{ name: string; value: string }> = [
  { name: "canvas", value: "#ffffff" },
  { name: "paper", value: "#f3f3f1" },
  { name: "paper-deep", value: "#e7e7e4" },
  { name: "line", value: "#e4e4e1" },
  { name: "line-strong", value: "#c6c6c2" },
  { name: "ink", value: "#0a0a0a" },
  { name: "ink-soft", value: "#4a4a4a" },
  { name: "ink-muted", value: "#6e6e6e" },
  { name: "ink-faint", value: "#a0a0a0" },
  { name: "night", value: "#0a0a0a" },
  { name: "night-soft", value: "#151515" },
  { name: "night-line", value: "#2b2b2b" },
  { name: "on-night", value: "#f6f6f4" },
  { name: "on-night-muted", value: "#a9a9a6" },
  { name: "on-night-faint", value: "#6d6d6a" },
  { name: "signal", value: "#ff3d00" },
  { name: "signal-deep", value: "#c72e00" },
  { name: "success", value: "#1a7f4c" },
  { name: "danger", value: "#c2341d" },
  { name: "warning", value: "#8a5300" },
  { name: "warning-soft", value: "#f7ecd9" },
];

const MODELS: GarmentModelKey[] = ["hoodie", "puffer", "tshirt", "shorts", "cap", "jacket", "sneaker"];
const COLORWAYS: ShowcaseColorwayKey[] = ["indigo", "ecru", "noir"];
const BADGES: Array<{ tone: BadgeTone; label: string }> = [
  { tone: "outline", label: "Outline" },
  { tone: "neutral", label: "Neutral" },
  { tone: "dark", label: "Dark" },
  { tone: "signal", label: "Signal" },
  { tone: "success", label: "Success" },
  { tone: "warning", label: "Warning" },
  { tone: "danger", label: "Danger" },
];

/** Référence interne du système de design : jetons, typographie, composants, états, visionneuse 3D. */
export function AtelierView() {
  const { dict } = useI18n();
  const [model, setModel] = useState<GarmentModelKey>("hoodie");
  const [colorway, setColorway] = useState<ShowcaseColorwayKey>("indigo");
  const sections = dict.atelier.sections;

  return (
    <div className="bg-canvas">
      <div className="shell pt-10 pb-24 lg:pt-14 lg:pb-32">
        <header className="border-b border-line pb-10">
          <p className="eyebrow text-ink-muted">{dict.atelier.eyebrow}</p>
          <h1 className="display display-hero mt-5 text-ink">{dict.atelier.title}</h1>
          <p className="lede mt-6 max-w-xl text-ink-soft">{dict.atelier.subtitle}</p>
        </header>

        <Section id="tokens" index="01" title={sections.tokens}>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
            {SWATCHES.map((swatch) => (
              <li key={swatch.name}>
                <div
                  className="aspect-square border border-line"
                  style={{ backgroundColor: swatch.value }}
                />
                <p className="label-micro mt-2 text-ink">{swatch.name}</p>
                <p className="mt-0.5 text-[10px] tabular-nums text-ink-muted">{swatch.value}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="typography" index="02" title={sections.typography}>
          <dl className="border-t border-line">
            <TypeRow label="display-hero">
              <p className="display display-hero text-ink">
                <AccentTitle text={dict.hero.titleLines.join(" ")} accent={dict.hero.accentWord} />
              </p>
            </TypeRow>
            <TypeRow label="display-xl">
              <p className="display display-xl text-ink">
                <AccentTitle text={dict.showcase.title} accent={dict.showcase.accentWord} />
              </p>
            </TypeRow>
            <TypeRow label="display-md">
              <p className="display display-md text-ink">{dict.manifesto.title}</p>
            </TypeRow>
            <TypeRow label="lede">
              <p className="lede max-w-xl text-ink-soft">{dict.hero.body}</p>
            </TypeRow>
            <TypeRow label="eyebrow">
              <p className="eyebrow text-ink-soft">{dict.products.eyebrow}</p>
            </TypeRow>
            <TypeRow label="mono">
              <p className="font-mono text-[13px] tracking-[0.02em] text-ink-soft">
                {dict.products.eyebrow} — 01 / 2026 — 199,00 DZD
              </p>
            </TypeRow>
            <TypeRow label="body">
              <p className="max-w-xl text-[15px] leading-relaxed text-ink-soft">{dict.manifesto.body[0]}</p>
            </TypeRow>
          </dl>
        </Section>

        <Section id="buttons" index="03" title={sections.buttons}>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" size="sm">
              Primary sm
            </Button>
            <Button variant="primary" size="md">
              Primary md
              <ArrowEnd className="size-4" />
            </Button>
            <Button variant="primary" size="lg">
              Primary lg
            </Button>
            <Button variant="outline" size="md">
              Outline
            </Button>
            <Button variant="ghost" size="md">
              Ghost
            </Button>
            <Button variant="link" size="md">
              Lien texte
            </Button>
            <Button variant="primary" size="md" disabled>
              Disabled
            </Button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xs bg-night p-5">
            <Button variant="inverse" size="md">
              Inverse
            </Button>
            <Button variant="outline-inverse" size="md">
              Outline inverse
            </Button>
            <Button variant="ghost-inverse" size="md">
              Ghost inverse
            </Button>
          </div>
        </Section>

        <Section id="forms" index="04" title={sections.forms}>
          <div className="grid max-w-3xl gap-x-8 gap-y-8 sm:grid-cols-2">
            <Field label="E-mail" type="email" dir="ltr" placeholder={dict.checkout.placeholders.email} />
            <Field
              label={dict.auth.fields.email}
              type="email"
              dir="ltr"
              defaultValue="invalid"
              error={dict.auth.errors.email}
            />
            <Field
              label={dict.auth.fields.password}
              type="password"
              hint={dict.auth.fields.passwordHint}
            />
            <div className="flex items-end gap-3">
              <SelectPill
                aria-label={dict.products.sortLabel}
                defaultValue="newest"
                options={[
                  { value: "newest", label: dict.products.sort.newest },
                  { value: "price-asc", label: dict.products.sort.priceAsc },
                  { value: "price-desc", label: dict.products.sort.priceDesc },
                ]}
              />
            </div>
          </div>
        </Section>

        <Section id="states" index="05" title={sections.states}>
          <div className="flex flex-wrap items-center gap-2">
            {BADGES.map((badge) => (
              <Badge key={badge.tone} tone={badge.tone}>
                {badge.label}
              </Badge>
            ))}
          </div>

          <div className="mt-8 grid gap-3 lg:grid-cols-2">
            <Alert tone="error">{dict.auth.errors.invalidCredentials}</Alert>
            <Alert tone="success">{dict.checkout.success.title}</Alert>
            <Alert tone="info">{dict.checkout.review.note}</Alert>
            <Alert tone="warning">{dict.products.card.outOfStock}</Alert>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="border border-line p-6">
              <p className="eyebrow text-ink-muted">Skeleton</p>
              <div className="mt-4 space-y-3">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-24 w-full" />
              </div>
            </div>
            <div className="flex flex-col items-center justify-center gap-4 border border-line bg-paper p-6">
              <Spinner className="size-6 text-ink" label={dict.common.loading} />
              <p className="eyebrow text-ink-muted">{dict.common.loading}</p>
            </div>
          </div>

          <div className="mt-8">
            <StatePanel
              eyebrow={dict.state.unavailable.title}
              title={dict.products.unavailable.title}
              body={dict.products.unavailable.body}
            />
          </div>
        </Section>

        <Section id="viewer" index="06" title={sections.viewer}>
          <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
            <div>
              <p className="eyebrow text-ink-muted">{dict.atelier.modelLabel}</p>
              <div role="group" aria-label={dict.atelier.modelLabel} className="mt-3 flex flex-wrap gap-2">
                {MODELS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={model === key}
                    onClick={() => setModel(key)}
                    className={cn(
                      "h-10 rounded-xs border px-4 font-mono text-[11px] font-medium uppercase tracking-[0.08em] transition-colors duration-300",
                      model === key
                        ? "border-ink bg-ink text-canvas"
                        : "border-line-strong text-ink-soft hover:border-ink hover:text-ink",
                    )}
                  >
                    {dict.atelier.models[key]}
                  </button>
                ))}
              </div>

              <p className="eyebrow mt-8 text-ink-muted">{dict.showcase.colorwayLabel}</p>
              <div role="group" aria-label={dict.showcase.colorwayLabel} className="mt-3 flex flex-wrap gap-2">
                {COLORWAYS.map((key, index) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={colorway === key}
                    onClick={() => setColorway(key)}
                    className={cn(
                      "inline-flex h-10 items-center gap-2 rounded-xs border px-4 font-mono text-[11px] font-medium uppercase tracking-[0.08em] transition-colors duration-300",
                      colorway === key
                        ? "border-ink bg-ink text-canvas"
                        : "border-line-strong text-ink-soft hover:border-ink hover:text-ink",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-1.5 rounded-full",
                        index === 0 ? "bg-signal" : index === 1 ? "bg-[#c3bcae]" : "bg-[#1b1b1f]",
                      )}
                    />
                    {dict.showcase.colorways[index] ?? key}
                  </button>
                ))}
              </div>

              <p className="mt-8 max-w-sm text-xs leading-relaxed text-ink-muted">
                {dict.atelier.viewerHint}
              </p>
            </div>

            <div className="mx-auto aspect-[4/5] w-full max-w-md overflow-hidden border border-line">
              <GarmentViewer
                model={model}
                palette={SHOWCASE_COLORWAYS[colorway]}
                paletteKey={`${model}-${colorway}`}
                labels={{
                  viewerLabel: `${dict.product.viewerLabel} — ${dict.atelier.models[model]}`,
                  dragToRotate: dict.product.dragToRotate,
                  resetView: dict.product.resetView,
                  autoRotate: dict.product.autoRotate,
                  pauseRotate: dict.product.pauseRotate,
                  loading: dict.showcase.loading,
                  fallbackText: dict.product.viewerUnavailable,
                }}
              />
            </div>
          </div>
        </Section>
      </div>
    </div>
  );
}

function Section({
  id,
  index,
  title,
  children,
}: {
  id: string;
  index: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`atelier-${id}`} className="border-b border-line py-12 last:border-b-0 lg:py-16">
      <div className="flex items-baseline gap-4">
        <span aria-hidden="true" className="font-mono text-sm leading-none text-ink-muted">
          {index}
        </span>
        <h2 id={`atelier-${id}`} className="display display-lg text-ink">
          {title}
        </h2>
      </div>
      <div className="mt-8">{children}</div>
    </section>
  );
}

function TypeRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-3 border-b border-line py-6 lg:grid-cols-12 lg:items-baseline lg:gap-8">
      <dt className="label-micro text-ink-muted lg:col-span-2">{label}</dt>
      <dd className="min-w-0 lg:col-span-10">{children}</dd>
    </div>
  );
}
