import { useEffect, useState } from "react";
import type { Calificacion, DatoSerie, Estado, MisDatos, Serie } from "./tipos";
import { BotonesEstado, Calificador, resumenPartes } from "./Tarjeta";
import { estadoSerie, notaGeneral, notaSerie } from "./almacen";
import { PLATAFORMAS_CHILE, normalizar, type PlataformaVista } from "./plataformas";
import { CATEGORIAS, nombreCategoria } from "./categorias";
import type { Novedad } from "./novedades";

const FORMATO: Record<string, string> = { TV: "Serie", TV_SHORT: "Serie corta", MOVIE: "Película", ONA: "Serie web (Netflix u otra)" };
const ORIGEN: Record<string, string> = {
  tmdb: "sugerencia de TMDB para Chile, sin confirmar",
  anilist: "sugerencia de AniList (sin país), sin confirmar",
};

export function Detalle(props: {
  serie: Serie;
  categorias: string[];
  plataformas: PlataformaVista[];
  novedad?: Novedad;
  datos: MisDatos;
  onEstado: (ids: number[], e: Estado | undefined) => void;
  onNotaParte: (id: number, c: Calificacion) => void;
  onSerie: (cambio: (x: DatoSerie) => DatoSerie) => void;
  onCortar: (idParte: number, separar: boolean) => void;
  onCerrar: () => void;
}) {
  const { serie: s, datos } = props;
  const todas = s.partes.map((p) => p.id);
  const mio = datos.series[s.id] ?? {};
  const [abierta, setAbierta] = useState<number | null>(null);
  const [editarGeneros, setEditarGeneros] = useState(false);
  const [nueva, setNueva] = useState("");

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && props.onCerrar();
    addEventListener("keydown", tecla);
    return () => removeEventListener("keydown", tecla);
  }, [props.onCerrar]);

  const marcarPlataforma = (p: { clave: string; sitio: string }, esta: boolean | null) =>
    props.onSerie((x) => {
      const pl = { ...(x.plataformas ?? {}) };
      if (esta == null) delete pl[p.clave];
      else pl[p.clave] = { sitio: p.sitio, esta };
      return { ...x, plataformas: Object.keys(pl).length ? pl : undefined };
    });

  const alternarCategoria = (c: string) =>
    props.onSerie((x) => {
      const actual = x.categorias ?? props.categorias;
      const nuevas = actual.includes(c) ? actual.filter((y) => y !== c) : [...actual, c];
      return { ...x, categorias: CATEGORIAS.map((k) => k.clave).filter((k) => nuevas.includes(k)) };
    });

  const notaS = notaSerie(s, datos);

  return (
    <div className="fondo" onClick={props.onCerrar}>
      <div className="detalle" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={s.titulo}>
        <button className="cerrar" onClick={props.onCerrar} aria-label="Cerrar">×</button>
        <div className="detalle-cabeza">
          {s.portada && <img src={s.portada} alt="" />}
          <div>
            <h2>{s.titulo}</h2>
            <p className="meta">{[s.tituloRomaji, s.tituloNativo].filter((t) => t && t !== s.titulo).join(" · ")}</p>
            <p className="meta">
              {resumenPartes(s)}
              {s.episodios ? ` · ${s.episodios} episodios` : ""}
              {s.notaAnilist != null ? ` · ${s.notaAnilist}% en AniList` : ""}
              {s.fuente ? ` · basado en ${s.fuente.toLowerCase().replace(/_/g, " ")}` : ""}
            </p>
            {s.padre != null && (
              <p className="separada">
                Separada de «{s.padreTitulo}».{" "}
                <button className="enlace" onClick={() => props.onCortar(s.partes[0].id, false)}>Volver a unir</button>
              </p>
            )}
            {props.novedad && <p className="novedad">Nuevo: {props.novedad.motivo}</p>}
            <div className="acciones">
              <BotonesEstado estado={estadoSerie(s, datos)} onCambio={(e) => props.onEstado(todas, e)} />
            </div>
            <p className="ayuda">Sin marcar = no visto. {notaS != null && <>Mi nota: <b>★ {notaS}</b></>}</p>
          </div>
        </div>

        <section>
          <h4>Mi calificación {s.partes.length > 1 && <small>(serie completa; si la dejas vacía, se usa el promedio de las temporadas)</small>}</h4>
          <Calificador notas={mio.notas} onCambio={(c) => props.onSerie((x) => ({ ...x, notas: c }))} />
        </section>

        {s.partes.length > 1 && (
          <section>
            <h4>Temporadas y películas</h4>
            <ul className="partes">
              {s.partes.map((p, i) => {
                const notas = datos.partes[p.id]?.notas;
                const g = notaGeneral(notas);
                return (
                  <li key={p.id}>
                    <div className="parte-fila">
                      <div>
                        <a href={p.url} target="_blank" rel="noreferrer">{p.titulo}</a>
                        <small>
                          {FORMATO[p.formato] ?? p.formato}
                          {p.anio ? ` · ${p.anio}` : ""}
                          {p.episodios ? ` · ${p.episodios} ep.` : ""}
                        </small>
                      </div>
                      <div className="parte-acciones">
                        <BotonesEstado chico estado={datos.partes[p.id]?.estado} onCambio={(e) => props.onEstado([p.id], e)} />
                        {i > 0 && (
                          <button
                            className="calificar"
                            title="Esta parte y las siguientes pasan a ser una serie aparte, con su propia nota"
                            onClick={() => confirm(`¿Separar «${p.titulo}» y lo que viene después como serie aparte?`) && props.onCortar(p.id, true)}
                          >
                            ✂ Separar
                          </button>
                        )}
                        <button className="calificar" onClick={() => setAbierta(abierta === p.id ? null : p.id)}>
                          {g != null ? `★ ${g}` : "Calificar"} {abierta === p.id ? "▴" : "▾"}
                        </button>
                      </div>
                    </div>
                    {abierta === p.id && <Calificador notas={notas} onCambio={(c) => props.onNotaParte(p.id, c)} />}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section>
          <h4>
            Géneros{" "}
            <button className="enlace" onClick={() => setEditarGeneros(!editarGeneros)}>{editarGeneros ? "listo" : "editar"}</button>
            {mio.categorias && (
              <button className="enlace" onClick={() => props.onSerie((x) => ({ ...x, categorias: undefined }))}>volver a los de AniList</button>
            )}
          </h4>
          <p className="chips">
            {(editarGeneros ? CATEGORIAS.map((c) => c.clave) : props.categorias).map((c) => (
              <button
                key={c}
                className={"chip" + (props.categorias.includes(c) ? " activo" : "")}
                disabled={!editarGeneros}
                onClick={() => alternarCategoria(c)}
              >
                {nombreCategoria(c)}
              </button>
            ))}
            {!editarGeneros && !props.categorias.length && <span className="aviso">Sin géneros.</span>}
          </p>
        </section>

        <section>
          <h4>Dónde verlo en Chile</h4>
          {props.plataformas.length ? (
            <ul className="plataformas-detalle">
              {props.plataformas.map((p) => (
                <li key={p.clave} className={p.esta === false ? "no-esta" : ""}>
                  {p.url ? <a href={p.url} target="_blank" rel="noreferrer">{p.sitio}</a> : <b>{p.sitio}</b>}
                  <span className={"verif " + (p.esta === true ? "ok" : p.esta === false ? "no" : "sin")}>
                    {p.esta === true ? "✓ confirmado por mí" : p.esta === false ? "✗ no está" : ORIGEN[p.origen]}
                  </span>
                  <span className="botones-pl">
                    <button className={p.esta === true ? "activo" : ""} onClick={() => marcarPlataforma(p, p.esta === true ? null : true)}>Sí está</button>
                    <button className={p.esta === false ? "activo" : ""} onClick={() => marcarPlataforma(p, p.esta === false ? null : false)}>No está</button>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="aviso">Sin sugerencias. Agrégala tú si sabes dónde está.</p>
          )}
          <p className="agregar-pl">
            <select value={nueva} onChange={(e) => setNueva(e.target.value)} aria-label="Agregar plataforma">
              <option value="">Agregar plataforma…</option>
              {PLATAFORMAS_CHILE.map((p) => <option key={p}>{p}</option>)}
            </select>
            <button
              disabled={!nueva}
              onClick={() => {
                const sitio = nueva === "Otra" ? prompt("Nombre de la plataforma")?.trim() : nueva;
                if (sitio) marcarPlataforma({ clave: normalizar(sitio), sitio }, true);
                setNueva("");
              }}
            >
              Agregar
            </button>
          </p>
        </section>

        {props.novedad?.sinopsisEs && (
          <section>
            <h4>Sinopsis <small>(traducción automática: {props.novedad.traduccion})</small></h4>
            <p className="sinopsis">{props.novedad.sinopsisEs}</p>
          </section>
        )}
        {s.sinopsisEn && !props.novedad?.sinopsisEs && (
          <section>
            <h4>Sinopsis <small>(en inglés, de AniList)</small></h4>
            <p className="sinopsis">{s.sinopsisEn}</p>
          </section>
        )}
      </div>
    </div>
  );
}
