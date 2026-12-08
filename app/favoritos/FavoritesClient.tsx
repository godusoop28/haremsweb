"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import RoleplayText from "@/components/RoleplayText";
import ProtectedPage, { Notice, PageHeader, inputClass } from "@/components/v2/ProtectedPage";
import { api, ApiError, formatShortDate, type FavoriteItem } from "@/lib/api";
import { useRemoteCharacters } from "@/lib/useCharacters";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";

const PAGE_SIZE = 20;

export default function FavoritesClient() {
  return <ProtectedPage next="/favoritos">{(token) => <Favorites token={token} />}</ProtectedPage>;
}

function Favorites({ token }: { token: string }) {
  const characters = useRemoteCharacters();
  const [items, setItems] = useState<FavoriteItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [character, setCharacter] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    api
      .getFavorites(token, { character: character || undefined, q: q.trim().length >= 2 ? q.trim() : undefined, sort, page, size: PAGE_SIZE })
      .then((r) => {
        setItems(r.items);
        setTotal(r.total);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "No se pudieron cargar tus favoritos."))
      .finally(() => setLoading(false));
  }, [token, character, q, sort, page]);

  useEffect(() => {
    // Carga inicial y al cambiar filtros: el estado se actualiza al resolver la petición.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);
  useRefreshOnFocus(load);

  async function unfavorite(f: FavoriteItem) {
    try {
      await api.removeFavorite(token, f.messageId);
      setItems((list) => list.filter((x) => x.id !== f.id));
      setTotal((t) => Math.max(0, t - 1));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo quitar de favoritos.");
    }
  }

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <section className="px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <PageHeader title="Favoritos" subtitle="Los mensajes que marcaste con ★ en tus conversaciones." />
        {error && <Notice kind="error">{error}</Notice>}

        <div className="glass grid gap-3 rounded-2xl p-4 sm:grid-cols-3">
          <select className={inputClass} aria-label="Personaje" value={character} onChange={(e) => { setPage(0); setCharacter(e.target.value); }}>
            <option value="">Todos los personajes</option>
            {characters.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
          <input className={inputClass} placeholder="Buscar en favoritos…" aria-label="Buscar en favoritos" value={q} onChange={(e) => { setPage(0); setQ(e.target.value); }} />
          <select className={inputClass} aria-label="Orden" value={sort} onChange={(e) => { setPage(0); setSort(e.target.value as "newest" | "oldest"); }}>
            <option value="newest">Más recientes</option>
            <option value="oldest">Más antiguos</option>
          </select>
        </div>

        {loading ? (
          <p className="text-center text-sm text-slate-400">Cargando…</p>
        ) : items.length === 0 ? (
          <div className="glass rounded-2xl p-8 text-center text-sm text-slate-400">
            Aún no tienes favoritos{q || character ? " con esos filtros" : ""}. Toca ★ en cualquier mensaje del chat para guardarlo aquí.
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map((f) => (
              <li key={f.id} className="glass rounded-2xl p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={f.characterName} image={f.characterImageUrl} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white">{f.characterName}</p>
                    <p className="text-xs text-slate-500">
                      {f.sender === "USER" ? "Tú" : f.characterName} · {formatShortDate(f.messageCreatedAt)}
                    </p>
                  </div>
                  <button onClick={() => unfavorite(f)} className="text-xs text-amber-300 hover:underline" aria-label="Quitar de favoritos">
                    ★ Quitar
                  </button>
                </div>
                <div className="mt-3 text-sm text-slate-200">
                  {f.messageType === "IMAGE" && f.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={f.imageUrl} alt={`Imagen de ${f.characterName}`} className="max-h-64 rounded-xl" />
                  ) : f.sender === "AI" ? (
                    <RoleplayText text={f.content} />
                  ) : (
                    <p className="whitespace-pre-line">{f.content}</p>
                  )}
                </div>
                <Link href={`/chat?personaje=${f.characterSlug}`} className="mt-3 inline-block text-xs text-cyan-300 hover:underline">
                  Ir a la conversación →
                </Link>
              </li>
            ))}
          </ul>
        )}

        {pages > 1 && (
          <div className="flex items-center justify-center gap-3 text-sm text-slate-300">
            <button disabled={page === 0} onClick={() => setPage(page - 1)} className="disabled:opacity-40">← Anterior</button>
            <span>{page + 1} / {pages}</span>
            <button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} className="disabled:opacity-40">Siguiente →</button>
          </div>
        )}
      </div>
    </section>
  );
}
