"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { Chip, Field, Notice, inputClass } from "@/components/v2/ProtectedPage";
import {
  api,
  ApiError,
  formatShortDate,
  relationshipStatusLabels,
  type CharacterPreferenceRequest,
  type CharacterPreferenceResponse,
  type ConnectionHistory,
  type OptionItem,
  type ResponseLength,
  type ScenarioOption,
} from "@/lib/api";

const LENGTHS: { id: ResponseLength; label: string }[] = [
  { id: "SHORT", label: "Breves" },
  { id: "MEDIUM", label: "Medias" },
  { id: "LONG", label: "Más largas" },
];

const LANGUAGES: Record<string, string> = { es: "Español", en: "Inglés", pt: "Portugués", fr: "Francés", it: "Italiano", de: "Alemán" };

type Tab = "prefs" | "scenario" | "history";

/**
 * HAREMS 2.0 — ajustes de la conversación con un personaje: cómo llamarte, estilo y largo de las
 * respuestas, idioma, temas, si usa tu perfil/recuerdos, escenario activo e historial de conexión.
 * Todo se guarda en el backend (la app móvil ve lo mismo).
 */
export default function CharacterSettingsPanel({
  token,
  slug,
  characterName,
  onClose,
  onChanged,
}: {
  token: string;
  slug: string;
  characterName: string;
  onClose: () => void;
  onChanged: (prefs: CharacterPreferenceResponse) => void;
}) {
  const [tab, setTab] = useState<Tab>("prefs");
  const [prefs, setPrefs] = useState<CharacterPreferenceResponse | null>(null);
  const [form, setForm] = useState<CharacterPreferenceRequest>({});
  const [styles, setStyles] = useState<OptionItem[]>([]);
  const [scenarios, setScenarios] = useState<ScenarioOption[]>([]);
  const [customText, setCustomText] = useState("");
  const [history, setHistory] = useState<ConnectionHistory | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    api
      .getCharacterPreferences(token, slug)
      .then((p) => {
        setPrefs(p);
        setForm(toRequest(p));
        setCustomText(p.scenario?.customText ?? "");
      })
      .catch((e) => setNotice({ kind: "error", text: e instanceof ApiError ? e.message : "No se pudieron cargar los ajustes." }));
    api.getPersonaOptions(token).then((o) => setStyles(o.communicationStyles)).catch(() => {});
    api.getScenarios(token).then(setScenarios).catch(() => {});
  }, [token, slug]);

  useEffect(() => {
    if (tab === "history" && !history) api.getConnectionHistory(token, slug).then(setHistory).catch(() => {});
  }, [tab, history, token, slug]);

  function applied(p: CharacterPreferenceResponse, text: string) {
    setPrefs(p);
    setForm(toRequest(p));
    onChanged(p);
    setNotice({ kind: "ok", text });
  }

  async function save() {
    setBusy(true);
    setNotice(null);
    try {
      applied(await api.saveCharacterPreferences(token, slug, form), "Ajustes guardados.");
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof ApiError ? e.message : "No se pudo guardar." });
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    if (!window.confirm(`¿Volver a los ajustes predeterminados con ${characterName}?`)) return;
    setBusy(true);
    try {
      applied(await api.resetCharacterPreferences(token, slug), "Se restablecieron los ajustes.");
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof ApiError ? e.message : "No se pudo restablecer." });
    } finally {
      setBusy(false);
    }
  }

  async function chooseScenario(s: ScenarioOption) {
    if (s.custom && !customText.trim()) {
      setNotice({ kind: "error", text: "Describe el lugar del escenario personalizado." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      applied(await api.setScenario(token, slug, s.id, s.custom ? customText.trim() : undefined), `Escenario: ${s.name}.`);
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof ApiError ? e.message : "No se pudo cambiar el escenario." });
    } finally {
      setBusy(false);
    }
  }

  async function endScenario() {
    setBusy(true);
    try {
      applied(await api.endScenario(token, slug), "Escenario terminado.");
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof ApiError ? e.message : "No se pudo terminar el escenario." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60" role="dialog" aria-modal="true" aria-label={`Ajustes con ${characterName}`}>
      <div className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-slate-950">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="text-base font-semibold text-white">Ajustes con {characterName}</h2>
          <button onClick={onClose} aria-label="Cerrar" className="rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex gap-1 border-b border-white/10 px-3 py-2 text-sm" role="tablist">
          {(
            [
              ["prefs", "Conversación"],
              ["scenario", "Escenario"],
              ["history", "Conexión"],
            ] as [Tab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`rounded-full px-3 py-1.5 ${tab === id ? "bg-cyan-400/15 text-cyan-200" : "text-slate-400 hover:text-white"}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}
          {!prefs ? (
            <p className="text-sm text-slate-400">Cargando…</p>
          ) : tab === "prefs" ? (
            <>
              <Field label="Cómo quieres que te llame">
                <input className={inputClass} maxLength={60} value={form.addressAs ?? ""} onChange={(e) => setForm({ ...form, addressAs: e.target.value || null })} />
              </Field>
              <Field label="Largo de las respuestas">
                <div className="flex flex-wrap gap-2">
                  <Chip selected={!form.responseLength} onClick={() => setForm({ ...form, responseLength: null })}>Automático</Chip>
                  {LENGTHS.map((l) => (
                    <Chip key={l.id} selected={form.responseLength === l.id} onClick={() => setForm({ ...form, responseLength: l.id })}>
                      {l.label}
                    </Chip>
                  ))}
                </div>
              </Field>
              {styles.length > 0 && (
                <Field label="Estilo de conversación">
                  <div className="flex flex-wrap gap-2">
                    <Chip selected={!form.communicationStyle} onClick={() => setForm({ ...form, communicationStyle: null })}>Mi estilo general</Chip>
                    {styles.map((s) => (
                      <Chip key={s.id} selected={form.communicationStyle === s.id} onClick={() => setForm({ ...form, communicationStyle: s.id })}>
                        {s.label}
                      </Chip>
                    ))}
                  </div>
                </Field>
              )}
              <Field label="Idioma">
                <select className={inputClass} value={form.language ?? ""} onChange={(e) => setForm({ ...form, language: e.target.value || null })}>
                  <option value="">Mi idioma general</option>
                  {Object.entries(LANGUAGES).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </Field>
              <Field label="Temas favoritos con este personaje">
                <textarea className={`${inputClass} min-h-[60px]`} maxLength={300} value={form.favoriteTopics ?? ""} onChange={(e) => setForm({ ...form, favoriteTopics: e.target.value || null })} />
              </Field>
              <Field label="Temas a evitar">
                <textarea className={`${inputClass} min-h-[60px]`} maxLength={300} value={form.avoidTopics ?? ""} onChange={(e) => setForm({ ...form, avoidTopics: e.target.value || null })} />
              </Field>
              <label className="flex items-center gap-2 text-sm text-slate-300">
                <input type="checkbox" checked={form.useGlobalProfile ?? true} onChange={(e) => setForm({ ...form, useGlobalProfile: e.target.checked })} />
                Usar mi perfil general (si lo autoricé en Mi personalidad)
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-300">
                <input type="checkbox" checked={form.useMemories ?? true} onChange={(e) => setForm({ ...form, useMemories: e.target.checked })} />
                Usar mis recuerdos guardados
              </label>
              <div className="flex items-center gap-3">
                <button onClick={save} disabled={busy} className="rounded-full bg-gradient-to-r from-cyan-400 to-blue-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  {busy ? "Guardando…" : "Guardar"}
                </button>
                <button onClick={reset} disabled={busy} className="text-xs text-slate-400 underline underline-offset-2">
                  Restablecer
                </button>
              </div>
              <Link href="/mi-personalidad" className="block text-xs text-cyan-300 hover:underline">
                Editar mi perfil general →
              </Link>
            </>
          ) : tab === "scenario" ? (
            <>
              <p className="text-xs text-slate-400">
                El escenario cambia el lugar donde transcurre la historia. {characterName} sigue siendo la misma.
              </p>
              {prefs.scenario && (
                <div className="rounded-xl border border-cyan-400/30 bg-cyan-400/5 p-3 text-sm">
                  <p className="font-medium text-white">
                    {prefs.scenario.emoji} Activo: {prefs.scenario.name}
                  </p>
                  {prefs.scenario.customText && <p className="mt-1 text-xs text-slate-300">{prefs.scenario.customText}</p>}
                  <button onClick={endScenario} disabled={busy} className="mt-2 text-xs text-rose-300 hover:underline">
                    Terminar escenario
                  </button>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                {scenarios.filter((s) => s.available && !s.custom).map((s) => (
                  <button
                    key={s.id}
                    onClick={() => chooseScenario(s)}
                    disabled={busy}
                    className={`rounded-xl border p-3 text-left text-sm transition-colors disabled:opacity-50 ${
                      prefs.scenario?.id === s.id ? "border-cyan-400/60 bg-cyan-400/10" : "border-white/10 bg-white/5 hover:border-cyan-400/30"
                    }`}
                  >
                    <span className="text-lg" aria-hidden>{s.emoji}</span>
                    <span className="mt-1 block font-medium text-white">{s.name}</span>
                    <span className="block text-[11px] text-slate-400">{s.description}</span>
                  </button>
                ))}
              </div>
              {scenarios.filter((s) => s.custom && s.available).map((s) => (
                <div key={s.id} className="space-y-2 rounded-xl border border-white/10 p-3">
                  <p className="text-sm font-medium text-white">{s.emoji} {s.name}</p>
                  <textarea
                    className={`${inputClass} min-h-[60px]`}
                    maxLength={300}
                    placeholder="Describe el lugar (ej.: una cabaña en la nieve)"
                    value={customText}
                    onChange={(e) => setCustomText(e.target.value)}
                  />
                  <button onClick={() => chooseScenario(s)} disabled={busy} className="rounded-full border border-cyan-400/40 px-4 py-1.5 text-xs text-cyan-200 disabled:opacity-50">
                    Usar este escenario
                  </button>
                </div>
              ))}
            </>
          ) : !history ? (
            <p className="text-sm text-slate-400">Cargando…</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 text-center">
                <Stat label="Nivel" value={`${history.current.connectionLevel}/${history.current.maxLevel}`} />
                <Stat label="Estado" value={relationshipStatusLabels[history.current.relationshipStatus]} />
                <Stat label="Mensajes" value={String(history.messagesExchanged)} />
                <Stat label="Recuerdos" value={String(history.memoriesSaved)} />
              </div>
              {history.conversationStartedAt && (
                <p className="text-xs text-slate-400">Conversación iniciada el {formatShortDate(history.conversationStartedAt)}.</p>
              )}
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Niveles alcanzados</p>
                {history.levels.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-400">Aún no hay cambios de nivel registrados.</p>
                ) : (
                  <ol className="mt-2 space-y-2">
                    {history.levels.map((l) => (
                      <li key={l.level} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-sm">
                        <span className="text-white">Nivel {l.level} · {relationshipStatusLabels[l.status]}</span>
                        <span className="text-xs text-slate-400">{formatShortDate(l.reachedAt)}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/5 p-3">
      <p className="text-[11px] uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 text-sm font-semibold text-white">{value}</p>
    </div>
  );
}

function toRequest(p: CharacterPreferenceResponse): CharacterPreferenceRequest {
  return {
    addressAs: p.addressAs,
    communicationStyle: p.communicationStyle,
    responseLength: p.responseLength,
    language: p.language,
    favoriteTopics: p.favoriteTopics,
    avoidTopics: p.avoidTopics,
    useGlobalProfile: p.useGlobalProfile,
    useMemories: p.useMemories,
    chatBackground: p.chatBackground,
  };
}
