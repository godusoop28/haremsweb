"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, ApiError, type AdminAuditEntry } from "@/lib/api";

const actionLabels: Record<string, string> = {
  CREDIT_ADJUST_IMAGE: "Ajuste de imágenes adicionales",
  CREDIT_ADJUST_MESSAGE: "Ajuste de mensajes adicionales",
  VIEW_USER_CONVERSATIONS: "Vio conversaciones de un usuario",
  VIEW_CONVERSATION_MESSAGES: "Vio mensajes de una conversación",
};

/** HAREMS 2.0 — registro de acciones administrativas sensibles (solo lectura). */
export default function AdminAuditPage() {
  const { token } = useAuth();
  const [entries, setEntries] = useState<AdminAuditEntry[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [userId, setUserId] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    api
      .getAdminAudit(token, { userId: userId ? Number(userId) : undefined, page })
      .then((r) => {
        if (cancelled) return;
        setEntries(r.content);
        setTotalPages(r.totalPages);
      })
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.message : "No se pudo cargar la auditoría."));
    return () => {
      cancelled = true;
    };
  }, [token, page, userId]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Auditoría</h1>
          <p className="text-xs text-slate-500">Ajustes de saldo y accesos a conversaciones de usuarios.</p>
        </div>
        <input
          type="number"
          placeholder="Filtrar por id de usuario"
          value={userId}
          onChange={(e) => {
            setPage(0);
            setUserId(e.target.value);
          }}
          className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-xs text-white"
        />
      </div>
      {error && <p className="text-sm text-rose-400">{error}</p>}
      <div className="glass overflow-x-auto rounded-2xl p-4">
        <table className="w-full min-w-[700px] text-xs text-slate-300">
          <thead>
            <tr className="border-b border-white/10 text-left text-slate-400">
              <th className="pb-2 pr-3">Fecha</th>
              <th className="pb-2 pr-3">Admin</th>
              <th className="pb-2 pr-3">Acción</th>
              <th className="pb-2 pr-3">Usuario afectado</th>
              <th className="pb-2">Detalle</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {entries.map((e) => (
              <tr key={e.id}>
                <td className="py-2 pr-3 text-slate-400">{new Date(e.createdAt).toLocaleString("es-MX")}</td>
                <td className="py-2 pr-3">{e.adminEmail ?? e.adminUserId}</td>
                <td className="py-2 pr-3">{actionLabels[e.action] ?? e.action}</td>
                <td className="py-2 pr-3">{e.targetUserId ?? "—"}</td>
                <td className="max-w-[320px] truncate py-2" title={e.details ?? ""}>{e.details}</td>
              </tr>
            ))}
            {entries.length === 0 && (
              <tr>
                <td colSpan={5} className="py-6 text-center text-slate-400">Sin registros.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div className="flex justify-center gap-3 text-sm text-slate-300">
          <button disabled={page === 0} onClick={() => setPage(page - 1)} className="disabled:opacity-40">← Anterior</button>
          <span>{page + 1} / {totalPages}</span>
          <button disabled={page + 1 >= totalPages} onClick={() => setPage(page + 1)} className="disabled:opacity-40">Siguiente →</button>
        </div>
      )}
    </div>
  );
}
