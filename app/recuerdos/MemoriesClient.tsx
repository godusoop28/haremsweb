"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import ProtectedPage, { Field, Notice, PageHeader, inputClass } from "@/components/v2/ProtectedPage";
import {
  api,
  ApiError,
  formatShortDate,
  memoryTypeLabels,
  type MemoryItem,
  type MemoryRequest,
  type MemoryType,
} from "@/lib/api";
import { useRemoteCharacters } from "@/lib/useCharacters";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";

const PAGE_SIZE = 20;

export default function MemoriesClient() {
  return <ProtectedPage next="/recuerdos">{(token) => <Memories token={token} />}</ProtectedPage>;
}

function Memories({ token }: { token: string }) {
  const characters = useRemoteCharacters();
  const [items, setItems] = useState<MemoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState<{ character: string; type: "" | MemoryType; q: string }>({ character: "", type: "", q: "" });
  const [editing, setEditing] = useState<MemoryItem | "new" | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [memoryEnabled, setMemoryEnabled] = useState<boolean | null>(null);

  const loadConsent = useCallback(() => {
    api
      .getPersona(token)
      .then((p) => setMemoryEnabled(p.memoryEnabled))
      .catch(() => setMemoryEnabled(null));
  }, [token]);
  useEffect(() => {
    loadConsent();
  }, [loadConsent]);
  useRefreshOnFocus(loadConsent);

  const load = useCallback(() => {
    setLoading(true);
    api
      .getMemories(token, {
        character: filter.character && filter.character !== "__global" ? filter.character : undefined,
        globalOnly: filter.character === "__global",
        type: filter.type || undefined,
        q: filter.q.trim().length >= 2 ? filter.q.trim() : undefined,
        page,
        size: PAGE_SIZE,
      })
      .then((r) => {
        setItems(r.items);
        setTotal(r.total);
      })
      .catch((e) => setNotice({ kind: "error", text: e instanceof ApiError ? e.message : "No se pudieron cargar tus recuerdos." }))
      .finally(() => setLoading(false));
  }, [token, filter, page]);

  useEffect(() => {
    // Carga inicial y al cambiar filtros: el estado se actualiza al resolver la petición.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);
  useRefreshOnFocus(load);

  async function remove(m: MemoryItem) {
    if (!window.confirm(`¿Borrar el recuerdo "${m.title}"? No se volverá a usar en ningún chat.`)) return;
    try {
      await api.deleteMemory(token, m.id);
      setNotice({ kind: "ok", text: "Recuerdo borrado." });
      load();
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof ApiError ? e.message : "No se pudo borrar." });
    }
  }

  async function bulkDelete(kind: "character" | "global" | "all") {
    const label =
      kind === "all" ? "TODOS tus recuerdos" : kind === "global" ? "tus recuerdos generales" : "los recuerdos de este personaje";
    if (!window.confirm(`¿Borrar ${label}? Esta acción no se puede deshacer.`)) return;
    try {
      const r =
        kind === "all"
          ? await api.deleteAllMemories(token)
          : kind === "global"
            ? await api.deleteGlobalMemories(token)
            : await api.deleteMemoriesForCharacter(token, filter.character);
      setNotice({ kind: "ok", text: `Se borraron ${r.deleted} recuerdos.` });
      setPage(0);
      load();
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof ApiError ? e.message : "No se pudo borrar." });
    }
  }

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const characterSelected = filter.character && filter.character !== "__global";

  return (
    <section className="px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <PageHeader
          title="Mis recuerdos"
          subtitle="Datos y momentos que tú decidiste guardar. Solo se usan en los chats si lo permites; nunca se guardan automáticamente."
        >
          <button
            onClick={() => setEditing("new")}
            className="rounded-full bg-gradient-to-r from-cyan-400 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            + Nuevo recuerdo
          </button>
        </PageHeader>

        {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}
        {memoryEnabled === false && (
          <Notice kind="info">
            El permiso para usar recuerdos está desactivado: se conservan aquí, pero los personajes no los usan.{" "}
            <Link href="/mi-personalidad" className="underline">
              Actívalo en Mi personalidad
            </Link>
            .
          </Notice>
        )}

        <div className="glass grid gap-3 rounded-2xl p-4 sm:grid-cols-3">
          <select
            className={inputClass}
            aria-label="Filtrar por personaje"
            value={filter.character}
            onChange={(e) => {
              setPage(0);
              setFilter({ ...filter, character: e.target.value });
            }}
          >
            <option value="">Todos</option>
            <option value="__global">Generales (todos los personajes)</option>
            {characters.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            className={inputClass}
            aria-label="Filtrar por tipo"
            value={filter.type}
            onChange={(e) => {
              setPage(0);
              setFilter({ ...filter, type: e.target.value as "" | MemoryType });
            }}
          >
            <option value="">Todos los tipos</option>
            {Object.entries(memoryTypeLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <input
            className={inputClass}
            placeholder="Buscar en recuerdos…"
            aria-label="Buscar en recuerdos"
            value={filter.q}
            onChange={(e) => {
              setPage(0);
              setFilter({ ...filter, q: e.target.value });
            }}
          />
        </div>

        {loading ? (
          <p className="text-center text-sm text-slate-400">Cargando…</p>
        ) : items.length === 0 ? (
          <div className="glass rounded-2xl p-8 text-center text-sm text-slate-400">
            No hay recuerdos{filter.q || filter.type || filter.character ? " con esos filtros" : " todavía"}. Puedes crear uno aquí o guardar
            un momento desde el chat.
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map((m) => (
              <li key={m.id} className="glass rounded-2xl p-4">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="rounded-full bg-cyan-400/10 px-2 py-0.5 text-cyan-300">{memoryTypeLabels[m.type]}</span>
                  <span className="text-slate-400">{m.characterName ?? "General"}</span>
                  {!m.usableInChats && <span className="rounded-full bg-white/10 px-2 py-0.5 text-slate-300">No se usa en chats</span>}
                  {m.relevance >= 90 && <span className="rounded-full bg-amber-400/10 px-2 py-0.5 text-amber-300">Fijado</span>}
                  <span className="ml-auto text-slate-500">{formatShortDate(m.updatedAt ?? m.createdAt)}</span>
                </div>
                <p className="mt-2 text-sm font-semibold text-white">{m.title}</p>
                <p className="mt-1 whitespace-pre-line text-sm text-slate-300">{m.content}</p>
                <div className="mt-3 flex gap-4 text-xs">
                  <button onClick={() => setEditing(m)} className="text-cyan-300 hover:underline">
                    Editar
                  </button>
                  <button onClick={() => remove(m)} className="text-rose-300 hover:underline">
                    Borrar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {pages > 1 && (
          <div className="flex items-center justify-center gap-3 text-sm text-slate-300">
            <button disabled={page === 0} onClick={() => setPage(page - 1)} className="disabled:opacity-40">
              ← Anterior
            </button>
            <span>
              {page + 1} / {pages}
            </span>
            <button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} className="disabled:opacity-40">
              Siguiente →
            </button>
          </div>
        )}

        <div className="glass flex flex-wrap gap-4 rounded-2xl p-4 text-xs">
          <span className="text-slate-400">Borrado masivo:</span>
          {characterSelected && (
            <button onClick={() => bulkDelete("character")} className="text-rose-300 hover:underline">
              Borrar recuerdos de este personaje
            </button>
          )}
          <button onClick={() => bulkDelete("global")} className="text-rose-300 hover:underline">
            Borrar recuerdos generales
          </button>
          <button onClick={() => bulkDelete("all")} className="text-rose-300 hover:underline">
            Borrar todos mis recuerdos
          </button>
        </div>
      </div>

      {editing && (
        <MemoryEditor
          token={token}
          memory={editing === "new" ? null : editing}
          defaultCharacter={characterSelected ? filter.character : ""}
          characters={characters.map((c) => ({ slug: c.slug, name: c.name }))}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setNotice({ kind: "ok", text: "Recuerdo guardado." });
            load();
          }}
        />
      )}
    </section>
  );
}

export function MemoryEditor({
  token,
  memory,
  defaultCharacter,
  characters,
  sourceMessageId,
  initialContent,
  onClose,
  onSaved,
}: {
  token: string;
  memory: MemoryItem | null;
  defaultCharacter: string;
  characters: { slug: string; name: string }[];
  sourceMessageId?: number | null;
  initialContent?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<MemoryRequest>({
    characterSlug: memory?.characterSlug ?? (defaultCharacter || null),
    type: memory?.type ?? (sourceMessageId ? "MOMENT" : "FACT"),
    title: memory?.title ?? "",
    content: memory?.content ?? initialContent ?? "",
    usableInChats: memory?.usableInChats ?? true,
    relevance: memory?.relevance ?? 50,
    sourceMessageId: memory?.sourceMessageId ?? sourceMessageId ?? null,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const body = { ...form, title: form.title?.trim() || undefined, characterSlug: form.characterSlug || null };
      if (memory) await api.updateMemory(token, memory.id, body);
      else await api.createMemory(token, body);
      onSaved();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo guardar el recuerdo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Editar recuerdo">
      <div className="glass w-full max-w-lg space-y-4 rounded-2xl bg-slate-950/95 p-6">
        <h2 className="text-lg font-semibold text-white">{memory ? "Editar recuerdo" : "Guardar recuerdo"}</h2>
        {error && <Notice kind="error">{error}</Notice>}
        <Field label="Personaje">
          <select className={inputClass} value={form.characterSlug ?? ""} onChange={(e) => setForm({ ...form, characterSlug: e.target.value || null })}>
            <option value="">General (todos los personajes)</option>
            {characters.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Tipo">
          <select className={inputClass} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as MemoryType })}>
            {Object.entries(memoryTypeLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Título (opcional)">
          <input className={inputClass} maxLength={80} value={form.title ?? ""} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="Recuerdo" hint="No guardes contraseñas, tarjetas ni documentos: el sistema los rechaza.">
          <textarea className={`${inputClass} min-h-[110px]`} maxLength={600} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
        </Field>
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={form.usableInChats ?? true} onChange={(e) => setForm({ ...form, usableInChats: e.target.checked })} />
          Usar este recuerdo en los chats
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={(form.relevance ?? 50) >= 90} onChange={(e) => setForm({ ...form, relevance: e.target.checked ? 95 : 50 })} />
          Fijar (tiene prioridad)
        </label>
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="rounded-full border border-white/10 px-5 py-2 text-sm text-slate-300">
            Cancelar
          </button>
          <button
            onClick={save}
            disabled={busy || !form.content.trim()}
            className="rounded-full bg-gradient-to-r from-cyan-400 to-blue-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </div>
    </div>
  );
}
