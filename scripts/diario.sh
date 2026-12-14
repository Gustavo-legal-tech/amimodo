#!/bin/zsh
# Tarea diaria (launchd): busca novedades con hype y, los domingos, refresca todo el catálogo.
# Solo guarda en git datos/ids.json y datos/novedades.json (pequeños); el catálogo se regenera local.
set -e
export PATH="$HOME/.local/node/bin:/usr/bin:/bin"
cd "$(dirname "$0")/.."
echo "== $(date '+%Y-%m-%d %H:%M') =="
if [[ $(date +%u) == 7 ]]; then
  node scripts/descargar-anilist.mjs 3000 && node scripts/agrupar.mjs
  [[ -f .env ]] && node scripts/plataformas-tmdb.mjs   # plataformas en Chile (si hay clave)
fi
node scripts/novedades.mjs
if [[ $(git branch --show-current) == main ]] && ! git diff --quiet -- datos/ids.json datos/novedades.json; then
  git commit -q -m "Novedades de anime $(date +%Y-%m-%d) (tarea diaria)" -- datos/ids.json datos/novedades.json
  echo "commit hecho"
fi
# republica la app para el teléfono (catálogo y novedades al día)
./scripts/publicar.sh || echo "no se pudo publicar"
