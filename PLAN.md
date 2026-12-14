# Plan (creado el 13-12-2026)

## Qué es
**Amimodo** (nombre elegido por Gustavo).
Una app para llevar el catastro de todos los animes de mi vida:
- Estados: visto, viendo, quiero ver, no me interesa, sin marcar.
- Mi nota, orden manual (arrastrar), filtros por género, nota, año y orden alfabético.
- Carátula, géneros y plataformas donde está (Netflix, Crunchyroll, etc.).
- Usable desde el computador y el teléfono.

## Fuentes de datos
- **AniList** (API GraphQL pública, gratis, sin clave): título, carátula, géneros, popularidad, año y enlaces a plataformas. Los enlaces no distinguen país.
- Disponibilidad en Chile: pendiente. Opción: TMDB (clave de datos gratuita). Decide Gustavo.

## Etapas
| Etapa | Qué | Listo cuando |
|---|---|---|
| 1. Base | Elegir tecnología, esqueleto de la app | Se abre una lista vacía en el navegador |
| 2. Catálogo | Script que importa los ~3.000 animes más populares de AniList | Se ven con carátula y géneros |
| 3. Mi lista | Estados, nota, orden manual, filtros | Puedo marcar y ordenar |
| 4. Modo repaso | Tarjetas una por una: visto / quiero ver / paso | Marco 50 animes en pocos minutos |
| 5. Agregar a mano (hecho) | Busco un nombre aproximado y lo agrega desde AniList | Agrego uno que no estaba |
| 6. Actualización automática | GitHub Action semanal que corre el script (sin IA, sin costo) | Aparecen estrenos nuevos solos |
| 7. Teléfono | Publicar la app y guardar mi lista en la nube | La uso desde el teléfono |
| 8. Extras con IA | Recomendaciones según mis notas; ordenar listas dictadas | Opcional |

## Decisiones (13-12-2026, con Gustavo)
- **Tecnología:** Vite + React + TypeScript. Mi lista vive en el navegador (`localStorage`) y, si inicio sesión, se **sincroniza con Supabase** (14-12-2026): tabla `public.amimodo_lista` en el proyecto de Supabase que ya existía (compartido con la app de estudio; no se tocan sus tablas), una fila JSON por usuario, RLS solo dueño, gana el cambio más reciente y la primera vez pregunta. Claves en `.env` (ver `.env.example`). Ícono y manifiesto para agregarla a la pantalla de inicio del teléfono.
- **Publicación (14-12-2026):** GitHub Pages en el repositorio público `Gustavo-legal-tech/amimodo` (rama `gh-pages` = app armada, `main` = copia limpia del código para que otros la usen). Este repositorio (`anime`) sigue privado. La versión publicada no permite crear cuentas en mi Supabase; «+ Agregar anime» solo en local. `scripts/publicar.sh` corre en la tarea mensual.
- **Carátulas obligatorias:** la lista es una cuadrícula de portadas.
- **Temporadas agrupadas por serie** (SEQUEL/PREQUEL de AniList). Doble clic en la tarjeta (o el botón «▾ temporadas») abre el detalle con cada temporada, que se marca y califica por separado.
- **Separar series:** en la ficha, «✂ Separar» deja una temporada y las siguientes como serie aparte, con nota propia; «Volver a unir» lo deshace. Boruto viene separado de Naruto.
- **Estados:** Visto, Pendiente (empezado, sin terminar), Quiero ver. Sin marcar = No visto.
- **Calificación:** 1 a 10 en Historia, Protagonistas, Villanos, Música y Animación; la general es el promedio. Por serie y por temporada. Filtro y orden por mi nota.
- **Géneros de la app** (25): incluye Rom-com, Shōnen, Seinen, Shōjo e Isekai, calculados con géneros y etiquetas de AniList. Se pueden cambiar a mano por serie.
- **Plataformas:** sugerencias de TMDB Chile (si hay clave) y AniList; las confirmo yo a mano («sí está» / «no está») y agrego otras. Sin verificador automático: los sitios bloquean a los robots.
- **Catálogo que solo crece:** parte con los ~3.000 más famosos (series de TV, ONA —estrenos de Netflix y web— y películas, sin adulto); nada se saca (`datos/ids.json`). Botón «+ Agregar anime» busca en AniList por nombre aproximado y lo suma (funciona con `npm run dev`).
- **Desglose de lo visto:** total de temporadas, películas y episodios vistos, incluidas las temporadas vistas de series a medias; cada serie a medias muestra «Vistas 2 de 4». También sale en la lista compartida.
- **Compartir:** botón «↗ Compartir mi lista» que descarga una página HTML con portadas, estados y notas (eligiendo qué incluir) o copia la lista como texto para WhatsApp.
- **Ordenar y recomendar:** orden por cada aspecto de mi nota; filtro por plataforma en Chile (TMDB o confirmada por mí); «Recomendados» = no vistos con plataforma en Chile y nota AniList ≥ 75%, primero los parecidos (2+ categorías específicas) a uno que califiqué con 8 o más. Sin IA.
- **Novedades una vez al mes** (cambio del 14-12-2026, antes era diario): `scripts/mensual.sh` corre el día 1 a las 10:00 (launchd `cl.gustavo.amimodo-mensual`): refresca catálogo y TMDB, suma estrenos con hype según números de AniList (seguidores, nota, nueva temporada de algo del catálogo, manga muy leído) y publica. La IA no decide qué entra, para no inventar: **Gemini Hydrogen** solo traduce al español las sinopsis de las novedades (marcadas como traducción automática; registro en la bitácora).
- Esquema: `datos/ESQUEMA.md`.

## Estado
13-12-2026: repositorio creado con reglas y plan. Agregado `datos/generos.json` con los 19 géneros oficiales de AniList y sus traducciones al español. Siguiente: etapa 1.
13-12-2026 (Claude + Gemini): **etapas 1 y 2 listas**, y buena parte de la 3. App Vite + React + TS en `src/`; catálogo de 3.000 animes de AniList agrupados en 2.232 series (`datos/catalogo.json`). Se puede marcar visto / viendo / quiero ver / no me interesa (serie completa o por temporada), poner nota, buscar (también en español), filtrar por estado y género, ordenar por popularidad, alfabético, género, notas, año u orden manual arrastrando, y guardar/cargar un respaldo. Gemini escribió `scripts/agrupar.mjs` y sus pruebas (revisado por Claude).
Cómo usarla: `npm install` una vez y luego `npm run dev` → http://localhost:5173. Actualizar catálogo: `npm run catalogo`.
Siguiente: decidir plataformas en Chile y la actualización automática (etapa 6); luego el modo repaso (etapa 4).
13-12-2026: plataformas en tres capas (AniList, TMDB Chile, verificaciones) visibles en la app. Falta: clave de TMDB y el agente verificador.
13-12-2026 (tarde): calificación por aspectos y por temporada, estados nuevos, 25 géneros editables (Gemini hizo el cálculo de categorías, revisado), plataformas confirmables a mano, novedades diarias (30 agregadas en la primera corrida). Siguiente: que Gustavo la use y corrija; modo repaso (etapa 4) y agregar a mano (etapa 5).
13-12-2026: separar y unir series desde la ficha; Boruto aparte de Naruto por defecto. Aspectos vacíos (p. ej. sin villano) no cuentan en el promedio.
13-12-2026: ONA en el catálogo (faltaban Blue Period, Pluto), botón para agregar animes, orden por aspecto, filtro por plataforma y recomendados.
13-12-2026: compartir mi lista (HTML o texto).
13-12-2026: desglose de lo visto por temporada.
14-12-2026: sincronización con Supabase, ícono y manifiesto. Sección «Amimodo» en la barra lateral de Claude Code.
14-12-2026: publicada en https://gustavo-legal-tech.github.io/amimodo/ con copia pública del código.
14-12-2026: revisión de novedades pasa de diaria a mensual; Gemini Hydrogen traduce sus sinopsis.
