"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api, ApiError, type CoinPaymentsOrder } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const POLL_MS = 8000;

const mxn = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);

const dateTime = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "—";

type View = "pending" | "success" | "review" | "failed";

function viewFor(o: CoinPaymentsOrder): View {
  if (o.needsReview && !o.benefitsDelivered) return "review";
  if (o.status === "COMPLETED" && o.benefitsDelivered) return "success";
  if (["EXPIRED", "CANCELLED", "FAILED", "REFUNDED", "UNDERPAID"].includes(o.status)) return "failed";
  return "pending";
}

/**
 * Estado de una orden CoinPayments. Los beneficios NUNCA se activan por llegar a esta página: solo
 * muestra lo que el backend confirmó con CoinPayments. Consulta periódicamente hasta un estado final.
 */
export default function CryptoOrderClient() {
  const params = useSearchParams();
  const router = useRouter();
  const orderId = params.get("order");
  const cancelled = params.get("cancelled") === "1";
  const { token, loading: authLoading, refresh: refreshUser } = useAuth();

  const [order, setOrder] = useState<CoinPaymentsOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const profileRefreshed = useRef(false);

  useEffect(() => {
    if (!authLoading && !token) {
      router.replace(`/login?next=${encodeURIComponent(`/pagos/cripto?order=${orderId ?? ""}`)}`);
    }
  }, [authLoading, token, router, orderId]);

  const handleOrder = useCallback(
    (o: CoinPaymentsOrder) => {
      setOrder(o);
      setError(null);
      if (viewFor(o) === "success" && !profileRefreshed.current) {
        profileRefreshed.current = true;
        refreshUser().catch(() => {});
      }
    },
    [refreshUser]
  );

  // Consulta periódica (solo lectura de nuestra API) hasta que la orden llegue a un estado final.
  useEffect(() => {
    if (!token || !orderId) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async (sync: boolean) => {
      try {
        const o = sync ? await api.refreshCoinPaymentsOrder(token, orderId) : await api.getCoinPaymentsOrder(token, orderId);
        if (stopped) return;
        handleOrder(o);
        if (o.finalState) return;
      } catch (err) {
        if (stopped) return;
        if (err instanceof ApiError && err.status === 404) {
          setError("No encontramos esta orden en tu cuenta.");
          return;
        }
        setError("No pudimos consultar el estado. Reintentaremos en unos segundos.");
      }
      // El backend limita la consulta a CoinPayments a una cada 15 s por orden; entre medias responde desde la BD.
      timer = setTimeout(() => tick(true), POLL_MS);
    };
    // Primera consulta sincroniza con CoinPayments (útil al volver del checkout).
    tick(true);
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [token, orderId, handleOrder]);

  async function checkNow() {
    if (!token || !orderId || checking) return;
    setChecking(true);
    try {
      handleOrder(await api.refreshCoinPaymentsOrder(token, orderId));
    } catch {
      setError("No pudimos consultar el estado. Intenta de nuevo en unos segundos.");
    } finally {
      setChecking(false);
    }
  }

  const shell = (children: React.ReactNode) => (
    <section className="flex min-h-[calc(100dvh-65px)] items-center justify-center px-4 py-16">
      <div className="glass-strong glow-border mx-auto w-full max-w-md rounded-2xl p-8 sm:p-10">{children}</div>
    </section>
  );

  if (!orderId) {
    return shell(
      <div className="text-center">
        <p className="text-slate-300">No se indicó ninguna orden.</p>
        <Link href="/planes" className="mt-6 inline-block text-sm text-cyan-400 hover:underline">Ver planes</Link>
      </div>
    );
  }

  if (authLoading || !token || (!order && !error)) {
    return shell(
      <div className="text-center">
        <div className="mx-auto mb-5 h-12 w-12 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
        <p className="text-slate-400">Consultando tu pago…</p>
      </div>
    );
  }

  if (!order) {
    return shell(
      <div className="text-center">
        <p className="text-slate-300">{error}</p>
        <Link href="/dashboard" className="mt-6 inline-block text-sm text-cyan-400 hover:underline">Ir al dashboard</Link>
      </div>
    );
  }

  const view = viewFor(order);
  const buyAgainHref = order.productType === "SUBSCRIPTION" && order.plan ? `/checkout?plan=${order.plan}` : "/creditos";

  const badge = {
    pending: { text: "Pago pendiente", cls: "text-amber-300 border-amber-300/30 bg-amber-300/10" },
    success: { text: "Pago confirmado", cls: "text-emerald-300 border-emerald-300/30 bg-emerald-300/10" },
    review: { text: "En revisión", cls: "text-amber-300 border-amber-300/30 bg-amber-300/10" },
    failed: { text: order.status === "EXPIRED" ? "Pago expirado" : "Pago no completado", cls: "text-red-300 border-red-300/30 bg-red-300/10" },
  }[view];

  return shell(
    <>
      <div className="text-center">
        <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${badge.cls}`}>
          {view === "pending" && <span className="h-2 w-2 animate-pulse rounded-full bg-amber-300" />}
          {badge.text}
        </span>
        <h1 className="mt-4 text-2xl font-bold text-white">{order.productName}</h1>
        <p className="mt-2 text-sm text-slate-400">{order.statusMessage}</p>
        {cancelled && view === "pending" && (
          <p className="mt-2 text-xs text-slate-500">Saliste del checkout. Si ya enviaste el pago, esta página se actualizará sola.</p>
        )}
      </div>

      <dl className="mt-6 space-y-2 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-sm">
        <Row label="Orden" value={<span className="font-mono text-xs">{order.orderId}</span>} />
        {order.vipDiscountApplied && order.discountAmountMxn > 0 && (
          <Row label="Descuento VIP" value={`−${mxn(order.discountAmountMxn)}`} />
        )}
        <Row label="Importe" value={<span className="font-semibold text-white">{mxn(order.finalAmountMxn)} MXN</span>} />
        {order.durationDays && <Row label="Vigencia" value={`${order.durationDays} días · pago único`} />}
        {order.credits ? <Row label="Imágenes adicionales" value={`${order.credits}`} /> : null}
        {order.messageCredits ? <Row label="Mensajes adicionales" value={`${order.messageCredits}`} /> : null}
        {order.paymentCurrencySymbol && order.cryptoAmountExpected != null && (
          <Row label="Pago" value={`${order.cryptoAmountExpected} ${order.paymentCurrencySymbol}`} />
        )}
        {view === "pending" && order.requiredConfirmations != null && order.confirmations != null && (
          <Row label="Confirmaciones" value={`${order.confirmations} / ${order.requiredConfirmations}`} />
        )}
        {view === "pending" && <Row label="Expira" value={dateTime(order.expiresAt)} />}
        {view === "success" && order.planExpiresAt && <Row label="Vence" value={dateTime(order.planExpiresAt)} />}
        <Row label="Creada" value={dateTime(order.createdAt)} />
      </dl>

      {error && <p className="mt-4 text-center text-xs text-amber-300">{error}</p>}

      <div className="mt-6 space-y-3">
        {view === "pending" && (
          <>
            {order.checkoutUrl && (
              <a
                href={order.checkoutUrl}
                className="glow-button block w-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-600 px-5 py-3 text-center text-sm font-semibold text-white transition-transform hover:scale-105"
              >
                Volver al checkout de CoinPayments
              </a>
            )}
            <button
              onClick={checkNow}
              disabled={checking}
              className="w-full rounded-full border border-white/15 px-5 py-3 text-sm font-medium text-slate-200 hover:border-cyan-400/50 disabled:opacity-60"
            >
              {checking ? "Consultando…" : "Consultar estado"}
            </button>
            <p className="text-center text-xs text-slate-500">
              La confirmación depende de la red de la criptomoneda; puede tardar varios minutos. Puedes cerrar esta página.
            </p>
          </>
        )}
        {view === "success" && (
          <Link
            href={order.productType === "SUBSCRIPTION" ? "/personajes" : "/dashboard/imagenes"}
            className="glow-button block w-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-600 px-5 py-3 text-center text-sm font-semibold text-white transition-transform hover:scale-105"
          >
            Comenzar a usar HAREMS
          </Link>
        )}
        {view === "failed" && (
          <Link
            href={buyAgainHref}
            className="glow-button block w-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-600 px-5 py-3 text-center text-sm font-semibold text-white transition-transform hover:scale-105"
          >
            Iniciar una compra nueva
          </Link>
        )}
        {view === "review" && (
          <p className="text-center text-xs text-slate-400">
            No vuelvas a pagar esta orden. Soporte revisará el caso con el identificador de arriba.
          </p>
        )}
      </div>

      <div className="mt-6 text-center">
        <Link href="/dashboard" className="text-xs text-slate-400 hover:text-slate-300">← Ir al dashboard</Link>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-slate-400">{label}</dt>
      <dd className="text-right text-slate-200">{value}</dd>
    </div>
  );
}
