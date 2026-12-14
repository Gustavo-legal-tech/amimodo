// Agrupa el crudo de AniList por serie (cadenas SEQUEL/PREQUEL) y escribe datos/catalogo.json
// siguiendo datos/ESQUEMA.md. Sin dependencias externas.
// Uso: node scripts/agrupar.mjs [entrada=datos/anilist-crudo.json] [salida=datos/catalogo.json]
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const RELACIONES_AGRUPAN = new Set(["SEQUEL", "PREQUEL"]);
const FORMATOS_TV = new Set(["TV", "TV_SHORT", "ONA"]);
const TIENE_LATINO = /\p{Script=Latin}/u;
const SOLO_LATINO = /^[\p{Script=Latin}\P{Letter}]+$/u;
const ETIQUETAS_DEMOGRAFICAS = new Set(["Shounen", "Seinen", "Shoujo", "Josei"]);
const RANK_MINIMO_ETIQUETA = 50;

const REGLAS_CATEGORIAS = [
  { clave: "accion", generos: ["Action"] },
  { clave: "aventura", generos: ["Adventure"] },
  { clave: "comedia", generos: ["Comedy"] },
  { clave: "romance", generos: ["Romance"] },
  { clave: "romcom", todosGeneros: ["Romance", "Comedy"] },
  { clave: "drama", generos: ["Drama"] },
  { clave: "shonen", etiquetas: ["Shounen"] },
  { clave: "seinen", etiquetas: ["Seinen"] },
  { clave: "shojo", etiquetas: ["Shoujo", "Josei"] },
  { clave: "isekai", etiquetas: ["Isekai"] },
  { clave: "fantasia", generos: ["Fantasy"] },
  { clave: "cienciaficcion", generos: ["Sci-Fi"] },
  { clave: "misterio", generos: ["Mystery"] },
  { clave: "psicologico", generos: ["Psychological"] },
  { clave: "suspenso", generos: ["Thriller"] },
  { clave: "terror", generos: ["Horror"] },
  { clave: "sobrenatural", generos: ["Supernatural"] },
  { clave: "escolar", etiquetas: ["School"] },
  { clave: "artesmarciales", etiquetas: ["Martial Arts"] },
  { clave: "deportes", generos: ["Sports"] },
  { clave: "recuentos", generos: ["Slice of Life"] },
  { clave: "mecha", generos: ["Mecha"] },
  { clave: "musica", generos: ["Music"] },
  { clave: "magicas", generos: ["Mahou Shoujo"] },
  { clave: "ecchi", generos: ["Ecchi"] },
];

function cumpleReglaCategoria(regla, generos, etiquetas) {
  if (regla.todosGeneros) return regla.todosGeneros.every((g) => generos.has(g));
  if (regla.generos) return regla.generos.some((g) => generos.has(g));
  if (regla.etiquetas) return regla.etiquetas.some((e) => etiquetas.has(e));
  return false;
}

function calcularCategorias(partes) {
  const generos = new Set();
  const etiquetas = new Set();
  for (const parte of partes) {
    for (const genero of parte.genres ?? []) generos.add(genero);
    for (const tag of parte.tags ?? []) {
      if (!tag?.name || tag.isMediaSpoiler) continue;
      if (ETIQUETAS_DEMOGRAFICAS.has(tag.name) || (tag.rank ?? 0) >= RANK_MINIMO_ETIQUETA) {
        etiquetas.add(tag.name);
      }
    }
  }
  return REGLAS_CATEGORIAS
    .filter((regla) => cumpleReglaCategoria(regla, generos, etiquetas))
    .map((regla) => regla.clave);
}

function esLatino(texto) {
  return typeof texto === "string" && TIENE_LATINO.test(texto) && SOLO_LATINO.test(texto);
}

function normalizarTexto(texto) {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function tituloPrincipal(anime) {
  return anime.title?.english || anime.title?.romaji || "";
}

function limpiarSinopsis(descripcion) {
  if (descripcion == null) return null;
  const texto = descripcion
    .replace(/\r\n?/g, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return texto;
}

function compararFechaEstreno(a, b) {
  const ya = a.startDate?.year ?? Infinity;
  const yb = b.startDate?.year ?? Infinity;
  if (ya !== yb) return ya - yb;

  const ma = a.startDate?.month ?? Infinity;
  const mb = b.startDate?.month ?? Infinity;
  if (ma !== mb) return ma - mb;

  const da = a.startDate?.day ?? Infinity;
  const db = b.startDate?.day ?? Infinity;
  if (da !== db) return da - db;

  return a.id - b.id;
}

function agruparIds(porId) {
  const padre = new Map();
  for (const id of porId.keys()) padre.set(id, id);

  function encontrar(x) {
    let raiz = x;
    while (padre.get(raiz) !== raiz) raiz = padre.get(raiz);
    let actual = x;
    while (actual !== raiz) {
      const sig = padre.get(actual);
      padre.set(actual, raiz);
      actual = sig;
    }
    return raiz;
  }

  function unir(a, b) {
    const ra = encontrar(a);
    const rb = encontrar(b);
    if (ra !== rb) padre.set(rb, ra);
  }

  for (const anime of porId.values()) {
    const edges = anime.relations?.edges ?? [];
    for (const edge of edges) {
      if (!RELACIONES_AGRUPAN.has(edge.relationType)) continue;
      const nodo = edge.node;
      if (!nodo || (nodo.type && nodo.type !== "ANIME")) continue;
      if (porId.has(nodo.id)) unir(anime.id, nodo.id);
    }
  }

  const grupos = new Map();
  for (const anime of porId.values()) {
    const raiz = encontrar(anime.id);
    let lista = grupos.get(raiz);
    if (!lista) {
      lista = [];
      grupos.set(raiz, lista);
    }
    lista.push(anime);
  }
  return [...grupos.values()];
}

function construirSerie(grupo) {
  const partesOrdenadas = [...grupo].sort(compararFechaEstreno);
  const primera = partesOrdenadas[0];

  let masPopular = primera;
  for (const parte of partesOrdenadas) {
    if ((parte.popularity ?? -1) > (masPopular.popularity ?? -1)) {
      masPopular = parte;
    }
  }

  const id = Math.min(...partesOrdenadas.map((p) => p.id));
  const titulo = tituloPrincipal(masPopular);
  const tituloRomaji = masPopular.title?.romaji ?? null;
  const tituloNativo = masPopular.title?.native ?? null;

  const vistosTitulos = new Set(
    [titulo, tituloRomaji, masPopular.title?.english]
      .filter(Boolean)
      .map((t) => t.trim().toLowerCase()),
  );
  const otrosTitulos = [];
  for (const sin of masPopular.synonyms ?? []) {
    const limpio = typeof sin === "string" ? sin.trim() : "";
    if (!limpio || !esLatino(limpio)) continue;
    const clave = limpio.toLowerCase();
    if (vistosTitulos.has(clave)) continue;
    vistosTitulos.add(clave);
    otrosTitulos.push(limpio);
  }

  const palabrasBuscar = new Set();
  for (const parte of partesOrdenadas) {
    const textos = [
      parte.title?.english,
      parte.title?.romaji,
      ...(parte.synonyms ?? []).map((s) => (typeof s === "string" ? s.trim() : "")).filter(esLatino),
    ];
    for (const texto of textos) {
      if (!texto) continue;
      for (const palabra of normalizarTexto(texto).split(/\s+/)) {
        if (palabra) palabrasBuscar.add(palabra);
      }
    }
  }
  const buscar = [...palabrasBuscar].join(" ");

  const conteoGeneros = new Map();
  for (const parte of partesOrdenadas) {
    for (const genero of parte.genres ?? []) {
      conteoGeneros.set(genero, (conteoGeneros.get(genero) ?? 0) + 1);
    }
  }
  const generos = [...conteoGeneros.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([g]) => g);

  const categorias = calcularCategorias(partesOrdenadas);
  const fuente = masPopular.source ?? null;

  const anios = partesOrdenadas
    .map((p) => p.startDate?.year)
    .filter((a) => typeof a === "number");
  const anio = anios.length > 0 ? Math.min(...anios) : null;
  const anioFin = anios.length > 0 ? Math.max(...anios) : null;

  const popularidad = typeof masPopular.popularity === "number" ? masPopular.popularity : null;
  const notaAnilist = masPopular.averageScore ?? null;

  let sumaEpisodios = 0;
  let tieneEpisodiosTv = false;
  for (const parte of partesOrdenadas) {
    if (FORMATOS_TV.has(parte.format) && typeof parte.episodes === "number") {
      sumaEpisodios += parte.episodes;
      tieneEpisodiosTv = true;
    }
  }
  const episodios = tieneEpisodiosTv ? sumaEpisodios : null;

  const sinopsisEn = limpiarSinopsis(masPopular.description);

  const sitiosVistos = new Set();
  const plataformas = [];
  for (const parte of partesOrdenadas) {
    for (const link of parte.externalLinks ?? []) {
      if (link.type !== "STREAMING" || !link.site || !link.url) continue;
      if (sitiosVistos.has(link.site)) continue;
      sitiosVistos.add(link.site);
      plataformas.push({ sitio: link.site, url: link.url });
    }
  }

  const partes = partesOrdenadas.map((p) => ({
    id: p.id,
    titulo: tituloPrincipal(p),
    formato: p.format ?? null,
    anio: p.startDate?.year ?? null,
    episodios: p.episodes ?? null,
    portada: p.coverImage?.large ?? null,
    url: p.siteUrl ?? null,
  }));

  return {
    id,
    titulo,
    tituloRomaji,
    tituloNativo,
    otrosTitulos,
    buscar,
    portada: masPopular.coverImage?.large ?? null,
    color: masPopular.coverImage?.color ?? null,
    generos,
    categorias,
    fuente,
    anio,
    anioFin,
    popularidad,
    notaAnilist,
    episodios,
    sinopsisEn,
    plataformas,
    partes,
  };
}

export function agrupar(crudo) {
  const porId = new Map();
  for (const anime of crudo?.media ?? []) {
    if (!porId.has(anime.id)) porId.set(anime.id, anime);
  }

  const grupos = agruparIds(porId);
  const series = grupos
    .map(construirSerie)
    .sort((a, b) => (b.popularidad ?? -1) - (a.popularidad ?? -1) || a.id - b.id);

  return {
    generado: crudo?.descargado ?? null,
    fuente: crudo?.fuente ?? "AniList",
    series,
  };
}

const esPrincipal =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (esPrincipal) {
  const entrada = process.argv[2] ?? "datos/anilist-crudo.json";
  const salida = process.argv[3] ?? "datos/catalogo.json";
  const crudo = JSON.parse(await readFile(entrada, "utf8"));
  const catalogo = agrupar(crudo);
  await writeFile(salida, JSON.stringify(catalogo));
  console.error(
    `listo: ${catalogo.series.length} series (${crudo.media.length} partes) en ${salida}`,
  );
}
