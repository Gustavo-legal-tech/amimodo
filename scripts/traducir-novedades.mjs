// Traduce al español la sinopsis (en inglés, de AniList) de las novedades recientes con Gemini Hydrogen,
// vía ~/IA/herramientas/gemini.py (suscripción, sin clave de API; queda registro en la bitácora).
// La IA solo traduce un texto que ya existe: no elige animes ni agrega datos. Si falla, no pasa nada.
// Uso: node scripts/traducir-novedades.mjs
import { readFile, writeFile, mkdtemp } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";

const NOV = "datos/novedades.json", CRUDO = "datos/anilist-crudo.json";
const GEMINI = join(homedir(), "IA/herramientas/gemini.py");
const MODELO = "gemini-4-hydrogen-medium";
const MAX = 30;

const limpiar = (t) => (t ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/\n{3,}/g, "\n\n").trim();

const nov = JSON.parse(await readFile(NOV, "utf8"));
const crudo = JSON.parse(await readFile(CRUDO, "utf8"));
const porId = new Map(crudo.media.map((m) => [m.id, m]));
const limite = Date.now() - 60 * 864e5;
const pendientes = Object.entries(nov.animes)
  .filter(([id, n]) => !n.sinopsisEs && Date.parse(n.fecha) >= limite && limpiar(porId.get(Number(id))?.description))
  .slice(0, MAX)
  .map(([id, n]) => ({ id, titulo: n.titulo, sinopsis: limpiar(porId.get(Number(id)).description) }));

if (!pendientes.length) {
  console.error("traducción: nada pendiente");
  process.exit(0);
}

const dir = await mkdtemp(join(tmpdir(), "amimodo-"));
const archivo = join(dir, "sinopsis.json");
await writeFile(archivo, JSON.stringify(pendientes, null, 1));
const tarea =
  "En sinopsis.json hay sinopsis de anime en inglés. Tradúcelas al español neutro (de Chile, sin modismos), fieles, " +
  "sin agregar ni quitar información y sin opinar. Responde SOLO un objeto JSON {\"<id>\": \"<traducción>\"} con los mismos id, sin texto antes ni después.";

let salida = "";
try {
  const r = await promisify(execFile)("python3", [GEMINI, "--titulo", "Amimodo: sinopsis de novedades", "--modelo", MODELO, "--archivo", archivo, tarea], {
    maxBuffer: 10 * 1024 * 1024,
    timeout: 15 * 60 * 1000,
  });
  salida = r.stdout;
} catch (e) {
  console.error("traducción: Gemini falló, se deja para la próxima:", (e.stderr || e.message || "").toString().slice(0, 300));
  process.exit(0);
}

const texto = salida.split("\n---\n")[0];
let json;
try {
  json = JSON.parse(texto.slice(texto.indexOf("{"), texto.lastIndexOf("}") + 1));
} catch {
  console.error("traducción: la respuesta no es JSON, se descarta");
  process.exit(0);
}

const pedidos = new Set(pendientes.map((p) => p.id));
let n = 0;
for (const [id, t] of Object.entries(json)) {
  if (!pedidos.has(id) || typeof t !== "string" || t.trim().length < 20 || t.length > 3000) continue;
  nov.animes[id].sinopsisEs = t.trim();
  nov.animes[id].traduccion = `Gemini Hydrogen, ${new Date().toISOString().slice(0, 10)} (automática, sin revisar)`;
  n++;
}
await writeFile(NOV, JSON.stringify(nov, null, 1) + "\n");
console.error(`traducción: ${n} de ${pendientes.length} sinopsis en español`);
