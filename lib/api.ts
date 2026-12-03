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
}

export type CreditPurchaseStatus = "CREATED" | "APPROVED" | "COMPLETED" | "FAILED" | "CANCELLED";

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
}

export interface CreditBalanceResponse {
  imageCredits: number;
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
}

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
  | "REFUNDED";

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

  getCreditTransactions(token: string, page = 0, size = 10) {
    return request<PageResponse<CreditTransactionResponse>>(
      `/credits/transactions/me?page=${page}&size=${size}`,
      { token }
    );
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

  adjustAdminCredits(token: string, data: { userId: number; amount: number; reason: string }) {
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
};
