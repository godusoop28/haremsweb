import type { ReactNode } from "react";

/** Contenedor simple para páginas legales públicas (privacidad, eliminación de cuenta). */
export default function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-4 pb-20 pt-28 sm:px-6">
      <h1 className="text-3xl font-bold text-white sm:text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">Última actualización: {updated}</p>
      <div className="mt-8 space-y-6 text-[15px] leading-relaxed text-slate-300 [&_a]:text-cyan-300 [&_a:hover]:underline [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-white [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-2">
        {children}
      </div>
    </main>
  );
}
