#!/bin/zsh
# Publica Amimodo en el repositorio público Gustavo-legal-tech/amimodo:
#   - rama main: copia limpia del código (sin historial ni datos personales) para que otros la usen
#   - rama gh-pages: la app armada, servida en https://gustavo-legal-tech.github.io/amimodo/
# Lo que se publica: el código armado, el catálogo (datos públicos de AniList/TMDB) y la URL y clave
# publicable de Supabase (pensadas para el navegador; la lista personal está protegida por RLS).
# Nunca se publica: .env completo, la clave de TMDB ni la lista personal.
set -e
export PATH="$HOME/.local/node/bin:/usr/bin:/bin:/usr/sbin:/opt/homebrew/bin"
cd "$(dirname "$0")/.."
REPO=https://github.com/Gustavo-legal-tech/amimodo.git
DEST="$HOME/.cache/amimodo-sitio"
CODIGO="$HOME/.cache/amimodo-codigo"
ARMADO="$HOME/.cache/amimodo-armado"

npm run prebuild --silent
BASE=/amimodo/ npx vite build --outDir "$ARMADO" --emptyOutDir --logLevel warn
if grep -rqi "TMDB_CLAVE\|service_role" "$ARMADO"; then echo "freno: el armado contiene algo que no debe publicarse"; exit 1; fi
K=$(grep '^TMDB_CLAVE=' .env 2>/dev/null | cut -d= -f2-)
if [[ -n "$K" ]] && grep -rqF "$K" "$ARMADO"; then echo "freno: la clave de TMDB quedó en el armado"; exit 1; fi

publicar_carpeta() { # $1 carpeta clonada, $2 rama, $3 mensaje
  cd "$1"
  git add -A
  if git diff --cached --quiet; then echo "$2: sin cambios"; return 0; fi
  git commit -q -m "$3 $(date '+%Y-%m-%d %H:%M')"
  git push -q -u origin "$2"
  echo "$2: publicado"
}

# 1) la app armada en gh-pages
[[ -d "$DEST/.git" ]] || { git clone -q "$REPO" "$DEST"; git -C "$DEST" checkout -q --orphan gh-pages; git -C "$DEST" rm -rqf . 2>/dev/null || true; }
git -C "$DEST" checkout -q gh-pages 2>/dev/null || git -C "$DEST" checkout -q -b gh-pages
rsync -a --delete --exclude .git "$ARMADO/" "$DEST/"
touch "$DEST/.nojekyll"
( publicar_carpeta "$DEST" gh-pages "Publica Amimodo" )

# 2) copia limpia del código en main (solo lo que está en git: nada de .env ni datos locales)
[[ -d "$CODIGO/.git" ]] || git clone -q "$REPO" "$CODIGO"
git -C "$CODIGO" checkout -q main 2>/dev/null || git -C "$CODIGO" checkout -q -b main
find "$CODIGO" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
git archive HEAD | tar -x -C "$CODIGO"
rm -f "$CODIGO/CLAUDE.md"
( publicar_carpeta "$CODIGO" main "Copia del código de Amimodo" )
echo "app: https://gustavo-legal-tech.github.io/amimodo/"
