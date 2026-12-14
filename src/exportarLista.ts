import { ASPECTOS, type Estado, type MisDatos, type Serie } from "./tipos";
import { estadoSerie, notaAspecto, notaSerie } from "./almacen";
import { categoriasDe, nombreCategoria } from "./categorias";
import { avance, desglose, textoDesglose } from "./desglose";

export interface OpcionesCompartir {
  nombre: string;
  estados: Estado[];
  conNotas: boolean;
  conAspectos: boolean;
}

const TITULOS: Record<Estado, string> = { visto: "Vistos", viendo: "Pendientes (a medias)", quiero: "Quiero ver" };
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function grupos(series: Serie[], d: MisDatos, o: OpcionesCompartir) {
  return o.estados.map((e) => ({
    e,
    lista: series
      .filter((s) => estadoSerie(s, d) === e)
      .sort((a, b) => (notaSerie(b, d) ?? -1) - (notaSerie(a, d) ?? -1) || a.titulo.localeCompare(b.titulo)),
  }));
}

/** Página HTML autónoma (estilos dentro; portadas desde AniList) para mandar a alguien. */
export function htmlCompartir(series: Serie[], d: MisDatos, o: OpcionesCompartir): string {
  const fecha = new Date().toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" });
  const secciones = grupos(series, d, o)
    .filter((g) => g.lista.length)
    .map(({ e, lista }) => {
      const tarjetas = lista
        .map((s) => {
          const n = o.conNotas ? notaSerie(s, d) : undefined;
          const asp = o.conNotas && o.conAspectos
            ? ASPECTOS.map((a) => [a.nombre, notaAspecto(s, d, a.clave)] as const).filter(([, v]) => v != null)
            : [];
          const anios = s.anio ? (s.anioFin && s.anioFin !== s.anio ? `${s.anio}–${s.anioFin}` : `${s.anio}`) : "";
          return `<article>
  <div class="p">${s.portada ? `<img src="${esc(s.portada)}" alt="" loading="lazy">` : ""}${n != null ? `<span class="n">★ ${n}</span>` : ""}</div>
  <h3>${esc(s.titulo)}</h3>
  <p class="m">${esc([anios, categoriasDe(s, d).slice(0, 3).map(nombreCategoria).join(", ")].filter(Boolean).join(" · "))}</p>
  ${(() => { const a = avance(s, d); return a.total > 1 && a.vistas > 0 && a.vistas < a.total ? `<p class="m av">Vistas ${a.vistas} de ${a.total}</p>` : ""; })()}
  ${asp.length ? `<ul>${asp.map(([k, v]) => `<li>${esc(k)} <b>${v}</b></li>`).join("")}</ul>` : ""}
</article>`;
        })
        .join("\n");
      return `<section><h2>${TITULOS[e]} <small>${lista.length}</small></h2><div class="g">${tarjetas}</div></section>`;
    })
    .join("\n");
  const titulo = o.nombre.trim() ? `Lista de anime de ${o.nombre.trim()}` : "Mi lista de anime";
  const resumen = o.estados.includes("visto") ? textoDesglose(desglose(series, d)) : "";
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<style>
body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#12131a;color:#e9e9f0}
header{padding:20px 16px 4px}h1{margin:0;font-size:1.5rem}header p{margin:4px 0 0;color:#9a9cb0;font-size:.9rem}
section{padding:8px 16px}h2{font-size:1.15rem;margin:14px 0 10px}h2 small{color:#9a9cb0;font-weight:normal}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
article{background:#1c1e28;border:1px solid #2c2f3d;border-radius:10px;overflow:hidden;padding-bottom:8px}
.p{position:relative;aspect-ratio:2/3;background:#333}.p img{width:100%;height:100%;object-fit:cover;display:block}
.n{position:absolute;right:6px;bottom:6px;background:#f2b84b;color:#2b1d02;font-weight:700;border-radius:6px;padding:1px 7px;font-size:.85rem}
h3{margin:8px 8px 2px;font-size:.9rem;line-height:1.2}.m{margin:0 8px;color:#9a9cb0;font-size:.72rem}
ul{list-style:none;margin:6px 8px 0;padding:0;font-size:.72rem;color:#9a9cb0;display:grid;grid-template-columns:1fr 1fr;gap:1px 8px}ul b{color:#e9e9f0}
footer{padding:20px 16px;color:#9a9cb0;font-size:.75rem}
header .r{color:#3fb57f;font-size:.85rem;margin-top:6px}.av{color:#4aa3ff;margin-top:2px}
</style></head><body>
<header><h1>${esc(titulo)}</h1><p>${fecha}${o.conNotas ? " · notas de 1 a 10" : ""}</p>${resumen ? `<p class="r">${esc(resumen)}</p>` : ""}</header>
${secciones || "<section><p>Lista vacía.</p></section>"}
<footer>Hecho con Amimodo · portadas y datos de AniList</footer>
</body></html>`;
}

/** Versión en texto para pegar en WhatsApp. */
export function textoCompartir(series: Serie[], d: MisDatos, o: OpcionesCompartir): string {
  const partes = grupos(series, d, o)
    .filter((g) => g.lista.length)
    .map(({ e, lista }) => {
      const filas = lista.map((s) => {
        const n = o.conNotas ? notaSerie(s, d) : undefined;
        const a = avance(s, d);
        const av = a.total > 1 && a.vistas > 0 && a.vistas < a.total ? ` (vistas ${a.vistas} de ${a.total})` : "";
        return `• ${s.titulo}${av}${n != null ? ` — ★ ${n}` : ""}`;
      });
      return `*${TITULOS[e]}* (${lista.length})\n${filas.join("\n")}`;
    });
  const titulo = o.nombre.trim() ? `Lista de anime de ${o.nombre.trim()}` : "Mi lista de anime";
  const resumen = o.estados.includes("visto") ? textoDesglose(desglose(series, d)) : "";
  return `${titulo}${resumen ? "\n" + resumen : ""}\n\n${partes.join("\n\n")}`;
}

export function descargar(html: string, nombre: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
