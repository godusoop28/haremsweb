"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, ApiError, type CreditBalanceResponse, type PaymentMethodId, type PricedCreditPackage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { usePaymentMethods } from "@/lib/usePaymentMethods";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import PaymentMethodSelector from "@/components/PaymentMethodSelector";

// HAREMS 2.0: nombre, beneficios (imágenes + mensajes), precio y descuento VIP llegan del backend.
// No hay copia local de precios: mientras carga se muestra un esqueleto.

export default function CreditosClient() {
  const { user, token, loading: authLoading } = useAuth();
  const router = useRouter();
  const [balance, setBalance] = useState<CreditBalanceResponse | null>(null);
  const [packages, setPackages] = useState<PricedCreditPackage[] | null>(null);
  const [pendingPackageId, setPendingPackageId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { methods } = usePaymentMethods("CREDIT_PACKAGE");
  const [chosenMethod, setChosenMethod] = useState<PaymentMethodId>("PAYPAL");
  const method: PaymentMethodId = methods.some((m) => m.id === chosenMethod) ? chosenMethod : methods[0].id;
  const isCrypto = method === "COINPAYMENTS";

  useEffect(() => {
    if (!authLoading && !token) {
      router.replace("/login?next=/creditos");
    }
  }, [authLoading, token, router]);

  useEffect(() => {
    if (!token) return;
    api.getCreditBalance(token).then(setBalance).catch(() => {});
    // Precio real (con descuento VIP si aplica) calculado por backend — nunca en el cliente.
    api.getExtraCreditPackages(token).then(setPackages).catch(() => {
      setPackages([]);
      setError("No pudimos cargar los paquetes. Intenta de nuevo en un momento.");
    });
  }, [token]);

  useRefreshOnFocus(() => {
    if (token) api.getCreditBalance(token).then(setBalance).catch(() => {});
  });

  async function handleBuy(packageId: string) {
    if (!token || pendingPackageId) return;
    setPendingPackageId(packageId);
    setError(null);
    try {
      if (isCrypto) {
        // Precio y créditos los decide el backend (con descuento VIP si aplica).
        const cp = await api.createCoinPaymentsCheckout(token, "CREDIT_PACKAGE", packageId);
        window.location.assign(cp.checkoutUrl ?? `/pagos/cripto?order=${encodeURIComponent(cp.orderId)}`);
        return;
      }
      const order = await api.createCreditOrder(token, packageId);
      window.location.assign(order.approvalUrl);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No pudimos iniciar el pago. Intenta de nuevo.");
      setPendingPackageId(null);
    }
  }

  if (authLoading || !token || !user) {
    return (
      <div className="flex min-h-[calc(100dvh-65px)] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
      </div>
    );
  }

  return (
    <section className="px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="mx-auto max-w-2xl text-center">
          <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium text-cyan-300">
            Pago único · {methods.length > 1 ? "PayPal o criptomonedas" : "PayPal"}
          </span>
          <h1 className="mt-5 text-3xl font-bold text-white sm:text-4xl">
            Paquetes <span className="text-gradient">adicionales</span>
          </h1>
          <p className="mt-3 text-slate-400">
            Imágenes y mensajes adicionales sin cambiar de plan. Se suman a tu saldo, no se reinician
            al renovarse el plan y se usan solo cuando agotas los de tu plan. Pago único, sin renovación.
          </p>
          {balance && (
            <div className="mt-4 flex flex-wrap justify-center gap-2 text-sm font-medium text-cyan-300">
              <span className="rounded-full border border-cyan-400/20 bg-cyan-400/5 px-4 py-1.5">
                {balance.imageCredits} imágenes adicionales
              </span>
              <span className="rounded-full border border-cyan-400/20 bg-cyan-400/5 px-4 py-1.5">
                {balance.messageCredits ?? 0} mensajes adicionales
              </span>
            </div>
          )}
          {balance && balance.extraMessagesUsableWithCurrentPlan === false && (
            <p className="mt-3 text-xs text-amber-300">
              Con tu plan actual los mensajes adicionales se conservan, pero se usan con Premium o VIP.
            </p>
          )}
        </div>

        {error && (
          <p className="mx-auto mt-6 max-w-md rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-center text-sm text-red-300">
            {error}
          </p>
        )}

        {methods.length > 1 && (
          <div className="mx-auto mt-8 max-w-md">
            <PaymentMethodSelector
              methods={methods}
              value={method}
              onChange={setChosenMethod}
              disabled={pendingPackageId !== null}
            />
          </div>
        )}

        <div className="mx-auto mt-10 grid max-w-2xl gap-6 sm:grid-cols-2">
          {packages === null &&
            [0, 1].map((i) => <div key={i} className="glass h-72 animate-pulse rounded-2xl" aria-hidden />)}
          {packages?.filter((pkg) => pkg.available !== false).map((pkg) => (
            <div key={pkg.id} className="glass rounded-2xl p-8 text-center">
              {pkg.name && <p className="text-xs font-semibold uppercase tracking-wide text-cyan-300">{pkg.name}</p>}
              <p className="mt-2 text-3xl font-extrabold text-white">{pkg.images ?? pkg.credits} imágenes</p>
              {(pkg.messages ?? 0) > 0 && <p className="text-xl font-bold text-white">+ {pkg.messages} mensajes</p>}

              {pkg.vipDiscountApplied ? (
                <>
                  <div className="mt-4 flex items-center justify-center gap-2">
                    <span className="text-sm text-slate-500 line-through">${pkg.basePriceMxn} MXN</span>
                    <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                      Oferta
                    </span>
                  </div>
                  <p className="mt-1 text-2xl font-bold text-cyan-300">${pkg.finalPriceMxn} MXN</p>
                  <p className="mt-1 text-xs font-medium text-amber-300">
                    {pkg.discountPercent ?? 15}% de descuento VIP
                    {pkg.discountAmountMxn ? ` · ahorras ${"$"}${pkg.discountAmountMxn} MXN` : ""}
                  </p>
                </>
              ) : (
                <p className="mt-4 text-2xl font-bold text-cyan-300">${pkg.finalPriceMxn} MXN</p>
              )}

              <button
                onClick={() => handleBuy(pkg.id)}
                disabled={pendingPackageId !== null}
                className="glow-button mt-6 w-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-600 px-5 py-3 text-sm font-semibold text-white transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pendingPackageId === pkg.id ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Redirigiendo…
                  </span>
                ) : (
                  `Comprar ${pkg.name ?? `${pkg.credits} imágenes`}`
                )}
              </button>
            </div>
          ))}
        </div>

        <div className="mt-10 text-center">
          <Link href="/dashboard" className="text-sm text-slate-400 hover:text-slate-300">
            ← Volver al dashboard
          </Link>
        </div>
      </div>
    </section>
  );
}
