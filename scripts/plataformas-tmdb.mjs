// Consulta en TMDB (datos de JustWatch) en qué plataformas está cada serie en Chile.
// Sin IA. Necesita TMDB_CLAVE en .env (clave v3 o token de lectura v4). Nada queda verificado:
// la app lo muestra como "sin verificar" hasta que el verificador lo confirme.
// Uso: node scripts/plataformas-tmdb.mjs [catalogo=datos/catalogo.json] [salida=datos/plataformas-tmdb.json]
import { readFile, writeFile } from "node:fs/promises";

const PAIS = "CL";
const ENTRADA = process.argv[2] ?? "datos/catalogo.json";
const SALIDA = process.argv[3] ?? "datos/plataformas-tmdb.json";

async function clave() {
  if (process.env.TMDB_CLAVE) return process.env.TMDB_CLAVE.trim();
  const env = await readFile(".env", "utf8").catch(() => "");
  const m = env.match(/^TMDB_CLAVE=(.+)$/m);
  if (!m) throw new Error("Falta TMDB_CLAVE en .env");
  return m[1].trim().replace(/^["']|["']$/g, "");
}
const CLAVE = await clave();
const esToken = CLAVE.startsWith("eyJ");
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function tmdb(ruta, params = {}) {
  const url = new URL("https://api.themoviedb.org/3" + ruta);
  for (const [k, v] of Object.entries(params)) if (v != null) url.searchParams.set(k, v);
  if (!esToken) url.searchParams.set("api_key", CLAVE);
  for (let i = 0; i < 5; i++) {
    const res = await fetch(url, { headers: esToken ? { Authorization: "Bearer " + CLAVE } : {} });
    if (res.status === 429) { await esperar(2000 * (i + 1)); continue; }
    if (res.status === 401) throw new Error("TMDB rechazó la clave (401)");
    if (!res.ok) return null;
    return res.json();
  }
  return null;
}

// Busca la serie en TMDB: primero por título japonés y año, luego inglés y romaji. Solo acepta animación (género 16).
async function buscar(s) {
  const soloPeliculas = s.partes.every((p) => p.formato === "MOVIE");
  const tipo = soloPeliculas ? "movie" : "tv";
  const primera = s.partes.find((p) => (soloPeliculas ? true : p.formato !== "MOVIE"));
  const anio = primera?.anio ?? s.anio;
  const titulos = [s.tituloNativo, primera?.titulo, s.titulo, s.tituloRomaji].filter(Boolean);
  for (const conAnio of [true, false]) {
    for (const q of new Set(titulos)) {
      const r = await tmdb(`/search/${tipo}`, {
        query: q,
        [tipo === "tv" ? "first_air_date_year" : "year"]: conAnio ? anio : null,
      });
      const hit = r?.results?.find((x) => x.genre_ids?.includes(16));
      if (hit) return { tipo, id: hit.id, titulo: hit.name ?? hit.title, busqueda: q, conAnio };
    }
  }
  return null;
}

const catalogo = JSON.parse(await readFile(ENTRADA, "utf8"));
const previo = JSON.parse(await readFile(SALIDA, "utf8").catch(() => "null"));
const series = {};
let n = 0;
async function procesar(s) {
  // reutiliza la coincidencia ya encontrada para no buscar de nuevo
  const t = previo?.series?.[s.id]?.tmdb ?? (await buscar(s));
  if (!t) { series[s.id] = { tmdb: null, sitios: [], link: null }; return; }
  const p = await tmdb(`/${t.tipo}/${t.id}/watch/providers`);
  const cl = p?.results?.[PAIS] ?? {};
  const sitios = [...new Set([...(cl.flatrate ?? []), ...(cl.free ?? []), ...(cl.ads ?? [])].map((x) => x.provider_name))];
  series[s.id] = { tmdb: t, sitios, link: cl.link ?? null };
}
const cola = [...catalogo.series];
await Promise.all(Array.from({ length: 4 }, async () => {
  while (cola.length) {
    await procesar(cola.shift());
    if (++n % 200 === 0) console.error(`${n} / ${catalogo.series.length}`);
  }
}));
const salida = { generado: new Date().toISOString(), fuente: "TMDB (datos de JustWatch)", pais: PAIS, series };
await writeFile(SALIDA, JSON.stringify(salida));
const con = Object.values(series).filter((x) => x.sitios.length).length;
const sin = Object.values(series).filter((x) => !x.tmdb).length;
console.error(`listo: ${con} series con plataforma en ${PAIS}; ${sin} sin coincidencia en TMDB`);
