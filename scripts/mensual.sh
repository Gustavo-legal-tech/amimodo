#!/bin/zsh
# Tarea mensual (launchd, día 1 a las 10:00): refresca el catálogo, plataformas en Chile y novedades con hype;
# Gemini Hydrogen traduce al español las sinopsis de las novedades; publica la app.
# Solo guarda en git datos/ids.json y datos/novedades.json; el catálogo se arma en local.
set -e
export PATH="$HOME/.local/node/bin:/usr/bin:/bin:/usr/sbin"
cd "$(dirname "$0")/.."
echo "== $(date '+%Y-%m-%d %H:%M') =="
node scripts/descargar-anilist.mjs 3000
node scripts/agrupar.mjs
[[ -f .env ]] && node scripts/plataformas-tmdb.mjs   # plataformas en Chile (si hay clave)
node scripts/novedades.mjs
node scripts/traducir-novedades.mjs || true
if [[ $(git branch --show-current) == main ]] && ! git diff --quiet -- datos/ids.json datos/novedades.json; then
  git commit -q -m "Novedades de anime $(date +%Y-%m) (tarea mensual)" -- datos/ids.json datos/novedades.json
  echo "commit hecho"
fi
./scripts/publicar.sh || echo "no se pudo publicar"
