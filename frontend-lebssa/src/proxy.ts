import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { defaultLocale } from "@/i18n/config";

/**
 * Site monolingue français : tout chemin est servi sous `/${defaultLocale}`.
 * Les anciens préfixes (/en, /ar) et les chemins sans langue redirigent vers la version française.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const segments = pathname.split("/");
  const first = segments[1] ?? "";

  if (first === defaultLocale) {
    return NextResponse.next();
  }

  const rest = first === "en" || first === "ar" ? segments.slice(2).join("/") : segments.slice(1).join("/");
  const url = request.nextUrl.clone();
  url.pathname = `/${defaultLocale}${rest ? `/${rest}` : ""}`;
  url.search = search;

  return NextResponse.redirect(url);
}

export const config = {
  // Exclut l'API éventuelle, les internes Next et tout fichier statique (extension).
  matcher: ["/((?!api|_next/static|_next/image|.*\\.[a-zA-Z0-9]+$).*)"],
};
