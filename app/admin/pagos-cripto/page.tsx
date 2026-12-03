"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, ApiError, type AdminCoinPaymentsOrder, type CoinPaymentsOrderStatus } from "@/lib/api";

const filters: { label: string; status?: CoinPaymentsOrderStatus; needsReview?: boolean }[] = [
  { label: "Todas" },
  { label: "Pendientes", status: "PENDING" },
  { label: "Confirmando", status: "CONFIRMING" },
  { label: "Completadas", status: "COMPLETED" },
  { label: "Expiradas", status: "EXPIRED" },
  { label: "Pago incompleto", status: "UNDERPAID" },
  { label: "Incidencias", needsReview: true },
];

const dt = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("es-MX", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso)) : "—";

/**
 * Órdenes de CoinPayments (solo lectura). No existe aprobación manual: una orden solo se completa
 * con la confirmación verificable de CoinPayments (webhook o conciliación).
 */
export default function AdminCoinPaymentsPage() {
  const { token } = useAuth();
  const [filter, setFilter] = useState(0);
  const [page, setPage] = useState(0);
  const [orders, setOrders] = useState<AdminCoinPaymentsOrder[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [readiness, setReadiness] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    api.adminGetCoinPaymentsReadiness(token).then(setReadiness).catch(() => {});
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const f = filters[filter];
    api
      .adminGetCoinPaymentsOrders(token, { status: f.status, needsReview: f.needsReview, page })
      .then((res) => {
        setOrders(res.content);
        setTotalPages(res.totalPages);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "No se pudieron cargar las órdenes."));
  }, [token, filter, page]);

  const missing = (readiness?.missing as string[] | undefined) ?? [];

  return (
    <div className="space-y-6">
      <div className="glass rounded-2xl p-5 text-sm">
        <h2 className="font-semibold text-white">Pagos con criptomonedas (CoinPayments)</h2>
        {readiness ? (
          <p className="mt-2 text-slate-400">
            Estado:{" "}
            <span className={readiness.operational ? "text-emerald-300" : "text-amber-300"}>
              {readiness.operational ? "operativa" : readiness.enabled ? "habilitada pero incompleta" : "deshabilitada"}
            </span>
            {" · "}Incidencias: <span className="text-white">{String(readiness.ordersNeedingReview ?? 0)}</span>
            {missing.length > 0 && <span className="block text-xs text-amber-300">Faltan: {missing.join(", ")}</span>}
          </p>
        ) : (
          <p className="mt-2 text-slate-500">Cargando configuración…</p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {filters.map((f, i) => (
          <button
            key={f.label}
            onClick={() => {
              setFilter(i);
              setPage(0);
            }}
            className={`rounded-full px-3 py-1 text-xs ${i === filter ? "bg-cyan-400/20 text-cyan-200" : "bg-white/5 text-slate-400 hover:text-slate-200"}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-red-300">{error}</p>}

      <div className="glass overflow-x-auto rounded-2xl">
        <table className="min-w-full text-left text-xs">
          <thead className="text-slate-400">
            <tr>
              {["Creada", "Usuario", "Producto", "MXN", "Estado", "Pago", "Entregado", "Confirmada", "Incidencia"].map((h) => (
                <th key={h} className="px-3 py-2 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-slate-300">
            {orders.length === 0 && (
              <tr>
                <td colSpan={9} className="px-3 py-6 text-center text-slate-500">Sin órdenes.</td>
              </tr>
            )}
            {orders.map((o) => (
              <tr key={o.orderId} title={`Orden ${o.orderId} · factura ${o.externalInvoiceId ?? "—"}`}>
                <td className="px-3 py-2 whitespace-nowrap">{dt(o.createdAt)}</td>
                <td className="px-3 py-2">{o.userEmail}</td>
                <td className="px-3 py-2">{o.productId}{o.vipDiscountApplied ? " (VIP)" : ""}</td>
                <td className="px-3 py-2">${o.finalAmountMxn}</td>
                <td className="px-3 py-2">{o.status}{o.externalStatus ? ` · ${o.externalStatus}` : ""}</td>
                <td className="px-3 py-2">
                  {o.paymentCurrencySymbol ? `${o.cryptoAmountReceived ?? 0}/${o.cryptoAmountExpected ?? "?"} ${o.paymentCurrencySymbol}` : "—"}
                </td>
                <td className="px-3 py-2">{o.benefitsDelivered ? `Sí · ${dt(o.fulfilledAt)}` : "No"}</td>
                <td className="px-3 py-2 whitespace-nowrap">{dt(o.confirmedAt)}</td>
                <td className="max-w-xs px-3 py-2 text-amber-300">{o.needsReview ? o.failureReason : o.notes ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 text-xs text-slate-400">
          <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="disabled:opacity-40">← Anterior</button>
          <span>{page + 1} / {totalPages}</span>
          <button disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)} className="disabled:opacity-40">Siguiente →</button>
        </div>
      )}
    </div>
  );
}
