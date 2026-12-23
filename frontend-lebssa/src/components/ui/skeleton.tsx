import { cn } from "@/lib/utils";

/** Bloc de chargement (fond clair par défaut, `dark` sur les sections encre). */
export function Skeleton({
  className,
  dark = false,
}: {
  className?: string;
  dark?: boolean;
}) {
  return <div aria-hidden="true" className={cn(dark ? "skeleton-dark" : "skeleton", className)} />;
}
