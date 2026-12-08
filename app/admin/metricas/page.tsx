"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, ApiError, type AdminMetrics } from "@/lib/api";

const revenueLabels: Record<string, string> = {
  PAYPAL_PACKAGES_MXN: "Paquetes PayPal (MXN)",
  PAYPAL_SUBSCRIPTIONS_RECORDED_MXN: "Suscripciones PayPal registradas (MXN)",
  PAYPAL_SUBSCRIPTIONS_WITHOUT_AMOUNT: "Pagos de suscripción sin monto registrado",
  COINPAYMENTS_MXN: "CoinPayments (MXN)",
};
const errorLabels: Record<string, string> = {
  paypalPackagesFailed: "Paquetes PayPal fallidos",
  coinpaymentsFailed: "Órdenes cripto fallidas",
  coinpaymentsNeedsReview: "Órdenes cripto por revisar",
};

/** HAREMS 2.0 — métricas calculadas en el backend con datos reales (sin cifras de ejemplo). */
export default function AdminMetricsPage() {
  const { token } = useAuth();
  const [m, setM] = useState<AdminMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    api.getAdminMetrics(token).then(setM).catch((e) => setError(e instanceof ApiError ? e.message : "No se pudieron cargar las métricas."));
  }, [token]);

  if (error) return <p className="text-sm text-rose-400">{error}</p>;
  if (!m) return <p className="text-sm text-slate-400">Cargando…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Métricas</h1>
        <p className="text-xs text-slate-500">Generado {new Date(m.generatedAt).toLocaleString("es-MX")}.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <Card label="Usuarios registrados" value={m.registeredUsers} />
        <Card label="Activos (30 días)" value={m.activeUsersLast30Days} />
        <Card label="Suscripciones activas" value={m.activeSubscriptions} />
        <Card label="Perfiles con datos" value={m.profilesWithData} />
        <Card label="Bienvenida completada" value={m.onboardingCompleted} />
        <Card label="Mensajes adicionales vendidos" value={m.extraMessagesSold} />
        <Card label="Mensajes adicionales usados" value={m.extraMessagesUsed} />
        <Card label="Mensajes adicionales en saldo" value={m.extraMessagesOutstanding} />
        <Card label="Imágenes adicionales vendidas" value={m.extraImagesSold} />
        <Card label="Imágenes adicionales en saldo" value={m.extraImagesOutstanding} />
      </div>
      <Section title="Paquetes vendidos (entregados)">
        {Object.entries(m.packSales).map(([pkg, byProvider]) => (
          <Row key={pkg} label={pkg} value={Object.entries(byProvider).map(([p, n]) => `${p}: ${n}`).join(" · ")} />
        ))}
      </Section>
      <Section title="Ingresos confirmados">
        {Object.entries(m.confirmedRevenue).map(([k, v]) => (
          <Row key={k} label={revenueLabels[k] ?? k} value={String(v)} />
        ))}
      </Section>
      <Section title="Errores de pago">
        {Object.entries(m.paymentErrors).map(([k, v]) => (
          <Row key={k} label={errorLabels[k] ?? k} value={String(v)} />
        ))}
      </Section>
    </div>
  );
}

function Card({ label, value }: { label: string; value: number }) {
  return (
    <div className="glass rounded-2xl p-4">
      <p className="text-[11px] uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-bold text-white">{value}</p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="glass rounded-2xl p-4">
      <h2 className="text-sm font-semibold text-white">{title}</h2>
      <div className="mt-2 divide-y divide-white/5">{children}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 py-2 text-xs">
      <span className="text-slate-400">{label}</span>
      <span className="font-mono text-slate-200">{value}</span>
    </div>
  );
}
