import def from "../datos/cortes.json";
import type { MisDatos, Serie } from "./tipos";

/** Cortes que vienen por defecto (datos/cortes.json). */
export const CORTES_DEFECTO = new Set((def as { cortes: { id: number }[] }).cortes.map((c) => c.id));

/** Ids de partes donde empieza una serie nueva: los de defecto + los míos, menos los que volví a unir. */
export function cortesActivos(d: MisDatos): Set<number> {
  const unidos = new Set(d.unidos ?? []);
  return new Set([...CORTES_DEFECTO, ...(d.cortes ?? [])].filter((id) => !unidos.has(id)));
}

const sinTildes = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Divide cada serie en sus cortes. Las partes ya vienen por fecha de estreno. */
export function aplicarCortes(series: Serie[], cortes: Set<number>): Serie[] {
  if (!cortes.size) return series;
  const r: Serie[] = [];
  for (const s of series) {
    const trozos: Serie["partes"][] = [];
    s.partes.forEach((p, i) => {
      if (i === 0 || cortes.has(p.id)) trozos.push([]);
      trozos[trozos.length - 1].push(p);
    });
    if (trozos.length === 1) { r.push(s); continue; }
    trozos.forEach((partes, i) => {
      const anios = partes.map((p) => p.anio).filter((a): a is number => a != null);
      const eps = partes.filter((p) => p.formato !== "MOVIE" && p.episodios != null);
      const base = {
        ...s,
        partes,
        anio: anios.length ? Math.min(...anios) : null,
        anioFin: anios.length ? Math.max(...anios) : null,
        episodios: eps.length ? eps.reduce((a, p) => a + (p.episodios ?? 0), 0) : null,
      };
      if (i === 0) { r.push(base); return; }
      const p0 = partes[0];
      r.push({
        ...base,
        id: Math.min(...partes.map((p) => p.id)),
        titulo: p0.titulo,
        tituloRomaji: null,
        tituloNativo: null,
        otrosTitulos: [],
        buscar: s.buscar + " " + sinTildes(partes.map((p) => p.titulo).join(" ")),
        portada: p0.portada ?? s.portada,
        color: null,
        popularidad: s.popularidad - i, // queda justo después de la serie original
        notaAnilist: null,
        sinopsisEn: null,
        padre: s.id,
        padreTitulo: s.titulo,
      });
    });
  }
  return r;
}
