"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, ApiError, type AdminPaymentCategory, type AdminPaymentRow } from "@/lib/api";

const CATEGORIES: { id: "" | AdminPaymentCategory; label: string }[] = [
  { id: "", label: "Todos" },
  { id: "PENDING", label: "Pendientes" },
  { id: "CONFIRMED", label: "Confirmados" },
  { id: "CANCELLED", label: "Cancelados" },
  { id: "FAILED", label: "Fallidos" },
  { id: "REFUNDED", label: "Reembolsados" },
];

const dt = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("es-MX", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso)) : "—";

/** HAREMS 2.0 — PayPal y CoinPayments en una sola vista, por estado normalizado (solo lectura). */
export default function AdminPaymentsPage() {
  const { token } = useAuth();
  const [category, setCategory] = useState<"" | AdminPaymentCategory>("");
  const [provider, setProvider] = useState("");
  const [rows, setRows] = useState<AdminPaymentRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    api
      .getAdminPayments(token, { category: category || undefined, provider: provider || undefined, limit: 300 })
      .then((r) => {
        if (!cancelled) {
          setRows(r);
          setError(null);
        }
      })
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.message : "No se pudieron cargar los pagos."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [token, category, provider]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-white">Pagos</h1>
        <p className="text-xs text-slate-500">
          Solo lectura. Un pago se confirma únicamente con la notificación verificada del proveedor, nunca al
          volver de la página de éxito.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c.id || "all"}
            onClick={() => setCategory(c.id)}
            className={`rounded-full border px-3 py-1 text-xs ${category === c.id ? "border-cyan-400/60 bg-cyan-400/15 text-cyan-200" : "border-white/10 text-slate-300"}`}
          >
            {c.label}
          </button>
        ))}
        <select
          value={provider}
          onChange={(e) => setProvider(e.target.value)}
          aria-label="Proveedor"
          className="ml-auto rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-xs text-white"
        >
          <option value="">Ambos proveedores</option>
          <option value="PAYPAL">PayPal</option>
          <option value="COINPAYMENTS">CoinPayments</option>
        </select>
      </div>
      {error && <p className="text-sm text-rose-400">{error}</p>}
      <div className="glass overflow-x-auto rounded-2xl p-4">
        <table className="w-full min-w-[900px] text-xs text-slate-300">
          <thead>
            <tr className="border-b border-white/10 text-left text-slate-400">
              <th className="pb-2 pr-3">Fecha</th>
              <th className="pb-2 pr-3">Proveedor</th>
              <th className="pb-2 pr-3">Producto</th>
              <th className="pb-2 pr-3">Usuario</th>
              <th className="pb-2 pr-3 text-right">Monto</th>
              <th className="pb-2 pr-3">Estado</th>
              <th className="pb-2 pr-3">Beneficios</th>
              <th className="pb-2">Incidencia</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {rows.map((r, i) => (
              <tr key={`${r.provider}-${r.externalId ?? i}`}>
                <td className="py-2 pr-3 text-slate-400">{dt(r.createdAt)}</td>
                <td className="py-2 pr-3">{r.provider}</td>
                <td className="py-2 pr-3">{r.product}</td>
                <td className="py-2 pr-3">{r.userEmail ?? r.userId ?? "—"}</td>
                <td className="py-2 pr-3 text-right font-mono">{r.amount != null ? `$${r.amount} ${r.currency ?? ""}` : "—"}</td>
                <td className="py-2 pr-3">
                  {r.category} <span className="text-slate-500">({r.status})</span>
                </td>
                <td className="py-2 pr-3">
                  {r.benefits ?? "—"} {r.benefitsDelivered ? <span className="text-emerald-400">✓</span> : null}
                </td>
                <td className="py-2 text-amber-300">{r.issue ?? ""}</td>
              </tr>
            ))}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={8} className="py-6 text-center text-slate-400">Sin pagos en esta categoría.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
