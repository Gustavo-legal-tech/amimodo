import type { MisDatos, Serie } from "./tipos";
import { estadoSerie, notaSerie } from "./almacen";
import { categoriasDe } from "./categorias";
import { plataformasDe, type DatosTmdb } from "./plataformas";

/** Plataformas con algo que diga que está en Chile: TMDB o confirmada por mí (no las de AniList, que no tienen país). */
export function enChile(s: Serie, tmdb: DatosTmdb | null, d: MisDatos) {
  return plataformasDe(s, tmdb, d).filter((p) => p.esta === true || (p.esta == null && p.origen === "tmdb"));
}

// Categorías demasiado amplias para decir "se parece"
const AMPLIAS = new Set(["accion", "comedia", "drama", "escolar", "aventura", "fantasia"]);

/**
 * Recomendaciones sin IA: animes que no he visto (o que quiero ver), con plataforma en Chile y buena nota en AniList.
 * Suben los que comparten al menos 2 categorías específicas con uno que califiqué con 8 o más.
 */
export function recomendaciones(series: Serie[], d: MisDatos, tmdb: DatosTmdb | null) {
  const favoritos = series
    .map((s) => ({ s, n: notaSerie(s, d) }))
    .filter((x): x is { s: Serie; n: number } => x.n != null && x.n >= 8)
    .map((x) => ({ ...x, cats: new Set(categoriasDe(x.s, d).filter((c) => !AMPLIAS.has(c))) }));
  const r = new Map<number, { puntaje: number; razon?: string }>();
  for (const s of series) {
    const e = estadoSerie(s, d);
    if (e === "visto" || e === "viendo") continue;
    if ((s.notaAnilist ?? 0) < 75 || !enChile(s, tmdb, d).length) continue;
    const mias = categoriasDe(s, d).filter((c) => !AMPLIAS.has(c));
    let mejor: { s: Serie; n: number } | undefined;
    for (const f of favoritos) {
      if (f.s.id === s.id) continue;
      if (mias.filter((c) => f.cats.has(c)).length >= 2 && (!mejor || f.n > mejor.n)) mejor = f;
    }
    r.set(s.id, {
      puntaje: (s.notaAnilist ?? 0) + (mejor ? 10 : 0),
      razon: mejor ? `Parecido a «${mejor.s.titulo}» (★ ${mejor.n})` : undefined,
    });
  }
  return r;
}
