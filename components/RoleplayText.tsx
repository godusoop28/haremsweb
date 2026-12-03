import { Fragment } from "react";

type Segment = { kind: "action" | "speech"; text: string };

// Algunos modelos escapan los delimitadores como Markdown (\* o \") o usan **negritas** para la
// acción. Se normalizan solo para pintar: el texto guardado (y el que se copia) no cambia.
function normalizeDelimiters(text: string): string {
  return text.replace(/\\\*/g, "*").replace(/\\"/g, '"').replace(/\*\*([^*]+)\*\*/g, "*$1*");
}

// Parte un párrafo en acciones (*entre asteriscos*) y diálogo. Si al final queda un asterisco
// sin cerrar (respuesta cortada a media acción, "*se acerca despacio"), lo que sigue se pinta
// como acción; un asterisco suelto sin texto detrás se descarta.
function parseSegments(paragraph: string): Segment[] {
  const segments: Segment[] = [];
  const regex = /\*([^*]+)\*/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(paragraph)) !== null) {
    if (match.index > last) segments.push({ kind: "speech", text: paragraph.slice(last, match.index) });
    segments.push({ kind: "action", text: match[1].trim() });
    last = match.index + match[0].length;
  }
  if (last < paragraph.length) {
    const rest = paragraph.slice(last);
    // Solo un asterisco que ABRE una palabra ("*Victoria aparta…") cuenta como acción truncada;
    // uno pegado a texto previo ("5* para ti") sigue siendo texto normal.
    const opener = /(^|\s)\*(?=[^\s*])/.exec(rest);
    const open = opener ? opener.index + opener[1].length : -1;
    if (open >= 0 && rest.slice(open + 1).replace(/\*/g, "").trim().length > 0) {
      segments.push({ kind: "speech", text: rest.slice(0, open) });
      segments.push({ kind: "action", text: rest.slice(open + 1).replace(/\*/g, "").trim() });
    } else {
      segments.push({ kind: "speech", text: rest });
    }
  }
  return segments
    .map((s) => (s.kind === "speech" ? { ...s, text: s.text.replace(/\*/g, "").trim() } : s))
    .filter((s) => s.text.length > 0);
}

/**
 * Renderiza un mensaje de roleplay estilo novela: las acciones en cursiva y tono tenue,
 * el diálogo en texto brillante, y cada párrafo (separado por línea en blanco) en su bloque.
 */
export default function RoleplayText({ text, variant = "ai" }: { text: string; variant?: "ai" | "user" }) {
  const paragraphs = normalizeDelimiters(text)
    .split(/\n\s*\n|\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const actionClass = variant === "user" ? "italic text-white/60" : "italic text-zinc-400";
  const speechClass = "text-white";

  return (
    <div className="space-y-4 whitespace-normal">
      {paragraphs.map((paragraph, pIdx) => (
        <p key={pIdx}>
          {parseSegments(paragraph).map((segment, sIdx) => (
            <Fragment key={sIdx}>
              {sIdx > 0 && " "}
              <span className={segment.kind === "action" ? actionClass : speechClass}>{segment.text}</span>
            </Fragment>
          ))}
        </p>
      ))}
    </div>
  );
}
