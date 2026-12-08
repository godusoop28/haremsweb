# HAREMS 2.0 — Migraciones

## Cambios de esquema (solo agregan; nada se borra)
**Tablas nuevas**: `user_personas` (único por usuario), `user_memories`, `conversation_summaries`
(única por conversación), `character_preferences` (único usuario+personaje), `favorite_messages`
(único usuario+mensaje), `message_reservations` (único usuario+request_key), `connection_level_events`
(único usuario+personaje+nivel), `admin_audit_log`.

**Columnas nuevas**
- `profiles.message_credits integer not null default 0`
- `credit_transactions.credit_type` (`IMAGE`|`MESSAGE`, anteriores = IMAGE), `reference`, `admin_user_id`
- `credit_purchases.message_credits`, `benefits_delivered`; estado admite `REFUNDED`
- `coinpayments_orders.message_credits`
- `messages.regenerated`, `regenerated_from_id`, `superseded_at`

**Índices**: `idx_credit_tx_user_created`, `idx_messages_conversation_created`,
`idx_messages_content_trgm` (GIN trigram sobre `translate(lower(content), …)`; requiere `pg_trgm`,
si no hay permiso la migración no falla y la búsqueda funciona sin índice).

## Cómo se aplica hoy
Producción usa `ddl-auto=update`: Hibernate crea tablas/columnas nuevas al arrancar y
`EnumCheckConstraintPatch` amplía los `CHECK` de enums (Hibernate no lo hace). El índice trigram
**no** lo crea Hibernate: aplicarlo con V3 manualmente (es idempotente) si se quiere acelerar la búsqueda.

## Flyway (preparado, desactivado)
- `V1__baseline_schema.sql`: esquema completo previo a 2.0 (de `pg_dump` del esquema de Hibernate).
- `V2__harems_2_0.sql`: delta idempotente (`IF NOT EXISTS`, `to_regclass`).
- `V3__search_trigram_index.sql`.

Validado en local: base vacía → V1–V3 aplicadas + `ddl-auto=validate` arranca OK (repetido tras el
último cambio de V3); base "legada" (sin lo de 2.0) con baseline 1 → V2+V3 aplicadas + validate OK;
re-ejecutar V2/V3 a mano no cambia nada.

**En producción no hacer baseline sin antes comparar el esquema real con V1** (`pg_dump --schema-only`
y diff). Si coinciden: `FLYWAY_ENABLED=true FLYWAY_BASELINE_ON_MIGRATE=true FLYWAY_BASELINE_VERSION=1`.

## Usuarios existentes
Conservan todo: conversaciones, imágenes, suscripciones, compras, créditos de imagen. Empiezan con
**0 mensajes adicionales** (sin retroactivos). Compras previas sin `message_credits` se muestran como
"solo imágenes".

## Respaldo
Antes de desplegar: respaldo completo (`pg_dump -Fc`) y verificar que restaura en una base aparte.

## Reversión
- Código: volver a desplegar la versión anterior. Las tablas/columnas nuevas no molestan al código
  anterior (son adicionales; `message_credits` tiene default).
- Datos: no hace falta borrar nada. Si se exigiera, `DROP` de las tablas nuevas y columnas nuevas,
  **solo con autorización y tras respaldo** (pierde perfiles, recuerdos, favoritos y saldos de mensajes).
- Los `CHECK` ampliados no afectan al código anterior.
