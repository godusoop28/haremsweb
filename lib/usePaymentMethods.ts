"use client";

import { useEffect, useState } from "react";
import { api, type PaymentMethodInfo } from "@/lib/api";

/**
 * Métodos de pago disponibles según el backend (GET /payments/methods). Mientras carga, o si la
 * consulta falla, solo se ofrece PayPal — así nunca se muestra CoinPayments sin que la API confirme
 * que está habilitado y configurado.
 */
const PAYPAL_FALLBACK: PaymentMethodInfo = {
  id: "PAYPAL",
  name: "PayPal",
  description: "Tarjeta o saldo PayPal.",
  enabled: true,
  recurring: true,
  supports: ["SUBSCRIPTION", "CREDIT_PACKAGE"],
};

export function usePaymentMethods(productType: "SUBSCRIPTION" | "CREDIT_PACKAGE") {
  const [methods, setMethods] = useState<PaymentMethodInfo[]>([PAYPAL_FALLBACK]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .getPaymentMethods()
      .then((list) => {
        if (cancelled) return;
        const available = list.filter((m) => m.enabled && m.supports.includes(productType));
        setMethods(available.length > 0 ? available : [PAYPAL_FALLBACK]);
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
