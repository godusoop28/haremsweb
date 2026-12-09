"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, type PaymentHistoryItem } from "@/lib/api";

const mxn = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
const date = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("es-MX", { dateStyle: "medium" }).format(new Date(iso)) : null;

const statusLabels: Record<string, string> = {
  // CoinPayments
  CREATED: "Creada",
  PENDING: "Pendiente",
  CONFIRMING: "Confirmando",
  PAID: "Confirmado",
  COMPLETED: "Completado",
  EXPIRED: "Expirado",
  UNDERPAID: "Pago incompleto",
  REFUNDED: "Reembolsado",
  PARTIALLY_REFUNDED: "Reembolso parcial",
  FAILED: "Fallido",
  CANCELLED: "Cancelado",
  // PayPal
  ACTIVE: "Activa",
  CANCEL_PENDING: "Cancelación programada",
  SUSPENDED: "Suspendida",
  PAST_DUE: "Pago atrasado",
  APPROVED: "Aprobada",
};

/** Historial unificado (PayPal + CoinPayments) del usuario autenticado — GET /payments/history. */
export default function PaymentHistory({ token }: { token: string }) {
  const [items, setItems] = useState<PaymentHistoryItem[] | null>(null);

  useEffect(() => {
    api.getPaymentHistory(token).then(setItems).catch(() => setItems([]));
  }, [token]);

  return (
    <div className="glass rounded-2xl p-6">
      <h2 className="text-lg font-semibold text-white">Historial de pagos</h2>
      {items === null ? (
        <p className="mt-3 text-sm text-slate-500">Cargando…</p>
      ) : items.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">Todavía no tienes pagos registrados.</p>
      ) : (
        <ul className="mt-4 divide-y divide-white/5">
          {items.map((it, i) => (
            <li key={`${it.method}-${it.reference ?? it.orderId ?? i}-${it.createdAt}`} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-white">{it.productName}</p>
                <p className="text-xs text-slate-500">
                  {date(it.createdAt)} · {it.method === "COINPAYMENTS" ? "Criptomonedas" : "PayPal"}
                  {it.validUntil && <> · vence {date(it.validUntil)}</>}
                </p>
                {it.reference && <p className="truncate font-mono text-[11px] text-slate-600">Ref. {it.reference}</p>}
              </div>
              <div className="text-right">
                <p className="text-slate-200">
                  {mxn(it.amountMxn)}
                  {it.amountEstimated && <span className="text-xs text-slate-500"> (precio de lista)</span>}
                </p>
                {it.method === "COINPAYMENTS" && it.orderId ? (
                  <Link href={`/pagos/cripto?order=${encodeURIComponent(it.orderId)}`} className="text-xs text-cyan-400 hover:underline">
                    {statusLabels[it.status] ?? it.status}
                  </Link>
                ) : (
                  <p className="text-xs text-slate-400">{statusLabels[it.status] ?? it.status}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
