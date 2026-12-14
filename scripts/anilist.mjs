// Consultas a la API pública de AniList (sin clave). Compartido por descargar y novedades.
export const CAMPOS = `id idMal isAdult title{romaji english native} synonyms format status season seasonYear
 startDate{year month day} episodes duration popularity trending averageScore source genres
 tags{name rank isMediaSpoiler}
 coverImage{large extraLarge color} bannerImage siteUrl description(asHtml:false)
 externalLinks{site url type language}
 relations{edges{relationType node{id type format popularity}}}`;

const PAUSA_MS = 2200; // AniList permite ~30 consultas por minuto
export const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
let ultima = 0;

export async function consulta(query, variables) {
  for (let intento = 1; intento <= 6; intento++) {
    const falta = ultima + PAUSA_MS - Date.now();
    if (falta > 0) await esperar(falta);
    ultima = Date.now();
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, variables }),
    });
    if (res.status === 429 || res.status >= 500) {
      const espera = Number(res.headers.get("retry-after") ?? 30) * 1000 + 1000;
      console.error(`AniList HTTP ${res.status}, reintento en ${espera / 1000}s`);
      await esperar(espera);
      continue;
    }
    const json = await res.json();
    if (json.errors) throw new Error(JSON.stringify(json.errors));
    return json.data;
  }
  throw new Error("AniList: demasiados reintentos");
}

/** Trae animes por id, de 50 en 50. */
export async function porIds(ids) {
  const media = [];
  for (let i = 0; i < ids.length; i += 50) {
    const d = await consulta(
      `query($ids:[Int]){Page(perPage:50){media(id_in:$ids,type:ANIME){${CAMPOS}}}}`,
      { ids: ids.slice(i, i + 50) },
    );
    media.push(...d.Page.media);
  }
  return media;
}
