import type { MisDatos, Serie } from "./tipos";

export interface PlataformaVista {
  clave: string;
  sitio: string;
  url: string | null;
  origen: "mia" | "tmdb" | "anilist"; // mia: la confirmé yo
  esta: boolean | null; // true/false si la confirmé; null si es sugerencia
}
export interface DatosTmdb {
  generado: string | null;
  series: Record<string, { tmdb: unknown; sitios: string[]; link: string | null }>;
}

// Plataformas que se ofrecen para agregar a mano
export const PLATAFORMAS_CHILE = [
  "Netflix", "Crunchyroll", "Amazon Prime Video", "Disney Plus", "Max", "Apple TV+", "Paramount+", "YouTube", "Otra",
];

const ALIAS: Record<string, string> = {
  primevideo: "amazonprimevideo", amazonprimevideowithads: "amazonprimevideo",
  "disney+": "disneyplus", hbomax: "max",
  netflixbasicwithads: "netflix", netflixstandardwithads: "netflix", crunchyrollamazonchannel: "crunchyroll",
};
export function normalizar(sitio: string) {
  const n = sitio.toLowerCase().replace(/[^a-z0-9+]/g, "");
  return ALIAS[n] ?? n.replace(/\+/g, "plus");
}

/** Mis confirmaciones primero; luego lo que dice TMDB para Chile; luego AniList (sin país). */
export function plataformasDe(s: Serie, tmdb: DatosTmdb | null, d: MisDatos): PlataformaVista[] {
  const m = new Map<string, PlataformaVista>();
  const t = tmdb?.series[s.padre ?? s.id];
  for (const sitio of t?.sitios ?? []) {
    const k = normalizar(sitio);
    if (!m.has(k)) m.set(k, { clave: k, sitio, url: t?.link ?? null, origen: "tmdb", esta: null });
  }
  for (const p of s.plataformas) {
    const k = normalizar(p.sitio);
    const x = m.get(k);
    if (x) x.url = p.url;
    else m.set(k, { clave: k, sitio: p.sitio, url: p.url, origen: "anilist", esta: null });
  }
  for (const [k, mia] of Object.entries(d.series[s.id]?.plataformas ?? {})) {
    const x = m.get(k);
    m.set(k, { clave: k, sitio: mia.sitio, url: x?.url ?? null, origen: "mia", esta: mia.esta });
  }
  const peso = (x: PlataformaVista) => (x.esta === true ? 0 : x.esta === false ? 4 : x.origen === "tmdb" ? 1 : 2);
  return [...m.values()].sort((a, b) => peso(a) - peso(b));
}
