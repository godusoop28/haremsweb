# HAREMS 2.0 — Paridad web / móvil

Móvil = app Flutter `haremsmovil` (carpeta local, **sin repositorio git**). Backend = única fuente de
verdad: ningún cliente calcula precios, beneficios ni saldos.

| Funcionalidad | Web | Móvil | Backend | Persistencia | Sincronización | Pruebas |
|---|---|---|---|---|---|---|
| Paquetes con imágenes + mensajes | ✅ `/creditos` | ✅ Paquetes adicionales | ✅ | BD | al volver a la app/pestaña | unit + humo + paridad A |
| Saldos plan vs adicionales | ✅ dashboard | ✅ Perfil (6 tarjetas) | ✅ `/credits/balance` | BD | foco/reanudar, tras cada envío | humo + paridad A/B |
| Cobro de mensajes concurrente | ✅ | ✅ | ✅ reservas | BD | — | IT concurrencia + paridad G |
| Mi personalidad + permisos | ✅ | ✅ | ✅ | BD | al abrir/reanudar (sin pisar edición) | humo + paridad C |
| Bienvenida 4 pasos | ✅ tras registro/verificación | ✅ desde aviso en Perfil | ✅ estado en BD | BD | se retoma en cualquier dispositivo | manual pendiente |
| Recuerdos (crear/editar/borrar/buscar) | ✅ | ✅ | ✅ | BD | al reanudar | humo + paridad D/F |
| Guardar recuerdo desde mensaje | ✅ | ✅ (mantener presionado) | ✅ | BD | — | compilación |
| Favoritos | ✅ | ✅ lista + estrella en chat | ✅ | BD | al reanudar y en la sincronización del chat | humo + paridad E |
| Búsqueda en conversaciones | ✅ | ✅ | ✅ paginada | BD + índice | — | humo |
| Regenerar (con aviso previo) | ✅ | ✅ | ✅ | BD | — | unit (ChatService) |
| Preferencias por personaje | ✅ | ✅ hoja de ajustes | ✅ | BD | al abrir chat/reanudar | humo + paridad H |
| Escenarios | ✅ | ✅ (banner + terminar) | ✅ | BD | ídem | humo |
| Historial de conexión | ✅ | ✅ | ✅ | BD | — | humo |
| Admin: ajuste imágenes/mensajes con motivo | ✅ | ✅ | ✅ auditado | BD | — | humo |
| Admin: métricas, pagos (estado + proveedor, paginación), auditoría (paginada) | ✅ | ✅ pestañas Pagos / Métricas / Auditoría | ✅ | BD | al abrir / deslizar para recargar | humo (API) + pruebas de modelos |
| Admin: historial de movimientos de créditos con filtros y páginas | ✅ | ✅ | ✅ | BD | — | humo |
| Formato de chat (acciones / diálogo) | ✅ | ✅ (`roleplay_text.dart`) | — | — | — | 7 pruebas Dart con los casos de la web |
| Permiso de memoria apagado: aviso en Mis recuerdos | ✅ | ✅ | ✅ | BD | al volver | compilación |
| Preferencias visuales (`/me/persona/ui`) | ✅ | ❌ (la app tiene sus propios temas) | ✅ | BD | — | — |
| Compra con CoinPayments | ✅ | ❌ (no se agregó: reglas de tienda) | ✅ | BD | — | unit |

## Casos obligatorios (verificados con `tool/parity_check.dart`, 17/17 OK)
A. Pack 2 acreditado → móvil ve 20 imágenes y 120 mensajes. *En local se acreditó por ajuste admin;
la entrega real tras pago PayPal/CoinPayments está cubierta por pruebas unitarias.*
B. 20 mensajes desde móvil con plan agotado → los 20 cobrados de adicionales; la web ve 100.
C. Bio desde web → visible en móvil (y guardar desde móvil no borra la zona horaria elegida en web).
D. Recuerdo desde móvil → la web lo encuentra (búsqueda sin acentos).
E. Favorito desde web → aparece en la lista móvil y como favorito en el chat móvil.
F. Recuerdo borrado en móvil → la web no lo muestra y queda inactivo para la IA.
G. 10 envíos web + 10 móvil simultáneos con 5 adicionales → exactamente 5 cobrados, saldo 0, sin reservas colgadas.
H. Preferencia guardada desde móvil → la ve la web y está en BD (el backend la usa para cualquier dispositivo).

## Excepciones por canal de distribución
- Compra con CoinPayments solo en web (no se agregó a la app por reglas de tienda).
- Preferencias visuales web (`/me/persona/ui`): la app tiene su propio tema.

## Limitaciones reales
- La UI móvil no se probó en emulador/dispositivo (se verificó con `flutter analyze`,
  24 pruebas y el script de paridad sobre la capa de datos real de la app).
- La UI web no se recorrió en navegador (compila, `tsc` limpio, `next build` OK, humo de API OK).
- Sin tiempo real (SSE/WebSockets): los cambios de otro dispositivo aparecen al volver a la
  pantalla/app o en la sincronización periódica del chat móvil (7 s).
