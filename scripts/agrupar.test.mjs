import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { agrupar } from "./agrupar.mjs";

const execFileAsync = promisify(execFile);
const RUTA_MUESTRA = new URL("./prueba/muestra-crudo.json", import.meta.url);
const RUTA_CATEGORIAS = new URL("../datos/categorias.json", import.meta.url);
const crudoMuestra = JSON.parse(await readFile(RUTA_MUESTRA, "utf8"));
const categoriasTabla = JSON.parse(await readFile(RUTA_CATEGORIAS, "utf8"));
const catalogoMuestra = agrupar(crudoMuestra);

test("cabecera y cobertura total: cada id del crudo aparece en exactamente una serie", () => {
  assert.equal(catalogoMuestra.generado, crudoMuestra.descargado);
  assert.equal(catalogoMuestra.fuente, "AniList");
  assert.ok(catalogoMuestra.series.length > 0);
  assert.ok(catalogoMuestra.series.length < crudoMuestra.media.length);

  const idsCrudo = new Set(crudoMuestra.media.map((m) => m.id));
  const conteo = new Map();

  for (const serie of catalogoMuestra.series) {
    assert.ok(serie.partes.length >= 1);
    const menorId = Math.min(...serie.partes.map((p) => p.id));
    assert.equal(serie.id, menorId);
    for (const parte of serie.partes) {
      conteo.set(parte.id, (conteo.get(parte.id) ?? 0) + 1);
    }
  }

  assert.equal(conteo.size, idsCrudo.size);
  for (const id of idsCrudo) {
    assert.equal(conteo.get(id), 1, `el id ${id} debe aparecer exactamente una vez`);
  }
});

test("Shingeki no Kyojin (16498) queda agrupada en una sola serie con sus partes en orden de estreno", () => {
  const snk = catalogoMuestra.series.find((s) => s.id === 16498);
  assert.ok(snk, "debe existir la serie con id 16498");
  assert.equal(snk.titulo, "Attack on Titan");
  assert.equal(snk.tituloRomaji, "Shingeki no Kyojin");
  assert.equal(snk.tituloNativo, "進撃の巨人");
  assert.ok(snk.partes.length > 1, "debe tener varias partes");

  // Partes en orden cronológico de estreno
  for (let i = 1; i < snk.partes.length; i++) {
    const prev = snk.partes[i - 1].anio ?? Infinity;
    const curr = snk.partes[i].anio ?? Infinity;
    assert.ok(prev <= curr, "las partes deben estar ordenadas por año de estreno");
  }

  assert.equal(snk.anio, 2013);
  assert.equal(snk.anioFin, Math.max(...snk.partes.map((p) => p.anio)));
  assert.equal(
    snk.episodios,
    snk.partes
      .filter((p) => p.formato === "TV" || p.formato === "TV_SHORT")
      .reduce((acc, p) => acc + (p.episodios ?? 0), 0),
  );
  assert.ok(snk.otrosTitulos.includes("SnK"));
  assert.ok(snk.otrosTitulos.includes("Ataque a los Titanes"));
  assert.ok(snk.buscar.includes("shingeki"));
  assert.ok(snk.buscar.includes("titanes"));
  assert.ok(snk.buscar.includes("final"));

  // Plataformas únicas por sitio
  const sitios = snk.plataformas.map((p) => p.sitio);
  assert.equal(sitios.length, new Set(sitios).size);
  assert.ok(sitios.includes("Crunchyroll"));

  // Cada parte tiene su siteUrl
  assert.equal(snk.partes[0].url, "https://anilist.co/anime/16498");
});

test("las series vienen ordenadas por popularidad descendente", () => {
  for (let i = 1; i < catalogoMuestra.series.length; i++) {
    const anterior = catalogoMuestra.series[i - 1].popularidad;
    const actual = catalogoMuestra.series[i].popularidad;
    assert.ok(
      anterior >= actual,
      `serie ${i - 1} (${anterior}) debe tener popularidad >= serie ${i} (${actual})`,
    );
  }
});

test("otrosTitulos, buscar y sinopsisEn cumplen las reglas en toda la muestra", () => {
  const soloLatino = /^[\p{Script=Latin}\P{Letter}]+$/u;
  const tieneLatino = /\p{Script=Latin}/u;

  for (const serie of catalogoMuestra.series) {
    // otrosTitulos: solo latino, sin repetir ni repetir titulo/romaji
    const vistos = new Set(
      [serie.titulo, serie.tituloRomaji].filter(Boolean).map((t) => t.toLowerCase()),
    );
    for (const otro of serie.otrosTitulos) {
      assert.ok(tieneLatino.test(otro) && soloLatino.test(otro), `no latino: ${otro}`);
      assert.ok(!vistos.has(otro.toLowerCase()), `repetido en otrosTitulos: ${otro}`);
      vistos.add(otro.toLowerCase());
    }

    // buscar: minúsculas, sin tildes, sin palabras repetidas
    assert.equal(serie.buscar, serie.buscar.toLowerCase());
    assert.equal(serie.buscar, serie.buscar.normalize("NFD").replace(/\p{M}/gu, ""));
    const palabras = serie.buscar.split(" ").filter(Boolean);
    assert.equal(palabras.length, new Set(palabras).size, `palabras repetidas en ${serie.id}`);

    // sinopsisEn: sin etiquetas HTML ni espacios al principio/final
    if (serie.sinopsisEn !== null) {
      assert.ok(!/<[^>]+>/.test(serie.sinopsisEn), `HTML sin limpiar en ${serie.id}`);
      assert.equal(serie.sinopsisEn, serie.sinopsisEn.trim());
    }

    // plataformas: sin sitios repetidos
    const sitios = serie.plataformas.map((p) => p.sitio);
    assert.equal(sitios.length, new Set(sitios).size, `sitio repetido en ${serie.id}`);
  }
});

test("ningún campo inventado y reglas de agrupación con datos sintéticos", () => {
  const crudoSintetico = {
    descargado: "2026-12-13T23:00:00.000Z",
    fuente: "AniList",
    media: [
      {
        id: 200,
        title: { romaji: "Serie Árbol", english: null, native: "木" },
        synonyms: ["Serie Árbol", "Árbol", "árbol", "木シリーズ", "Mixed 木 Title", "Tree Show"],
        format: "TV",
        startDate: { year: 2020, month: 5, day: 1 },
        episodes: null,
        popularity: 900,
        averageScore: null,
        genres: ["Drama", "Action"],
        coverImage: { large: "https://img/200.jpg", color: null },
        siteUrl: "https://anilist.co/anime/200",
        description: "  Primera línea.<br><i>Segunda</i> línea.<br/>Tercera.  ",
        externalLinks: [
          { site: "Official Site", url: "https://oficial", type: "INFO" },
          { site: "Crunchyroll", url: "https://cr/200", type: "STREAMING" },
        ],
        relations: {
          edges: [
            { relationType: "SEQUEL", node: { id: 100, type: "ANIME", format: "MOVIE" } },
            { relationType: "SPIN_OFF", node: { id: 300, type: "ANIME", format: "TV" } },
          ],
        },
      },
      {
        id: 100,
        title: { romaji: "Serie Árbol: La Película", english: "Tree Movie", native: "木映画" },
        synonyms: ["Película Árbol"],
        format: "MOVIE",
        startDate: { year: null, month: null, day: null },
        episodes: 1,
        popularity: 500,
        averageScore: null,
        genres: ["Action"],
        coverImage: { large: "https://img/100.jpg", color: "#123456" },
        siteUrl: "https://anilist.co/anime/100",
        description: null,
        externalLinks: [
          { site: "Crunchyroll", url: "https://cr/100", type: "STREAMING" },
          { site: "Netflix", url: "https://nf/100", type: "STREAMING" },
        ],
        relations: { edges: [] },
      },
      {
        id: 300,
        title: { romaji: "Spin Off Independiente", english: null, native: null },
        synonyms: [],
        format: "TV_SHORT",
        startDate: { year: null, month: null, day: null },
        episodes: 12,
        popularity: 100,
        averageScore: null,
        genres: [],
        coverImage: { large: null, color: null },
        siteUrl: "https://anilist.co/anime/300",
        description: null,
        externalLinks: [],
        relations: { edges: [] },
      },
    ],
  };

  const res = agrupar(crudoSintetico);
  assert.equal(res.series.length, 2, "SPIN_OFF no debe agrupar");

  const principal = res.series[0];
  assert.equal(principal.id, 100, "menor id entre sus partes");
  assert.equal(principal.titulo, "Serie Árbol", "sin english usa romaji de la parte más popular");
  assert.equal(principal.notaAnilist, null, "si averageScore es null, notaAnilist es null");
  assert.equal(principal.episodios, null, "películas no suman y TV con null queda null");
  assert.equal(principal.anio, 2020);
  assert.equal(principal.anioFin, 2020);
  assert.equal(principal.portada, "https://img/200.jpg", "portada de la parte más popular");
  assert.equal(principal.color, null, "color de la parte más popular");
  assert.deepEqual(principal.generos, ["Action", "Drama"], "más repetido primero");
  assert.deepEqual(principal.otrosTitulos, ["Árbol", "Tree Show"]);
  assert.equal(principal.sinopsisEn, "Primera línea.\nSegunda línea.\nTercera.");
  assert.deepEqual(principal.plataformas, [
    { sitio: "Crunchyroll", url: "https://cr/200" },
    { sitio: "Netflix", url: "https://nf/100" },
  ]);
  assert.deepEqual(
    principal.partes.map((p) => p.id),
    [200, 100],
    "la parte sin fecha va al final",
  );

  const spinoff = res.series[1];
  assert.equal(spinoff.id, 300);
  assert.equal(spinoff.anio, null);
  assert.equal(spinoff.anioFin, null);
  assert.equal(spinoff.notaAnilist, null);
  assert.equal(spinoff.sinopsisEn, null);
  assert.equal(spinoff.episodios, 12);
});

test("CLI genera el archivo de salida JSON válido", async () => {
  const dir = await mkdtemp(join(tmpdir(), "agrupar-test-"));
  const salida = join(dir, "catalogo.json");
  try {
    await execFileAsync(process.execPath, [
      "scripts/agrupar.mjs",
      "scripts/prueba/muestra-crudo.json",
      salida,
    ]);
    const generado = JSON.parse(await readFile(salida, "utf8"));
    assert.equal(generado.series.length, catalogoMuestra.series.length);
    assert.equal(generado.generado, crudoMuestra.descargado);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("categorias y fuente en muestra-crudo.json siguen datos/categorias.json y ESQUEMA.md", () => {
  assert.equal(categoriasTabla.length, 25);
  const indicePorClave = new Map(categoriasTabla.map((c, i) => [c.clave, i]));
  assert.equal(indicePorClave.size, 25, "no debe haber claves repetidas en datos/categorias.json");

  const snk = catalogoMuestra.series.find((s) => s.id === 16498);
  assert.ok(snk, "debe existir Shingeki no Kyojin (16498)");
  assert.ok(snk.categorias.includes("accion"), "Shingeki no Kyojin debe tener 'accion'");
  assert.ok(snk.categorias.includes("shonen"), "Shingeki no Kyojin debe tener 'shonen'");
  assert.equal(snk.fuente, "MANGA");

  let cantidadRomcom = 0;
  for (const serie of catalogoMuestra.series) {
    assert.ok(Array.isArray(serie.categorias));
    assert.ok(serie.fuente === null || typeof serie.fuente === "string");

    // Todas las claves existen en datos/categorias.json, sin repetir y en orden de la tabla
    let ultimoIndice = -1;
    for (const clave of serie.categorias) {
      assert.ok(
        indicePorClave.has(clave),
        `la clave '${clave}' en serie ${serie.id} debe existir en datos/categorias.json`,
      );
      const indice = indicePorClave.get(clave);
      assert.ok(
        indice > ultimoIndice,
        `categorias en serie ${serie.id} deben ir sin repetir y en el orden de la tabla`,
      );
      ultimoIndice = indice;
    }

    // Rom-com solo si la unión tiene Romance y Comedy
    const tieneAmbos = serie.generos.includes("Romance") && serie.generos.includes("Comedy");
    assert.equal(
      serie.categorias.includes("romcom"),
      tieneAmbos,
      `serie ${serie.id} debe tener 'romcom' si y solo si tiene Romance y Comedy`,
    );
    if (tieneAmbos) cantidadRomcom += 1;
  }
  assert.ok(cantidadRomcom > 0, "la muestra debe incluir al menos una serie rom-com");
});

test("reglas de categorias (spoiler, rank, demograficas, romcom entre partes) y fuente", () => {
  const crudo = {
    descargado: "2026-12-13T23:00:00.000Z",
    fuente: "AniList",
    media: [
      {
        id: 10,
        title: { romaji: "Parte Uno", english: null, native: null },
        format: "TV",
        startDate: { year: 2021, month: 1, day: 1 },
        popularity: 200,
        source: "ORIGINAL",
        genres: ["Romance"],
        tags: [
          // Spoiler no suma aunque tenga rank alto
          { name: "Isekai", rank: 90, isMediaSpoiler: true },
          // Etiqueta no demográfica con rank 40 no suma
          { name: "School", rank: 40, isMediaSpoiler: false },
          // Etiqueta no demográfica con rank 50 sí suma
          { name: "Martial Arts", rank: 50, isMediaSpoiler: false },
        ],
        relations: {
          edges: [{ relationType: "SEQUEL", node: { id: 20, type: "ANIME" } }],
        },
      },
      {
        id: 20,
        title: { romaji: "Parte Dos", english: null, native: null },
        format: "TV",
        startDate: { year: 2022, month: 1, day: 1 },
        popularity: 500,
        source: "LIGHT_NOVEL",
        genres: ["Comedy"],
        tags: [
          // Demográfica con rank bajo sí suma (Josei -> shojo)
          { name: "Josei", rank: 10, isMediaSpoiler: false },
        ],
        relations: { edges: [] },
      },
      {
        id: 30,
        title: { romaji: "Sin Fuente", english: null, native: null },
        format: "TV",
        startDate: { year: 2023, month: 1, day: 1 },
        popularity: 100,
        genres: [],
        tags: [
          // Demográfica spoiler tampoco suma
          { name: "Seinen", rank: 80, isMediaSpoiler: true },
        ],
        relations: { edges: [] },
      },
    ],
  };

  const res = agrupar(crudo);
  const serieUnida = res.series.find((s) => s.id === 10);
  assert.deepEqual(serieUnida.categorias, [
    "comedia",
    "romance",
    "romcom",
    "shojo",
    "artesmarciales",
  ]);
  assert.equal(serieUnida.fuente, "LIGHT_NOVEL", "fuente de la parte más popular");

  const sinFuente = res.series.find((s) => s.id === 30);
  assert.deepEqual(sinFuente.categorias, []);
  assert.equal(sinFuente.fuente, null);
});
