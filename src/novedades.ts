import nov from "../datos/novedades.json";
import type { Serie } from "./tipos";

export interface Novedad { fecha: string; motivo: string; titulo?: string; sinopsisEs?: string; traduccion?: string }
const ANIMES = (nov as { animes: Record<string, Novedad> }).animes;
const DIAS = 60;

/** La novedad más reciente de alguna de sus partes, si es de los últimos 60 días. */
export function novedadDe(s: Serie): Novedad | undefined {
  const limite = Date.now() - DIAS * 864e5;
  let mejor: Novedad | undefined;
  for (const p of s.partes) {
    const n = ANIMES[p.id];
    if (n && Date.parse(n.fecha) >= limite && (!mejor || n.fecha > mejor.fecha)) mejor = n;
  }
  return mejor;
}
