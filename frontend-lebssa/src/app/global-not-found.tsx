import type { Metadata } from "next";
import Link from "next/link";
import { Mona_Sans } from "next/font/google";
import "./globals.css";

const monaSans = Mona_Sans({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-mona",
  display: "swap",
});

export const metadata: Metadata = {
  title: "404 — LEBASSTI",
  description: "Cette page n’existe pas — Lebassti, vestiaire urbain.",
};

/**
 * 404 global (hors segment `[locale]`, activé par `experimental.globalNotFound`).
 * Document autonome : styles et polices de marque importés directement, message trilingue.
 */
export default function GlobalNotFound() {
  return (
    <html lang="fr" className={monaSans.variable}>
      <body>
        <main className="grid min-h-svh place-items-center bg-canvas px-6 text-center">
          <div className="flex flex-col items-center">
            <p className="eyebrow text-ink-muted">404 — Lebassti</p>
            <h1 className="display display-hero mt-5 max-w-3xl text-balance text-ink">
              Cette page n’existe pas.
            </h1>
            <p className="lede mt-6 max-w-md text-pretty text-ink-soft">
              The page you are looking for could not be found. · الصفحة التي تبحث عنها غير موجودة.
            </p>
            <Link
              href="/"
              className="mt-9 inline-flex h-12 items-center rounded-xs bg-ink px-6 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-canvas transition-colors duration-300 hover:bg-signal hover:text-white"
            >
              Retour à l’accueil
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
