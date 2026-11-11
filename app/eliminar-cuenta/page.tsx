import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { SUPPORT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Eliminar cuenta — HAREMS",
  description: "Cómo eliminar tu cuenta de HAREMS y qué datos se borran.",
};

export default function EliminarCuentaPage() {
  return (
    <LegalPage title="Eliminar tu cuenta de HAREMS" updated="11 de noviembre de 2026">
      <h2>Desde la app móvil</h2>
      <ul>
        <li>Abre HAREMS e inicia sesión.</li>
        <li>Ve a <strong>Perfil → Ajustes de cuenta</strong>.</li>
        <li>En <strong>Eliminar cuenta</strong>, escribe tu contraseña y la palabra ELIMINAR y confirma.</li>
      </ul>

      <h2>Desde la web</h2>
      <p>
        Inicia sesión en <Link href="/dashboard">harems.site</Link>, abre la configuración de tu cuenta
        (en tu panel) y usa la opción <strong>Eliminar cuenta</strong>.
      </p>

      <h2>Sin acceso a tu cuenta</h2>
      <p>
        Escríbenos desde el correo con el que te registraste a{" "}
        <a href={`mailto:${SUPPORT_EMAIL}?subject=Eliminar%20mi%20cuenta`}>{SUPPORT_EMAIL}</a> con el
        asunto “Eliminar mi cuenta”. La procesamos en un máximo de 30 días.
      </p>

      <h2>Qué se borra</h2>
      <ul>
        <li>Tu perfil (correo, nombre y contraseña).</li>
        <li>Tus conversaciones y las imágenes generadas.</li>
        <li>Tus créditos y plan. Si tienes una suscripción de PayPal activa, cancélala antes para evitar nuevos cobros.</li>
      </ul>
      <p>
        Los registros de pagos pueden conservarse el tiempo que exija la ley fiscal. Más detalles en la{" "}
        <Link href="/privacidad">política de privacidad</Link>.
      </p>
    </LegalPage>
  );
}
