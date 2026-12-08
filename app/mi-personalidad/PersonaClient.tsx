"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import ProtectedPage, { Chip, Field, Notice, PageHeader, inputClass } from "@/components/v2/ProtectedPage";
import {
  api,
  ApiError,
  type PersonaFields,
  type PersonaOptions,
  type PersonaResponse,
  type UiPreferences,
} from "@/lib/api";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";

const LANGUAGE_LABELS: Record<string, string> = {
  es: "Español",
  en: "Inglés",
  pt: "Portugués",
  fr: "Francés",
  it: "Italiano",
  de: "Alemán",
};

const TEXT_FIELDS: { key: keyof PersonaFields; label: string; max: number; multiline?: boolean; hint?: string }[] = [
  { key: "preferredName", label: "Nombre preferido", max: 60, hint: "Cómo quieres que te llamen." },
  { key: "nickname", label: "Apodo", max: 60 },
  { key: "pronouns", label: "Pronombres", max: 30, hint: "Opcional. Ej.: él, ella, elle." },
  { key: "occupation", label: "Ocupación", max: 100 },
  { key: "bio", label: "Sobre ti", max: 500, multiline: true },
  { key: "hobbies", label: "Pasatiempos", max: 300, multiline: true },
  { key: "personalityDescription", label: "Descríbete con tus palabras", max: 400, multiline: true },
  { key: "favoriteTopics", label: "Temas favoritos", max: 300, multiline: true },
  { key: "avoidTopics", label: "Temas que prefieres evitar", max: 300, multiline: true },
  { key: "additionalInfo", label: "Información adicional", max: 500, multiline: true },
];

function toForm(p: PersonaResponse): PersonaFields {
  return {
    preferredName: p.preferredName,
    nickname: p.nickname,
    avatarPreset: p.avatarPreset,
    avatarUrl: p.avatarUrl,
    bio: p.bio,
    occupation: p.occupation,
    interests: p.interests ?? [],
    hobbies: p.hobbies,
    personalityTraits: p.personalityTraits ?? [],
    personalityDescription: p.personalityDescription,
    preferredLanguage: p.preferredLanguage,
    pronouns: p.pronouns,
    timeZone: p.timeZone,
    communicationStyles: p.communicationStyles ?? [],
    favoriteTopics: p.favoriteTopics,
    avoidTopics: p.avoidTopics,
    additionalInfo: p.additionalInfo,
  };
}

export default function PersonaClient() {
  return <ProtectedPage next="/mi-personalidad">{(token) => <PersonaEditor token={token} />}</ProtectedPage>;
}

function PersonaEditor({ token }: { token: string }) {
  const [persona, setPersona] = useState<PersonaResponse | null>(null);
  const [options, setOptions] = useState<PersonaOptions | null>(null);
  const [form, setForm] = useState<PersonaFields | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const load = useCallback(() => {
    api.getPersona(token).then((p) => {
      setPersona(p);
      // No pisa lo que el usuario está escribiendo.
      setForm((current) => (current && dirty ? current : toForm(p)));
    }).catch((e) => setNotice({ kind: "error", text: e instanceof ApiError ? e.message : "No se pudo cargar tu perfil." }));
  }, [token, dirty]);

  useEffect(() => {
    load();
    api.getPersonaOptions(token).then(setOptions).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  useRefreshOnFocus(load);

  function set<K extends keyof PersonaFields>(key: K, value: PersonaFields[K]) {
    setForm((f) => (f ? { ...f, [key]: value } : f));
    setDirty(true);
  }

  function toggle(key: "interests" | "personalityTraits" | "communicationStyles", id: string, max: number) {
    if (!form) return;
    const list = form[key];
    set(key, list.includes(id) ? list.filter((x) => x !== id) : list.length >= max ? list : [...list, id]);
  }

  async function save() {
    if (!form) return;
    setSaving(true);
    setNotice(null);
    try {
      const p = await api.updatePersona(token, form);
      setPersona(p);
      setForm(toForm(p));
      setDirty(false);
      setNotice({ kind: "ok", text: "Tu perfil se guardó." });
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof ApiError ? e.message : "No se pudo guardar." });
    } finally {
      setSaving(false);
    }
  }

  async function clearField(field: keyof PersonaFields) {
    try {
      const p = await api.clearPersonaField(token, field);
      setPersona(p);
      setForm((f) => (f ? { ...f, [field]: toForm(p)[field] } : f));
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof ApiError ? e.message : "No se pudo borrar el campo." });
    }
  }

  async function clearAll() {
    if (!window.confirm("¿Borrar toda la información de tu perfil? Tus conversaciones no se borran.")) return;
    try {
      const p = await api.clearPersona(token);
      setPersona(p);
      setForm(toForm(p));
      setDirty(false);
      setNotice({ kind: "ok", text: "Se borró la información de tu perfil." });
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof ApiError ? e.message : "No se pudo borrar." });
    }
  }

  async function setConsent(data: { allowCharacterUse?: boolean; memoryEnabled?: boolean }) {
    try {
      setPersona(await api.updatePersonaConsent(token, data));
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof ApiError ? e.message : "No se pudo actualizar el permiso." });
    }
  }

  async function setUi(data: Partial<UiPreferences>) {
    try {
      setPersona(await api.updateUiPreferences(token, data));
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof ApiError ? e.message : "No se pudo guardar la preferencia." });
    }
  }

  if (!persona || !form) {
    return (
      <section className="px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl">
          {notice ? <Notice kind={notice.kind}>{notice.text}</Notice> : <p className="text-center text-sm text-slate-400">Cargando...</p>}
        </div>
      </section>
    );
  }

  return (
    <section className="px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-8">
        <PageHeader
          title="Mi personalidad"
          subtitle="Todo es opcional. Puedes editar o borrar cualquier dato cuando quieras. Los personajes solo usan esta información si lo autorizas abajo."
        >
          <span className="rounded-full border border-cyan-400/30 px-3 py-1 text-xs text-cyan-200">
            Perfil completo al {persona.completionPercent}%
          </span>
        </PageHeader>

        {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}

        {/* Consentimiento */}
        <div className="glass rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white">Permisos</h2>
          <ToggleRow
            checked={persona.allowCharacterUse}
            onChange={(v) => setConsent({ allowCharacterUse: v })}
            title="Permitir que los personajes usen mi perfil"
            description="Si lo activas, tus personajes podrán tener en cuenta tu nombre preferido, intereses y gustos para personalizar las conversaciones. Puedes desactivarlo en cualquier momento o por personaje."
          />
          <ToggleRow
            checked={persona.memoryEnabled}
            onChange={(v) => setConsent({ memoryEnabled: v })}
            title="Usar mis recuerdos guardados en los chats"
            description="Los recuerdos solo se guardan cuando tú los creas. Puedes verlos y borrarlos en Mis recuerdos."
          />
          <Link href="/recuerdos" className="inline-block text-xs text-cyan-300 underline underline-offset-2">
            Ir a Mis recuerdos →
          </Link>
        </div>

        {/* Datos */}
        <div className="glass rounded-2xl p-6 space-y-5">
          <h2 className="text-lg font-semibold text-white">Sobre ti</h2>

          {options && (
            <Field label="Avatar">
              <div className="flex flex-wrap gap-2">
                <Chip selected={!form.avatarPreset} onClick={() => set("avatarPreset", null)}>
                  Sin avatar
                </Chip>
                {options.avatarPresets.map((a) => (
                  <Chip key={a.id} selected={form.avatarPreset === a.id} onClick={() => set("avatarPreset", a.id)}>
                    {a.label}
                  </Chip>
                ))}
              </div>
            </Field>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {TEXT_FIELDS.filter((f) => !f.multiline).map((f) => (
              <TextField key={f.key} def={f} value={form[f.key] as string | null} onChange={(v) => set(f.key, v as never)} onClear={() => clearField(f.key)} />
            ))}
            <Field label="Idioma preferido">
              <select
                className={inputClass}
                value={form.preferredLanguage ?? ""}
                onChange={(e) => set("preferredLanguage", e.target.value || null)}
              >
                <option value="">Sin preferencia</option>
                {(options?.languages ?? ["es"]).map((l) => (
                  <option key={l} value={l}>
                    {LANGUAGE_LABELS[l] ?? l}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {options && (
            <>
              <Field label="Intereses" hint="Hasta 25.">
                <div className="flex flex-wrap gap-2">
                  {options.interests.map((o) => (
                    <Chip key={o.id} selected={form.interests.includes(o.id)} onClick={() => toggle("interests", o.id, 25)}>
                      {o.label}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="Rasgos de personalidad">
                <div className="flex flex-wrap gap-2">
                  {options.personalityTraits.map((o) => (
                    <Chip key={o.id} selected={form.personalityTraits.includes(o.id)} onClick={() => toggle("personalityTraits", o.id, 11)}>
                      {o.label}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="Cómo prefieres conversar" hint="Hasta 8.">
                <div className="flex flex-wrap gap-2">
                  {options.communicationStyles.map((o) => (
                    <Chip key={o.id} selected={form.communicationStyles.includes(o.id)} onClick={() => toggle("communicationStyles", o.id, 8)}>
                      {o.label}
                    </Chip>
                  ))}
                </div>
              </Field>
            </>
          )}

          {TEXT_FIELDS.filter((f) => f.multiline).map((f) => (
            <TextField key={f.key} def={f} value={form[f.key] as string | null} onChange={(v) => set(f.key, v as never)} onClear={() => clearField(f.key)} />
          ))}

          <p className="text-xs text-slate-500">
            No escribas datos sensibles (contraseñas, tarjetas, documentos oficiales, información médica o de terceros).
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={save}
              disabled={saving || !dirty}
              className="rounded-full bg-gradient-to-r from-cyan-400 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? "Guardando…" : "Guardar cambios"}
            </button>
            {dirty && <span className="text-xs text-amber-300">Tienes cambios sin guardar.</span>}
            <button onClick={clearAll} className="ml-auto text-xs text-rose-300 underline underline-offset-2">
              Borrar todo mi perfil
            </button>
          </div>
        </div>

        {/* Preferencias visuales */}
        {options && (
          <div className="glass rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white">Preferencias visuales</h2>
            <p className="text-xs text-slate-500">Se guardan en tu cuenta y se aplican también en la app.</p>
            <Field label="Tamaño de texto del chat">
              <div className="flex flex-wrap gap-2">
                {options.textSizes.map((t) => (
                  <Chip key={t} selected={(persona.ui.textSize ?? "md") === t} onClick={() => setUi({ textSize: t })}>
                    {{ sm: "Pequeño", md: "Normal", lg: "Grande", xl: "Muy grande" }[t] ?? t}
                  </Chip>
                ))}
              </div>
            </Field>
            <Field label="Densidad">
              <div className="flex flex-wrap gap-2">
                {options.densities.map((d) => (
                  <Chip key={d} selected={(persona.ui.density ?? "comfortable") === d} onClick={() => setUi({ density: d })}>
                    {{ compact: "Compacta", comfortable: "Cómoda", spacious: "Amplia" }[d] ?? d}
                  </Chip>
                ))}
              </div>
            </Field>
            <ToggleRow
              checked={persona.ui.reduceMotion}
              onChange={(v) => setUi({ reduceMotion: v })}
              title="Reducir animaciones"
              description="Menos movimiento en la interfaz."
            />
          </div>
        )}
      </div>
    </section>
  );
}

function TextField({
  def,
  value,
  onChange,
  onClear,
}: {
  def: (typeof TEXT_FIELDS)[number];
  value: string | null;
  onChange: (v: string | null) => void;
  onClear: () => void;
}) {
  const v = value ?? "";
  return (
    <Field label={def.label} hint={def.hint}>
      <div className="relative">
        {def.multiline ? (
          <textarea
            className={`${inputClass} min-h-[80px]`}
            maxLength={def.max}
            value={v}
            onChange={(e) => onChange(e.target.value || null)}
          />
        ) : (
          <input className={inputClass} maxLength={def.max} value={v} onChange={(e) => onChange(e.target.value || null)} />
        )}
        <div className="mt-1 flex justify-between text-[11px] text-slate-500">
          <span>
            {v.length}/{def.max}
          </span>
          {v && (
            <button type="button" onClick={onClear} className="text-rose-300 hover:underline">
              Borrar este dato
            </button>
          )}
        </div>
      </div>
    </Field>
  );
}

export function ToggleRow({
  checked,
  onChange,
  title,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  title: string;
  description?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-white">{title}</p>
        {description && <p className="mt-1 text-xs text-slate-400">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? "bg-cyan-500" : "bg-white/15"}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${checked ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </div>
  );
}
