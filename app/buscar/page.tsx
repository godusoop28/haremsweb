import type { Metadata } from "next";
import SearchClient from "./SearchClient";

export const metadata: Metadata = { title: "Buscar en mis chats — HAREMS" };

export default function BuscarPage() {
  return <SearchClient />;
}
