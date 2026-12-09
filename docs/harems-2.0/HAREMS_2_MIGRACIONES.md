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
- `V1__baseline_schema.sql`: esquema completo **tal como lo genera Hibernate con las entidades de 2.0** (no el esquema previo a 2.0). Solo para instalaciones vacías.
- `V2__harems_2_0.sql`: delta idempotente (`IF NOT EXISTS`, `to_regclass`).
- `V3__search_trigram_index.sql`.
- `V4__memory_consent_default_off.sql`: `memory_enabled=false` donde `consent_updated_at IS NULL` (el usuario nunca decidió). Lo mismo hace `ConsentDefaultsPatch` al arrancar con `ddl-auto=update`.
- `V5__refunds_and_billing_review.sql`: `credit_purchases.refunded_amount`, estado `PARTIALLY_REFUNDED`, `payments.needs_review`/`review_reason`.

Validado en local (2026-12-08, PostgreSQL 16 desechable):
1. Base vacía → V1–V5 aplicadas + `ddl-auto=validate` → arranca.
2. Camino real de producción: esquema **generado por el código previo a 2.0** (ad544f6) con datos
   (usuario PREMIUM con 7 imágenes y 300 mensajes usados, compra extra_10, conversación) → arranque de
   2.0 en `update` (como Render hoy) → filas de perfil con el defecto viejo → arranque con Flyway
   `baseline 1` + `validate` → V2–V5 aplicadas, arranca; imágenes, plan, contador, mensajes y compra
   intactos; `message_credits=0`; V4 apagó la memoria solo del perfil sin consentimiento expreso y
   conservó el expreso; índice trigram creado; estado `PARTIALLY_REFUNDED` aceptado por el CHECK.
3. Se detectó y corrigió un V5 duplicado que quedaba en `target/` tras renombrarlo (Flyway lo
   rechaza: siempre compilar con `clean`).

**Estrategia gradual**: (1) desplegar 2.0 con `update` (ya ocurre); (2) `pg_dump --schema-only` de
producción y diff contra un esquema generado por V1–V5 en base vacía; (3) solo si coinciden (salvo
diferencias explicadas), `FLYWAY_ENABLED=true` + baseline 1 + `JPA_DDL_AUTO=validate`; (4) en adelante
todo cambio de esquema como migración nueva.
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
