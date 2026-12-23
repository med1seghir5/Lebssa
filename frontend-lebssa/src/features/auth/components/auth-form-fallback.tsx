import { Skeleton } from "@/components/ui/skeleton";

/** Fallback Suspense des écrans d'auth qui lisent les paramètres d'URL. */
export function AuthFormFallback() {
  return (
    <div aria-hidden="true">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="mt-6 h-12 w-3/4" />
      <Skeleton className="mt-4 h-3 w-full" />
      <Skeleton className="mt-2 h-3 w-2/3" />
      <div className="mt-10 space-y-8">
        <div>
          <Skeleton className="h-3 w-16" />
          <Skeleton className="mt-3 h-10 w-full" />
        </div>
        <div>
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-10 w-full" />
        </div>
        <Skeleton className="h-14 w-full rounded-xs" />
      </div>
    </div>
  );
}
