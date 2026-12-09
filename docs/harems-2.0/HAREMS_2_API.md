# HAREMS 2.0 — API

Base: `/api`. Todo requiere `Authorization: Bearer <JWT>` salvo `/payments/methods`. Errores con
cuerpo `{ "message": "...", "code": "..." }`. Cada usuario solo accede a sus datos (un id ajeno → 404).

## Endpoints nuevos
### Mi personalidad — `/me/persona`
| Método | Ruta | Notas |
|---|---|---|
| GET | `/me/persona` | Perfil, consentimientos, onboarding, `completionPercent`. |
| PUT | `/me/persona` | **Reemplaza** todos los campos del perfil (enviar el objeto completo). Límites: nombre/apodo 60, bio 500, intereses ≤25, rasgos ≤11, estilos ≤8, etc. |
| DELETE | `/me/persona` | Borra el perfil (no toca chats ni recuerdos). |
| DELETE | `/me/persona/fields/{field}` | Borra un campo. |
| PUT | `/me/persona/consent` | `{allowCharacterUse?, memoryEnabled?}`. |
| PUT | `/me/persona/onboarding` | `{status: NOT_STARTED|IN_PROGRESS|COMPLETED|SKIPPED, step}`. |
| PUT | `/me/persona/ui` | Preferencias visuales (web). |
| GET | `/me/persona/options` | Catálogos válidos. |

Errores: `INVALID_OPTION`, `TOO_MANY_INTERESTS`, `UNKNOWN_FIELD`, `INVALID_TIMEZONE`, `INVALID_PRONOUNS`. (`avatarPreset`, `avatarUrl` y `options.avatarPresets` se retiraron el 2026-12-09: el perfil solo describe personalidad y gustos.)

### Recuerdos — `/me/memories`
GET (`character`, `globalOnly`, `type`, `q`, `page`, `size`) → `{items,total,page,size}` · POST · PUT `/{id}` ·
DELETE `/{id}` · DELETE `/character/{slug}` · DELETE `/global` · DELETE (todos) → `{deleted}`.
Cuerpo: `{content (≤600, obligatorio), characterSlug?, type FACT|PREFERENCE|MOMENT|EVENT|OTHER, title? (≤80), sourceMessageId?, usableInChats, relevance 0–100}`.
Errores: `SENSITIVE_MEMORY`, `EMPTY_MEMORY`, `DUPLICATE_MEMORY` (409), `MEMORY_LIMIT` (409).

### Favoritos — `/me/favorites`
GET (`character`, `q`, `sort newest|oldest`, `page`, `size`) · PUT `/{messageId}` (idempotente) · DELETE `/{messageId}`.

### Búsqueda
GET `/conversations/search?q=&character=&from=&to=&type=TEXT|IMAGE&favorites=&page=&size=` →
`{items:[{messageId,conversationId,characterSlug,characterName,characterImageUrl,sender,messageType,snippet,favorite,regenerated,createdAt}],total,page,size,hasMore}`.
`q` ≥ 2 caracteres (`QUERY_TOO_SHORT`), sin distinguir mayúsculas ni acentos, tamaño máx. 50.

### Preferencias y escenarios
GET/PUT/DELETE `/me/characters/{slug}/preferences` (PUT reemplaza todo: `addressAs, communicationStyle, responseLength SHORT|MEDIUM|LONG, language, favoriteTopics, avoidTopics, useGlobalProfile, useMemories, chatBackground`) ·
PUT `/me/characters/{slug}/scenario` `{scenarioId, customText?}` · DELETE `/me/characters/{slug}/scenario` · GET `/scenarios`.
Errores: `UNKNOWN_SCENARIO`, `CUSTOM_SCENARIO_REQUIRED`, `CUSTOM_SCENARIO_INVALID`.

### Chat
POST `/chat/regenerate` `{characterSlug, messageId, clientMessageId}` → `ChatResponse` con `regenerated=true`, `replacedMessageId`. Consume 1 mensaje como un envío normal.
Errores: `NOT_REGENERABLE`, `NOT_LAST_REPLY` (409), `ALREADY_REGENERATED` (409), `MESSAGE_CHARACTER_MISMATCH`, más los del envío.

### Historial de conexión
GET `/relationships/{slug}/history` → `{current, levels:[{level,status,reachedAt}], conversationStartedAt, messagesExchanged, memoriesSaved}`.

### Admin (rol ADMIN)
GET `/admin/metrics` (incluye `paymentErrors.paypalSubscriptionsNeedsReview` y `paypalPackagesPartiallyRefunded`) · GET `/admin/payments?category=PENDING|CONFIRMED|CANCELLED|FAILED|REFUNDED&provider=PAYPAL|COINPAYMENTS&limit=&offset=` (paginación por `offset`; REFUNDED incluye PARTIALLY_REFUNDED; `issue` muestra "REVISAR: …" en suscripciones con conflicto) · GET `/admin/audit?userId=&page=&size=`.

## Endpoints existentes modificados
- `POST /chat/send`: `ChatResponse` agrega `userMessageId, aiMessageId, chargedFrom (PLAN|EXTRA|FREE_TRIAL|UNMETERED|NOT_CHARGED|DUPLICATE), planMessagesLimit, planMessagesUsed, planMessagesRemaining, messageCredits`. Nuevo `MESSAGE_IN_PROGRESS` (409) si el mismo `clientMessageId` sigue en curso; reenviar uno ya confirmado devuelve `DUPLICATE` sin cobrar. `MONTHLY_MESSAGE_LIMIT_REACHED` (403) solo cuando tampoco quedan adicionales, con `messageCredits` en el cuerpo. `AI_UNAVAILABLE`: no se cobra.
- `GET /conversations/{id}`: mensajes con `favorite`, `regenerated`; los reemplazados por regenerar no se listan.
- `GET /credits/balance`: `imageCredits, messageCredits, planMessagesLimit/Used/Remaining, messagePeriodResetAt, planImagesLimit/Used/Remaining, imagePeriodResetAt, extraMessagesUsableWithCurrentPlan`.
- `GET /credits/packages`: agrega `name, images, messages, currency, discountPercent, discountAmountMxn, available`.
- `GET /credits/transactions/me?creditType=IMAGE|MESSAGE`: cada movimiento con `creditType`, `reference`.
- Compras (`CreditPurchaseResponse`, CoinPayments): `messageCredits`, `benefitsDelivered`; estados `REFUNDED` y `PARTIALLY_REFUNDED`.
- Webhook PayPal `PAYMENT.CAPTURE.REFUNDED`: usa `amount.value`/`currency_code` del reembolso (parcial o total).
- `GET /payments/methods`: `paymentType, renewalInfo, availability, unavailableReason`; PayPal solo si está configurado.
- `GET /subscriptions/me`: `messageCredits`, `paymentMethod`, `nextRenewalAt`.
- `POST /admin/credits/adjust`: `{userId, amount (≠0), creditType IMAGE|MESSAGE, reason (obligatorio)}`; registra admin y saldo antes/después; 400 si deja negativo.
- `GET /admin/users`: agrega `messageCredits`.
