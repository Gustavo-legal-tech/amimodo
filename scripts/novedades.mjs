// Busca en AniList animes en emisión o por estrenarse que tengan hype de verdad y los suma al catálogo.
// Sin IA: el filtro usa números públicos de AniList, así nada se inventa.
// Criterios (basta uno):
//   - mucha gente lo sigue: popularidad >= 15.000
//   - el público lo califica bien: nota >= 78% con popularidad >= 5.000
//   - es nueva temporada o precuela de algo que ya está en el catálogo (popularidad >= 3.000)
//   - adapta un manga o novela muy leído: popularidad de la obra original >= 30.000
// Uso: node scripts/novedades.mjs   (actualiza datos/ids.json, datos/novedades.json, el crudo y el catálogo)
import { readFile, writeFile } from "node:fs/promises";
import { CAMPOS, consulta, porIds } from "./anilist.mjs";
import { agrupar } from "./agrupar.mjs";

const IDS = "datos/ids.json", NOV = "datos/novedades.json", CRUDO = "datos/anilist-crudo.json", CAT = "datos/catalogo.json";
const miles = (n) => n.toLocaleString("es-CL");

const ids = new Set(JSON.parse(await readFile(IDS, "utf8")));
const novedades = JSON.parse(await readFile(NOV, "utf8"));

const candidatos = new Map();
for (const orden of ["TRENDING_DESC", "POPULARITY_DESC"]) {
  for (let page = 1; page <= 3; page++) {
    const d = await consulta(
      `query($page:Int){Page(page:$page,perPage:50){media(type:ANIME,sort:${orden},isAdult:false,
        status_in:[RELEASING,NOT_YET_RELEASED],format_in:[TV,TV_SHORT,MOVIE,ONA]){
        id title{romaji english} popularity averageScore
        relations{edges{relationType node{id type popularity title{romaji english}}}}}}}`,
      { page },
    );
    for (const m of d.Page.media) candidatos.set(m.id, m);
  }
}

function motivo(m) {
  const rel = m.relations?.edges ?? [];
  const sec = rel.find((e) => ["PREQUEL", "SEQUEL"].includes(e.relationType) && ids.has(e.node.id));
  if (sec && m.popularity >= 3000) return `nueva parte de «${sec.node.title?.english ?? sec.node.title?.romaji}», que ya está en el catálogo`;
  if (m.popularity >= 15000) return `${miles(m.popularity)} personas lo siguen en AniList`;
  if ((m.averageScore ?? 0) >= 78 && m.popularity >= 5000) return `nota ${m.averageScore}% en AniList (${miles(m.popularity)} lo siguen)`;
  const src = rel.find((e) => e.relationType === "SOURCE" && (e.node.popularity ?? 0) >= 30000);
  if (src) return `adapta «${src.node.title?.english ?? src.node.title?.romaji}», leído por ${miles(src.node.popularity)} personas en AniList`;
  return null;
}

const hoy = new Date().toISOString();
const nuevos = [];
for (const m of candidatos.values()) {
  if (ids.has(m.id)) continue;
  const por = motivo(m);
  if (!por) continue;
  nuevos.push(m.id);
  novedades.animes[m.id] = { fecha: hoy, motivo: por, titulo: m.title.english ?? m.title.romaji };
  console.error(`+ ${m.title.english ?? m.title.romaji}: ${por}`);
}

if (!nuevos.length) {
  console.error(`sin novedades (${candidatos.size} revisados)`);
} else {
  const crudo = JSON.parse(await readFile(CRUDO, "utf8"));
  const tengo = new Set(crudo.media.map((m) => m.id));
  crudo.media.push(...(await porIds(nuevos)).filter((m) => !tengo.has(m.id)));
  await writeFile(CRUDO, JSON.stringify(crudo));
  await writeFile(CAT, JSON.stringify(agrupar(crudo)));
  nuevos.forEach((id) => ids.add(id));
  await writeFile(IDS, JSON.stringify([...ids].sort((a, b) => a - b)) + "\n");
  console.error(`${nuevos.length} novedades agregadas al catálogo`);
}
novedades.actualizado = hoy;
await writeFile(NOV, JSON.stringify(novedades, null, 1) + "\n");
