import type { Metadata } from "next";
import OnboardingClient from "./OnboardingClient";

export const metadata: Metadata = { title: "Bienvenida — HAREMS" };

export default function BienvenidaPage() {
  return <OnboardingClient />;
}
