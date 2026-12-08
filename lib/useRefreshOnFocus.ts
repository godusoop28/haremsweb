"use client";

import { useEffect, useRef } from "react";

/**
 * HAREMS 2.0 — paridad web/app: el backend es la única fuente de verdad. Al volver a la pestaña
 * (o recuperar el foco) se vuelve a pedir el estado, para que un consumo o una compra hechos en la
 * app móvil se reflejen aquí sin recargar. Limitado a una llamada cada `minIntervalMs`.
 */
export function useRefreshOnFocus(callback: () => void, minIntervalMs = 5000) {
  const cb = useRef(callback);
  const last = useRef(0);

  useEffect(() => {
    cb.current = callback;
  }, [callback]);

  useEffect(() => {
    function run() {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - last.current < minIntervalMs) return;
      last.current = now;
      cb.current();
    }
    document.addEventListener("visibilitychange", run);
    window.addEventListener("focus", run);
    return () => {
      document.removeEventListener("visibilitychange", run);
      window.removeEventListener("focus", run);
    };
  }, [minIntervalMs]);
}
