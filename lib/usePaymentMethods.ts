"use client";

import { useEffect, useState } from "react";
import { api, type PaymentMethodInfo } from "@/lib/api";

/**
 * Métodos de pago disponibles según el backend (GET /payments/methods), filtrados por producto.
 *
 * - Créditos: mientras carga, o si la consulta falla, se ofrece PayPal (así nunca se muestra
 *   CoinPayments sin que la API confirme que está habilitado y configurado).
 * - Planes: no hay método por defecto. PayPal ya no se ofrece para planes nuevos salvo que el
 *   backend lo reporte (PAYPAL_SUBSCRIPTIONS_ENABLED); si la API no responde, la lista queda vacía
 *   y el checkout muestra un aviso en vez de un método que el backend rechazaría.
 */
const PAYPAL_FALLBACK: PaymentMethodInfo = {
  id: "PAYPAL",
  name: "PayPal",
  description: "Tarjeta o saldo PayPal.",
  enabled: true,
  recurring: false,
  supports: ["CREDIT_PACKAGE"],
};

export function usePaymentMethods(productType: "SUBSCRIPTION" | "CREDIT_PACKAGE") {
  const fallback = productType === "CREDIT_PACKAGE" ? [PAYPAL_FALLBACK] : [];
  const [methods, setMethods] = useState<PaymentMethodInfo[]>(fallback);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const defaults = productType === "CREDIT_PACKAGE" ? [PAYPAL_FALLBACK] : [];
    api
      .getPaymentMethods()
      .then((list) => {
        if (cancelled) return;
        const available = list.filter((m) => m.enabled && m.supports.includes(productType));
        setMethods(available.length > 0 ? available : defaults);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [productType]);

  return { methods, loaded };
}
