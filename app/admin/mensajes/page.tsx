"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, ApiError, type AdminMessageUsageResponse, type PlanType } from "@/lib/api";
import UserChatsModal, { type ChatsModalUser } from "@/components/admin/UserChatsModal";

type Period = "today" | "last7Days" | "last30Days" | "total";

const periods: { key: Period; label: string; column: string }[] = [
  { key: "today", label: "Hoy", column: "Hoy" },
  { key: "last7Days", label: "Semana", column: "7 días" },
  { key: "last30Days", label: "Mes", column: "30 días" },
  { key: "total", label: "Total", column: "Total" },
];

const planLabels: Record<PlanType, string> = {
  FREE: "Gratis",
  TRIAL_3_DAYS: "Prueba",
  PREMIUM: "Premium",
  VIP: "VIP",
};

export default function AdminMessagesPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState<AdminMessageUsageResponse[]>([]);
  const [period, setPeriod] = useState<Period>("last30Days");
  const [emailFilter, setEmailFilter] = useState("");
  const [planFilter, setPlanFilter] = useState<PlanType | "">("");
  const [hideZero, setHideZero] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [chatsUser, setChatsUser] = useState<ChatsModalUser | null>(null);

  const fetchUsage = useCallback(() => {
    if (!token) return;
    api
      .getAdminMessageUsage(token)
      .then((data) => {
        setRows(data);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "No se pudo cargar el consumo."))
      .finally(() => setLoading(false));
  }, [token]);

  useEffect(fetchUsage, [fetchUsage]);

  function load() {
    setLoading(true);
    fetchUsage();
  }

  const filtered = useMemo(() => {
    const q = emailFilter.trim().toLowerCase();
    return rows
      .filter((r) => {
        if (hideZero && r[period] === 0) return false;
        if (planFilter && r.plan !== planFilter) return false;
        if (q && !r.email.toLowerCase().includes(q) && !(r.name ?? "").toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b[period] - a[period] || b.total - a.total);
  }, [rows, period, emailFilter, planFilter, hideZero]);

  const totals = useMemo(
    () =>
      filtered.reduce(
        (acc, r) => ({
          today: acc.today + r.today,
          last7Days: acc.last7Days + r.last7Days,
          last30Days: acc.last30Days + r.last30Days,
          total: acc.total + r.total,
        }),
        { today: 0, last7Days: 0, last30Days: 0, total: 0 },
      ),
    [filtered],
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-4">
        {periods.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => setPeriod(p.key)}
            className={`glass rounded-2xl border p-4 text-left transition-colors ${
              period === p.key ? "border-cyan-400/50" : "border-transparent hover:border-white/10"
            }`}
          >
            <p className="text-xs text-slate-400">{p.label}</p>
            <p className="mt-1 text-2xl font-bold text-white">{totals[p.key].toLocaleString("es-MX")}</p>
            <p className="text-[11px] text-slate-500">mensajes enviados</p>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          placeholder="Filtrar por correo o nombre…"
          value={emailFilter}
          onChange={(e) => setEmailFilter(e.target.value)}
          className="w-full max-w-xs rounded-lg border border-white/10 bg-white/5 p-2 text-sm text-white focus:border-cyan-400/50 focus:outline-none"
        />
        <select
          value={planFilter}
          onChange={(e) => setPlanFilter(e.target.value as PlanType | "")}
          className="rounded-lg border border-white/10 bg-white/5 p-2 text-sm text-white focus:border-cyan-400/50 focus:outline-none"
        >
          <option value="">Todos los planes</option>
          {Object.entries(planLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-xs text-slate-400">
          <input type="checkbox" checked={hideZero} onChange={(e) => setHideZero(e.target.checked)} />
          Ocultar usuarios sin mensajes en el periodo
        </label>
        <button
          type="button"
          onClick={load}
          className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs text-slate-300 hover:border-cyan-400/30 hover:text-cyan-300"
        >
          Actualizar
        </button>
        <span className="text-xs text-slate-500">{filtered.length} usuarios</span>
      </div>

      <p className="text-xs text-slate-500">
        Cuenta los mensajes que envía cada usuario (cada uno genera una respuesta de la IA). &quot;Hoy&quot; es desde
        las 00:00; &quot;7 días&quot; y &quot;30 días&quot; son los últimos 7 y 30 días.
      </p>

      {error && <p className="text-sm text-rose-400">{error}</p>}

      <div className="overflow-x-auto rounded-2xl border border-white/5">
        <table className="w-full min-w-[720px] text-xs text-slate-300">
          <thead>
            <tr className="border-b border-white/10 bg-white/5 text-left text-slate-400">
              <th className="p-3">Usuario</th>
              <th className="p-3">Plan</th>
              {periods.map((p) => (
                <th
                  key={p.key}
                  onClick={() => setPeriod(p.key)}
                  className={`cursor-pointer p-3 text-right ${period === p.key ? "text-cyan-300" : ""}`}
                >
                  {p.column}
                  {period === p.key ? " ↓" : ""}
                </th>
              ))}
              <th className="p-3 text-right">Chats</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filtered.map((r) => (
              <tr key={r.userId}>
                <td className="p-3">
                  <div className="text-white">{r.email}</div>
                  {r.name && <div className="text-slate-500">{r.name}</div>}
                </td>
                <td className="p-3">{r.plan ? planLabels[r.plan] : "—"}</td>
                {periods.map((p) => (
                  <td
                    key={p.key}
                    className={`p-3 text-right font-mono ${period === p.key ? "font-semibold text-white" : ""}`}
                  >
                    {r[p.key].toLocaleString("es-MX")}
                  </td>
                ))}
                <td className="p-3 text-right">
                  <button
                    type="button"
                    disabled={r.total === 0}
                    onClick={() => setChatsUser({ id: r.userId, name: r.name, email: r.email })}
                    className="text-cyan-300 underline underline-offset-2 hover:text-cyan-200 disabled:cursor-not-allowed disabled:text-slate-600 disabled:no-underline"
                  >
                    Ver chats
                  </button>
                </td>
              </tr>
            ))}
            {loading && (
              <tr>
                <td colSpan={7} className="p-6 text-center text-slate-400">
                  Cargando…
                </td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="p-6 text-center text-slate-400">
                  Sin usuarios con mensajes en este periodo.
                </td>
              </tr>
            )}
          </tbody>
          {filtered.length > 0 && (
            <tfoot>
              <tr className="border-t border-white/10 bg-white/5 font-semibold text-white">
                <td className="p-3" colSpan={2}>
                  Total
                </td>
                {periods.map((p) => (
                  <td key={p.key} className="p-3 text-right font-mono">
                    {totals[p.key].toLocaleString("es-MX")}
                  </td>
                ))}
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {chatsUser && <UserChatsModal user={chatsUser} onClose={() => setChatsUser(null)} />}
    </div>
  );
}
