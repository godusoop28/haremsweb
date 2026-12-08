# HAREMS 2.0 — Pendientes

La versión **no está terminada para producción** mientras sigan abiertos los puntos marcados ⚠️.

## Requieren autorización
- ⚠️ **Validar producción**: subido a `main` el 2026-12-08. Revisar los logs de Render y Vercel y correr las validaciones de `HAREMS_2_DESPLIEGUE.md`. Antes no se hizo respaldo de la base desde esta sesión.
- ⚠️ **Rotación de credenciales**: cualquier credencial que se haya compartido (chats, zips como
  `haremapi.zip`/`haremsweb.zip`, `.env.local`, capturas) debe considerarse comprometida y rotarse.
  No se rotó nada (requiere autorización). Confirmar también que producción usa un `JWT_SECRET`
  fuerte: el valor por defecto de `application.yml` es inseguro y `JWT_REQUIRE_STRONG_SECRET=false`.
- Planes con PayPal reactivados por decisión de la dueña (2026-12-08). Riesgo: PayPal limita cuentas que venden contenido adulto sin aprobación previa; revisar su política de uso aceptable.
- **Activar Flyway** en producción: requiere comparar el esquema real con V1 antes del baseline.
- **Resumen automático de conversación** (`MEMORY_SUMMARY_ENABLED`): implica costo de IA.

## Decisiones comerciales a confirmar
- Los mensajes adicionales solo se consumen con plan Premium/VIP agotado; con FREE/TRIAL se
  conservan sin usarse. No amplían la prueba gratis ni desbloquean personajes.
- Regenerar consume 1 mensaje igual que un envío.
- Reembolso de un paquete: se revierte hasta el saldo disponible (lo ya gastado no se cobra de nuevo).

## Móvil
- ⚠️ `haremsmovil` **no tiene repositorio git**. Los cambios solo existen en la carpeta local
  (copia del código anterior a 2.0 en `harem/haremsmovil-respaldo-antes-2.0/`). Recomendado:
  crear un repositorio privado y versionarlo.
- ⚠️ **Políticas de Google Play**: la app ya cobra con PayPal dentro de un WebView y tiene contenido
  adulto; ambas cosas chocan con las políticas de Play (decisión previa de la dueña, con aviso). En
  2.0 no se agregaron métodos de pago nuevos a la app (CoinPayments solo en web).
- Sin pantallas de admin de métricas/pagos/auditoría ni preferencias visuales (solo web).
- La bienvenida no se abre sola tras registrarse; se ofrece con un aviso en Perfil.
- No probada en emulador/dispositivo en esta sesión.

## Calidad / pruebas
- 34 pruebas de prompts de imagen fallan desde antes de 2.0 (también en `main`).
- `eslint` web: 1 error y 1 aviso preexistentes.
- Probar pagos reales en sandbox (PayPal y CoinPayments) con los paquetes nuevos.
- Verificar con el modelo real que el contexto autorizado mejora las respuestas.
- Avisos preexistentes de Hibernate al arrancar (`alter column status … default` en `image_generations`): no relacionados con 2.0.

## Fuera de alcance
- Voz y llamadas. Puntos de extensión: `PersonalContextBuilder`, `ReservationKind` en
  `MessageQuotaService.reserve`, `CreditType`.
- Extracción automática de recuerdos por IA: se eligió guardado explícito por el usuario
  (privacidad y consentimiento); el resumen opcional cubre la continuidad.
- Tiempo real (SSE/WebSockets).
