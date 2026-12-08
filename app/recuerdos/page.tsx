import type { Metadata } from "next";
import MemoriesClient from "./MemoriesClient";

export const metadata: Metadata = { title: "Mis recuerdos — HAREMS" };

export default function RecuerdosPage() {
  return <MemoriesClient />;
}
