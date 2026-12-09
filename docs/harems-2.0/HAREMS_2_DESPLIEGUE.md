# HAREMS 2.0 — Despliegue

> **Render y Vercel despliegan automáticamente cada push a `main`** (verificado 2026-12-08: Vercel
> registra el despliegue de producción en GitHub; la API de producción ya respondía con los campos de
> 2.0). Un push a `main` ES un despliegue.

## Orden
1. **Respaldo** de la base de producción (`pg_dump -Fc`) y prueba de restauración en otra base.
2. Revisar `HAREMS_2_PENDIENTES.md` (credenciales, decisiones comerciales).
3. Push a `main` de `haremapi` y `haremsweb`: hecho el 2026-12-08 (ver `HAREMS_2_RELEASE_FINAL.md`).
4. **Backend (Render)** primero: es compatible con la web anterior (solo agrega campos).
   - Variables: sin nuevas obligatorias. Mantener `FLYWAY_ENABLED=false`, `JPA_DDL_AUTO=update`,
     `PAYPAL_SUBSCRIPTIONS_ENABLED` sin definir o `true` (planes con PayPal y cripto); si en Render quedó `false`, cambiarla. Confirmar `PAYPAL_PREMIUM_PLAN_ID`/`PAYPAL_VIP_PLAN_ID`/`PAYPAL_TRIAL_PLAN_ID`. Confirmar `JWT_SECRET` fuerte y `AI_PROVIDER=OPENROUTER`.
   - Al arrancar, Hibernate crea tablas/columnas nuevas y `EnumCheckConstraintPatch` amplía CHECKs
     (buscar `[DB-PATCH]` en el log).
   - Opcional: aplicar `V3__search_trigram_index.sql` manualmente (índice de búsqueda).
5. **Web (Vercel)**: `NEXT_PUBLIC_API_URL` sin cambios.
6. **Móvil**: compilar nuevo AAB (subir `versionCode`) solo tras revisar políticas de Google Play.

## Webhooks (sin cambios de URL)
- PayPal: `POST /api/payments/paypal/webhook` (`PAYPAL_WEBHOOK_ID`). Eventos de captura y **reembolso**
  (`PAYMENT.CAPTURE.REFUNDED`) deben estar suscritos para revertir paquetes.
- CoinPayments: `POST /api/payments/coinpayments/webhook` (`COINPAYMENTS_WEBHOOK_URL` exacta).

## Validaciones posteriores (smoke)
1. `GET /api/credits/packages` con sesión → `extra_10` 10/50, `extra_20` 20/120, precios $59/$99.
2. `GET /api/credits/balance` de un usuario existente → `messageCredits: 0`, imágenes intactas.
3. `GET /api/payments/methods` → solo PayPal (si configurado) y CoinPayments; ambos ofrecen planes y paquetes.
4. Enviar un mensaje con una cuenta de prueba → `chargedFrom` correcto, reserva `COMMITTED`.
5. Mi personalidad, recuerdo, favorito, búsqueda y escenario con la cuenta de prueba; luego borrarlos.
6. Admin: ajuste +1/−1 mensajes con motivo → aparece en Auditoría.
7. Log sin errores nuevos; `message_reservations` sin `RESERVED` antiguos (el barrido las libera).

## Reversión
Volver a la imagen/commit anterior en Render y Vercel. El esquema nuevo es aditivo y no rompe la
versión anterior; no borrar tablas ni columnas. Restaurar el respaldo solo ante corrupción de datos.
