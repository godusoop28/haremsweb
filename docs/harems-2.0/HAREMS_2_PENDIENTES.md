# HAREMS 2.0 — Pendientes (cierre 2026-12-08)

HAREMS 2.0 **no se declara completamente probado**: faltan las verificaciones ⚠️.

## Requieren intervención humana
- ⚠️ **Autorización comercial de PayPal**: los planes y paquetes con PayPal están ACTIVOS por decisión
  expresa de la dueña (2026-12-08). PayPal restringe la venta de contenido adulto sin aprobación previa.
  Si no existe esa autorización, poner `PAYPAL_SUBSCRIPTIONS_ENABLED=false` en Render (efecto inmediato,
  sin desplegar) y valorar quitar PayPal también de paquetes.
- ⚠️ **JWT_SECRET**: `application.yml` trae un valor por defecto que está en el historial del repo.
  Confirmar en Render que `JWT_SECRET` está definido con un valor fuerte y activar
  `JWT_REQUIRE_STRONG_SECRET=true`. No se pudo verificar desde aquí (sin acceso a Render).
- ⚠️ **Rotación de credenciales compartidas** (zips, `.env.local`, capturas o chats): PayPal, CoinPayments,
  OpenRouter, Runware, Resend/correo, PostgreSQL, JWT. No se rotó nada (requiere autorización). El escaneo
  de los repos y su historial no encontró llaves reales versionadas.
- ⚠️ **`haremsweb` es un repositorio PÚBLICO** en GitHub. Su historial está limpio de secretos, pero
  revela código y lógica comercial; valorar hacerlo privado.
- **Respaldo de producción**: no hay acceso desde aquí. Confirmar respaldos automáticos de la base en
  Render y hacer un `pg_dump -Fc` antes de activar Flyway.
- **Pagos con revisión**: suscripciones con conflicto (`needsReview`) y reembolsos parciales aparecen en
  Admin → Pagos / Métricas. Decidir caso por caso (no hay política automática de deuda ni bloqueo).
- **Firma y publicación de la app**: no se compiló AAB firmado ni se publicó en tiendas.

## Pruebas pendientes
- ⚠️ Recorrido visual web (360×800 … 1920×1080) y app en emulador/dispositivo, con capturas.
- ⚠️ IA real con perfil ficticio (nombre, profesión, temas a evitar) y verificación de que al quitar el
  permiso no se usa.
- ⚠️ PayPal sandbox (Premium, VIP, renovación, cancelación, Pack 1/2, reembolsos) y CoinPayments con su
  mecanismo de pruebas.
- Sincronización con la misma cuenta abierta en web y app a la vez (cubierta a nivel API: 17/17).

## Decisiones comerciales a confirmar
- Mensajes adicionales solo con Premium/VIP agotado; con FREE/TRIAL se conservan sin usarse.
- Regenerar consume 1 mensaje.
- Reembolso total: se retira lo que queda; lo consumido se anota como no recuperado.
- Reembolso parcial y reembolsos cripto: revisión manual.

## Móvil / tiendas
- Google Play: la app cobra con PayPal dentro de un WebView y tiene contenido adulto; ambas cosas chocan
  con sus políticas (decisión previa de la dueña, con aviso). No se agregaron métodos de pago a la app.
- Deprecación `material.dart` → `material_ui` (Flutter 3.50) sin migrar (ver Pruebas).
- La bienvenida se ofrece con un aviso en Perfil (no se abre sola tras registrarse).

## Configuración
- Flyway preparado (V1–V5) y desactivado en producción; seguir la estrategia de `HAREMS_2_MIGRACIONES.md`.
- `MEMORY_SUMMARY_ENABLED=false`: activarlo implica una llamada extra a la IA cada 20 mensajes por
  conversación (costo) y solo se usa si el usuario activó el permiso de memoria.

## Fuera de alcance (definitivo)
Voz, notas de audio, llamadas, videollamadas, síntesis/transcripción, nuevos proveedores multimedia o
de pago, conversión de tarjeta a cripto.
