# HAREMS 2.0 — Pruebas

Todas ejecutadas en local (Windows) contra un PostgreSQL 16 desechable en el puerto 5544. Nada se
ejecutó contra producción.

## Backend
```
SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5544/harems_test \
HAREMS_IT_DB_URL=jdbc:postgresql://localhost:5544/harems_test HAREMS_IT_DB_USER=postgres HAREMS_IT_DB_PASSWORD=*** \
./mvnw -o test -Dtest='*Test,*Tests,*IT'
```
Resultado: **632 pruebas, 34 fallos, 0 errores**. Los 34 fallos son de prompts de imagen
(`ImagePromptBuilderTest`, `CharacterVisualIdentitiesAuditTest`, `WardrobeLeakageAndFramingTest`) y
**ya fallan igual en `main`** (verificado en un worktree de `main`; el paquete de imágenes no tiene
cambios en 2.0). Todas las pruebas de 2.0 pasan.

Pruebas nuevas/actualizadas: `MessageQuotaConcurrencyIT` (8, PostgreSQL real: 40 envíos simultáneos
→ exactamente 15 cobros; misma clave ×10 → 1 reserva; liberación idempotente; barrido de vencidas;
prueba gratis concurrente; entregas concurrentes con misma clave → 1; entrega vs gasto sin
actualizaciones perdidas; reversión tras uso parcial nunca negativa), `ChatServiceFreeTrialTest` (9,
incluye regenerar), `PayPalCreditServiceTest` (reembolso ×2 idempotente, reembolso legado, importe/moneda
distintos → revisión), `CoinPaymentsServiceTest` (50/120 mensajes), `UntrustedTextTest`,
`MemorySensitiveDataTest`, `PersonalContextBuilderTest` (6), `SearchTextTest` (3), estabilidad: IT
4 corridas sin bloqueos.

## Migraciones
Base vacía → Flyway V1–V3 + `ddl-auto=validate`: arranca (repetido tras el último cambio de V3).
Base legada + baseline 1 → V2+V3 + validate: arranca. V2/V3 re-ejecutadas: idempotentes.
`EnumCheckConstraintPatch` probado con un CHECK legado (agrega `REFUNDED`). `EXPLAIN` confirma uso de
`idx_messages_content_trgm`.

## Humo HTTP (backend local, 44/44 OK)
Registro, saldo inicial 0 mensajes, paquetes 50/120, perfil (rasgo inválido 400, consentimiento,
borrar campo, onboarding), recuerdos (crear, dato sensible rechazado, búsqueda sin acentos, borrar),
preferencias/escenarios, chat cobra 1 y reenvío con mismo id = DUPLICATE sin cobrar, personaje fuera
de prueba 403, favoritos (idempotente), búsqueda, anti-IDOR (404 / 0 resultados para otro usuario),
historial de conexión, métodos de pago, admin (403 a usuario normal, motivo obligatorio, +5 mensajes,
sin negativos, auditoría, métricas, pagos por estado), borrar perfil.

**Errores encontrados por el humo y corregidos**
1. Búsqueda → 500 (`could not determine data type of parameter`) con fechas nulas: ahora límites amplios.
2. Auditoría registraba ajustes rechazados: ahora se audita solo lo aplicado (con saldo antes→después).
3. Búsqueda sensible a acentos ("cafe" no hallaba "café"): `SearchText` + `translate()` y V3 alineada.
4. `snippet` usaba `"\s+"` (espacio literal en Java): corregido y revisado todo el código.
5. `function('translate')` sin tipo en HQL rompía el arranque: se usa `translate()` nativo.
Además, `UntrustedTextTest` detectó que `system:` a mitad de frase sobrevivía al saneado: corregido.

## Paridad web/móvil
`dart run --define=API_URL=http://localhost:8081/api tool/parity_check.dart` → **17/17 OK** (casos A–H).

## Web
`npx tsc --noEmit` limpio; `NEXT_PUBLIC_API_URL=http://localhost:8081/api npm run build` OK.
`eslint`: 1 error + 1 aviso **preexistentes** (`CreditosSuccessClient.tsx:33`, `ChatClient.tsx:212`).

## Móvil
`flutter analyze`: 0 errores, 0 avisos; 46 "info" de deprecación del SDK (`material.dart`), 39 previas
y las mismas en los 7 archivos nuevos. `flutter test`: **24/24 OK** (10 nuevas en `v2_models_test.dart`).
Los 4 avisos `warnIfMissed` de `admin_flow_test` también aparecen con el código original.

## Pendientes de prueba
- Recorrido visual en navegador (web) y en emulador/dispositivo (móvil).
- Pago real PayPal sandbox y CoinPayments de punta a punta con los nuevos paquetes.
- IA real (OpenRouter) influida por perfil/recuerdos/escenario: cubierto por pruebas del constructor
  de contexto, no con el modelo real.
- Prueba de carga con varias instancias reales (la IT simula concurrencia en una sola JVM con BD real).
