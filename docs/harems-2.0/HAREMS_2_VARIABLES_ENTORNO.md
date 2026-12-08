# HAREMS 2.0 — Variables de entorno

Plantillas sin secretos: `haremapi/.env.example` (todas las variables de `application.yml`) y
`haremsweb/.env.example`. **Nunca** poner valores reales en estos archivos ni en la documentación.

## Nuevas (backend)
| Variable | Defecto | Uso |
|---|---|---|
| `FLYWAY_ENABLED` | `false` | Activa Flyway. Ver Migraciones antes de activarlo. |
| `FLYWAY_BASELINE_ON_MIGRATE` | `false` | Solo en una base existente ya validada contra V1. |
| `FLYWAY_BASELINE_VERSION` | `1` | Versión de baseline. |
| `JPA_DDL_AUTO` | `update` | `update` (actual) o `validate` con Flyway. Nunca `create`/`create-drop`. |
| `CHAT_RESERVATION_TTL_SECONDS` | `300` | Vida máxima de una reserva de mensaje. |
| `CHAT_RESERVATION_SWEEP_INTERVAL_MS` | `60000` | Frecuencia del barrido de reservas vencidas. |
| `CHAT_CONTEXT_MAX_CHARS` | `1800` | Tope del contexto personal enviado a la IA. |
| `MEMORY_MAX_PER_REQUEST` | `5` | Recuerdos por mensaje. |
| `MEMORY_MAX_CHARS` | `700` | Caracteres de recuerdos por mensaje. |
| `MEMORY_MAX_PER_USER` | `500` | Recuerdos activos por usuario. |
| `MEMORY_SUMMARY_ENABLED` | `false` | Resumen automático (llamadas extra a la IA = costo). |
| `MEMORY_SUMMARY_EVERY_MESSAGES` | `20` | Frecuencia del resumen si se activa. |

## Existentes relevantes
- `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID`, `PAYPAL_MODE` (`sandbox`|`live`): sin id+secreto PayPal no aparece como método.
- `PAYPAL_SUBSCRIPTIONS_ENABLED` (defecto `true` desde 2026-12-08): planes con PayPal además de cripto. `false` = PayPal solo para paquetes.
- `COINPAYMENTS_*`: sin cambios.
- `JWT_SECRET`: obligatorio en producción (el valor por defecto del yml es inseguro); recomendado `JWT_REQUIRE_STRONG_SECRET=true`.
- `AI_PROVIDER=OPENROUTER` en producción. `SIMULATED` solo en desarrollo (respuestas de prueba que **sí** cuentan como respuesta: no usar en producción).

## Render (backend)
Las existentes + las nuevas solo si se quiere cambiar el valor por defecto. Mínimo para 2.0: nada nuevo obligatorio.

## Vercel (web)
`NEXT_PUBLIC_API_URL` (obligatoria al compilar). Sin variables nuevas.

## Móvil
`--dart-define=API_URL=…` y `WEB_URL=…` (sin cambios). Por defecto apunta a producción.

## Pruebas
- `HAREMS_IT_DB_URL`, `HAREMS_IT_DB_USER`, `HAREMS_IT_DB_PASSWORD`: activan `MessageQuotaConcurrencyIT` contra un PostgreSQL desechable.
- `SPRING_DATASOURCE_URL` para `contextLoads`.
- `tool/parity_check.dart`: `API_URL` local, `PARITY_PSQL`, `PARITY_DB`, `PGPASSWORD`. Se niega a correr contra un host que no sea localhost.
