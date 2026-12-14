import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// @ts-expect-error script en JS sin tipos
import { agregarAnime } from "./scripts/servidor-agregar.mjs";

export default defineConfig({
  // al publicar en GitHub Pages la app vive en /amimodo/ (ver scripts/publicar.sh)
  base: process.env.BASE ?? "/",
  plugins: [react(), agregarAnime()],
  // el catálogo cambia al agregar animes: que Vite no recargue la página por eso
  server: { host: true, watch: { ignored: ["**/datos/**"] } },
});
