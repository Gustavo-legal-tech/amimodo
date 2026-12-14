# Amimodo

Un registro personal de anime: los que viste, los que tienes pendientes y los que quieres ver, con tu nota
(historia, protagonistas, villanos, música y animación), carátulas, géneros (incluidos rom-com, shōnen, isekai…),
temporadas agrupadas por serie y dónde verlos en Chile.

**Úsala sin instalar nada:** https://gustavo-legal-tech.github.io/amimodo/
Parte vacía: tu lista se guarda en tu propio navegador (botón «Guardar respaldo» para no perderla).
En el teléfono: ábrela y usa «Agregar a pantalla de inicio».

## Qué trae
- Catálogo de ~3.000 animes populares de [AniList](https://anilist.co) (series, ONA de Netflix y web, películas), que solo crece.
- Marcar visto / pendiente / quiero ver por serie o por temporada; separar series (p. ej. Boruto aparte de Naruto).
- Notas de 1 a 10 por aspecto; filtros y orden por nota, género, plataforma, año.
- Recomendados: lo que no has visto, con buena nota y disponible en Chile, primero lo parecido a lo que calificaste alto.
- Desglose de lo visto (temporadas, películas, episodios) y lista para compartir (página HTML o texto).
- Novedades con hype una vez al mes: se eligen sin IA (seguidores, nota y nuevas temporadas en AniList); la IA solo traduce sus sinopsis.

## Tenerla en tu computador
Necesitas [Node.js](https://nodejs.org) 22 o superior.
```bash
git clone https://github.com/Gustavo-legal-tech/amimodo.git
cd amimodo
npm install
npm run dev      # la primera vez descarga el catálogo de AniList (unos minutos) y abre http://localhost:5173
```
En local también funciona el botón «+ Agregar anime» (busca en AniList por nombre aproximado).

Opcional, en un archivo `.env` (copia `.env.example`):
- `TMDB_CLAVE`: clave gratis de [TMDB](https://www.themoviedb.org/settings/api) para sugerir plataformas en Chile (`npm run plataformas`).
- `VITE_SUPABASE_URL` y `VITE_SUPABASE_CLAVE`: tu proyecto de [Supabase](https://supabase.com) para sincronizar la lista
  entre computador y teléfono. Crea la tabla con `supabase/amimodo_lista.sql`.

Otros comandos: `npm run catalogo` (volver a descargar), `npm run novedades`, `npm test`.
Detalles de los datos: `datos/ESQUEMA.md`. Cómo se armó y por qué: `PLAN.md`.

## Créditos
Datos de AniList y TMDB (datos de disponibilidad de JustWatch). Hecha por Gustavo con Claude y Gemini.

---

### Notas para el dueño (repositorio privado `anime`)
El catálogo (`datos/catalogo.json`) no va a git: se arma en local. Sí van `datos/ids.json` (el catálogo solo crece) y
`datos/novedades.json`. Tarea mensual del Mac: `scripts/mensual.sh` (launchd `cl.gustavo.amimodo-mensual`, día 1 a las 10:00; registro en
`~/Library/Logs/amimodo-mensual.log`): catálogo, TMDB, novedades, traducción de sinopsis con Gemini Hydrogen y `scripts/publicar.sh`, que deja la app
en la rama `gh-pages` y una copia limpia del código en `main` del repositorio público `amimodo`.
