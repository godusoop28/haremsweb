import type { Metadata } from "next";
import FavoritesClient from "./FavoritesClient";

export const metadata: Metadata = { title: "Favoritos — HAREMS" };

export default function FavoritosPage() {
  return <FavoritesClient />;
}
