import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderDetailView } from "@/features/orders/components/order-detail-view";
import { isLocale } from "@/i18n/config";
import { PageTransition } from "@/components/shared/page-transition";

// Garde d'affichage dans AccountShell : la navigation attend la session avant de rendre la page.
export const instant = false;

export default function AccountOrderDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  return (
    <PageTransition><Suspense fallback={<OrderFallback />}>
      <OrderDetailContent params={params} />
    </Suspense></PageTransition>
  );
}

async function OrderDetailContent({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) {
    notFound();
  }

  return <OrderDetailView key={id} id={id} />;
}

function OrderFallback() {
  return (
    <div aria-hidden="true">
      <Skeleton className="h-3 w-32" />
      <Skeleton className="mt-8 h-8 w-48" />
      <div className="mt-8 space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    </div>
  );
}
