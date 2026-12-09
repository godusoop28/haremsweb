"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Crown, ImagePlus, SendHorizontal, Settings2, UserRound, Users } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import Avatar from "@/components/Avatar";
import GeneratedImage, { daysUntilExpiration } from "@/components/GeneratedImage";
import { downloadImage } from "@/lib/downloadImage";
import LiveConnectionMeter from "@/components/LiveConnectionMeter";
import PremiumBadge from "@/components/PremiumBadge";
import RoleplayText from "@/components/RoleplayText";
import AiMessageCard from "@/components/AiMessageCard";
import UpgradeModal from "@/components/UpgradeModal";
import CharacterSettingsPanel from "@/components/v2/CharacterSettingsPanel";
import { MemoryEditor } from "@/app/recuerdos/MemoriesClient";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import {
  characters,
  formatMessageCount,
  FREE_TRIAL_NAMES_TEXT,
  PREMIUM_MESSAGES_PER_PERIOD,
  VIP_IMAGE_CREDIT_DISCOUNT_PERCENT,
  VIP_MESSAGES_PER_PERIOD,
} from "@/lib/data";
import { canAccessType } from "@/lib/access";
import { useRemoteCharacters } from "@/lib/useCharacters";
import {
  AI_UNAVAILABLE,
  api,
  ApiError,
  FREE_CHARACTER_NOT_AVAILABLE,
  FREE_MESSAGE_LIMIT_REACHED,
  MONTHLY_MESSAGE_LIMIT_REACHED,
  relationshipStatusLabels,
  type AdultLevel,
  type FreeMessageStatus,
  type ImageLimitPeriod,
  type RelationshipResponse,
  type ActiveScenario,
  type ChatResponse,
} from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { trackEvent } from "@/lib/analytics";
import { freeTrialLabel, useFreeMessages } from "@/lib/useFreeMessages";

interface ImageUsageState {
  usedThisPeriod: number;
  limitPerPeriod: number;
  period: ImageLimitPeriod;
  extraCredits: number;
}

function imagesRemainingInPeriod(usage: ImageUsageState): number {
  return Math.max(0, usage.limitPerPeriod - usage.usedThisPeriod);
}

function periodWord(period: ImageLimitPeriod): string {
  return period === "DAILY" ? "hoy" : "esta semana";
}

interface Message {
  from: "user" | "ai" | "system" | "levelup";
  /** Id del envío (solo mensajes del usuario aún no confirmados) — permite retirarlo si el backend lo rechaza. */
  clientId?: string;
  text: string;
  imageUrl?: string;
  /** Cuándo deja de servir imageUrl — ver GeneratedImage. */
  expiresAt?: string | null;
  adultLevel?: AdultLevel;
  createdAt?: string;
  // ── HAREMS 2.0 ──
  /** Id real del backend (permite favorito, recuerdo y regenerar). */
  id?: number;
  favorite?: boolean;
  regenerated?: boolean;
}

/** Saldos de mensajes que devuelve el backend tras cada envío (plan y adicionales por separado). */
interface MessageQuota {
  planLimit: number | null;
  planRemaining: number | null;
  messageCredits: number;
  chargedFrom: string | null;
}

interface UpgradeModalState {
  title: string;
  message: string;
  benefits?: string[];
  ctaLabel?: string;
  ctaHref?: string;
}

const levelLabels: Record<AdultLevel, string> = {
  SAFE: "Normal",
  NUDE: "Sin ropa",
};

const SCENE_PRESETS: { label: string; value: string }[] = [
  { label: "Habitación", value: "intimate bedroom with warm lighting" },
  { label: "Hotel", value: "luxury hotel suite with soft warm lighting" },
  { label: "Terraza nocturna", value: "rooftop terrace at night with city lights below" },
  { label: "Playa", value: "beach at golden sunset with soft waves" },
  { label: "Piscina", value: "private poolside with crystal water" },
  { label: "Oficina", value: "private elegant office at night" },
  { label: "Gimnasio", value: "modern gym with mirrored walls" },
];

const POSE_PRESETS: { label: string; value: string }[] = [
  { label: "Retrato", value: "close portrait framing, natural relaxed pose" },
  { label: "De pie", value: "standing confident pose" },
  { label: "Sentada", value: "sitting relaxed pose" },
  { label: "Mirando a cámara", value: "looking directly at camera, engaging gaze" },
  { label: "Espontánea", value: "candid natural spontaneous pose" },
];

const ASPECT_OPTIONS: { label: string; value: "portrait" | "square" | "landscape" }[] = [
  { label: "Retrato", value: "portrait" },
  { label: "Cuadrada", value: "square" },
  { label: "Horizontal", value: "landscape" },
];

const AUTO = "Automática";

/** Id único por envío para que el backend ignore duplicados (doble click / reintento de red). */
function newClientMessageId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Texto discreto del contador de la prueba gratuita dentro del chat. */
function freeTrialText(status: FreeMessageStatus, firstName: string): string {
  if (status.remaining === 1) return `Último mensaje gratuito con ${firstName}`;
  if (status.used === 0) return `Prueba gratis: ${status.limit} mensajes con ${firstName}`;
  return `Te quedan ${status.remaining} mensajes gratis con ${firstName}`;
}
const CUSTOM = "Personalizada";
// Catálogo estático del módulo: calcularlo fuera del componente lo hace estable entre renders.
const visibleCharacters = characters.filter((c) => !c.comingSoon);

export default function ChatClient({ initialId }: { initialId: string }) {
  const { user, token, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const remoteCharacters = useRemoteCharacters();

  const initialCharacter = characters.find((c) => c.id === initialId) ?? characters[0];
  const [selectedId, setSelectedId] = useState(initialCharacter.id);
  const [messagesByChar, setMessagesByChar] = useState<Record<string, Message[]>>({});
  const [conversationIds, setConversationIds] = useState<Record<string, number>>({});
  const [loadedChars, setLoadedChars] = useState<Record<string, boolean>>({});
  const [relationships, setRelationships] = useState<Record<string, RelationshipResponse>>({});
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [generatingImage, setGeneratingImage] = useState(false);
  const [imageUsage, setImageUsage] = useState<ImageUsageState | null>(null);
  // La opción segura debe ser siempre el estado inicial. NUDE solo se envía después de una
  // selección explícita del usuario; abrir el panel nunca puede predisponer una generación adulta.
  const [imageLevel, setImageLevel] = useState<AdultLevel>("SAFE");
  const [lightbox, setLightbox] = useState<{ url: string; expiresAt?: string | null } | null>(null);

  // ── Panel "Crear imagen" — colapsado por defecto, separado visualmente del chat normal ──────
  const [showImagePanel, setShowImagePanel] = useState(false);

  // ── Personalización de la generación ────────────────────────────────────────
  const [showCustomize] = useState(false);
  const [sceneChoice, setSceneChoice] = useState<string>(AUTO);
  const [customSceneText, setCustomSceneText] = useState("");
  const [poseChoice, setPoseChoice] = useState<string>(AUTO);
  const [customPoseText, setCustomPoseText] = useState("");
  const [aspectRatio, setAspectRatio] = useState<"portrait" | "square" | "landscape">("portrait");
  const [customPrompt, setCustomPrompt] = useState("");

  // Prueba gratuita por personaje: el backend es la fuente de verdad (persistida en BD), esto solo la muestra.
  const { statuses: freeStatuses, update: updateFreeStatus } = useFreeMessages();
  // Candado síncrono contra doble Enter/click antes de que isTyping llegue a renderizarse.
  const sendingRef = useRef(false);
  // Gate: true cuando getConversations() ha terminado (con éxito o error).
  // Evita que el historial se cargue antes de tener los IDs reales.
  const [conversationsLoaded, setConversationsLoaded] = useState(false);
  const [upgradeModal, setUpgradeModal] = useState<UpgradeModalState | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  // ── HAREMS 2.0 ──
  const [quota, setQuota] = useState<MessageQuota | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [scenarios, setScenarios] = useState<Record<string, ActiveScenario | null>>({});
  const [memoryDraft, setMemoryDraft] = useState<{ messageId: number; text: string } | null>(null);

  const character = characters.find((c) => c.id === selectedId)!;
  const remote = remoteCharacters.find((c) => c.slug === selectedId);
  const messages = messagesByChar[selectedId] ?? [];
  const relationship = relationships[selectedId];

  // ── Auth guard ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!authLoading && !token) {
      router.replace(`/login?next=/chat?personaje=${initialId}`);
    }
  }, [authLoading, token, router, initialId]);

  // ── Mantener selectedId sincronizado con ?personaje= (atrás/adelante del navegador) ────────
  // selectCharacter ya actualiza la URL al hacer clic; esto cubre el otro sentido — si el usuario
  // usa el botón "atrás", el query param cambia solo pero React nunca se enteraba.
  useEffect(() => {
    const param = searchParams.get("personaje");
    if (param && param !== selectedId && visibleCharacters.some((c) => c.id === param)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedId(param);
    }
  }, [searchParams, selectedId]);

  // ── Load subscription + conversations index ───────────────────────────────────
  const loadBalances = useCallback(() => {
    if (!token) return;
    api
      .getSubscription(token)
      .then((sub) =>
        setImageUsage({
          usedThisPeriod: sub.imagesUsedThisPeriod,
          limitPerPeriod: sub.imagesLimitPerPeriod,
          period: sub.imageLimitPeriod,
          extraCredits: sub.imageCredits,
        })
      )
      .catch(() => {});
    api
      .getCreditBalance(token)
      .then((b) =>
        setQuota((q) => ({
          planLimit: b.planMessagesLimit ?? null,
          planRemaining: b.planMessagesRemaining ?? null,
          messageCredits: b.messageCredits ?? 0,
          chargedFrom: q?.chargedFrom ?? null,
        }))
      )
      .catch(() => {});
  }, [token]);

  // Paridad web/app: si se consumió o compró algo desde la app, se refleja al volver a la pestaña.
  useRefreshOnFocus(loadBalances);

  useEffect(() => {
    if (!token) return;

    loadBalances();

    api
      .getConversations(token)
      .then((conversations) => {
        const ids: Record<string, number> = {};
        conversations.forEach((c) => {
          ids[c.characterSlug] = c.id;
        });
        setConversationIds(ids);
      })
      .catch(() => {})
      .finally(() => {
        setConversationsLoaded(true);
      });
  }, [token, loadBalances]);

  // ── Load conversation history per character ───────────────────────────────────
  useEffect(() => {
    if (!token || !conversationsLoaded || loadedChars[selectedId]) return;

    const conversationId = conversationIds[selectedId];
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoadedChars((prev) => ({ ...prev, [selectedId]: true }));

    if (conversationId === undefined) {
      setMessagesByChar((prev) => ({
        ...prev,
        [selectedId]: [{ from: "ai", text: character.greeting }],
      }));
      return;
    }

    api
      .getConversation(token, conversationId)
      .then((conversation) => {
        const loaded: Message[] = conversation.messages.map((m) => ({
          from: m.sender === "USER" ? "user" : "ai",
          text: m.content,
          imageUrl: m.messageType === "IMAGE" && m.imageUrl ? m.imageUrl : undefined,
          expiresAt: m.expiresAt,
          createdAt: m.createdAt,
          id: m.id,
          favorite: m.favorite ?? false,
          regenerated: m.regenerated ?? false,
        }));
        setMessagesByChar((prev) => ({
          ...prev,
          [selectedId]: loaded.length ? loaded : [{ from: "ai", text: character.greeting }],
        }));
      })
      .catch(() => {
        setMessagesByChar((prev) => ({
          ...prev,
          [selectedId]: [{ from: "ai", text: character.greeting }],
        }));
      });
  }, [token, selectedId, conversationIds, conversationsLoaded, loadedChars, character.greeting]);

  // ── HAREMS 2.0: escenario activo con este personaje ─────────────────────────
  useEffect(() => {
    if (!token || scenarios[selectedId] !== undefined) return;
    api
      .getCharacterPreferences(token, selectedId)
      .then((p) => setScenarios((prev) => ({ ...prev, [selectedId]: p.scenario })))
      .catch(() => setScenarios((prev) => ({ ...prev, [selectedId]: null })));
  }, [token, selectedId, scenarios]);

  // ── Load real connection progress for the selected character ─────────────────
  useEffect(() => {
    if (!token) return;
    api
      .getRelationship(token, selectedId)
      .then((rel) => setRelationships((prev) => ({ ...prev, [selectedId]: rel })))
      .catch(() => {});
  }, [token, selectedId]);

  // ── Auto-scroll ──────────────────────────────────────────────────────────────
  // Se espera al siguiente frame para que el mensaje nuevo (o el historial al cambiar de chica)
  // ya esté pintado y la altura sea la final.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [messages.length, isTyping, selectedId]);

  function appendMessage(charId: string, message: Message) {
    setMessagesByChar((prev) => ({
      ...prev,
      [charId]: [...(prev[charId] ?? []), message],
    }));
  }

  function refreshRelationship(slug: string) {
    if (!token) return;
    api
      .getRelationship(token, slug)
      .then((rel) => setRelationships((prev) => ({ ...prev, [slug]: rel })))
      .catch(() => {});
  }

  function notifyLevelUp(charId: string, charName: string, status: RelationshipResponse["relationshipStatus"]) {
    appendMessage(charId, {
      from: "levelup",
      text: `Tu conexión con ${charName} subió de nivel · ${relationshipStatusLabels[status]}`,
    });
  }

  const freeStatus = freeStatuses[selectedId];
  const freeTrialActive = freeStatus?.freeTrialApplies === true;
  const freeExhausted = freeTrialActive && freeStatus.remaining <= 0;
  // Personaje fuera de la prueba gratuita (solo Luna y Hana) y sin plan que lo cubra: "VIP" para
  // Victoria, "PREMIUM" para el resto. El backend lo bloquea igual (FREE_CHARACTER_NOT_AVAILABLE).
  const requiredPlan = freeStatus?.requiredPlan ?? null;
  const vipLocked = requiredPlan === "VIP";
  const planLocked = requiredPlan !== null;
  const firstName = character.name.split(" ")[0];

  // ── Image generation capability ──────────────────────────────────────────────
  const isPaidUser = user?.plan !== "FREE";
  const characterSupportsImages = remote?.imageGenerationEnabled ?? false;
  const hasImageQuota =
    imageUsage === null || imagesRemainingInPeriod(imageUsage) > 0 || imageUsage.extraCredits > 0;
  const imageEnabled = isPaidUser && characterSupportsImages;

  function applyQuota(response: ChatResponse) {
    if (response.messageCredits === undefined && response.planMessagesLimit === undefined) return;
    setQuota({
      planLimit: response.planMessagesLimit ?? null,
      planRemaining: response.planMessagesRemaining ?? null,
      messageCredits: response.messageCredits ?? 0,
      chargedFrom: response.chargedFrom ?? null,
    });
  }

  async function toggleFavorite(charId: string, message: Message) {
    if (!token || !message.id) return;
    const next = !message.favorite;
    const set = (value: boolean) =>
      setMessagesByChar((prev) => ({
        ...prev,
        [charId]: (prev[charId] ?? []).map((m) => (m.id === message.id ? { ...m, favorite: value } : m)),
      }));
    set(next);
    try {
      if (next) await api.addFavorite(token, message.id);
      else await api.removeFavorite(token, message.id);
    } catch (err) {
      set(!next);
      appendMessage(charId, { from: "system", text: err instanceof ApiError ? err.message : "No se pudo actualizar el favorito." });
    }
  }

  /** Regenera la última respuesta. Avisa ANTES de que consume un mensaje (plan o adicional). */
  async function regenerateLast(charId: string, message: Message) {
    if (!token || !message.id || isTyping || sendingRef.current) return;
    const ok = window.confirm(
      "Regenerar crea una nueva respuesta y consume 1 mensaje de tu plan (o de tus mensajes adicionales si ya agotaste el plan). La respuesta anterior se reemplaza. ¿Continuar?"
    );
    if (!ok) return;
    sendingRef.current = true;
    setIsTyping(true);
    try {
      const response = await api.regenerateReply(token, {
        characterSlug: charId,
        messageId: message.id,
        clientMessageId: newClientMessageId(),
      });
      setMessagesByChar((prev) => ({
        ...prev,
        [charId]: (prev[charId] ?? []).map((m) =>
          m.id === message.id
            ? { from: "ai", text: response.reply, id: response.aiMessageId ?? undefined, regenerated: true, favorite: false }
            : m
        ),
      }));
      applyQuota(response);
      if (response.freeUsage) updateFreeStatus(response.freeUsage);
    } catch (err) {
      if (err instanceof ApiError && err.code === MONTHLY_MESSAGE_LIMIT_REACHED) {
        showMessageLimit(err);
      } else {
        appendMessage(charId, {
          from: "system",
          text: err instanceof ApiError ? err.message : "No se pudo regenerar. No se descontó ningún mensaje.",
        });
      }
    } finally {
      sendingRef.current = false;
      setIsTyping(false);
    }
  }

  /** Pantalla de límite: muestra el saldo adicional real y ofrece paquetes (y VIP si aplica). */
  function showMessageLimit(err: ApiError) {
    const credits = typeof err.data?.messageCredits === "number" ? (err.data.messageCredits as number) : 0;
    setQuota((q) => (q ? { ...q, planRemaining: 0, messageCredits: credits } : q));
    if (user?.plan === "VIP") {
      setUpgradeModal({
        title: "Límite mensual alcanzado",
        message: `${err.message} Mensajes adicionales disponibles: ${credits}.`,
        benefits: ["Paquetes de imágenes + mensajes adicionales", "Pago único, sin renovación automática", "No caducan al renovarse tu plan"],
        ctaLabel: "Comprar mensajes adicionales",
        ctaHref: "/creditos",
      });
    } else {
      setUpgradeModal({
        title: "Límite mensual alcanzado",
        message: `${err.message} Mensajes adicionales disponibles: ${credits}.`,
        benefits: [
          "Compra un paquete de imágenes + mensajes adicionales (pago único)",
          `O sube a VIP: hasta ${formatMessageCount(VIP_MESSAGES_PER_PERIOD)} mensajes mensuales (vs. ${formatMessageCount(PREMIUM_MESSAGES_PER_PERIOD)} en Premium)`,
          `${VIP_IMAGE_CREDIT_DISCOUNT_PERCENT}% de descuento en paquetes con VIP`,
        ],
        ctaLabel: "Ver paquetes",
        ctaHref: "/creditos",
      });
    }
  }

  function removeMessage(charId: string, clientId: string) {
    setMessagesByChar((prev) => ({
      ...prev,
      [charId]: (prev[charId] ?? []).filter((m) => m.clientId !== clientId),
    }));
  }

  // ── Send chat message ────────────────────────────────────────────────────────
  async function sendMessage(override?: string) {
    const trimmed = (override ?? input).trim();
    if (!trimmed || !token || isTyping || freeExhausted || planLocked || sendingRef.current) return;
    sendingRef.current = true;

    const charId = selectedId;
    const clientMessageId = newClientMessageId();
    const trialBefore = freeStatuses[charId];
    if (trialBefore?.freeTrialApplies && trialBefore.used === 0) {
      trackEvent("free_chat_started", { character_id: charId, character_name: character.name });
    }

    appendMessage(charId, { from: "user", text: trimmed, clientId: clientMessageId });
    if (override === undefined) setInput("");
    setIsTyping(true);

    try {
      const response = await api.sendChatMessage(token, {
        characterSlug: charId,
        message: trimmed,
        clientMessageId,
      });
      setMessagesByChar((prev) => ({
        ...prev,
        [charId]: [
          ...(prev[charId] ?? []).map((m) =>
            m.clientId === clientMessageId ? { ...m, clientId: undefined, id: response.userMessageId ?? undefined } : m
          ),
          { from: "ai", text: response.reply, id: response.aiMessageId ?? undefined },
        ],
      }));
      setConversationIds((prev) => ({ ...prev, [charId]: response.conversationId }));
      applyQuota(response);
      if (response.freeUsage) {
        updateFreeStatus(response.freeUsage);
        if (response.freeUsage.freeTrialApplies) {
          trackEvent("free_message_sent", {
            character_id: charId,
            character_name: character.name,
            remaining_free_messages: response.freeUsage.remaining,
          });
          if (response.freeUsage.remaining === 0) {
            trackEvent("free_messages_exhausted", { character_id: charId, character_name: character.name });
          }
        }
      }
      refreshRelationship(charId);
      if (response.connectionLeveledUp) {
        notifyLevelUp(charId, character.name, response.relationshipStatus);
      }
    } catch (err) {
      // El backend no guardó ni cobró nada: se retira el mensaje optimista y se devuelve el texto.
      const restore = () => {
        removeMessage(charId, clientMessageId);
        setInput((current) => current || trimmed);
      };
      if (err instanceof ApiError && err.status === 401) {
        router.replace(`/login?next=/chat?personaje=${charId}`);
        return;
      }
      if (err instanceof ApiError && err.code === FREE_MESSAGE_LIMIT_REACHED) {
        // Prueba agotada con ESTE personaje: el compositor se convierte en el CTA de planes (sin popup).
        restore();
        const status = err.data?.freeUsage as FreeMessageStatus | undefined;
        if (status) updateFreeStatus(status);
        trackEvent("free_messages_exhausted", { character_id: charId, character_name: character.name });
        return;
      }
      if (err instanceof ApiError && err.code === FREE_CHARACTER_NOT_AVAILABLE) {
        // Sin plan y fuera de la prueba: el compositor muestra el CTA de planes (sin popup).
        restore();
        const status = err.data?.freeUsage as FreeMessageStatus | undefined;
        if (status) updateFreeStatus(status);
        return;
      }
      if (err instanceof ApiError && err.code === AI_UNAVAILABLE) {
        restore();
        appendMessage(charId, { from: "system", text: err.message });
        return;
      }
      if (err instanceof ApiError && err.status === 403) {
        restore();
        // PREMIUM/VIP tienen un tope mensual de cuenta: a Premium le ofrecemos subir a VIP, a VIP
        // (tope) ya no hay a qué subir.
        // HAREMS 2.0: el tope solo llega cuando ya no quedan mensajes adicionales.
        if (err.code === MONTHLY_MESSAGE_LIMIT_REACHED) {
          showMessageLimit(err);
        } else {
          setUpgradeModal({ title: "Desbloquea esta conversación", message: err.message });
        }
        return;
      }
      if (err instanceof ApiError && err.status === 429) {
        restore();
        appendMessage(charId, {
          from: "system",
          text: "Vas muy rápido. Espera un momento antes de enviar otro mensaje.",
        });
        return;
      }
      restore();
      const message =
        err instanceof ApiError ? err.message : "No pudimos enviar tu mensaje. Revisa tu conexión e inténtalo de nuevo.";
      appendMessage(charId, { from: "system", text: message });
    } finally {
      sendingRef.current = false;
      setIsTyping(false);
    }
  }

  // ── Resolver escena/pose elegidas en el panel de personalización ─────────────
  function resolveScene(): string | undefined {
    if (sceneChoice === AUTO) return undefined;
    if (sceneChoice === CUSTOM) return customSceneText.trim() || undefined;
    return SCENE_PRESETS.find((s) => s.label === sceneChoice)?.value;
  }

  function resolvePose(): string | undefined {
    if (poseChoice === AUTO) return undefined;
    if (poseChoice === CUSTOM) return customPoseText.trim() || undefined;
    return POSE_PRESETS.find((p) => p.label === poseChoice)?.value;
  }

  // ── Generate image ───────────────────────────────────────────────────────────
  async function generateImage() {
    if (!token || generatingImage) return;

    if (!isPaidUser) {
      setUpgradeModal({
        title: "Imágenes disponibles en Premium",
        message: "Genera fotos de tus personajes favoritas cada semana.",
        benefits: [
          "15 imágenes por semana",
          "Niveles Normal y Sin ropa",
          "Historial de imágenes guardado",
        ],
        ctaLabel: "Desbloquear Premium",
      });
      return;
    }

    if (!characterSupportsImages) {
      appendMessage(selectedId, {
        from: "system",
        text: "Este personaje no tiene generación de imágenes habilitada.",
      });
      return;
    }

    if (imageUsage !== null && !hasImageQuota) {
      setUpgradeModal({
        title: "Sin imágenes disponibles",
        message: `Ya usaste tus imágenes disponibles de ${periodWord(imageUsage.period)}. Compra créditos extra para seguir generando sin esperar la renovación.`,
        benefits: [
          "1 crédito = 1 imagen adicional",
          "No se reinician semanalmente",
          "10 imágenes por $59 MXN o 20 por $99 MXN",
        ],
        ctaLabel: "Comprar créditos extra",
        ctaHref: "/creditos",
      });
      return;
    }

    setGeneratingImage(true);
    const levelUsed = imageLevel;

    try {
      const response = await api.generateImage(token, {
        characterSlug: selectedId,
        aspectRatio,
        adultLevel: levelUsed,
        scene: resolveScene(),
        pose: resolvePose(),
        userPrompt: customPrompt.trim() || undefined,
      });
      const nextUsage: ImageUsageState = {
        usedThisPeriod: response.imagesUsedThisPeriod,
        limitPerPeriod: response.imagesLimitPerPeriod,
        period: response.imageLimitPeriod,
        extraCredits: response.extraCreditsRemaining,
      };
      setImageUsage(nextUsage);
      appendMessage(selectedId, {
        from: "ai",
        text: response.usedExtraCredit ? "Aquí tienes (usó 1 crédito extra)." : "Aquí tienes.",
        imageUrl: response.imageUrl,
        expiresAt: response.expiresAt,
        adultLevel: levelUsed,
      });
      refreshRelationship(selectedId);
      if (response.connectionLeveledUp) {
        notifyLevelUp(selectedId, character.name, response.relationshipStatus);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace(`/login?next=/chat?personaje=${selectedId}`);
        return;
      }
      if (err instanceof ApiError && err.status === 403) {
        const isVipLevel = err.message.toLowerCase().includes("vip");
        setUpgradeModal({
          title: isVipLevel ? "Nivel disponible en VIP" : "Sin imágenes disponibles",
          message: err.message,
          ctaLabel: isVipLevel ? "Ver planes" : "Comprar créditos extra",
          ctaHref: isVipLevel ? "/planes" : "/creditos",
        });
        return;
      }
      if (err instanceof ApiError && err.status === 429) {
        appendMessage(selectedId, {
          from: "system",
          text: "Estás generando imágenes muy rápido. Espera un momento e inténtalo de nuevo.",
        });
        return;
      }
      if (err instanceof ApiError && (err.status === 422 || err.status === 502)) {
        appendMessage(selectedId, {
          from: "system",
          text:
            err.code === "IMAGE_PROVIDER_BLOCKED"
              ? err.message
              : "No pudimos generar la imagen en este momento. Tu cupo fue restaurado — intenta de nuevo.",
        });
        if (token) {
          api
            .getSubscription(token)
            .then((sub) =>
              setImageUsage({
                usedThisPeriod: sub.imagesUsedThisPeriod,
                limitPerPeriod: sub.imagesLimitPerPeriod,
                period: sub.imageLimitPeriod,
                extraCredits: sub.imageCredits,
              })
            )
            .catch(() => {});
        }
        return;
      }
      if (err instanceof ApiError && err.status === 400) {
        appendMessage(selectedId, {
          from: "system",
          text: err.message || "No se puede generar ese tipo de imagen.",
        });
        return;
      }
      appendMessage(selectedId, {
        from: "system",
        text: "No pudimos generar la imagen. Inténtalo de nuevo.",
      });
    } finally {
      setGeneratingImage(false);
    }
  }

  function selectCharacter(id: string) {
    // Sin plan, solo las chicas de la prueba (Luna y Hana) se prueban con sus mensajes gratis (el
    // backend valida y cuenta; si se agotaron, el chat muestra el CTA). El resto pide plan:
    // Victoria el VIP como antes, las demás cualquier plan de pago.
    const remoteC = remoteCharacters.find((r) => r.slug === id);
    const status = freeStatuses[id];
    const needsVip = status ? status.requiredPlan === "VIP" : remoteC?.accessType === "VIP" && user?.plan !== "VIP";
    const characterName = characters.find((ch) => ch.id === id)?.name ?? "Este personaje";
    if (!needsVip && status?.requiredPlan) {
      setUpgradeModal({
        title: `${characterName.split(" ")[0]} está disponible con plan`,
        message: `La prueba gratuita incluye a ${FREE_TRIAL_NAMES_TEXT}. Elige un plan para conversar con ${characterName.split(" ")[0]}.`,
        benefits: ["16 personajes desbloqueados", `Hasta ${formatMessageCount(VIP_MESSAGES_PER_PERIOD)} mensajes mensuales con VIP`, "Fotos de tus personajes"],
        ctaLabel: "Ver planes",
        ctaHref: "/planes",
      });
      return;
    }
    if (needsVip) {
      setUpgradeModal({
        title: `${characterName} es exclusiva VIP`,
        message: "Desbloquea el plan VIP para acceder al personaje más difícil e intenso del catálogo.",
        benefits: [
          `Chat privado con ${characterName}`,
          "30 imágenes por semana",
          "Acceso a todos los personajes Premium",
          `${VIP_IMAGE_CREDIT_DISCOUNT_PERCENT}% de descuento en créditos de imagen`,
        ],
        ctaLabel: "Desbloquear VIP",
      });
      return;
    }
    setSelectedId(id);
    // Bug real reportado: la URL se quedaba en el personaje anterior aunque el chat ya mostrara
    // otro (selectCharacter solo tocaba el estado local). scroll:false porque es solo para que
    // la URL sea compartible/recargable, no una navegación real de página.
    router.replace(`/chat?personaje=${id}`, { scroll: false });
  }

  if (authLoading || !token) {
    return (
      <div className="flex h-[calc(100dvh-65px)] items-center justify-center">
        <p className="text-sm text-slate-400">Cargando...</p>
      </div>
    );
  }

  function imageButtonTitle() {
    if (!isPaidUser) return "Disponible en Premium";
    if (!characterSupportsImages) return "No disponible para este personaje";
    if (imageUsage !== null && !hasImageQuota) {
      return imageUsage.period === "DAILY" ? "Sin imágenes disponibles hoy" : "Sin imágenes disponibles esta semana";
    }
    if (imageUsage !== null && imagesRemainingInPeriod(imageUsage) === 0 && imageUsage.extraCredits > 0) {
      return "Usarás 1 crédito extra para esta imagen.";
    }
    if (generatingImage) return "Generando imagen…";
    return "Generar imagen";
  }

  const imageButtonDisabled = !imageEnabled || generatingImage || (imageUsage !== null && !hasImageQuota);

  return (
    <div className="chat-bg flex h-[calc(100dvh-65px)] flex-col overflow-hidden lg:mx-auto lg:max-w-7xl lg:flex-row">
      {/* Mobile / tablet character selector */}
      <div className="scroll-neon flex shrink-0 gap-2.5 overflow-x-auto border-b border-white/5 bg-black/20 px-3 py-2.5 backdrop-blur-xl lg:hidden">
        {visibleCharacters.map((c) => (
          <button
            key={c.id}
            onClick={() => selectCharacter(c.id)}
            className="flex shrink-0 flex-col items-center gap-1"
          >
            <Avatar
              name={c.name}
              image={c.image}
              size="sm"
              className={`transition-all ${
                selectedId === c.id
                  ? "ring-2 ring-cyan-400 shadow-[0_0_18px_-4px_rgba(34,211,238,0.8)]"
                  : "opacity-60 ring-white/10"
              }`}
            />
            <span
              className={`max-w-[56px] truncate text-[10px] font-medium ${
                selectedId === c.id ? "text-cyan-300" : "text-slate-400"
              }`}
            >
              {c.name.split(" ")[0]}
            </span>
          </button>
        ))}
      </div>

      {/* Desktop sidebar */}
      <aside className="scroll-neon hidden w-72 shrink-0 flex-col overflow-y-auto border-r border-white/5 bg-black/20 backdrop-blur-xl lg:flex">
        <div className="border-b border-white/5 px-5 py-4">
          <h2 className="text-sm font-semibold text-white">Conversaciones</h2>
        </div>
        <div className="flex-1 space-y-1 p-2">
          {visibleCharacters.map((c) => {
            const remoteC = remoteCharacters.find((r) => r.slug === c.id);
            const locked = remoteC ? !canAccessType(user?.plan, remoteC.accessType) : c.isPremium;
            const trialLabel = freeTrialLabel(freeStatuses[c.id]);
            return (
              <button
                key={c.id}
                onClick={() => selectCharacter(c.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all ${
                  selectedId === c.id
                    ? "glass-strong border border-cyan-400/30 shadow-[0_0_25px_-12px_rgba(34,211,238,0.6)]"
                    : "border border-transparent hover:border-white/10 hover:bg-white/5"
                }`}
              >
                <Avatar name={c.name} image={c.image} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-white">{c.name}</span>
                    <PremiumBadge
                      access={c.isPremium ? "Premium" : "Gratis"}
                      isPremium={locked}
                      className="shrink-0 px-2 py-0.5 text-[10px]"
                    />
                  </div>
                  <p className="truncate text-xs text-slate-400">{c.archetype}</p>
                  {trialLabel && (
                    <p
                      className={`truncate text-[10px] font-medium ${
                        freeStatuses[c.id].remaining > 0 ? "text-cyan-300/80" : "text-slate-500"
                      }`}
                    >
                      {trialLabel}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      <div className="flex min-h-0 flex-1 flex-col">
        {/* Header */}
        <div className="shrink-0 border-b border-white/[0.06] bg-black/50 px-3 py-2.5 backdrop-blur-xl sm:px-6 sm:py-3">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <Avatar name={character.name} image={character.image} size="md" className="sm:h-16 sm:w-16" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-sm font-semibold text-white sm:text-lg">
                  {character.name}
                </h2>
                <PremiumBadge access={character.access} isPremium={character.isPremium} className="shrink-0" />
              </div>
              <p className="truncate text-xs text-cyan-300/80 sm:text-sm">{character.archetype}</p>
            </div>
            {!planLocked && (
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                aria-label={`Ajustes de la conversación con ${character.name}`}
                title="Ajustes de la conversación"
                className="shrink-0 rounded-full border border-white/10 p-2 text-slate-300 transition-colors hover:border-cyan-400/40 hover:text-white"
              >
                <Settings2 className="h-4 w-4" />
              </button>
            )}
            {imageEnabled && imageUsage !== null && (
              <div className="hidden shrink-0 flex-col items-end gap-0.5 sm:flex">
                <span
                  className={`text-[11px] font-medium ${!hasImageQuota ? "text-amber-400" : "text-cyan-400"}`}
                >
                  {hasImageQuota
                    ? `${imagesRemainingInPeriod(imageUsage)} img ${periodWord(imageUsage.period)}`
                    : `Sin imágenes ${periodWord(imageUsage.period)}`}
                  {imageUsage.extraCredits > 0 && ` · +${imageUsage.extraCredits} extra`}
                </span>
                <span className="text-[11px] text-slate-500">Dificultad: {character.difficulty}</span>
              </div>
            )}
          </div>

          <LiveConnectionMeter
            level={relationship?.connectionLevel ?? 1}
            maxLevel={relationship?.maxLevel ?? 5}
            status={relationship?.relationshipStatus ?? "DESCONOCIDA"}
            progressPercent={relationship?.progressPercent ?? 0}
            nextLevelAt={relationship?.nextLevelAt}
            points={relationship?.connectionPoints}
            className="mt-2.5 sm:mt-3"
          />
        </div>

        {/* Messages */}
        <div
          ref={scrollRef}
          className="scroll-neon min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden overscroll-contain px-3 py-4 sm:px-8 sm:py-6"
        >
          {scenarios[selectedId] && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="rounded-full border border-cyan-400/20 bg-cyan-400/5 px-3 py-1 text-[11px] text-cyan-200"
              >
                {scenarios[selectedId]!.emoji} Escenario: {scenarios[selectedId]!.name} · cambiar
              </button>
            </div>
          )}
          {messages.map((message, idx) => {
            if (message.from === "system" || message.from === "levelup") {
              return (
                <div key={idx} className="flex justify-center">
                  <span
                    className={`rounded-full border px-3 py-1 text-center text-[11px] ${
                      message.from === "levelup"
                        ? "border-cyan-400/20 bg-cyan-400/5 text-cyan-300"
                        : "border-amber-400/20 bg-amber-400/5 text-amber-200"
                    }`}
                  >
                    {message.text}
                  </span>
                </div>
              );
            }

            // Agrupa mensajes consecutivos del mismo emisor: el avatar solo aparece en el
            // primero del bloque, el resto se alinea con un espaciador del mismo ancho en vez
            // de repetir la foto en cada burbuja (punto 30 del rediseño).
            // Nota: un mensaje "system"/"levelup" previo ya tiene from !== message.from acá
            // (message.from está acotado a "user"|"ai" por el return de arriba), así que no
            // hace falta chequearlo aparte.
            const previous = messages[idx - 1];
            const isFirstInGroup = !previous || previous.from !== message.from;

            // Mensaje de texto de la chica: tarjeta ancha estilo novela (ver AiMessageCard).
            if (message.from === "ai" && !message.imageUrl) {
              const isLastMessage = idx === messages.length - 1;
              return (
                <AiMessageCard
                  key={idx}
                  text={message.text}
                  createdAt={message.createdAt}
                  characterId={character.id}
                  characterName={character.name}
                  characterImage={character.image}
                  showAvatar={isFirstInGroup}
                  onContinue={
                    isLastMessage && !isTyping && !freeExhausted && !planLocked
                      ? () => sendMessage("*Continúa*")
                      : undefined
                  }
                  favorite={message.favorite}
                  regenerated={message.regenerated}
                  onToggleFavorite={message.id ? () => toggleFavorite(selectedId, message) : undefined}
                  onSaveMemory={message.id ? () => setMemoryDraft({ messageId: message.id!, text: message.text }) : undefined}
                  onRegenerate={
                    isLastMessage && message.id && previous?.from === "user" && !isTyping && !freeExhausted && !planLocked
                      ? () => regenerateLast(selectedId, message)
                      : undefined
                  }
                />
              );
            }

            return (
              <div key={idx} className={`flex items-start ${message.from === "user" ? "justify-end" : "justify-start"}`}>
                {message.from === "ai" &&
                  (isFirstInGroup ? (
                    <Avatar name={character.name} image={character.image} size="sm" className="mr-2.5 mt-1" />
                  ) : (
                    <div className="mr-2.5 w-10 shrink-0" aria-hidden="true" />
                  ))}
                <div
                  className={`max-w-[85%] break-words rounded-[20px] text-sm leading-relaxed shadow-lg sm:max-w-[65%] ${
                    message.imageUrl ? "overflow-hidden p-1.5" : "px-4 py-3 leading-[1.7]"
                  } ${
                    message.from === "user"
                      ? "rounded-br-md bg-[#3a3a40] text-[16px] text-white"
                      : message.imageUrl
                        ? "bg-[#2a2a2e] text-zinc-200"
                        : "bg-[#2a2a2e] text-zinc-200"
                  }`}
                >
                  {message.imageUrl ? (
                    <>
                      <button
                        onClick={() => setLightbox({ url: message.imageUrl!, expiresAt: message.expiresAt })}
                        className="block w-full"
                      >
                        <GeneratedImage
                          src={message.imageUrl}
                          alt={`Imagen generada de ${character.name}`}
                          expiresAt={message.expiresAt}
                          className="w-full max-w-xs rounded-xl transition-opacity hover:opacity-90 sm:max-w-[420px]"
                        />
                      </button>
                      <div className="flex items-center justify-between gap-2 px-2 pb-1 pt-2">
                        {message.adultLevel && (
                          <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2 py-0.5 text-[10px] font-medium text-cyan-300">
                            {levelLabels[message.adultLevel]}
                          </span>
                        )}
                        {(() => {
                          const daysLeft = daysUntilExpiration(message.expiresAt);
                          if (daysLeft === null || daysLeft < 0) return null;
                          return (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                downloadImage(message.imageUrl!, `harems-${character.id}-${Date.now()}.webp`);
                              }}
                              className="flex items-center gap-1 text-[10px] font-medium text-cyan-400 underline underline-offset-2 hover:text-cyan-300"
                              title={daysLeft <= 3 ? `Expira en ${daysLeft} día${daysLeft === 1 ? "" : "s"} — descárgala` : "Descargar"}
                            >
                              Descargar{daysLeft <= 3 ? ` (expira en ${daysLeft}d)` : ""}
                            </button>
                          );
                        })()}
                        {message.createdAt && (
                          <span className="ml-auto text-[10px] text-slate-500">
                            {new Date(message.createdAt).toLocaleTimeString("es-MX", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        )}
                      </div>
                    </>
                  ) : (
                    <RoleplayText text={message.text} variant={message.from === "user" ? "user" : "ai"} />
                  )}
                </div>
              </div>
            );
          })}

          {isTyping && (
            <div className="flex items-start gap-2.5 pt-3 sm:gap-3">
              <Avatar name={character.name} image={character.image} size="sm" className="mt-1 shrink-0" />
              <div className="flex items-center gap-1.5 rounded-[20px] bg-[#2a2a2e] px-5 py-4">
                <span className="h-2 w-2 animate-pulse-glow rounded-full bg-zinc-400" />
                <span className="h-2 w-2 animate-pulse-glow rounded-full bg-zinc-400 [animation-delay:0.2s]" />
                <span className="h-2 w-2 animate-pulse-glow rounded-full bg-zinc-400 [animation-delay:0.4s]" />
              </div>
            </div>
          )}
        </div>

        {/* Composer */}
        <div className="shrink-0 bg-gradient-to-t from-black via-black/95 to-transparent px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-6 sm:pb-4">
          {/* Área A+B+C: controles de generación de imagen, agrupados visualmente aparte del chat —
              colapsado por defecto (punto 33): "Crear imagen" no compite con el chat normal hasta
              que el usuario lo abre a propósito. */}
          {imageEnabled && showImagePanel && (
            <div className="mb-2.5 rounded-2xl border border-white/10 bg-[#1c1c1f] p-3">
              <div className="flex items-center justify-between gap-2 pb-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-cyan-300/80">
                  Crear imagen
                </span>
                <button
                  onClick={() => setShowImagePanel(false)}
                  aria-label="Cerrar panel de crear imagen"
                  className="rounded-full p-1 text-slate-500 transition-colors hover:bg-white/5 hover:text-slate-300"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(["SAFE", "NUDE"] as const).map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setImageLevel(lvl)}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-medium transition-colors ${
                      imageLevel === lvl
                        ? "border border-cyan-400/40 bg-cyan-400/20 text-cyan-300"
                        : "border border-white/5 bg-white/5 text-slate-400 hover:bg-white/10"
                    }`}
                  >
                    {levelLabels[lvl]}
                  </button>
                ))}

                <button
                  disabled={imageButtonDisabled}
                  onClick={generateImage}
                  title={imageButtonTitle()}
                  className={`ml-auto flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    imageButtonDisabled
                      ? "cursor-not-allowed border-white/5 bg-white/5 text-slate-500"
                      : "glow-button border-cyan-400/40 bg-gradient-to-r from-cyan-400 to-blue-600 text-white"
                  }`}
                >
                  {generatingImage ? (
                    <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  ) : (
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909M3 16.5h.008v.008H3v-.008Zm0 0V18a2.25 2.25 0 0 0 2.25 2.25h13.5A2.25 2.25 0 0 0 21 18V6a2.25 2.25 0 0 0-2.25-2.25H5.25A2.25 2.25 0 0 0 3 6v10.5Z" />
                    </svg>
                  )}
                  <span>{generatingImage ? "Generando…" : "Generar foto"}</span>
                </button>
              </div>

              {showCustomize && (
                <div className="mt-2.5 space-y-2 border-t border-white/5 pt-2.5">
                  <PresetRow
                    label="Escena"
                    options={[AUTO, ...SCENE_PRESETS.map((s) => s.label), CUSTOM]}
                    value={sceneChoice}
                    onChange={setSceneChoice}
                  />
                  {sceneChoice === CUSTOM && (
                    <input
                      value={customSceneText}
                      onChange={(e) => setCustomSceneText(e.target.value)}
                      placeholder="Describe la escena…"
                      maxLength={120}
                      className="w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/40 focus:outline-none"
                    />
                  )}

                  <PresetRow
                    label="Pose"
                    options={[AUTO, ...POSE_PRESETS.map((p) => p.label), CUSTOM]}
                    value={poseChoice}
                    onChange={setPoseChoice}
                  />
                  {poseChoice === CUSTOM && (
                    <input
                      value={customPoseText}
                      onChange={(e) => setCustomPoseText(e.target.value)}
                      placeholder="Describe la pose…"
                      maxLength={120}
                      className="w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/40 focus:outline-none"
                    />
                  )}

                  <PresetRow
                    label="Formato"
                    options={ASPECT_OPTIONS.map((a) => a.label)}
                    value={ASPECT_OPTIONS.find((a) => a.value === aspectRatio)?.label ?? "Retrato"}
                    onChange={(label) => {
                      const opt = ASPECT_OPTIONS.find((a) => a.label === label);
                      if (opt) setAspectRatio(opt.value);
                    }}
                  />

                  <input
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    placeholder="Detalle extra (opcional)"
                    maxLength={200}
                    className="w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/40 focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {/* Área D: chat normal — o, si la prueba gratuita con este personaje terminó, el CTA de planes. */}
          {planLocked ? (
            <div className="rounded-2xl border border-cyan-400/20 bg-gradient-to-br from-cyan-400/[0.08] via-transparent to-blue-600/[0.08] p-4 text-center sm:p-5">
              <p className="text-base font-semibold text-white">
                {vipLocked ? `${firstName} es exclusiva VIP` : `${firstName} está disponible con plan`}
              </p>
              <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-400">
                {vipLocked
                  ? `Ella no forma parte de la prueba gratuita. Con el plan VIP puedes conversar con ${firstName}.`
                  : `La prueba gratuita incluye a ${FREE_TRIAL_NAMES_TEXT}. Elige un plan para conversar con ${firstName} y con todas las chicas.`}
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
                <Link
                  href="/planes"
                  onClick={() =>
                    trackEvent("plans_cta_clicked", {
                      source: vipLocked ? "vip_only_character" : "not_in_free_trial",
                      character_id: selectedId,
                      character_name: character.name,
                    })
                  }
                  className="glow-button rounded-full bg-gradient-to-r from-cyan-400 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition-transform hover:scale-[1.03]"
                >
                  {vipLocked ? "Ver plan VIP" : "Ver planes"}
                </Link>
                <Link
                  href="/personajes"
                  className="rounded-full border border-white/10 bg-white/5 px-6 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-white/20"
                >
                  Explorar otros personajes
                </Link>
              </div>
            </div>
          ) : freeExhausted ? (
            <div className="rounded-2xl border border-cyan-400/20 bg-gradient-to-br from-cyan-400/[0.08] via-transparent to-blue-600/[0.08] p-4 text-center sm:p-5">
              <p className="text-base font-semibold text-white">Ya conociste a {firstName} ✨</p>
              <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-400">
                Usaste tus {freeStatus.limit} mensajes gratis con ella. Elige un plan para seguir
                conversando con {firstName}, desbloquear a todas las chicas y pedirles fotos.
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
                <Link
                  href="/planes"
                  onClick={() =>
                    trackEvent("plans_cta_clicked", {
                      source: "free_trial_exhausted",
                      character_id: selectedId,
                      character_name: character.name,
                      remaining_free_messages: 0,
                    })
                  }
                  className="glow-button rounded-full bg-gradient-to-r from-cyan-400 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition-transform hover:scale-[1.03]"
                >
                  Ver planes
                </Link>
                <Link
                  href="/personajes"
                  className="rounded-full border border-white/10 bg-white/5 px-6 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-white/20"
                >
                  Explorar otros personajes
                </Link>
              </div>
            </div>
          ) : (
            <>
              {!freeTrialActive && quota && quota.planLimit != null && (
                <div className="mb-2 flex items-center justify-between gap-3 px-1 text-[11px] text-slate-400">
                  <span className="min-w-0 truncate">
                    {quota.planRemaining != null && quota.planRemaining > 0
                      ? `Te quedan ${quota.planRemaining} mensajes del plan`
                      : quota.messageCredits > 0
                        ? "Plan agotado · usando mensajes adicionales"
                        : "Plan agotado este periodo"}
                    {quota.messageCredits > 0 && ` · ${quota.messageCredits} adicionales`}
                  </span>
                  {(quota.planRemaining ?? 0) <= 20 && (
                    <Link href="/creditos" className="shrink-0 font-semibold text-cyan-300 hover:text-cyan-200">
                      Paquetes
                    </Link>
                  )}
                </div>
              )}
              {freeTrialActive && (
                <div className="mb-2 px-1">
                  <div className="flex items-center justify-between gap-3 text-[11px]">
                    <span
                      className={`min-w-0 truncate ${freeStatus.remaining <= 3 ? "text-amber-200/90" : "text-slate-400"}`}
                    >
                      {freeTrialText(freeStatus, firstName)}
                    </span>
                    {freeStatus.remaining <= 3 ? (
                      <Link
                        href="/planes"
                        onClick={() =>
                          trackEvent("plans_cta_clicked", {
                            source: "free_trial_low",
                            character_id: selectedId,
                            character_name: character.name,
                            remaining_free_messages: freeStatus.remaining,
                          })
                        }
                        className="shrink-0 font-semibold text-cyan-300 hover:text-cyan-200"
                      >
                        Ver planes
                      </Link>
                    ) : (
                      <span className="shrink-0 tabular-nums text-slate-500">
                        {freeStatus.remaining}/{freeStatus.limit}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 h-0.5 overflow-hidden rounded-full bg-white/5">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        freeStatus.remaining <= 3 ? "bg-amber-300/60" : "bg-cyan-400/50"
                      }`}
                      style={{ width: `${(freeStatus.remaining / Math.max(1, freeStatus.limit)) * 100}%` }}
                    />
                  </div>
                </div>
              )}
              {/* Accesos rápidos sobre la caja de mensaje */}
              <div className="scroll-neon -mx-1 mb-2.5 flex gap-2 overflow-x-auto px-1">
                <Link
                  href={`/personajes/${character.id}`}
                  className="flex shrink-0 items-center gap-2 rounded-xl bg-[#1f1f23] px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2a2a2e]"
                >
                  <UserRound className="h-4 w-4" />
                  Perfil
                </Link>
                <Link
                  href="/planes"
                  className="flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-700 to-fuchsia-600 px-3.5 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
                >
                  <Crown className="h-4 w-4" />
                  Planes
                </Link>
                <Link
                  href="/personajes"
                  className="flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-sky-500 px-3.5 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
                >
                  <Users className="h-4 w-4" />
                  Personajes
                </Link>
              </div>

              <div className="rounded-2xl border border-zinc-700/80 bg-[#1c1c1f] px-3 pb-2.5 pt-3 focus-within:border-zinc-500">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && sendMessage()}
                  type="text"
                  maxLength={4000}
                  enterKeyHint="send"
                  placeholder="Enviar un mensaje"
                  className="w-full bg-transparent px-1.5 pb-3 text-[16px] text-white placeholder:text-zinc-500 focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  {imageEnabled && (
                    <button
                      type="button"
                      onClick={() => setShowImagePanel((v) => !v)}
                      className="rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 p-[1.5px]"
                    >
                      <span className="flex items-center gap-1.5 rounded-[10px] bg-[#1c1c1f] px-3 py-1.5 text-sm font-medium text-white">
                        <ImagePlus className="h-4 w-4" />
                        Imagen de IA
                      </span>
                    </button>
                  )}
                  <button
                    onClick={() => sendMessage()}
                    disabled={isTyping || !input.trim()}
                    className={`ml-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed ${
                      input.trim() && !isTyping ? "bg-white text-black hover:bg-zinc-200" : "bg-zinc-600 text-zinc-900"
                    }`}
                    aria-label="Enviar mensaje"
                  >
                    <SendHorizontal className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {showSettings && token && (
        <CharacterSettingsPanel
          token={token}
          slug={selectedId}
          characterName={character.name}
          onClose={() => setShowSettings(false)}
          onChanged={(p) => setScenarios((prev) => ({ ...prev, [selectedId]: p.scenario }))}
        />
      )}

      {memoryDraft && token && (
        <MemoryEditor
          token={token}
          memory={null}
          defaultCharacter={selectedId}
          characters={visibleCharacters.map((c) => ({ slug: c.id, name: c.name }))}
          sourceMessageId={memoryDraft.messageId}
          initialContent={memoryDraft.text.slice(0, 600)}
          onClose={() => setMemoryDraft(null)}
          onSaved={() => {
            setMemoryDraft(null);
            appendMessage(selectedId, { from: "system", text: "Recuerdo guardado. Puedes verlo en Mis recuerdos." });
          }}
        />
      )}

      {upgradeModal && (
        <UpgradeModal
          title={upgradeModal.title}
          message={upgradeModal.message}
          benefits={upgradeModal.benefits}
          ctaLabel={upgradeModal.ctaLabel}
          ctaHref={upgradeModal.ctaHref}
          onClose={() => setUpgradeModal(null)}
        />
      )}

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setLightbox(null)}
        >
          <button
            onClick={() => setLightbox(null)}
            className="absolute right-4 top-4 rounded-full border border-white/10 bg-white/5 p-2 text-white hover:bg-white/10"
            aria-label="Cerrar"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
          {(() => {
            const daysLeft = daysUntilExpiration(lightbox.expiresAt);
            if (daysLeft === null || daysLeft < 0) return null;
            return (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  downloadImage(lightbox.url, `harems-${character.id}-${Date.now()}.webp`);
                }}
                className="absolute left-4 top-4 flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white hover:bg-white/10"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                </svg>
                Descargar{daysLeft <= 3 ? ` (expira en ${daysLeft}d)` : ""}
              </button>
            );
          })()}
          <GeneratedImage
            src={lightbox.url}
            alt="Imagen ampliada"
            expiresAt={lightbox.expiresAt}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-full rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}

function PresetRow({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-16 shrink-0 text-[10px] text-slate-500">{label}</span>
      {options.map((opt) => (
        <button
          key={opt}
          onClick={() => onChange(opt)}
          className={`rounded-full px-2.5 py-1 text-[10px] font-medium transition-colors ${
            value === opt
              ? "border border-cyan-400/40 bg-cyan-400/20 text-cyan-300"
              : "border border-white/5 bg-white/5 text-slate-400 hover:bg-white/10"
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}
