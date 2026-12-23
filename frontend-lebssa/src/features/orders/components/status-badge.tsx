import { Badge, type BadgeTone } from "@/components/ui/badge";
import type { Dictionary } from "@/i18n/dictionaries/fr";
import type { OrderStatus } from "@/types/orders";

const TONES: Record<OrderStatus, BadgeTone> = {
  CONFIRMED: "dark",
  DISPATCHED: "signal",
  DELIVERED: "success",
  CANCELLED: "danger",
};

/** Statut de commande : étiquette micro, couleur stable par étape de livraison. */
export function OrderStatusBadge({
  status,
  labels,
}: {
  status: OrderStatus;
  labels: Dictionary["orders"]["status"];
}) {
  return <Badge tone={TONES[status]}>{labels[status] ?? status}</Badge>;
}
