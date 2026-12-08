"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import ProtectedPage, { Notice, PageHeader, inputClass } from "@/components/v2/ProtectedPage";
import { api, ApiError, formatShortDate, type SearchHit } from "@/lib/api";
import { useRemoteCharacters } from "@/lib/useCharacters";

export default function SearchClient() {
  return <ProtectedPage next="/buscar">{(token) => <Search token={token} />}</ProtectedPage>;
}

function Search({ token }: { token: string }) {
  const characters = useRemoteCharacters();
  const [q, setQ] = useState("");
  const [character, setCharacter] = useState("");
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [favorites, setFavorites] = useState(false);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Búsqueda con espera corta para no consultar en cada tecla.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      // Texto demasiado corto: se limpia la lista sin consultar al backend.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHits([]);
      setTotal(0);
      setHasMore(false);
      return;
    }
    const t = setTimeout(() => {
      setLoading(true);
      setError(null);
      api
        .searchConversations(token, { q: term, character: character || undefined, type: type || undefined, from: from || undefined, to: to || undefined, favorites, page, size: 20 })
        .then((r) => {
          setHits((prev) => (page === 0 ? r.items : [...prev, ...r.items]));
          setTotal(r.total);
          setHasMore(r.hasMore);
        })
        .catch((e) => setError(e instanceof ApiError ? e.message : "No se pudo buscar."))
        .finally(() => setLoading(false));
    }, 350);
    return () => clearTimeout(t);
  }, [token, q, character, type, from, to, favorites, page]);

  function reset<T>(setter: (v: T) => void) {
    return (v: T) => {
      setPage(0);
      setter(v);
    };
  }

  return (
    <section className="px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <PageHeader title="Buscar en mis chats" subtitle="Busca por palabras en todas tus conversaciones." />
        <div className="glass space-y-3 rounded-2xl p-4">
          <input
            autoFocus
            className={inputClass}
            placeholder="Escribe al menos 2 letras…"
            aria-label="Texto a buscar"
            value={q}
            onChange={(e) => reset(setQ)(e.target.value)}
          />
          <div className="grid gap-3 sm:grid-cols-4">
            <select className={inputClass} aria-label="Personaje" value={character} onChange={(e) => reset(setCharacter)(e.target.value)}>
              <option value="">Todos los personajes</option>
              {characters.map((c) => (
                <option key={c.slug} value={c.slug}>{c.name}</option>
              ))}
            </select>
            <select className={inputClass} aria-label="Tipo de mensaje" value={type} onChange={(e) => reset(setType)(e.target.value)}>
              <option value="">Todos los mensajes</option>
              <option value="USER">Mis mensajes</option>
              <option value="AI">Respuestas</option>
              <option value="IMAGE">Imágenes</option>
            </select>
            <input type="date" className={inputClass} aria-label="Desde" value={from} onChange={(e) => reset(setFrom)(e.target.value)} />
            <input type="date" className={inputClass} aria-label="Hasta" value={to} onChange={(e) => reset(setTo)(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" checked={favorites} onChange={(e) => reset(setFavorites)(e.target.checked)} /> Solo favoritos
          </label>
        </div>

        {error && <Notice kind="error">{error}</Notice>}
        {q.trim().length >= 2 && !loading && hits.length === 0 && !error && (
          <div className="glass rounded-2xl p-8 text-center text-sm text-slate-400">Sin resultados para “{q.trim()}”.</div>
        )}
        {total > 0 && <p className="text-xs text-slate-500">{total} resultado{total === 1 ? "" : "s"}</p>}

        <ul className="space-y-3">
          {hits.map((h) => (
            <li key={h.messageId}>
              <Link href={`/chat?personaje=${h.characterSlug}`} className="glass flex gap-3 rounded-2xl p-4 transition-colors hover:border-cyan-400/30">
                <Avatar name={h.characterName} image={h.characterImageUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-medium text-white">{h.characterName}</span>
                    <span className="text-slate-500">{h.sender === "USER" ? "Tú" : "Respuesta"} · {formatShortDate(h.createdAt)}</span>
                    {h.favorite && <span className="text-amber-300">★</span>}
                    {h.regenerated && <span className="text-slate-500">(regenerada)</span>}
                  </div>
                  <p className="mt-1 line-clamp-3 text-sm text-slate-300">
                    <Highlight text={h.snippet} term={q.trim()} />
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>

        {hasMore && (
          <div className="text-center">
            <button onClick={() => setPage(page + 1)} disabled={loading} className="rounded-full border border-white/10 px-5 py-2 text-sm text-slate-300 disabled:opacity-50">
              {loading ? "Cargando…" : "Ver más"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function Highlight({ text, term }: { text: string; term: string }) {
  if (!term) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(term.toLowerCase());
  if (idx < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-cyan-400/25 px-0.5 text-cyan-100">{text.slice(idx, idx + term.length)}</mark>
      {text.slice(idx + term.length)}
    </>
  );
}
