# HAREMS 2.0 — Release final (2026-12-09)

## Resumen
HAREMS 2.0 está integrado y subido a `main` en los tres repositorios. El cierre corrigió un error de
privacidad (permiso de memoria encendido por defecto), agregó reembolsos parciales y protección contra
dobles activaciones de plan, resolvió las 34 pruebas de imagen (2 errores reales), dejó ESLint en cero
y completó la paridad de administración y del formato de chat en Flutter. **No se declara completamente
probado**: faltan pruebas visuales, IA real y pagos sandbox (ver Pendientes).

## Funcionalidades entregadas
Paquetes `extra_10` (10 imágenes + 50 mensajes, $59 / VIP $50.15) y `extra_20` (20 + 120, $99 / VIP
$84.15) entregados juntos; monedero de mensajes con reservas; Mi personalidad con dos permisos
apagados por defecto; bienvenida; recuerdos; favoritos; búsqueda; preferencias y escenarios por
personaje; historial de conexión; regenerar con aviso; dashboard con saldos separados; administración
(ajustes auditados, pagos por estado y proveedor, métricas, auditoría) en web y app.

## Correcciones del cierre
| Problema | Corrección |
|---|---|
| `memory_enabled=true` por defecto (entidad, insert) y "sin perfil = memoria permitida" | Apagado por defecto; `ConsentDefaultsPatch` + V4 corrigen solo perfiles sin consentimiento expreso; resumen sujeto al permiso y borrado al eliminar cuenta |
| Cualquier reembolso PayPal se trataba como total | Acumulado + `PARTIALLY_REFUNDED` + revisión; lo no recuperado queda anotado |
| Dos activaciones de plan simultáneas podían aplicarse ambas | Candado del perfil en PayPal y CoinPayments; el segundo pago queda `needsReview` sin cancelar ni cobrar |
| Negativo SAFE sin `bikini`/`swimwear`; "tennis" en la identidad de Elena | Restaurado / corregido |
| 30 pruebas de imagen con expectativas antiguas | Actualizadas a la redacción vigente sin reducir controles |
| ESLint 1 error + 1 aviso | Corregidos |
| Flutter sin formato acción/diálogo | `roleplay_text.dart` con la lógica de la web |
| Flutter sin métricas/pagos/auditoría | Pestañas nativas con filtros y paginación |
| Docs decían que V1 era el esquema previo a 2.0 | Corregido (V1 = esquema completo de 2.0) |

## Pruebas reales
Backend 642/642 (incluye IT de concurrencia contra PostgreSQL real) · imágenes 344/344 · web tsc,
ESLint 0/0, build OK · Flutter analyze 0 errores/avisos (48 info de deprecación del SDK) y 33/33 ·
migraciones: base vacía V1–V5 y camino real desde el esquema previo a 2.0 con datos, ambos OK.
Simulado: cliente PayPal/CoinPayments en pruebas. Real: PostgreSQL, candados, migraciones.

## Estado por área
- **Migraciones**: producción sigue con `ddl-auto=update`; Flyway V1–V5 listo y desactivado.
- **PayPal**: planes y paquetes activos (decisión de la dueña); reembolsos parciales y conflictos a revisión. Sin prueba sandbox.
- **CoinPayments**: sin cambios funcionales salvo el candado en la entrega de planes. Sin prueba con el proveedor.
- **Web**: desplegada por Vercel (b40a44f, "Deployment has completed").
- **Móvil**: repositorio privado creado; sin compilación firmada ni publicación.
- **Administración**: paridad web/app.

## Repositorios
| Repo | Visibilidad | Commit en `main` | Rama | Push |
|---|---|---|---|---|
| godusoop28/haremapi | privado | 5702dcd (código; este documento va en el commit siguiente) | `harems-2.0` | OK, remoto coincide |
| godusoop28/haremsweb | **público** | b40a44f | `harems-2.0` | OK, remoto coincide |
| godusoop28/haremsmovil | privado (creado hoy) | 5decda7 | `main` | OK, remoto coincide |
Sin force push, sin reescritura de historial, sin secretos (escaneo de árbol e historial limpio).

## Despliegue verificable
- Vercel: despliegue de producción de b40a44f completado (estado en GitHub).
- Render: despliega `main` automáticamente (la API ya servía 2.0 tras el push anterior). La API responde
  200, pero **no hay acceso a Render para confirmar que 5702dcd terminó de desplegarse**. Revisar en el
  panel de Render que el despliegue de 5702dcd terminó y buscar `[DB-PATCH]` en el log.

## Variables de entorno pendientes (Render)
`JWT_SECRET` fuerte + `JWT_REQUIRE_STRONG_SECRET=true` (confirmar); `PAYPAL_SUBSCRIPTIONS_ENABLED`
según autorización de PayPal; `PAYPAL_PREMIUM_PLAN_ID`/`PAYPAL_VIP_PLAN_ID`/`PAYPAL_TRIAL_PLAN_ID`;
webhook PayPal suscrito a `PAYMENT.CAPTURE.REFUNDED`. Nada nuevo obligatorio.

## Limitaciones y riesgos
Ver `HAREMS_2_PENDIENTES.md`: autorización comercial de PayPal, JWT por defecto en historial,
credenciales compartidas sin rotar, repo web público, políticas de Google Play, pruebas visuales / IA
real / sandbox sin ejecutar, migración `material_ui` sin hacer.
