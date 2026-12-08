"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ProtectedPage, { Chip, Field, Notice, inputClass } from "@/components/v2/ProtectedPage";
import { ToggleRow } from "@/app/mi-personalidad/PersonaClient";
import { api, ApiError, type PersonaOptions, type PersonaRequest, type PersonaResponse } from "@/lib/api";

const STEPS = ["Cómo llamarte", "Tus intereses", "Cómo conversar", "Permisos"];

export default function OnboardingClient() {
  return <ProtectedPage next="/bienvenida">{(token) => <Wizard token={token} />}</ProtectedPage>;
}

function Wizard({ token }: { token: string }) {
  const router = useRouter();
  const [persona, setPersona] = useState<PersonaResponse | null>(null);
  const [options, setOptions] = useState<PersonaOptions | null>(null);
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<PersonaRequest>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.getPersona(token), api.getPersonaOptions(token)])
      .then(([p, o]) => {
        setPersona(p);
        setOptions(o);
        setDraft({
          preferredName: p.preferredName,
          nickname: p.nickname,
          pronouns: p.pronouns,
          interests: p.interests,
          personalityTraits: p.personalityTraits,
          communicationStyles: p.communicationStyles,
          preferredLanguage: p.preferredLanguage,
          avoidTopics: p.avoidTopics,
        });
        // Retoma donde se quedó.
        if (p.onboardingStatus === "IN_PROGRESS" && p.onboardingStep >= 1) setStep(Math.min(4, p.onboardingStep));
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "No se pudo cargar."));
  }, [token]);

  function toggle(key: "interests" | "personalityTraits" | "communicationStyles", id: string, max: number) {
    const list = draft[key] ?? [];
    setDraft({ ...draft, [key]: list.includes(id) ? list.filter((x) => x !== id) : list.length >= max ? list : [...list, id] });
  }

  /** Guarda lo del paso actual (todo opcional) y avanza. */
  async function next() {
    if (!persona) return;
    setBusy(true);
    setError(null);
    try {
      // PUT /me/persona reemplaza el perfil completo: se combina con lo que ya existía.
      const merged: PersonaRequest = { ...personaToRequest(persona), ...draft };
      const saved = await api.updatePersona(token, merged);
      setPersona(saved);
      if (step < 4) {
        await api.updateOnboarding(token, "IN_PROGRESS", step + 1);
        setStep(step + 1);
      } else {
        await api.updateOnboarding(token, "COMPLETED", 4);
        router.push("/dashboard");
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }

  async function skip() {
    setBusy(true);
    try {
      await api.updateOnboarding(token, "SKIPPED", step);
    } catch {
      // Saltar nunca debe bloquear el acceso.
    }
    router.push("/dashboard");
  }

  async function consent(data: { allowCharacterUse?: boolean; memoryEnabled?: boolean }) {
    try {
      setPersona(await api.updatePersonaConsent(token, data));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo actualizar.");
    }
  }

  if (!persona || !options) {
    return (
      <section className="px-4 py-16">
        <div className="mx-auto max-w-xl">{error ? <Notice kind="error">{error}</Notice> : <p className="text-center text-sm text-slate-400">Cargando...</p>}</div>
      </section>
    );
  }

  return (
    <section className="px-4 py-16 sm:px-6">
      <div className="mx-auto max-w-xl">
        <p className="text-xs uppercase tracking-wide text-cyan-300">
          Paso {step} de 4 · {STEPS[step - 1]}
        </p>
        <div className="mt-2 flex gap-1.5" aria-hidden>
          {STEPS.map((_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i < step ? "bg-cyan-400" : "bg-white/10"}`} />
          ))}
        </div>
        <h1 className="mt-6 text-2xl font-bold text-white">
          {step === 1 && "¿Cómo quieres que te llamen?"}
          {step === 2 && "¿Qué te gusta?"}
          {step === 3 && "¿Cómo te gusta conversar?"}
          {step === 4 && "Tú decides qué se usa"}
        </h1>
        <p className="mt-2 text-sm text-slate-400">Todo es opcional. Puedes cambiarlo después en Mi personalidad.</p>

        {error && <div className="mt-4"><Notice kind="error">{error}</Notice></div>}

        <div className="mt-6 glass space-y-5 rounded-2xl p-6">
          {step === 1 && (
            <>
              <Field label="Nombre preferido">
                <input className={inputClass} maxLength={60} value={draft.preferredName ?? ""} onChange={(e) => setDraft({ ...draft, preferredName: e.target.value || null })} />
              </Field>
              <Field label="Apodo">
                <input className={inputClass} maxLength={60} value={draft.nickname ?? ""} onChange={(e) => setDraft({ ...draft, nickname: e.target.value || null })} />
              </Field>
              <Field label="Pronombres" hint="Opcional.">
                <input className={inputClass} maxLength={30} value={draft.pronouns ?? ""} onChange={(e) => setDraft({ ...draft, pronouns: e.target.value || null })} />
              </Field>
            </>
          )}
          {step === 2 && (
            <>
              <Field label="Intereses">
                <div className="flex flex-wrap gap-2">
                  {options.interests.map((o) => (
                    <Chip key={o.id} selected={(draft.interests ?? []).includes(o.id)} onClick={() => toggle("interests", o.id, 25)}>
                      {o.label}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="Rasgos de personalidad">
                <div className="flex flex-wrap gap-2">
                  {options.personalityTraits.map((o) => (
                    <Chip key={o.id} selected={(draft.personalityTraits ?? []).includes(o.id)} onClick={() => toggle("personalityTraits", o.id, 11)}>
                      {o.label}
                    </Chip>
                  ))}
                </div>
              </Field>
            </>
          )}
          {step === 3 && (
            <>
              <Field label="Estilo de conversación">
                <div className="flex flex-wrap gap-2">
                  {options.communicationStyles.map((o) => (
                    <Chip key={o.id} selected={(draft.communicationStyles ?? []).includes(o.id)} onClick={() => toggle("communicationStyles", o.id, 8)}>
                      {o.label}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="Temas que prefieres evitar">
                <textarea className={`${inputClass} min-h-[70px]`} maxLength={300} value={draft.avoidTopics ?? ""} onChange={(e) => setDraft({ ...draft, avoidTopics: e.target.value || null })} />
              </Field>
            </>
          )}
          {step === 4 && (
            <>
              <ToggleRow
                checked={persona.allowCharacterUse}
                onChange={(v) => consent({ allowCharacterUse: v })}
                title="Permitir que los personajes usen mi perfil"
                description="Desactivado por defecto. Si lo activas, los personajes pueden usar tu nombre e intereses para personalizar la conversación."
              />
              <ToggleRow
                checked={persona.memoryEnabled}
                onChange={(v) => consent({ memoryEnabled: v })}
                title="Usar los recuerdos que yo guarde"
                description="Solo se guardan recuerdos cuando tú lo decides. Puedes borrarlos cuando quieras."
              />
            </>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <div className="flex gap-3">
            {step > 1 && (
              <button onClick={() => setStep(step - 1)} disabled={busy} className="rounded-full border border-white/10 px-5 py-2.5 text-sm text-slate-300">
                Atrás
              </button>
            )}
            <button onClick={skip} disabled={busy} className="text-sm text-slate-400 underline underline-offset-2">
              Omitir por ahora
            </button>
          </div>
          <button
            onClick={next}
            disabled={busy}
            className="rounded-full bg-gradient-to-r from-cyan-400 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Guardando…" : step < 4 ? "Continuar" : "Terminar"}
          </button>
        </div>
      </div>
    </section>
  );
}

function personaToRequest(p: PersonaResponse): PersonaRequest {
  return {
    preferredName: p.preferredName,
    nickname: p.nickname,
    avatarPreset: p.avatarPreset,
    avatarUrl: p.avatarUrl,
    bio: p.bio,
    occupation: p.occupation,
    interests: p.interests,
    hobbies: p.hobbies,
    personalityTraits: p.personalityTraits,
    personalityDescription: p.personalityDescription,
    preferredLanguage: p.preferredLanguage,
    pronouns: p.pronouns,
    timeZone: p.timeZone,
    communicationStyles: p.communicationStyles,
    favoriteTopics: p.favoriteTopics,
    avoidTopics: p.avoidTopics,
    additionalInfo: p.additionalInfo,
  };
}
