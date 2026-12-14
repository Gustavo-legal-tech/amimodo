import type { MisDatos, Serie } from "./tipos";
import { estadoSerie } from "./almacen";

export interface Desglose {
  seriesCompletas: number; // todas sus partes vistas
  seriesAMedias: number; // alguna parte vista, no todas
  temporadas: number; // partes de serie (TV, corta, web) vistas, incluidas las de series a medias
  peliculas: number;
  episodios: number; // suma de episodios conocidos de lo visto
}

/** Cuántas partes de una serie vi, de cuántas. */
export function avance(s: Serie, d: MisDatos) {
  return { vistas: s.partes.filter((p) => d.partes[p.id]?.estado === "visto").length, total: s.partes.length };
}

export function desglose(series: Serie[], d: MisDatos): Desglose {
  const r: Desglose = { seriesCompletas: 0, seriesAMedias: 0, temporadas: 0, peliculas: 0, episodios: 0 };
  for (const s of series) {
    const { vistas, total } = avance(s, d);
    if (!vistas) continue;
    if (vistas === total && estadoSerie(s, d) === "visto") r.seriesCompletas++;
    else r.seriesAMedias++;
    for (const p of s.partes) {
      if (d.partes[p.id]?.estado !== "visto") continue;
      if (p.formato === "MOVIE") r.peliculas++;
      else r.temporadas++;
      r.episodios += p.episodios ?? 0;
    }
  }
  return r;
}

const plural = (n: number, uno: string, varios: string) => `${n.toLocaleString("es-CL")} ${n === 1 ? uno : varios}`;

export function textoDesglose(x: Desglose) {
  if (!x.temporadas && !x.peliculas) return "";
  const partes = [plural(x.temporadas, "temporada", "temporadas"), plural(x.peliculas, "película", "películas")];
  if (x.episodios) partes.push(plural(x.episodios, "episodio", "episodios"));
  const series = [plural(x.seriesCompletas, "serie completa", "series completas")];
  if (x.seriesAMedias) series.push(plural(x.seriesAMedias, "a medias", "a medias"));
  return `Visto en total: ${partes.join(" · ")} (${series.join(" y ")})`;
}
