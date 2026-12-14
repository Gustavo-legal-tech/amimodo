// Complemento de Vite (solo en local): POST /api/agregar { id } trae ese anime de AniList,
// lo suma a datos/ids.json (para que nunca se pierda), al crudo y al catálogo.
import { readFile, writeFile } from "node:fs/promises";
import { porIds } from "./anilist.mjs";
import { agrupar } from "./agrupar.mjs";

const IDS = "datos/ids.json", CRUDO = "datos/anilist-crudo.json", CAT = "datos/catalogo.json";

async function agregar(id) {
  const [m] = await porIds([id]);
  if (!m) throw new Error("AniList no tiene ese id");
  if (m.isAdult) throw new Error("contenido adulto: no se agrega");
  const crudo = JSON.parse(await readFile(CRUDO, "utf8"));
  crudo.media = crudo.media.filter((x) => x.id !== id).concat(m);
  await writeFile(CRUDO, JSON.stringify(crudo));
  const catalogo = agrupar(crudo);
  await writeFile(CAT, JSON.stringify(catalogo));
  const ids = new Set(JSON.parse(await readFile(IDS, "utf8")));
  ids.add(id);
  await writeFile(IDS, JSON.stringify([...ids].sort((a, b) => a - b)) + "\n");
  const serie = catalogo.series.find((s) => s.partes.some((p) => p.id === id));
  return { serieId: serie?.id, titulo: serie?.titulo };
}

export function agregarAnime() {
  return {
    name: "agregar-anime",
    configureServer(server) {
      server.middlewares.use("/api/agregar", async (req, res) => {
        res.setHeader("Content-Type", "application/json");
        try {
          if (req.method !== "POST") throw new Error("usar POST");
          let cuerpo = "";
          for await (const c of req) cuerpo += c;
          const id = Number(JSON.parse(cuerpo).id);
          if (!Number.isInteger(id) || id <= 0) throw new Error("id inválido");
          res.end(JSON.stringify({ ok: true, ...(await agregar(id)) }));
        } catch (e) {
          res.statusCode = 400;
          res.end(JSON.stringify({ ok: false, error: e.message }));
        }
      });
    },
  };
}
