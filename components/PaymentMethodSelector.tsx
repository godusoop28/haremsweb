"use client";

import type { PaymentMethodId, PaymentMethodInfo } from "@/lib/api";

const subtitles: Record<PaymentMethodId, string> = {
  PAYPAL: "Tarjeta o saldo PayPal",
  COINPAYMENTS: "Bitcoin, Litecoin y otras criptomonedas",
};

/**
 * Selector de método de pago. Solo recibe los métodos que el backend reporta habilitados (ver
 * usePaymentMethods); si solo hay uno, se muestra igual para que quede claro cómo se cobrará.
 */
export default function PaymentMethodSelector({
  methods,
  value,
  onChange,
  disabled,
}: {
  methods: PaymentMethodInfo[];
  value: PaymentMethodId;
  onChange: (id: PaymentMethodId) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="space-y-3" disabled={disabled}>
      <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Método de pago</legend>
      {methods.map((m) => {
        const selected = m.id === value;
        return (
          <label
            key={m.id}
            className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 transition-colors ${
              selected
                ? "border-cyan-400/60 bg-cyan-400/10"
                : "border-white/10 bg-white/[0.02] hover:border-white/20"
            }`}
          >
            <input
              type="radio"
              name="payment-method"
              value={m.id}
              checked={selected}
              onChange={() => onChange(m.id)}
              className="mt-1 h-4 w-4 accent-cyan-400"
            />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-white">{m.name}</span>
              <span className="block text-xs text-slate-400">{subtitles[m.id]}</span>
              <span className="mt-1 block text-xs text-slate-500">{m.description}</span>
              {/* HAREMS 2.0: cómo cobra cada proveedor (pago único vs renovación), según backend. */}
              {m.renewalInfo && <span className="mt-1 block text-[11px] text-cyan-200/80">{m.renewalInfo}</span>}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
