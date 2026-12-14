import lista from "../datos/categorias.json";
import type { MisDatos, Serie } from "./tipos";

export const CATEGORIAS = lista as { clave: string; nombre: string }[];
const nombres = new Map(CATEGORIAS.map((c) => [c.clave, c.nombre]));
export const nombreCategoria = (c: string) => nombres.get(c) ?? c;

/** Las que puse a mano o, si no, las que vienen de AniList. */
export const categoriasDe = (s: Serie, d: MisDatos) => d.series[s.id]?.categorias ?? s.categorias ?? [];
