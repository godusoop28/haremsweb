# HAREMS 2.0 — Implementación

Estado: **implementado, probado en local y subido a `main`** en `haremapi` y `haremsweb`
(2026-12-08, a pedido de la dueña). Si Render/Vercel despliegan automáticamente desde `main`, ya está
en producción: hacer las validaciones de `HAREMS_2_DESPLIEGUE.md`. La app móvil (`haremsmovil`) no tiene repositorio git: los
cambios están solo en la carpeta local. Ver `HAREMS_2_PENDIENTES.md` antes de dar la versión por cerrada.

## Funcionalidades

| Área | Qué hace | Dónde |
|---|---|---|
| Pagos | Solo PayPal y CoinPayments. PayPal se ofrece solo si tiene `PAYPAL_CLIENT_ID`/`SECRET`; planes y paquetes se pueden pagar con PayPal o con cripto (`PAYPAL_SUBSCRIPTIONS_ENABLED=true` por defecto desde 2026-12-08, decisión de la dueña; con `false` PayPal queda solo para paquetes). Los beneficios se entregan **solo** al confirmar el proveedor (captura/webhook/IPN), nunca por volver a la página de éxito. | `payment/*`, `PaymentMethodsController` |
| Paquetes | `extra_10` = 10 imágenes + 50 mensajes, $59 MXN (VIP $50.15). `extra_20` = 20 imágenes + 120 mensajes, $99 MXN (VIP $84.15). Descuento VIP 15 % (ya existía). Id, precio y beneficios definidos solo en backend. | `credit/ExtraCreditPackage` |
| Monedero de mensajes | Reserva → IA → confirmación/liberación. Bloqueo de la fila del perfil (`SELECT … FOR UPDATE`), idempotencia por `(user_id, request_key)`, barrido de reservas vencidas en cualquier instancia. Orden de cobro: cupo del plan → mensajes adicionales → prueba gratis. Nunca saldo negativo. | `quota/MessageQuotaService` |
| Reembolsos | PayPal: se acumula lo reembolsado. **Total** → REFUNDED y se retira el saldo aún disponible de imágenes y mensajes (nunca negativo; lo ya consumido queda anotado como "no recuperado", sin deuda ni bloqueo). **Parcial** → PARTIALLY_REFUNDED, no se retira nada y queda para revisión admin. Moneda distinta → revisión. CoinPayments: un reembolso después de entregar marca la orden para revisión (sin reversión automática: los reembolsos cripto los gestiona CoinPayments). | `PayPalCreditService`, `CoinPaymentsService` |
| Activación de planes | Toda activación (PayPal confirmación/webhook, entrega cripto) toma el candado del perfil (`SELECT … FOR UPDATE`). Si ya hay otra suscripción PayPal activa o un plan cripto vigente, NO se aplica el plan: el pago queda `needsReview` con el motivo, sin cancelar ni cobrar nada. | `PayPalService.activatePlan`, `CoinPaymentsFulfillmentService.deliverPlan` |
| Mi personalidad | Perfil opcional **solo de personalidad y gustos** (sin avatar ni aspecto físico; retirado el 2026-12-09, las columnas viejas quedan sin uso y la IA recibe la indicación de no suponer el aspecto del usuario) + dos consentimientos separados (usar perfil / usar recuerdos), ambos **apagados por defecto** (corregido en el cierre: la primera versión creaba `memory_enabled=true`; `ConsentDefaultsPatch`/V4 lo apaga solo donde el usuario nunca tocó sus permisos). El resumen de conversación se rige por el permiso de memoria. Bienvenida de 4 pasos, omitible y reanudable. | `persona/*` |
| Contexto para la IA | Preferencias del personaje, globales, escenario, perfil autorizado, recuerdos pertinentes y resumen, en ese orden, después de las reglas de seguridad e identidad. Texto del usuario saneado (`UntrustedText`) y delimitado como DATOS; directivas de estilo solo desde catálogo. Límite `CHAT_CONTEXT_MAX_CHARS`. | `ai/context/PersonalContextBuilder` |
| Memoria | Recuerdos guardados **por decisión del usuario** (desde un mensaje o a mano), globales o por personaje, editables y borrables. Rechazo de datos sensibles (tarjetas, CLABE, contraseñas, documentos). Resumen automático opcional, apagado (`MEMORY_SUMMARY_ENABLED=false`) por costo. | `memory/*` |
| Preferencias y escenarios | Por personaje: cómo llamarte, largo, estilo, idioma, temas, usar perfil/recuerdos; catálogo de escenarios + personalizado. | `chatprefs/*` |
| Favoritos | Marcar/quitar mensajes; lista paginada. | `favorite/*` |
| Búsqueda | Paginada en backend, solo conversaciones propias, sin distinguir mayúsculas ni acentos, índice trigram (V3). | `conversation/ConversationSearchService` |
| Regenerar | Solo la última respuesta; el cliente **avisa antes** de consumir 1 mensaje. La respuesta anterior queda marcada `superseded_at` (no se borra). | `ChatService.regenerate` |
| Historial de conexión | Niveles alcanzados con fecha. | `relationship/ConnectionLevelEvent*` |
| Dashboard | Tarjetas separadas: mensajes del plan, mensajes adicionales, imágenes del plan, imágenes adicionales. | web `dashboard`, móvil `profile_tab` |
| Admin | Ajuste de imágenes **o** mensajes con motivo obligatorio (≥5), confirmación, admin responsable registrado, sin negativos; auditoría solo de ajustes aplicados; pagos por estado; métricas reales; registro de auditoría. | `admin/*`, `audit/*` |
| Privacidad | Al eliminar la cuenta se borran perfil, recuerdos, favoritos y preferencias. El admin no ve "Mi personalidad" ni recuerdos. | `account/PersonalDataEraser` |
| Formato de chat | Acciones *entre asteriscos* en cursiva tenue y diálogo normal, en web (`RoleplayText.tsx`) y ahora también en Flutter (`widgets/roleplay_text.dart`, misma lógica y mismos casos de prueba). |  |
| Paridad web/móvil | Backend como única fuente; recarga al volver (web `useRefreshOnFocus`, móvil `ResumeRefresh` + shell). Casos A–H verificados (ver Pruebas). | — |

## Decisiones técnicas
- **Esquema**: se sigue con `ddl-auto=update` (como producción hoy). Hibernate no amplía `CHECK` de enums, por eso `EnumCheckConstraintPatch` los amplía al arrancar (solo PostgreSQL). Flyway queda preparado (V1 base, V2 delta idempotente, V3 índice) pero **desactivado** (`FLYWAY_ENABLED=false`).
- **Usuarios existentes**: `message_credits` empieza en 0; no se conceden mensajes retroactivos. No se borra ninguna columna ni dato.
- **PUT de perfil y preferencias reemplaza el recurso completo**: web y móvil envían siempre el objeto completo (móvil: `Persona.toRequest`, `CharacterPreferences.toRequest`) para no borrar campos que solo edita el otro cliente (p. ej. zona horaria, fondo).
- **Sin SSE/WebSockets**: recarga al recuperar foco y sincronización periódica existente del chat móvil; suficiente para los casos A–H sin infraestructura nueva.
- **Móvil y tiendas**: no se agregó ningún método de pago nuevo en la app (ver Pendientes).
- **Voz, notas de audio, llamadas, videollamadas, síntesis/transcripción**: fuera de alcance definitivo; no hay botones ni textos que los prometan. Punto de extensión: `PersonalContextBuilder` (contexto), `MessageQuotaService.reserve(…, ReservationKind, …)` (nuevo tipo de consumo) y `CreditType` (nuevo saldo).

## Archivos
Lista exacta: `git status` en `haremapi` y `haremsweb` (rama `harems-2.0`). Nuevos en backend:
`persona/`, `memory/`, `favorite/`, `chatprefs/`, `quota/`, `audit/`, `ai/context/`, `common/text/`
(`UntrustedText`, `SearchText`), `config/db/EnumCheckConstraintPatch`, `account/PersonalDataEraser`,
`admin/AdminInsightsController`, `relationship/ConnectionHistoryController` + `ConnectionLevelEvent*`,
`conversation/ConversationSearchService`, `credit/CreditType`, `db/migration/V1–V3`.
Web nuevos: `app/{mi-personalidad,bienvenida,recuerdos,favoritos,buscar}`, `app/admin/{pagos,metricas,auditoria}`,
`components/v2/*`, `lib/useRefreshOnFocus.ts`, `.env.example`.
Móvil (sin git) nuevos: `lib/core/models_v2.dart`, `lib/state/resume_refresh.dart`,
`lib/widgets/v2_widgets.dart`, `lib/screens/v2/*` (persona, onboarding, memories, favorites, search),
`lib/screens/chat/character_settings_sheet.dart`, `test/v2_models_test.dart`, `tool/parity_check.dart`;
modificados: `app_router`, `core/api`, `core/models`, `data/plans_data` (texto VIP 10 %→15 %, igual que backend/web),
`screens/{chat,payments/credits,payments/payment_result,profile,admin}`.

## Entidades nuevas
`UserPersona`, `UserMemory`, `ConversationSummary`, `CharacterPreference`, `FavoriteMessage`,
`MessageReservation`, `ConnectionLevelEvent`, `AdminAuditLog`. Columnas nuevas en `profiles`,
`credit_transactions`, `credit_purchases`, `coinpayments_orders`, `messages` (ver Migraciones).
