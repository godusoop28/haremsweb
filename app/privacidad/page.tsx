import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { SUPPORT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Política de privacidad — HAREMS",
  description: "Cómo HAREMS recopila, usa y protege tus datos en la web y en la app móvil.",
};

export default function PrivacidadPage() {
  return (
    <LegalPage title="Política de privacidad" updated="11 de noviembre de 2026">
      <p>
        Esta política explica qué datos recopila HAREMS (el sitio web harems.site y la app móvil
        HAREMS para Android e iOS), para qué los usamos y qué derechos tienes. HAREMS es un servicio
        exclusivo para mayores de 18 años; no recopilamos a sabiendas datos de menores de edad.
      </p>

      <h2>1. Datos que recopilamos</h2>
      <ul>
        <li><strong>Cuenta:</strong> correo electrónico, nombre visible y contraseña (guardada cifrada con hash; nunca en texto plano).</li>
        <li><strong>Contenido que generas:</strong> los mensajes que envías a los personajes, las respuestas generadas y las imágenes que solicitas.</li>
        <li><strong>Plan y pagos:</strong> plan contratado, créditos y el identificador de la suscripción u orden de PayPal. No recibimos ni guardamos datos de tarjetas: el pago lo procesa PayPal.</li>
        <li><strong>Uso:</strong> número de mensajes enviados (para aplicar límites del plan), fechas de acceso y datos técnicos básicos (tipo de dispositivo, versión de la app, dirección IP en registros del servidor).</li>
        <li><strong>Publicidad (solo app, plan gratuito):</strong> si los anuncios están activos, Google AdMob puede usar el identificador de publicidad del dispositivo. Puedes restablecerlo o limitarlo desde los ajustes de Android/iOS y gestionar tu consentimiento en la app.</li>
      </ul>

      <h2>2. Para qué los usamos</h2>
      <ul>
        <li>Crear y proteger tu cuenta, verificar tu correo y permitir recuperar la contraseña.</li>
        <li>Generar las conversaciones y las imágenes que pides, y mantener tu historial.</li>
        <li>Gestionar planes, créditos y pagos, y aplicar los límites de cada plan.</li>
        <li>Prevenir abusos, resolver fallas y mejorar el servicio.</li>
        <li>
          Revisar conversaciones: personal autorizado de HAREMS puede leer el historial de chats para moderar
          contenido, atender reportes y mejorar la calidad de las respuestas de los personajes.
        </li>
      </ul>
      <p>No vendemos tus datos personales.</p>

      <h2>3. Con quién los compartimos</h2>
      <p>Solo con proveedores necesarios para prestar el servicio:</p>
      <ul>
        <li>Proveedores de modelos de inteligencia artificial (por ejemplo OpenRouter y Runware), que reciben el texto de tus mensajes o la descripción de la imagen para generar la respuesta.</li>
        <li>PayPal, para procesar pagos y suscripciones.</li>
        <li>Resend, para enviar correos de verificación y recuperación.</li>
        <li>Proveedores de alojamiento de la web, la API y la base de datos.</li>
        <li>Google AdMob, solo para mostrar anuncios a usuarios del plan gratuito en la app.</li>
      </ul>
      <p>También podemos divulgar datos si la ley lo exige.</p>

      <h2>4. Seguridad y conservación</h2>
      <p>
        Toda la comunicación viaja cifrada (HTTPS). Conservamos tus datos mientras tu cuenta esté
        activa. Al eliminar tu cuenta borramos tu perfil, conversaciones e imágenes; algunos registros
        de pagos pueden conservarse el tiempo que exija la ley fiscal.
      </p>

      <h2>5. Tus derechos</h2>
      <p>
        Puedes acceder, corregir o eliminar tus datos y oponerte a su uso. Puedes eliminar tu cuenta
        tú mismo desde la app o la web (ver <Link href="/eliminar-cuenta">cómo eliminar tu cuenta</Link>)
        o escribirnos a <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>

      <h2>6. Cambios</h2>
      <p>Si cambiamos esta política, actualizaremos la fecha de arriba y avisaremos en el servicio cuando el cambio sea importante.</p>

      <h2>7. Contacto</h2>
      <p>Dudas sobre privacidad: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
    </LegalPage>
  );
}
