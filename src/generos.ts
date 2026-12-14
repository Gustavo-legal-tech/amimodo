import lista from "../datos/generos.json";

const mapa = new Map<string, string>(lista.map((g: { anilist: string; es: string }) => [g.anilist, g.es]));
export const generoEs = (g: string) => mapa.get(g) ?? g;
export const GENEROS = lista as { anilist: string; es: string }[];
