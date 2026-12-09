const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === "development" ? "https://haremapi-k180.onrender.com/api" : "");

if (!API_URL) {
  throw new Error("NEXT_PUBLIC_API_URL no está configurada");
}

export const TOKEN_KEY = "harems_token";

export class ApiError extends Error {
  status: number;
  code?: string;
  /** Cuerpo JSON completo del error (p.ej. `freeUsage` en FREE_MESSAGE_LIMIT_REACHED). */
  data?: Record<string, unknown>;

  constructor(message: string, status: number, code?: string, data?: Record<string, unknown>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;

  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });

  if (!res.ok) {
    let message = "Ocurrió un error inesperado. Inténtalo más tarde.";
    let code: string | undefined;
    let body: Record<string, unknown> | undefined;
    try {
      const data = await res.json();
      body = data ?? undefined;
      if (data?.message) message = data.message;
      if (data?.code) code = data.code;
    } catch {
      // response had no JSON body
    }

    if (res.status === 401 && typeof window !== "undefined") {
      window.localStorage.removeItem(TOKEN_KEY);
    }

    throw new ApiError(message, res.status, code, body);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export type Role = "USER" | "ADMIN";
export type PlanType = "FREE" | "TRIAL_3_DAYS" | "PREMIUM" | "VIP";
export type SubscriptionStatus =
  | "FREE"
  | "PENDING"
  | "ACTIVE"
  | "CANCEL_PENDING"
  | "CANCELLED"
  | "SUSPENDED"
  | "EXPIRED"
  | "PAST_DUE";
export type AccessType = "FREE" | "PREMIUM" | "VIP";
export type SenderType = "USER" | "AI";
export type MessageType = "TEXT" | "IMAGE" | "SYSTEM";
export type AdultLevel = "SAFE" | "NUDE";
export type RelationshipStatus = "DESCONOCIDA" | "CURIOSA" | "INTERESADA" | "CONFIADA" | "CONEXION_ESPECIAL";

export const relationshipStatusLabels: Record<RelationshipStatus, string> = {
  DESCONOCIDA: "Desconocida",
  CURIOSA: "Curiosa",
  INTERESADA: "Interesada",
  CONFIADA: "Confiada",
  CONEXION_ESPECIAL: "Conexión especial",
};

export interface UserResponse {
  id: number;
  name: string;
  email: string;
  role: Role;
  plan: PlanType;
  ageVerified: boolean;
  emailVerified: boolean;
}

export interface AuthResponse {
  token: string;
  user: UserResponse;
}

export interface SimpleMessageResponse {
  message: string;
}

export interface CharacterResponse {
  id: number;
  slug: string;
  name: string;
  age: number;
  archetype: string;
  accessType: AccessType;
  difficulty: string;
  imageUrl: string;
  shortDescription: string;
  personality: string;
  greeting: string;
  conquestTip: string;
  isPremium: boolean;
  isVip: boolean;
  imageGenerationEnabled: boolean;
}

export interface MessageResponse {
  id: number;
  sender: SenderType;
  content: string;
  messageType: MessageType;
  imageUrl: string | null;
  imageGenerationId: number | null;
  /** Cuándo deja de servir imageUrl (no hay storage propio — ver GeneratedImage). Null en mensajes anteriores a este campo. */
  expiresAt: string | null;
  createdAt: string;
  /** HAREMS 2.0: el usuario lo marcó como favorito. */
  favorite?: boolean;
  /** HAREMS 2.0: respuesta generada con "Regenerar". */
  regenerated?: boolean;
}

export interface ConversationResponse {
  id: number;
  characterSlug: string;
  characterName: string;
  characterImageUrl: string;
  createdAt: string;
  updatedAt: string;
  messages: MessageResponse[];
}

/**
 * Prueba gratuita por usuario + personaje (el backend es la fuente de verdad). `characterId` es
 * el slug. hasPaidAccess = el plan vigente da acceso completo a este personaje y el contador no aplica.
 */
export interface FreeMessageStatus {
  characterId: string;
  characterName: string;
  limit: number;
  used: number;
  remaining: number;
  hasPaidAccess: boolean;
  freeTrialApplies: boolean;
  canSendMessage: boolean;
  authenticated: boolean;
  /**
   * Plan que desbloquea al personaje cuando no está en la prueba gratuita y el plan actual no lo
   * cubre: "VIP" (Victoria) o "PREMIUM" (resto fuera de la prueba). null si se puede chatear.
   */
  requiredPlan: "VIP" | "PREMIUM" | null;
}

/** Códigos de negocio que el backend manda en `code` y que el frontend interpreta. */
export const FREE_MESSAGE_LIMIT_REACHED = "FREE_MESSAGE_LIMIT_REACHED";
/** Usuario sin plan + personaje fuera de la prueba gratuita (solo Luna y Hana): mostrar CTA de planes. */
export const FREE_CHARACTER_NOT_AVAILABLE = "FREE_CHARACTER_NOT_AVAILABLE";
export const MONTHLY_MESSAGE_LIMIT_REACHED = "MONTHLY_MESSAGE_LIMIT_REACHED";
export const AI_UNAVAILABLE = "AI_UNAVAILABLE";

export interface ChatResponse {
  conversationId: number;
  reply: string;
  messagesUsed: number;
  messagesLimit: number | null;
  connectionLevel: number;
  relationshipStatus: RelationshipStatus;
  connectionLeveledUp: boolean;
  /** Estado actualizado de la prueba gratuita con este personaje. */
  freeUsage: FreeMessageStatus | null;
  // ── HAREMS 2.0 (opcionales para tolerar una API anterior) ──
  userMessageId?: number | null;
  aiMessageId?: number | null;
  /** PLAN | EXTRA | FREE_TRIAL | UNMETERED | NOT_CHARGED | DUPLICATE */
  chargedFrom?: string | null;
  planMessagesLimit?: number | null;
  planMessagesUsed?: number | null;
  planMessagesRemaining?: number | null;
  messageCredits?: number | null;
  regenerated?: boolean;
  replacedMessageId?: number | null;
}

export interface RelationshipResponse {
  characterSlug: string;
  characterName: string;
  connectionPoints: number;
  connectionLevel: number;
  maxLevel: number;
  relationshipStatus: RelationshipStatus;
  progressPercent: number;
  nextLevelAt: number | null;
  totalUserMessages: number;
  totalAiMessages: number;
  imagesGenerated: number;
  firstInteractionAt: string | null;
  lastInteractionAt: string | null;
}

export type ImageLimitPeriod = "NONE" | "DAILY" | "WEEKLY";

export interface SubscriptionResponse {
  plan: PlanType;
  status: SubscriptionStatus;
  expiresAt: string | null;
  /** Créditos extra (wallet independiente del plan, comprado aparte). */
  imageCredits: number;
  messagesUsed: number;
  /** Tope de mensajes por periodo (cuenta completa) — null si el plan no tiene tope (FREE/TRIAL). */
  messagesLimitPerPeriod: number | null;
  messagePeriodResetAt: string | null;
  imagesUsedThisPeriod: number;
  imagesLimitPerPeriod: number;
  imageLimitPeriod: ImageLimitPeriod;
  imagePeriodResetAt: string | null;
  billingProvider: string | null;
  subscriptionId: number | null;
  paypalSubscriptionId: string | null;
  cancelAtPeriodEnd: boolean;
  canCancel: boolean;
  /** HAREMS 2.0: mensajes adicionales comprados (separados del plan). */
  messageCredits?: number;
  /** PAYPAL_RECURRING | COINPAYMENTS_ONE_TIME | INTERNAL | null */
  paymentMethod?: string | null;
  /** Solo si hay renovación automática real (PayPal). */
  nextRenewalAt?: string | null;
}

export interface PlanInfoResponse {
  plan: PlanType;
  name: string;
  priceMxn: number;
  /** Precio de lista anterior a la promo vigente, o null si el plan no tiene descuento. */
  originalPriceMxn: number | null;
  imagesPerPeriod: number;
  imageLimitPeriod: ImageLimitPeriod;
  maxAdultLevel: AdultLevel | null;
  durationDays: number | null;
  /**
   * Tope de mensajes por cuenta por periodo (PREMIUM 1200, VIP 2100). null NO significa ilimitado:
   * FREE usa su límite gratis por personaje y TRIAL_3_DAYS no tiene tope. Opcional por si la API
   * desplegada todavía no lo envía.
   */
  messagesPerPeriod?: number | null;
}

export interface PayPalSubscriptionResponse {
  provider: string;
  plan: PlanType;
  paypalPlanId: string;
  paypalSubscriptionId: string;
  /** Null si PayPal aplicó el cambio sin necesitar re-aprobación (solo pasa en revise-subscription). */
  approvalUrl: string | null;
  status: string;
}

export interface ImageGenerationResponse {
  id: number;
  imageUrl: string;
  characterSlug: string;
  status: string;
  imagesUsedThisPeriod: number;
  imagesLimitPerPeriod: number;
  imageLimitPeriod: ImageLimitPeriod;
  extraCreditsRemaining: number;
  usedExtraCredit: boolean;
  connectionLevel: number;
  relationshipStatus: RelationshipStatus;
  connectionLeveledUp: boolean;
  /** Cuándo deja de servir imageUrl (no hay storage propio — ver GeneratedImage). */
  expiresAt: string | null;
}

export interface ImageGalleryItemResponse {
  id: number;
  imageUrl: string;
  characterSlug: string;
  characterName: string;
  characterImageUrl: string;
  adultLevel: AdultLevel | null;
  status: string;
  usedExtraCredit: boolean;
  /** Cuándo deja de servir imageUrl (no hay storage propio — ver GeneratedImage). Null en filas anteriores a este campo. */
  expiresAt: string | null;
  createdAt: string;
}

export type CreditTransactionType =
  | "GRANT"
  | "SPEND"
  | "REFUND"
  | "ADJUSTMENT"
  | "EXPIRE"
  | "REVERSAL";

export type CreditProvider =
  | "INTERNAL"
  | "PAYPAL"
  | "COINPAYMENTS"
  | "FAL"
  | "RUNWARE"
  | "OPENROUTER"
  | "SYSTEM";

/**
 * Precio final ya calculado por backend para el usuario autenticado — nunca se calcula el
 * descuento VIP en el cliente (ver CreditPricingService en el backend).
 */
export interface PricedCreditPackage {
  id: string;
  credits: number;
  basePriceMxn: number;
  finalPriceMxn: number;
  vipDiscountApplied: boolean;
  // ── HAREMS 2.0: beneficios definidos por backend ──
  name?: string;
  images?: number;
  messages?: number;
  currency?: string;
  discountPercent?: number;
  discountAmountMxn?: number;
  available?: boolean;
}

export type CreditPurchaseStatus =
  | "CREATED"
  | "APPROVED"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED";

export interface CreditPurchaseResponse {
  id: number;
  packageId: string;
  credits: number;
  amount: number;
  currency: string;
  vipDiscountApplied: boolean;
  paypalOrderId: string;
  status: CreditPurchaseStatus;
  createdAt: string;
  completedAt: string | null;
  /** HAREMS 2.0: mensajes del paquete (null = compra anterior, solo imágenes). */
  messageCredits?: number | null;
  benefitsDelivered?: boolean | null;
}

/** Saldos separados: plan (se renueva) y adicionales (no caducan con el periodo). */
export interface CreditBalanceResponse {
  imageCredits: number;
  messageCredits?: number;
  planMessagesLimit?: number | null;
  planMessagesUsed?: number;
  planMessagesRemaining?: number | null;
  messagePeriodResetAt?: string | null;
  planImagesLimit?: number;
  planImagesUsed?: number;
  planImagesRemaining?: number;
  imagePeriodResetAt?: string | null;
  /** false para FREE/TRIAL: los mensajes adicionales se conservan pero se usan con PREMIUM/VIP. */
  extraMessagesUsableWithCurrentPlan?: boolean;
}

export interface CreateCreditOrderResponse {
  provider: string;
  packageId: string;
  credits: number;
  basePriceMxn: number;
  amountMxn: number;
  vipDiscountApplied: boolean;
  paypalOrderId: string;
  approvalUrl: string;
  status: string;
  packageName?: string;
  images?: number;
  messages?: number;
}

// ── Métodos de pago / CoinPayments ───────────────────────────────────────────

export type PaymentMethodId = "PAYPAL" | "COINPAYMENTS";

/** Disponibilidad decidida por el backend (GET /payments/methods); nunca por variables públicas. */
export interface PaymentMethodInfo {
  id: PaymentMethodId;
  name: string;
  description: string;
  enabled: boolean;
  recurring: boolean;
  supports: ("SUBSCRIPTION" | "CREDIT_PACKAGE")[];
  // ── HAREMS 2.0 ──
  logo?: string;
  /** ONE_TIME | RECURRING_OR_ONE_TIME */
  paymentType?: string;
  renewalInfo?: string;
  /** AVAILABLE | PACKAGES_ONLY | UNAVAILABLE */
  availability?: string;
  unavailableReason?: string | null;
}

export type CoinPaymentsProductType = "SUBSCRIPTION" | "CREDIT_PACKAGE";

export type CoinPaymentsOrderStatus =
  | "CREATED"
  | "PENDING"
  | "CONFIRMING"
  | "PAID"
  | "COMPLETED"
  | "EXPIRED"
  | "UNDERPAID"
  | "CANCELLED"
  | "REFUNDED"
  | "FAILED";

export interface CoinPaymentsOrder {
  orderId: string;
  productType: CoinPaymentsProductType;
  productId: string;
  productName: string;
  plan: PlanType | null;
  credits: number | null;
  /** HAREMS 2.0: mensajes del paquete copiados a la orden. */
  messageCredits?: number;
  durationDays: number | null;
  baseAmountMxn: number;
  discountAmountMxn: number;
  finalAmountMxn: number;
  currency: string;
  vipDiscountApplied: boolean;
  status: CoinPaymentsOrderStatus;
  externalStatus: string | null;
  finalState: boolean;
  paymentCurrencySymbol: string | null;
  cryptoAmountExpected: number | null;
  cryptoAmountReceived: number | null;
  confirmations: number | null;
  requiredConfirmations: number | null;
  /** Solo mientras la factura sigue abierta y vigente. */
  checkoutUrl: string | null;
  reference: string | null;
  createdAt: string;
  expiresAt: string | null;
  confirmedAt: string | null;
  completedAt: string | null;
  benefitsDelivered: boolean;
  planExpiresAt: string | null;
  needsReview: boolean;
  statusMessage: string;
}

export interface PaymentHistoryItem {
  method: PaymentMethodId;
  productType: CoinPaymentsProductType;
  productName: string;
  amountMxn: number;
  amountEstimated: boolean;
  status: string;
  reference: string | null;
  createdAt: string;
  validUntil: string | null;
  orderId: string | null;
}

export interface AdminCoinPaymentsOrder {
  orderId: string;
  userId: number;
  userEmail: string;
  productType: CoinPaymentsProductType;
  productId: string;
  finalAmountMxn: number;
  vipDiscountApplied: boolean;
  status: CoinPaymentsOrderStatus;
  externalStatus: string | null;
  externalInvoiceId: string | null;
  paymentCurrencySymbol: string | null;
  cryptoAmountExpected: number | null;
  cryptoAmountReceived: number | null;
  benefitsDelivered: boolean;
  needsReview: boolean;
  failureReason: string | null;
  notes: string | null;
  createdAt: string;
  expiresAt: string | null;
  confirmedAt: string | null;
  completedAt: string | null;
  fulfilledAt: string | null;
  lastCheckedAt: string | null;
}

export interface CreditTransactionResponse {
  id: number;
  type: CreditTransactionType;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  reason: string;
  provider: CreditProvider;
  providerJobId: string | null;
  relatedPaymentId: number | null;
  relatedImageGenerationId: number | null;
  createdAt: string;
  /** HAREMS 2.0: IMAGE | MESSAGE */
  creditType?: CreditType;
  reference?: string | null;
  userId?: number | null;
  adminUserId?: number | null;
}

export type CreditType = "IMAGE" | "MESSAGE";

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

// ── Admin ─────────────────────────────────────────────────────────────────

export type PaymentStatus =
  | "CREATED"
  | "PENDING"
  | "ACTIVE"
  | "CANCEL_PENDING"
  | "CANCELLED"
  | "SUSPENDED"
  | "PAST_DUE"
  | "EXPIRED"
  | "FAILED"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED";

export interface AdminMessageUsageResponse {
  userId: number;
  name: string;
  email: string;
  plan: PlanType | null;
  today: number;
  last7Days: number;
  last30Days: number;
  total: number;
}

export interface AdminUserResponse {
  id: number;
  name: string;
  email: string;
  role: Role;
  plan: PlanType;
  planExpiresAt: string | null;
  /** Créditos extra (wallet independiente del plan). */
  imageCredits: number;
  messagesUsed: number;
  imagesUsedThisPeriod: number;
  imagesLimitPerPeriod: number;
  imageLimitPeriod: ImageLimitPeriod;
  ageVerified: boolean;
  createdAt: string;
  active: boolean;
  deletedAt: string | null;
  messageCredits?: number;
  messagesLimitPerPeriod?: number | null;
  messagePeriodResetAt?: string | null;
}

export interface AdminDashboardResponse {
  totalUsers: number;
  activeUsers: number;
  newUsersLast30Days: number;
  usersByPlan: Partial<Record<PlanType, number>>;
  activeSubscriptionsByPlan: Partial<Record<PlanType, number>>;
  estimatedMonthlyRevenueMxn: number;
  revenueByPlanMxn: Partial<Record<PlanType, number>>;
  totalImagesGenerated: number;
  totalConversations: number;
  totalMessages: number;
  totalCreditsGranted: number;
  totalCreditsSpent: number;
  paymentsByStatus: Partial<Record<PaymentStatus, number>>;
}

export interface AdminConversationResponse {
  id: number;
  userEmail: string;
  characterSlug: string;
  characterName: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminImageGenerationResponse {
  id: number;
  userEmail: string;
  characterSlug: string;
  userPrompt: string | null;
  promptFinal: string;
  imageUrl: string | null;
  status: string;
  provider: string;
  model: string | null;
  costUsd: number | null;
  creditsCost: number;
  errorCode: string | null;
  errorMessage: string | null;
  usedReferenceImage: boolean | null;
  usedPulid: boolean | null;
  durationMs: number | null;
  createdAt: string;
  completedAt: string | null;
}

export const api = {
  register(data: { name: string; email: string; password: string; ageVerified: boolean }) {
    return request<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  login(data: { email: string; password: string }) {
    return request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  me(token: string) {
    return request<UserResponse>("/auth/me", { token });
  },

  verifyEmail(token: string, code: string) {
    return request<UserResponse>("/auth/verify-email", {
      method: "POST",
      token,
      body: JSON.stringify({ code }),
    });
  },

  resendVerificationCode(token: string) {
    return request<SimpleMessageResponse>("/auth/resend-verification", {
      method: "POST",
      token,
    });
  },

  forgotPassword(email: string) {
    return request<SimpleMessageResponse>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  resetPassword(data: { email: string; code: string; newPassword: string }) {
    return request<SimpleMessageResponse>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  getCharacters() {
    return request<CharacterResponse[]>("/characters");
  },

  getCharacter(slug: string) {
    return request<CharacterResponse>(`/characters/${slug}`);
  },

  /** Prueba gratuita con todos los personajes. Sin token devuelve el cupo inicial (visitante). */
  getFreeMessageStatuses(token?: string | null) {
    return request<FreeMessageStatus[]>("/characters/free-message-status", { token });
  },

  getFreeMessageStatus(slug: string, token?: string | null) {
    return request<FreeMessageStatus>(`/characters/${slug}/free-message-status`, { token });
  },

  /** clientMessageId: id único por envío — si llega dos veces, el backend no cobra ni genera dos veces. */
  sendChatMessage(token: string, data: { characterSlug: string; message: string; clientMessageId?: string }) {
    return request<ChatResponse>("/chat/send", {
      method: "POST",
      token,
      body: JSON.stringify(data),
    });
  },

  getConversations(token: string) {
    return request<ConversationResponse[]>("/conversations", { token });
  },

  getConversation(token: string, id: number) {
    return request<ConversationResponse>(`/conversations/${id}`, { token });
  },

  getSubscription(token: string) {
    return request<SubscriptionResponse>("/subscriptions/me", { token });
  },

  simulateSubscription(token: string, plan: PlanType) {
    return request<SubscriptionResponse>("/subscriptions/simulate", {
      method: "POST",
      token,
      body: JSON.stringify({ plan }),
    });
  },

  createPayPalSubscription(token: string, plan: PlanType) {
    return request<PayPalSubscriptionResponse>("/payments/paypal/create-subscription", {
      method: "POST",
      token,
      body: JSON.stringify({ plan }),
    });
  },

  confirmPayPalSubscription(token: string, subscriptionId: string) {
    return request<SubscriptionResponse>("/payments/paypal/confirm-subscription", {
      method: "POST",
      token,
      body: JSON.stringify({ subscriptionId }),
    });
  },

  cancelPayPalSubscription(token: string) {
    return request<void>("/payments/paypal/cancel-subscription", {
      method: "POST",
      token,
    });
  },

  /**
   * Cambia de plan (p.ej. PREMIUM→VIP) sobre la suscripción de PayPal existente en vez de crear
   * una nueva — evita que el usuario termine pagando dos suscripciones a la vez. approvalUrl
   * puede venir null si PayPal aplicó el cambio sin pedir re-aprobación (ya queda activo).
   */
  revisePayPalSubscription(token: string, plan: PlanType) {
    return request<PayPalSubscriptionResponse>("/payments/paypal/revise-subscription", {
      method: "POST",
      token,
      body: JSON.stringify({ plan }),
    });
  },

  confirmPayPalRevise(token: string, subscriptionId: string, newPlan: PlanType) {
    return request<SubscriptionResponse>("/payments/paypal/confirm-revise", {
      method: "POST",
      token,
      body: JSON.stringify({ subscriptionId, newPlan }),
    });
  },

  getCreditTransactions(token: string, page = 0, size = 10, creditType?: CreditType) {
    const q = new URLSearchParams({ page: String(page), size: String(size) });
    if (creditType) q.set("creditType", creditType);
    return request<PageResponse<CreditTransactionResponse>>(`/credits/transactions/me?${q.toString()}`, { token });
  },

  getExtraCreditPackages(token: string) {
    return request<PricedCreditPackage[]>("/credits/packages", { token });
  },

  getCreditBalance(token: string) {
    return request<CreditBalanceResponse>("/credits/balance", { token });
  },

  getCreditPurchases(token: string, page = 0, size = 10) {
    return request<PageResponse<CreditPurchaseResponse>>(
      `/credits/purchases?page=${page}&size=${size}`,
      { token }
    );
  },

  createCreditOrder(token: string, packageId: string) {
    return request<CreateCreditOrderResponse>("/payments/paypal/create-credit-order", {
      method: "POST",
      token,
      body: JSON.stringify({ packageId }),
    });
  },

  captureCreditOrder(token: string, orderId: string) {
    return request<CreditPurchaseResponse>("/payments/paypal/capture-credit-order", {
      method: "POST",
      token,
      body: JSON.stringify({ orderId }),
    });
  },

  getPaymentMethods() {
    return request<PaymentMethodInfo[]>("/payments/methods");
  },

  getPaymentHistory(token: string) {
    return request<PaymentHistoryItem[]>("/payments/history", { token });
  },

  /** Solo identificadores: precio, créditos, vigencia y beneficiario los decide el backend. */
  createCoinPaymentsCheckout(token: string, productType: CoinPaymentsProductType, productId: string) {
    return request<CoinPaymentsOrder>("/payments/coinpayments/checkout", {
      method: "POST",
      token,
      body: JSON.stringify({ productType, productId }),
    });
  },

  getCoinPaymentsOrder(token: string, orderId: string) {
    return request<CoinPaymentsOrder>(`/payments/coinpayments/orders/${encodeURIComponent(orderId)}`, { token });
  },

  refreshCoinPaymentsOrder(token: string, orderId: string) {
    return request<CoinPaymentsOrder>(`/payments/coinpayments/orders/${encodeURIComponent(orderId)}/refresh`, {
      method: "POST",
      token,
    });
  },

  adminGetCoinPaymentsOrders(token: string, params: { status?: string; needsReview?: boolean; page?: number } = {}) {
    const q = new URLSearchParams();
    if (params.status) q.set("status", params.status);
    if (params.needsReview !== undefined) q.set("needsReview", String(params.needsReview));
    q.set("page", String(params.page ?? 0));
    q.set("size", "20");
    return request<PageResponse<AdminCoinPaymentsOrder>>(`/admin/coinpayments/orders?${q.toString()}`, { token });
  },

  adminGetCoinPaymentsReadiness(token: string) {
    return request<Record<string, unknown>>("/admin/coinpayments/readiness", { token });
  },

  generateImage(
    token: string,
    data: {
      characterSlug: string;
      userPrompt?: string;
      style?: string;
      mood?: string;
      aspectRatio?: string;
      adultLevel?: "SAFE" | "NUDE";
      scene?: string;
      pose?: string;
    }
  ) {
    return request<ImageGenerationResponse>("/images/generate", {
      method: "POST",
      token,
      body: JSON.stringify(data),
    });
  },

  getRelationships(token: string) {
    return request<RelationshipResponse[]>("/relationships", { token });
  },

  getRelationship(token: string, characterSlug: string) {
    return request<RelationshipResponse>(`/relationships/${characterSlug}`, { token });
  },

  getPlans() {
    return request<PlanInfoResponse[]>("/plans");
  },

  getMyImages(token: string, filters: { characterSlug?: string; page?: number; size?: number } = {}) {
    const params = new URLSearchParams();
    if (filters.characterSlug) params.set("characterSlug", filters.characterSlug);
    params.set("page", String(filters.page ?? 0));
    params.set("size", String(filters.size ?? 24));
    return request<PageResponse<ImageGalleryItemResponse>>(`/images/mine?${params.toString()}`, { token });
  },

  // ── Cuenta (autogestión) ──────────────────────────────────────────────────

  updateName(token: string, name: string) {
    return request<UserResponse>("/account/name", {
      method: "PATCH",
      token,
      body: JSON.stringify({ name }),
    });
  },

  changePassword(token: string, currentPassword: string, newPassword: string) {
    return request<void>("/account/change-password", {
      method: "POST",
      token,
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  deleteAccount(token: string, password: string) {
    return request<void>("/account", {
      method: "DELETE",
      token,
      body: JSON.stringify({ password }),
    });
  },

  // ── Admin ─────────────────────────────────────────────────────────────────

  getAdminDashboard(token: string) {
    return request<AdminDashboardResponse>("/admin/dashboard", { token });
  },

  getAdminUsers(token: string) {
    return request<AdminUserResponse[]>("/admin/users", { token });
  },

  getAdminMessageUsage(token: string) {
    return request<AdminMessageUsageResponse[]>("/admin/message-usage", { token });
  },

  getAdminUser(token: string, id: number) {
    return request<AdminUserResponse>(`/admin/users/${id}`, { token });
  },

  createAdminUser(token: string, data: { name: string; email: string; password: string; role: Role }) {
    return request<AdminUserResponse>("/admin/users", {
      method: "POST",
      token,
      body: JSON.stringify(data),
    });
  },

  updateAdminUserRole(token: string, id: number, role: Role) {
    return request<AdminUserResponse>(`/admin/users/${id}/role`, {
      method: "PUT",
      token,
      body: JSON.stringify({ role }),
    });
  },

  updateAdminUserActive(token: string, id: number, active: boolean) {
    return request<AdminUserResponse>(`/admin/users/${id}/active`, {
      method: "PUT",
      token,
      body: JSON.stringify({ active }),
    });
  },

  updateAdminUserPlan(token: string, id: number, plan: PlanType) {
    return request<AdminUserResponse>(`/admin/users/${id}/plan`, {
      method: "PUT",
      token,
      body: JSON.stringify({ plan }),
    });
  },

  deleteAdminUser(token: string, id: number) {
    return request<void>(`/admin/users/${id}`, {
      method: "DELETE",
      token,
    });
  },

  getAdminCreditTransactions(
    token: string,
    filters: { userId?: number; email?: string; type?: CreditTransactionType; page?: number; size?: number } = {}
  ) {
    const params = new URLSearchParams();
    if (filters.userId != null) params.set("userId", String(filters.userId));
    if (filters.email) params.set("email", filters.email);
    if (filters.type) params.set("type", filters.type);
    params.set("page", String(filters.page ?? 0));
    params.set("size", String(filters.size ?? 50));
    return request<PageResponse<CreditTransactionResponse>>(`/admin/credits/transactions?${params.toString()}`, {
      token,
    });
  },

  adjustAdminCredits(token: string, data: { userId: number; amount: number; reason: string; creditType?: CreditType }) {
    return request<CreditTransactionResponse>("/admin/credits/adjust", {
      method: "POST",
      token,
      body: JSON.stringify(data),
    });
  },

  getAdminConversations(token: string) {
    return request<AdminConversationResponse[]>("/admin/conversations", { token });
  },

  getAdminUserConversations(token: string, userId: number) {
    return request<AdminConversationResponse[]>(`/admin/users/${userId}/conversations`, { token });
  },

  getAdminConversationMessages(token: string, conversationId: number) {
    return request<MessageResponse[]>(`/admin/conversations/${conversationId}/messages`, { token });
  },

  getAdminImageGenerations(token: string) {
    return request<AdminImageGenerationResponse[]>("/admin/image-generations", { token });
  },

  // ── HAREMS 2.0 ─────────────────────────────────────────────────────────────

  regenerateReply(token: string, data: { characterSlug: string; messageId: number; clientMessageId: string }) {
    return request<ChatResponse>("/chat/regenerate", { method: "POST", token, body: JSON.stringify(data) });
  },

  // Mi personalidad
  getPersona(token: string) {
    return request<PersonaResponse>("/me/persona", { token });
  },
  updatePersona(token: string, data: PersonaRequest) {
    return request<PersonaResponse>("/me/persona", { method: "PUT", token, body: JSON.stringify(data) });
  },
  clearPersonaField(token: string, field: string) {
    return request<PersonaResponse>(`/me/persona/fields/${encodeURIComponent(field)}`, { method: "DELETE", token });
  },
  clearPersona(token: string) {
    return request<PersonaResponse>("/me/persona", { method: "DELETE", token });
  },
  updatePersonaConsent(token: string, data: { allowCharacterUse?: boolean; memoryEnabled?: boolean }) {
    return request<PersonaResponse>("/me/persona/consent", { method: "PUT", token, body: JSON.stringify(data) });
  },
  updateOnboarding(token: string, status: OnboardingStatus, step: number) {
    return request<PersonaResponse>("/me/persona/onboarding", {
      method: "PUT",
      token,
      body: JSON.stringify({ status, step }),
    });
  },
  updateUiPreferences(token: string, data: Partial<UiPreferences>) {
    return request<PersonaResponse>("/me/persona/ui", { method: "PUT", token, body: JSON.stringify(data) });
  },
  getPersonaOptions(token: string) {
    return request<PersonaOptions>("/me/persona/options", { token });
  },

  // Recuerdos
  getMemories(
    token: string,
    f: { character?: string; globalOnly?: boolean; type?: MemoryType; q?: string; page?: number; size?: number } = {}
  ) {
    const q = new URLSearchParams();
    if (f.character) q.set("character", f.character);
    if (f.globalOnly) q.set("globalOnly", "true");
    if (f.type) q.set("type", f.type);
    if (f.q) q.set("q", f.q);
    q.set("page", String(f.page ?? 0));
    q.set("size", String(f.size ?? 20));
    return request<MemoryPage>(`/me/memories?${q.toString()}`, { token });
  },
  createMemory(token: string, data: MemoryRequest) {
    return request<MemoryItem>("/me/memories", { method: "POST", token, body: JSON.stringify(data) });
  },
  updateMemory(token: string, id: number, data: MemoryRequest) {
    return request<MemoryItem>(`/me/memories/${id}`, { method: "PUT", token, body: JSON.stringify(data) });
  },
  deleteMemory(token: string, id: number) {
    return request<void>(`/me/memories/${id}`, { method: "DELETE", token });
  },
  deleteMemoriesForCharacter(token: string, slug: string) {
    return request<{ deleted: number }>(`/me/memories/character/${encodeURIComponent(slug)}`, { method: "DELETE", token });
  },
  deleteGlobalMemories(token: string) {
    return request<{ deleted: number }>("/me/memories/global", { method: "DELETE", token });
  },
  deleteAllMemories(token: string) {
    return request<{ deleted: number }>("/me/memories", { method: "DELETE", token });
  },

  // Favoritos
  getFavorites(token: string, f: { character?: string; q?: string; sort?: "newest" | "oldest"; page?: number; size?: number } = {}) {
    const q = new URLSearchParams();
    if (f.character) q.set("character", f.character);
    if (f.q) q.set("q", f.q);
    q.set("sort", f.sort ?? "newest");
    q.set("page", String(f.page ?? 0));
    q.set("size", String(f.size ?? 20));
    return request<FavoritePage>(`/me/favorites?${q.toString()}`, { token });
  },
  addFavorite(token: string, messageId: number) {
    return request<FavoriteItem>(`/me/favorites/${messageId}`, { method: "PUT", token });
  },
  removeFavorite(token: string, messageId: number) {
    return request<void>(`/me/favorites/${messageId}`, { method: "DELETE", token });
  },

  // Búsqueda (paginada en backend)
  searchConversations(
    token: string,
    f: { q: string; character?: string; from?: string; to?: string; type?: string; favorites?: boolean; page?: number; size?: number }
  ) {
    const q = new URLSearchParams({ q: f.q });
    if (f.character) q.set("character", f.character);
    if (f.from) q.set("from", f.from);
    if (f.to) q.set("to", f.to);
    if (f.type) q.set("type", f.type);
    if (f.favorites) q.set("favorites", "true");
    q.set("page", String(f.page ?? 0));
    q.set("size", String(f.size ?? 20));
    return request<SearchPage>(`/conversations/search?${q.toString()}`, { token });
  },

  // Preferencias por personaje y escenarios
  getCharacterPreferences(token: string, slug: string) {
    return request<CharacterPreferenceResponse>(`/me/characters/${encodeURIComponent(slug)}/preferences`, { token });
  },
  saveCharacterPreferences(token: string, slug: string, data: CharacterPreferenceRequest) {
    return request<CharacterPreferenceResponse>(`/me/characters/${encodeURIComponent(slug)}/preferences`, {
      method: "PUT",
      token,
      body: JSON.stringify(data),
    });
  },
  resetCharacterPreferences(token: string, slug: string) {
    return request<CharacterPreferenceResponse>(`/me/characters/${encodeURIComponent(slug)}/preferences`, {
      method: "DELETE",
      token,
    });
  },
  setScenario(token: string, slug: string, scenarioId: string, customText?: string) {
    return request<CharacterPreferenceResponse>(`/me/characters/${encodeURIComponent(slug)}/scenario`, {
      method: "PUT",
      token,
      body: JSON.stringify({ scenarioId, customText }),
    });
  },
  endScenario(token: string, slug: string) {
    return request<CharacterPreferenceResponse>(`/me/characters/${encodeURIComponent(slug)}/scenario`, {
      method: "DELETE",
      token,
    });
  },
  getScenarios(token: string) {
    return request<ScenarioOption[]>("/scenarios", { token });
  },

  getConnectionHistory(token: string, slug: string) {
    return request<ConnectionHistory>(`/relationships/${encodeURIComponent(slug)}/history`, { token });
  },

  // Admin 2.0
  getAdminMetrics(token: string) {
    return request<AdminMetrics>("/admin/metrics", { token });
  },
  getAdminPayments(token: string, f: { category?: string; provider?: string; limit?: number } = {}) {
    const q = new URLSearchParams();
    if (f.category) q.set("category", f.category);
    if (f.provider) q.set("provider", f.provider);
    q.set("limit", String(f.limit ?? 200));
    return request<AdminPaymentRow[]>(`/admin/payments?${q.toString()}`, { token });
  },
  getAdminAudit(token: string, f: { userId?: number; page?: number } = {}) {
    const q = new URLSearchParams();
    if (f.userId != null) q.set("userId", String(f.userId));
    q.set("page", String(f.page ?? 0));
    q.set("size", "50");
    return request<PageResponse<AdminAuditEntry>>(`/admin/audit?${q.toString()}`, { token });
  },
};

// ── HAREMS 2.0: tipos ───────────────────────────────────────────────────────

export type OnboardingStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "SKIPPED";

export interface UiPreferences {
  chatBackground: string | null;
  textSize: string | null;
  density: string | null;
  theme: string | null;
  accent: string | null;
  showDecorations: boolean;
  reduceMotion: boolean;
}

export interface PersonaFields {
  preferredName: string | null;
  nickname: string | null;
  avatarPreset: string | null;
  avatarUrl: string | null;
  bio: string | null;
  occupation: string | null;
  interests: string[];
  hobbies: string | null;
  personalityTraits: string[];
  personalityDescription: string | null;
  preferredLanguage: string | null;
  pronouns: string | null;
  timeZone: string | null;
  communicationStyles: string[];
  favoriteTopics: string | null;
  avoidTopics: string | null;
  additionalInfo: string | null;
}

export type PersonaRequest = Partial<PersonaFields>;

export interface PersonaResponse extends PersonaFields {
  allowCharacterUse: boolean;
  memoryEnabled: boolean;
  onboardingStatus: OnboardingStatus;
  onboardingStep: number;
  completionPercent: number;
  ui: UiPreferences;
  updatedAt: string | null;
}

export interface OptionItem {
  id: string;
  label: string;
}

export interface PersonaOptions {
  personalityTraits: OptionItem[];
  interests: OptionItem[];
  communicationStyles: OptionItem[];
  avatarPresets: OptionItem[];
  languages: string[];
  chatBackgrounds: string[];
  textSizes: string[];
  densities: string[];
  themes: string[];
  accents: string[];
}

export type MemoryType = "FACT" | "PREFERENCE" | "MOMENT" | "EVENT" | "OTHER";

export const memoryTypeLabels: Record<MemoryType, string> = {
  FACT: "Dato",
  PREFERENCE: "Preferencia",
  MOMENT: "Momento",
  EVENT: "Evento",
  OTHER: "Otro",
};

export interface MemoryRequest {
  characterSlug?: string | null;
  type?: MemoryType;
  title?: string;
  content: string;
  sourceMessageId?: number | null;
  usableInChats?: boolean;
  relevance?: number;
}

export interface MemoryItem {
  id: number;
  characterSlug: string | null;
  characterName: string | null;
  characterImageUrl: string | null;
  type: MemoryType;
  title: string;
  content: string;
  sourceMessageId: number | null;
  usableInChats: boolean;
  relevance: number;
  createdAt: string;
  updatedAt: string | null;
}

export interface MemoryPage {
  items: MemoryItem[];
  total: number;
  page: number;
  size: number;
}

export interface FavoriteItem {
  id: number;
  messageId: number;
  conversationId: number;
  characterSlug: string;
  characterName: string;
  characterImageUrl: string;
  sender: SenderType;
  content: string;
  messageType: MessageType;
  imageUrl: string | null;
  messageCreatedAt: string;
  favoritedAt: string;
}

export interface FavoritePage {
  items: FavoriteItem[];
  total: number;
  page: number;
  size: number;
}

export interface SearchHit {
  messageId: number;
  conversationId: number;
  characterSlug: string;
  characterName: string;
  characterImageUrl: string;
  sender: SenderType;
  messageType: MessageType;
  snippet: string;
  favorite: boolean;
  regenerated: boolean;
  createdAt: string;
}

export interface SearchPage {
  items: SearchHit[];
  total: number;
  page: number;
  size: number;
  hasMore: boolean;
}

export type ResponseLength = "SHORT" | "MEDIUM" | "LONG";

export interface ActiveScenario {
  id: string;
  name: string;
  description: string;
  emoji: string;
  gradient: string;
  customText: string | null;
  startedAt: string | null;
}

export interface CharacterPreferenceRequest {
  addressAs?: string | null;
  communicationStyle?: string | null;
  responseLength?: ResponseLength | null;
  language?: string | null;
  favoriteTopics?: string | null;
  avoidTopics?: string | null;
  useGlobalProfile?: boolean;
  useMemories?: boolean;
  chatBackground?: string | null;
}

export interface CharacterPreferenceResponse {
  characterSlug: string;
  addressAs: string | null;
  communicationStyle: string | null;
  responseLength: ResponseLength | null;
  language: string | null;
  favoriteTopics: string | null;
  avoidTopics: string | null;
  useGlobalProfile: boolean;
  useMemories: boolean;
  chatBackground: string | null;
  scenario: ActiveScenario | null;
  updatedAt: string | null;
}

export interface ScenarioOption {
  id: string;
  name: string;
  description: string;
  emoji: string;
  gradient: string;
  available: boolean;
  custom: boolean;
}

export interface ConnectionHistory {
  current: RelationshipResponse;
  levels: { level: number; status: RelationshipStatus; reachedAt: string }[];
  conversationStartedAt: string | null;
  messagesExchanged: number;
  memoriesSaved: number;
}

export interface AdminMetrics {
  registeredUsers: number;
  activeUsersLast30Days: number;
  activeSubscriptions: number;
  packSales: Record<string, Record<string, number>>;
  extraMessagesSold: number;
  extraMessagesUsed: number;
  extraMessagesOutstanding: number;
  extraImagesSold: number;
  extraImagesOutstanding: number;
  confirmedRevenue: Record<string, number>;
  paymentErrors: Record<string, number>;
  profilesWithData: number;
  onboardingCompleted: number;
  generatedAt: string;
}

export type AdminPaymentCategory = "PENDING" | "CONFIRMED" | "CANCELLED" | "FAILED" | "REFUNDED";

export interface AdminPaymentRow {
  provider: string;
  productType: string;
  product: string;
  userId: number | null;
  userEmail: string | null;
  amount: number | null;
  currency: string | null;
  status: string;
  category: AdminPaymentCategory;
  externalId: string | null;
  benefits: string | null;
  benefitsDelivered: boolean;
  issue: string | null;
  createdAt: string;
}

export interface AdminAuditEntry {
  id: number;
  adminUserId: number;
  adminEmail: string | null;
  action: string;
  targetUserId: number | null;
  details: string | null;
  createdAt: string;
}

/** Fecha corta en español para la UI (las fechas del backend llegan sin zona, hora local del servidor). */
export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
}
