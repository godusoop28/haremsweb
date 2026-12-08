import type { Metadata } from "next";
import PersonaClient from "./PersonaClient";

export const metadata: Metadata = { title: "Mi personalidad — HAREMS" };

export default function MiPersonalidadPage() {
  return <PersonaClient />;
}
