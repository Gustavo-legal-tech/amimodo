# Esquema de los datos

## `datos/anilist-crudo.json` (no se guarda en git)
Lo que devuelve AniList, sin tocar: `{ descargado, fuente, media: [...] }`. Lo genera
`scripts/descargar-anilist.mjs`. Una muestra de 200 está en `scripts/prueba/muestra-crudo.json`.

## `datos/catalogo.json` (lo que lee la app; no va a git, se arma en local)
Lo genera `scripts/agrupar.mjs` a partir del crudo. Una **serie** agrupa sus temporadas y películas.

```jsonc
{
  "generado": "2026-12-13T22:00:00.000Z",   // fecha del crudo
  "fuente": "AniList",
  "series": [                               // ordenadas por popularidad, de mayor a menor
    {
      "id": 16498,                          // el menor id de AniList entre sus partes
      "titulo": "Attack on Titan",          // inglés de la parte más popular; si no hay, romaji
      "tituloRomaji": "Shingeki no Kyojin",
      "tituloNativo": "進撃の巨人",
      "otrosTitulos": ["SnK", "Ataque a los Titanes"],  // sinónimos en alfabeto latino, sin repetir
      "buscar": "attack on titan shingeki no kyojin snk ataque a los titanes ...", // minúsculas, sin tildes
      "portada": "https://...",             // coverImage.large de la parte más popular
      "color": "#e4a15d",                   // coverImage.color de esa parte (puede ser null)
      "generos": ["Action", "Drama"],       // unión de los géneros (nombres de AniList), los más repetidos primero
      "categorias": ["accion", "drama", "shonen"], // géneros de la app (ver abajo), sin repetir, en el orden de la tabla
      "fuente": "MANGA",                    // source de la parte más popular (puede ser null)
      "anio": 2013, "anioFin": 2023,        // primer y último año de estreno (null si no se sabe)
      "popularidad": 1089419,               // la mayor de sus partes
      "notaAnilist": 85,                    // averageScore de la parte más popular (puede ser null)
      "episodios": 94,                      // suma de episodios conocidos de las partes TV y TV_SHORT
      "sinopsisEn": "texto…",               // descripción de la parte más popular, sin HTML (inglés)
      "plataformas": [{ "sitio": "Crunchyroll", "url": "https://..." }], // enlaces STREAMING, uno por sitio
      "partes": [                           // por fecha de estreno; las sin fecha al final
        { "id": 16498, "titulo": "Attack on Titan", "formato": "TV", "anio": 2013,
          "episodios": 25, "portada": "https://...", "url": "https://anilist.co/anime/16498" }
      ]
    }
  ]
}
```

## Reglas para agrupar
- Dos animes del crudo van en la misma serie si uno es `SEQUEL` o `PREQUEL` del otro (y ambos están en el crudo). Se agrupa por cadenas (unión-búsqueda).
- Los demás tipos de relación (`SIDE_STORY`, `SPIN_OFF`, `ALTERNATIVE`…) no agrupan.
- Cada anime del crudo queda en exactamente una serie.
- Nada se inventa: lo que AniList no trae queda `null` o vacío.

## Datos del usuario (navegador, `localStorage`, clave `anime.misDatos.v2`)
```jsonc
{
  "version": 2,
  "partes": { "16498": { "estado": "visto", "notas": { "historia": 9, "musica": 10 } } }, // por temporada o película
  "series": { "16498": {                                  // por id de serie
      "notas": { "historia": 9, "protagonistas": 8, "villanos": 9, "musica": 10, "animacion": 9 },
      "categorias": ["accion", "shonen"],                 // solo si las cambié a mano
      "plataformas": { "netflix": { "sitio": "Netflix", "esta": true } } } }, // confirmadas por mí
  "orden": [16498, 101922],                               // orden manual
  "cortes": [1735],                                       // partes donde separé una serie nueva
  "unidos": [97938]                                       // cortes por defecto que volví a unir
}
```
- Estados: `visto`, `viendo` (se muestra como «Pendiente»: empezado, sin terminar), `quiero`. Sin marcar = «No visto».
- Nota general = promedio de los aspectos calificados (historia, protagonistas, villanos, música, animación).
  Nota de la serie = la suya; si no tiene, el promedio de sus temporadas calificadas.

## Separar series
`datos/cortes.json` lista partes que empiezan una serie propia aunque AniList las encadene (p. ej. Boruto aparte de Naruto).
La app aplica esos cortes más los del usuario (`cortes`), menos los que volvió a unir (`unidos`). La serie separada
toma como id el menor id de sus partes; mis notas por temporada no se pierden al separar o unir.

## Plataformas
Sugerencias, nunca dadas por buenas: TMDB para Chile (`datos/plataformas-tmdb.json`, de `scripts/plataformas-tmdb.mjs`,
si hay clave) y AniList (sin país). El usuario las confirma o descarta a mano en la ficha, y puede agregar otras.

## Catálogo que solo crece
`datos/ids.json` (en git) guarda todos los ids que alguna vez entraron. La descarga trae los 3.000 más populares
más todos los de esa lista. `scripts/novedades.mjs` suma estrenos con hype y los anota en `datos/novedades.json`
(`animes[id] = { fecha, motivo, titulo }`); la app los marca «Nuevo» durante 60 días.

## Categorías de la app (`categorias`)
Se calculan por serie con la unión de géneros y etiquetas (tags) de todas sus partes.
Una etiqueta cuenta si `rank >= 50` y `isMediaSpoiler` es falso, salvo las demográficas
(Shounen, Seinen, Shoujo, Josei), que cuentan con cualquier rank.

| clave | nombre | regla |
|---|---|---|
| accion | Acción | género Action |
| aventura | Aventura | género Adventure |
| comedia | Comedia | género Comedy |
| romance | Romance | género Romance |
| romcom | Rom-com | géneros Romance y Comedy a la vez |
| drama | Drama | género Drama |
| shonen | Shōnen | etiqueta Shounen |
| seinen | Seinen | etiqueta Seinen |
| shojo | Shōjo | etiqueta Shoujo o Josei |
| isekai | Isekai | etiqueta Isekai |
| fantasia | Fantasía | género Fantasy |
| cienciaficcion | Ciencia ficción | género Sci-Fi |
| misterio | Misterio | género Mystery |
| psicologico | Psicológico | género Psychological |
| suspenso | Suspenso | género Thriller |
| terror | Terror | género Horror |
| sobrenatural | Sobrenatural | género Supernatural |
| escolar | Escolar | etiqueta School |
| artesmarciales | Artes marciales | etiqueta Martial Arts |
| deportes | Deportes | género Sports |
| recuentos | Recuentos de la vida | género Slice of Life |
| mecha | Mecha | género Mecha |
| musica | Música | género Music |
| magicas | Chicas mágicas | género Mahou Shoujo |
| ecchi | Ecchi | género Ecchi |

La tabla también se exporta como `CATEGORIAS` (lista de `{ clave, nombre }` en este orden) desde
`datos/categorias.json`, que la app usa para el filtro y para que el usuario cambie las categorías de una serie.
