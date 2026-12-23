"use client";

import { useState } from "react";
import { AdminPageHeader } from "@/components/shared/admin-page-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field } from "@/components/ui/field";
import { SelectField, SelectPill } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatePanel } from "@/components/ui/state-panel";
import { formatDate, formatDateTime, formatPrice } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";
import { apiErrorMessage } from "@/lib/error-message";
import { localizeColor } from "@/lib/color-label";
import { interpolate } from "@/lib/utils";
import type { OrderDetail, OrderStatus } from "@/types/orders";
import { useDeliveryDrivers, useOrder, useOrders } from "../hooks/use-orders";
import { ordersService } from "../services/orders.service";
import { OrderStatusBadge } from "./status-badge";

const STATUS_VALUES: Array<OrderStatus | "all"> = [
  "all",
  "CONFIRMED",
  "DISPATCHED",
  "DELIVERED",
  "CANCELLED",
];

/** Order Management — liste des commandes, détail, dispatch au livreur, remise et annulation. */
export function AdminOrdersView() {
  const { dict, locale } = useI18n();
  const copy = dict.admin.orders;
  const common = dict.admin.common;

  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const resource = useOrders();
  const orders = resource.data ?? [];
  const filtered =
    statusFilter === "all" ? orders : orders.filter((order) => order.status === statusFilter);

  const statusOptions = STATUS_VALUES.map((value) => ({
    value,
    label: value === "all" ? copy.allStatuses : dict.orders.status[value],
  }));

  return (
    <div>
      <AdminPageHeader
        eyebrow={dict.admin.eyebrow}
        title={dict.admin.modules.orders.title}
        description={dict.admin.modules.orders.description}
      />

      {selectedId !== null ? (
        <div className="mt-8">
          <AdminOrderDetail
            key={selectedId}
            id={selectedId}
            onBack={() => setSelectedId(null)}
            onChanged={resource.reload}
          />
        </div>
      ) : (
        <>
          <div className="mt-8 flex flex-wrap items-center justify-end gap-4 border-b border-line pb-6">
            <SelectPill
              aria-label={copy.columns.status}
              options={statusOptions}
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as OrderStatus | "all")}
            />
          </div>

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

            {resource.status === "success" && filtered.length === 0 ? (
              <StatePanel
                framed={false}
                eyebrow={dict.admin.eyebrow}
                title={copy.emptyTitle}
                body={copy.emptyBody}
              />
            ) : null}

            {resource.status === "success" && filtered.length > 0 ? (
              <>
                <div className="hidden grid-cols-12 gap-4 border-b border-line pb-3 lg:grid">
                  <p className="eyebrow col-span-3 text-ink-muted">{copy.columns.number}</p>
                  <p className="eyebrow col-span-3 text-ink-muted">{copy.columns.date}</p>
                  <p className="eyebrow col-span-3 text-ink-muted">{copy.columns.total}</p>
                  <p className="eyebrow col-span-2 text-ink-muted">{copy.columns.status}</p>
                  <span className="col-span-1" aria-hidden="true" />
                </div>
                <ul className="border-t border-line lg:border-t-0">
                  {filtered.map((order) => (
                    <li
                      key={order.id}
                      className="grid grid-cols-1 gap-2 border-b border-line py-4 lg:grid-cols-12 lg:items-center lg:gap-4"
                    >
                      <p className="font-mono text-xs text-ink lg:col-span-3" dir="ltr">
                        {order.number}
                      </p>
                      <p className="text-xs tabular-nums text-ink-soft lg:col-span-3">
                        {formatDate(order.createdAt, locale)}
                      </p>
                      <p className="font-mono text-xs tabular-nums text-ink-soft lg:col-span-3">
                        {formatPrice(order.total, locale)}
                      </p>
                      <div className="lg:col-span-2">
                        <OrderStatusBadge status={order.status} labels={dict.orders.status} />
                      </div>
                      <div className="lg:col-span-1 lg:text-end">
                        <Button size="sm" variant="outline" onClick={() => setSelectedId(order.id)}>
                          {dict.admin.common.edit}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

function AdminOrderDetail({
  id,
  onBack,
  onChanged,
}: {
  id: string;
  onBack: () => void;
  onChanged: () => void;
}) {
  const { dict, locale } = useI18n();
  const copy = dict.admin.orders;
  const common = dict.admin.common;
  const errors = dict.admin.errors;

  const detail = useOrder(id);
  const canDispatch = detail.data?.status === "CONFIRMED";
  const drivers = useDeliveryDrivers(canDispatch);

  const [driverId, setDriverId] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState<"dispatch" | "deliver" | "cancel" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const errorMessages = {
    INVALID_ORDER_STATUS: errors.invalidOrderStatus,
    INVALID_DELIVERY_DRIVER: errors.invalidDriver,
    ORDER_NOT_FOUND: errors.notFound,
    FORBIDDEN: errors.forbidden,
  };

  const run = async (
    action: "dispatch" | "deliver" | "cancel",
    operation: () => Promise<OrderDetail>,
  ) => {
    setActionError(null);
    setPending(action);
    try {
      await operation();
      detail.reload();
      onChanged();
    } catch (error) {
      setActionError(apiErrorMessage(error, errorMessages, errors.generic));
    } finally {
      setPending(null);
    }
  };

  if (detail.status === "loading" || detail.status === "idle") {
    return (
      <div role="status" aria-label={copy.loadingDetail}>
        <Skeleton className="h-3 w-32" />
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {[0, 1, 2, 3].map((key) => (
              <Skeleton key={key} className="h-12 w-full" />
            ))}
          </div>
          <div className="lg:col-span-4">
            <Skeleton className="h-56 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (detail.status === "error" || !detail.data) {
    return (
      <div>
        <Button size="sm" variant="ghost" onClick={onBack}>
          {copy.backToList}
        </Button>
        <Alert tone="error" className="mt-6">
          {errors.notFound}
        </Alert>
      </div>
    );
  }

  const order = detail.data;
  const driverOptions = [
    { value: "", label: copy.driverSelect },
    ...(drivers.data ?? []).map((driver) => ({
      value: driver.id,
      label: `${driver.firstName} ${driver.lastName}`.trim(),
    })),
  ];

  const addressLines = [
    order.shippingRecipientName,
    order.shippingLine1,
    order.shippingLine2,
    [order.shippingPostalCode, order.shippingCity].filter(Boolean).join(" "),
    order.shippingCountry,
  ].filter((line): line is string => Boolean(line && line.trim().length > 0));

  const cancelAction =
    order.status === "CONFIRMED" || order.status === "DISPATCHED" ? (
      <div className="border-t border-line pt-6">
        <Field
          label={copy.cancelNote}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={500}
        />
        <div className="mt-4">
          <ConfirmButton
            label={copy.cancelAction}
            confirmLabel={common.confirm}
            cancelLabel={common.cancel}
            pending={pending === "cancel"}
            disabled={pending !== null}
            onConfirm={() =>
              void run("cancel", () =>
                ordersService.updateStatus(id, {
                  status: "CANCELLED",
                  ...(note.trim() ? { note: note.trim() } : {}),
                }),
              )
            }
          />
        </div>
      </div>
    ) : null;

  return (
    <div>
      <Button size="sm" variant="ghost" onClick={onBack}>
        {copy.backToList}
      </Button>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <h2 className="display display-md text-ink">
            {interpolate(copy.detailTitle, { number: order.number })}
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            {formatDateTime(order.createdAt, locale)}
          </p>
        </div>
        <OrderStatusBadge status={order.status} labels={dict.orders.status} />
      </div>

      {actionError ? (
        <Alert tone="error" className="mt-6">
          {actionError}
        </Alert>
      ) : null}

      <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-8">
          <div className="hidden grid-cols-12 gap-3 border-b border-line pb-2 sm:grid">
            <p className="eyebrow col-span-6 text-ink-muted">{copy.items}</p>
            <p className="eyebrow col-span-2 text-end text-ink-muted">{copy.quantity}</p>
            <p className="eyebrow col-span-2 text-end text-ink-muted">{dict.orders.unitPrice}</p>
            <p className="eyebrow col-span-2 text-end text-ink-muted">{dict.orders.lineTotal}</p>
          </div>
          <ul className="divide-y divide-line border-b border-line">
            {order.items.map((item) => (
              <li key={item.id} className="grid grid-cols-12 items-baseline gap-x-3 gap-y-1 py-4">
                <div className="col-span-12 sm:col-span-6">
                  <p className="text-sm font-semibold text-ink">{item.productName}</p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {localizeColor(item.variantColor, locale)} · {item.variantSize}
                  </p>
                </div>
                <p className="col-span-4 text-xs tabular-nums text-ink-soft sm:col-span-2 sm:text-end">
                  ×{item.quantity}
                </p>
                <p className="col-span-4 text-end text-xs tabular-nums text-ink-soft sm:col-span-2">
                  {formatPrice(item.unitPrice, locale)}
                </p>
                <p className="col-span-4 text-end text-sm tabular-nums text-ink sm:col-span-2">
                  {formatPrice(item.lineTotal, locale)}
                </p>
              </li>
            ))}
          </ul>
          <dl className="mt-4 flex items-baseline justify-between gap-4">
            <dt className="text-sm text-ink-soft">{dict.orders.total}</dt>
            <dd className="text-xl font-semibold tabular-nums text-ink">
              {formatPrice(order.total, locale)}
            </dd>
          </dl>

          <div className="mt-10 grid gap-8 border-t border-line pt-8 sm:grid-cols-2">
            <div>
              <p className="eyebrow text-ink-muted">{copy.shipping}</p>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                {addressLines.length > 0
                  ? addressLines.map((line, index) => (
                      <span key={`${line}-${index}`} className="block">
                        {line}
                      </span>
                    ))
                  : "—"}
              </p>
            </div>
            <div>
              <p className="eyebrow text-ink-muted">{copy.contact}</p>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                <span className="block">
                  {`${order.contactFirstName} ${order.contactLastName}`.trim()}
                </span>
                <span className="block">
                  <bdi>{order.contactEmail}</bdi>
                </span>
                <span className="block">
                  <bdi>{order.contactPhone}</bdi>
                </span>
              </p>
            </div>
          </div>
        </div>

        <aside className="space-y-6 lg:col-span-4">
          <div className="border border-line bg-paper p-6 sm:p-7">
            <h3 className="eyebrow text-ink-muted">{copy.driver}</h3>
            <p className="mt-3 text-sm text-ink">
              {order.deliveryDriver
                ? `${order.deliveryDriver.firstName} ${order.deliveryDriver.lastName}`.trim()
                : copy.noDriver}
            </p>

            {canDispatch ? (
              <div className="mt-6 border-t border-line pt-6">
                <p className="eyebrow text-ink-muted">{copy.dispatch}</p>
                {(drivers.data ?? []).length === 0 && drivers.status === "success" ? (
                  <p className="mt-3 text-xs leading-relaxed text-ink-muted">{copy.noDrivers}</p>
                ) : (
                  <SelectField
                    label={copy.driverSelect}
                    containerClassName="mt-4"
                    options={driverOptions}
                    value={driverId}
                    onChange={(event) => setDriverId(event.target.value)}
                  />
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={!driverId || pending !== null}
                    onClick={() =>
                      void run("dispatch", () => ordersService.dispatch(id, driverId))
                    }
                  >
                    {pending === "dispatch" ? copy.dispatching : copy.dispatchAction}
                  </Button>
                </div>
              </div>
            ) : null}

            {order.status === "DISPATCHED" ? (
              <div className="mt-6 border-t border-line pt-6">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={pending !== null}
                  onClick={() => void run("deliver", () => ordersService.markDelivered(id))}
                >
                  {copy.markDelivered}
                </Button>
              </div>
            ) : null}

            {cancelAction}
          </div>

          <div className="border border-line bg-paper p-6 sm:p-7">
            <h3 className="eyebrow text-ink-muted">{copy.history}</h3>
            {order.statusHistory.length > 0 ? (
              <ol className="mt-5 space-y-5 border-s border-line ps-5">
                {order.statusHistory.map((entry) => (
                  <li key={entry.id} className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute -start-[1.6rem] top-1 size-2 rounded-full bg-signal ring-4 ring-paper"
                    />
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink">
                      {dict.orders.status[entry.status] ?? entry.status}
                    </p>
                    <p className="mt-1 text-xs tabular-nums text-ink-muted">
                      {formatDateTime(entry.createdAt, locale)}
                    </p>
                    {entry.note ? (
                      <p className="mt-1 text-xs leading-relaxed text-ink-soft">{entry.note}</p>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-xs italic text-ink-muted">{dict.orders.tracking.empty}</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
