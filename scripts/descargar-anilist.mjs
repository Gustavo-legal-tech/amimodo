// Descarga de AniList los animes más populares (series de TV y películas, sin contenido adulto)
// y además todos los de datos/ids.json, para que el catálogo solo crezca: nada se saca.
// Guarda el crudo en datos/anilist-crudo.json (no va a git) y actualiza datos/ids.json.
// Uso: node scripts/descargar-anilist.mjs [cantidad=3000] [salida=datos/anilist-crudo.json] [ids=datos/ids.json]
import { readFile, writeFile } from "node:fs/promises";
import { CAMPOS, consulta, porIds } from "./anilist.mjs";

const CANTIDAD = Number(process.argv[2] ?? 3000);
const SALIDA = process.argv[3] ?? "datos/anilist-crudo.json";
const IDS = process.argv[4] ?? "datos/ids.json";

const media = [];
for (let page = 1; media.length < CANTIDAD; page++) {
  const d = await consulta(
    `query($page:Int){Page(page:$page,perPage:50){pageInfo{hasNextPage}
     media(type:ANIME,sort:POPULARITY_DESC,isAdult:false,format_in:[TV,TV_SHORT,MOVIE,ONA]){${CAMPOS}}}}`,
    { page },
  );
  media.push(...d.Page.media);
  console.error(`página ${page}: ${media.length} animes`);
  if (!d.Page.pageInfo.hasNextPage) break;
}
media.splice(CANTIDAD);

const guardados = JSON.parse(await readFile(IDS, "utf8").catch(() => "[]"));
const tengo = new Set(media.map((m) => m.id));
const faltan = guardados.filter((id) => !tengo.has(id));
if (faltan.length) {
  console.error(`trayendo ${faltan.length} animes guardados que ya no están entre los ${CANTIDAD} más populares`);
  media.push(...(await porIds(faltan)));
}
const ids = [...new Set([...guardados, ...media.map((m) => m.id)])].sort((a, b) => a - b);
await writeFile(IDS, JSON.stringify(ids) + "\n");
await writeFile(SALIDA, JSON.stringify({ descargado: new Date().toISOString(), fuente: "AniList", media }));
console.error(`listo: ${media.length} animes en ${SALIDA}; ${ids.length} ids en ${IDS}`);
