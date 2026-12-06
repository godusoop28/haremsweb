"use client";

import { Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api, ApiError, type PaymentMethodId, type PlanType } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { plans, TRIAL_PLAN_ENABLED } from "@/lib/data";
import { trackEvent } from "@/lib/analytics";
import { usePaymentMethods } from "@/lib/usePaymentMethods";
import PaymentMethodSelector from "@/components/PaymentMethodSelector";

const durationDaysByPlan: Record<string, number> = { TRIAL_3_DAYS: 3, PREMIUM: 30, VIP: 30 };

const planIdByType: Record<string, string> = {
  PREMIUM: "premium",
  VIP: "vip",
  TRIAL_3_DAYS: "trial",
};

const planMeta: Record<
  string,
  { name: string; price: string; originalPrice?: string; period: string; features: string[] }
> = Object.fromEntries(
  Object.entries(planIdByType).map(([planType, planId]) => {
    const plan = plans.find((p) => p.id === planId)!;
    return [
      planType,
      { name: plan.name, price: plan.price, originalPrice: plan.originalPrice, period: plan.period, features: plan.features },
    ];
  })
);

function CheckoutContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { token, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { methods, loaded: methodsLoaded } = usePaymentMethods("SUBSCRIPTION");
  const [chosenMethod, setChosenMethod] = useState<PaymentMethodId>("COINPAYMENTS");
  // Si el método elegido deja de estar disponible, se vuelve al primero que ofrece el backend.
  // Los planes ya no tienen PayPal por defecto: puede no haber ningún método (lista vacía).
  const method: PaymentMethodId | null = methods.some((m) => m.id === chosenMethod)
    ? chosenMethod
    : methods[0]?.id ?? null;
  const isCrypto = method === "COINPAYMENTS";

  const plan = searchParams.get("plan") as PlanType | null;
  const meta = plan ? planMeta[plan] : null;

  if (authLoading) {
    return (
      <div className="flex min-h-[calc(100dvh-65px)] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
      </div>
    );
  }

  if (!token) {
    router.replace(`/login?next=/checkout?plan=${plan}`);
    return null;
  }

  if (!plan || !meta) {
    return (
      <section className="flex min-h-[calc(100dvh-65px)] items-center justify-center px-4">
        <div className="glass-strong mx-auto w-full max-w-md rounded-2xl p-10 text-center">
          <p className="text-slate-400">Plan no válido.</p>
          <Link href="/planes" className="mt-6 inline-block text-sm text-cyan-400 hover:underline">
            Ver planes
          </Link>
        </div>
      </section>
    );
  }

  if (plan === "TRIAL_3_DAYS" && !TRIAL_PLAN_ENABLED) {
    return (
      <section className="flex min-h-[calc(100dvh-65px)] items-center justify-center px-4">
        <div className="glass-strong mx-auto w-full max-w-md rounded-2xl p-10 text-center">
          <p className="text-white font-semibold">Este plan todavía no está disponible</p>
          <p className="mt-2 text-sm text-slate-400">
            El Pase 3 días estará disponible pronto. Por ahora puedes elegir Premium o VIP.
          </p>
          <Link href="/planes" className="mt-6 inline-block text-sm text-cyan-400 hover:underline">
            Ver planes disponibles
          </Link>
        </div>
      </section>
    );
  }

  if (!methodsLoaded) {
    return (
      <div className="flex min-h-[calc(100dvh-65px)] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
      </div>
    );
  }

  if (!method) {
    return (
      <section className="flex min-h-[calc(100dvh-65px)] items-center justify-center px-4">
        <div className="glass-strong mx-auto w-full max-w-md rounded-2xl p-10 text-center">
          <p className="text-white font-semibold">Pagos de planes no disponibles por ahora</p>
          <p className="mt-2 text-sm text-slate-400">
            No pudimos cargar los métodos de pago. Intenta de nuevo en unos minutos o contacta a soporte.
          </p>
          <Link href="/planes" className="mt-6 inline-block text-sm text-cyan-400 hover:underline">
            Volver a planes
          </Link>
        </div>
      </section>
    );
  }

  async function handleCheckout() {
    if (!token || !plan) return;
    setLoading(true);
    setError(null);
    try {
      trackEvent("checkout_started", { plan, method });
      if (isCrypto) {
        const order = await api.createCoinPaymentsCheckout(token, "SUBSCRIPTION", plan);
        // El checkout es la página oficial de CoinPayments; si no hay enlace vigente, se muestra
        // el estado de la orden (nunca se arman instrucciones de pago en el cliente).
        window.location.href = order.checkoutUrl ?? `/pagos/cripto?order=${encodeURIComponent(order.orderId)}`;
        return;
      }
      const response = await api.createPayPalSubscription(token, plan);
      if (!response.approvalUrl) {
        setError("PayPal no devolvió un link de aprobación. Intenta de nuevo.");
        setLoading(false);
        return;
      }
      window.location.href = response.approvalUrl;
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 503 && !isCrypto) {
          setError("Este plan todavía no está configurado en el sistema. Contacta a soporte o intenta más tarde.");
        } else {
          setError(err.message);
        }
      } else {
        setError(isCrypto ? "No pudimos iniciar el pago con criptomonedas. Intenta de nuevo." : "No pudimos iniciar PayPal. Intenta de nuevo.");
      }
      setLoading(false);
    }
  }

  return (
    <section className="flex min-h-[calc(100dvh-65px)] items-center justify-center px-4 py-16">
      <div className="glass-strong glow-border mx-auto w-full max-w-md rounded-2xl p-10">
        <div className="text-center">
          <span className="glass inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium text-cyan-300">
            Pago seguro · {isCrypto ? "Criptomonedas" : "PayPal"}
          </span>
          <h1 className="mt-4 text-2xl font-bold text-white">
            Plan {meta.name}
          </h1>
          {meta.originalPrice && (
            <p className="mt-2 text-sm text-slate-500 line-through">{meta.originalPrice}</p>
          )}
          <div className="mt-1 flex items-baseline justify-center gap-1">
            <span className="text-4xl font-extrabold text-white">{meta.price}</span>
            <span className="text-sm text-slate-400">{meta.period}</span>
          </div>
        </div>

        <ul className="mt-8 space-y-3">
          {meta.features.map((f) => (
            <li key={f} className="flex items-start gap-3 text-sm text-slate-300">
              <svg className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
              </svg>
              {f}
            </li>
          ))}
        </ul>

        <div className="mt-8">
          {methods.length > 1 ? (
            <PaymentMethodSelector methods={methods} value={method} onChange={setChosenMethod} disabled={loading} />
          ) : (
            <div className="rounded-xl border border-cyan-400/30 bg-cyan-400/5 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Método de pago</p>
              <p className="mt-1 text-sm font-semibold text-white">{methods[0].name}</p>
              <p className="mt-0.5 text-xs text-slate-500">{methods[0].description}</p>
            </div>
          )}
        </div>

        <dl className="mt-6 space-y-2 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-slate-400">Producto</dt>
            <dd className="text-right font-medium text-white">Plan {meta.name}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-400">Vigencia</dt>
            <dd className="text-right text-slate-200">{durationDaysByPlan[plan]} días</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-400">Cobro</dt>
            <dd className="text-right text-slate-200">{isCrypto ? "Pago único · renovación manual" : "Renovación automática"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-400">Método</dt>
            <dd className="text-right text-slate-200">{isCrypto ? "CoinPayments" : "PayPal"}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-white/10 pt-2">
            <dt className="font-semibold text-white">Total</dt>
            <dd className="text-right font-bold text-cyan-300">{meta.price} MXN</dd>
          </div>
        </dl>

        {error && (
          <p className="mt-4 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-center text-sm text-red-300">
            {error}
          </p>
        )}

        <button
          onClick={handleCheckout}
          disabled={loading}
          className="glow-button mt-6 w-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-600 px-5 py-3 text-center text-sm font-semibold text-white transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              {isCrypto ? "Creando tu pago…" : "Redirigiendo a PayPal…"}
            </span>
          ) : (
            isCrypto ? "Continuar al pago" : "Pagar con PayPal"
          )}
        </button>

        <p className="mt-4 text-center text-xs text-slate-500">
          {isCrypto
            ? "Pagarás en la página oficial de CoinPayments, donde eliges la criptomoneda y la red. Tu plan se activa cuando CoinPayments confirma el pago; no se renueva solo."
            : "El cargo será procesado de forma segura por PayPal."}
        </p>

        <div className="mt-6 text-center">
          <Link href="/planes" className="text-xs text-slate-400 hover:text-slate-300">
            ← Volver a planes
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-[calc(100dvh-65px)] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
      </div>
    }>
      <CheckoutContent />
    </Suspense>
  );
}
