# HAREMS 2.0 — Pruebas (cierre 2026-12-08)

Todo se ejecutó en local (Windows) contra PostgreSQL 16 desechable (puerto 5544). Nada se ejecutó
contra producción salvo lecturas públicas de solo consulta. Se distingue lo simulado de lo real.

## Backend (`haremapi`)
```
HAREMS_IT_DB_URL=jdbc:postgresql://localhost:5544/harems_test SPRING_DATASOURCE_URL=... \
./mvnw -o test -Dtest='*Test,*Tests,*IT'
```
**642 pruebas, 0 fallos, 0 errores (BUILD SUCCESS).**

### Las 34 pruebas de imagen que fallaban (análisis individual)
Causa común: el commit `2b00b6b` (2026-09-13, otro desarrollador) cambió los prompts sin actualizar pruebas.
| Grupo | Pruebas | Clasificación | Acción |
|---|---|---|---|
| "no second subject" → código dice "no secondary subject" | 16 | Expectativa antigua (mismo concepto, otra redacción) | Se actualizó la expectativa a la redacción vigente |
| SAFE "casual everyday outfit" → "fully clothed attractive fashion portrait" | 14 (positivo) | Cambio legítimo de estilo | La prueba ahora exige "fully clothed", "all intimate areas covered by real clothing" y "no nudity" (garantía de seguridad completa) |
| SAFE: el negativo había perdido "bikini" y "swimwear" | 14 (negativo, mismas pruebas) | **Error real: control de seguridad debilitado** | Se restauraron `bikini, swimwear` en el negativo SAFE (código) |
| Elena: "tennis-athlete physique" en la identidad base | 4 | **Error real: fuga de vestuario a NUDE/EXPLICIT** | Código: "professional-athlete physique" |
Resultado: 344 pruebas de imagen OK. Ninguna prueba se eliminó ni desactivó.

### Nuevas en el cierre
- `PayPalCreditServiceTest` (15): reembolso parcial → PARTIALLY_REFUNDED sin retirar; el reembolso que completa el total retira una sola vez; moneda distinta → revisión; reembolso total tras consumo parcial anota lo no recuperado.
- `SubscriptionActivationConcurrencyIT` (PostgreSQL real, cliente PayPal simulado): 5 rondas de dos suscripciones PayPal confirmadas a la vez → exactamente 1 plan aplicado y 1 pago `needsReview`; una activación PayPal no pisa un plan cripto vigente.
- `MessageQuotaConcurrencyIT` (10, PostgreSQL real): + respuesta de IA tras el barrido de la reserva → cobrada una vez (confirmación duplicada no cobra); + renovación del periodo con reserva en vuelo → no devuelve al periodo nuevo ni deja negativos.
- `PersonalContextBuilderTest` (9): perfil nuevo con ambos permisos apagados; sin perfil no hay recuerdos ni resumen; revocar memoria quita también el resumen.

## Migraciones
Base vacía → V1–V5 + validate OK. Camino real (esquema generado por el código previo a 2.0 + datos →
2.0 en `update` → Flyway baseline 1 + validate) OK con datos intactos. Detalle en `HAREMS_2_MIGRACIONES.md`.

## Humo HTTP y paridad (sesión anterior, mismo backend salvo los cambios de cierre)
Humo 44/44 y `tool/parity_check.dart` 17/17 (casos A–H) — capa de API/datos, no interfaz.

## Web (`haremsweb`)
`npx tsc --noEmit` OK · `npx eslint .` **0 errores, 0 avisos** (corregidos el setState en efecto de
`CreditosSuccessClient` y la dependencia de `ChatClient`) · `npm run build` OK.

## Flutter (`haremsmovil`)
`flutter analyze`: 0 errores, 0 avisos; 48 "info", todos la deprecación de Flutter 3.50 de
`package:flutter/material.dart` → paquete `material_ui`. **No se migró**: `material_ui` es una copia
separada de la librería (no un reexport); los widgets de paquetes de terceros seguirían en la librería
vieja y leerían otro `Theme`, además de exigir subir el SDK de Dart. Sin pruebas visuales no es seguro.
`dart fix --apply` trae la migración automática cuando se decida.
`flutter test`: **33/33 OK** (incluye 7 de formato de roleplay idénticas a la web y 2 de modelos admin; el informe anterior decía 36 por error).

## NO ejecutado (limitaciones reales)
- **Pruebas visuales en navegador y en emulador/dispositivo**: no realizadas. El backend y PostgreSQL
  locales fueron detenidos por el sistema por memoria baja antes de empezarlas; no hay emulador
  configurado. No hay capturas.
- **IA real (OpenRouter) con perfil ficticio**: no realizada (requiere el backend local). La
  personalización está cubierta por pruebas del constructor de contexto, no con el modelo.
- **PayPal sandbox y CoinPayments reales**: no hay credenciales sandbox en el entorno; no se usaron
  credenciales live. Todo lo de pagos es unitario/integración con cliente simulado.
- Carga con varias instancias reales del backend (la concurrencia se probó con hilos en una JVM y
  candados reales de PostgreSQL).
