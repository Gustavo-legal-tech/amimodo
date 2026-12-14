import type { CSSProperties, ReactNode } from "react";
import { ASPECTOS, type Calificacion, type Estado, type Serie } from "./tipos";
import type { PlataformaVista } from "./plataformas";
import { notaGeneral } from "./almacen";
import type { Novedad } from "./novedades";

export const ESTADOS: { e: Estado; texto: string; icono: string; ayuda: string }[] = [
  { e: "visto", texto: "Visto", icono: "✓", ayuda: "Lo vi" },
  { e: "viendo", texto: "Pendiente", icono: "▶", ayuda: "Lo empecé y me falta terminarlo" },
  { e: "quiero", texto: "Quiero ver", icono: "★", ayuda: "En mi lista para ver" },
];

export function BotonesEstado(props: { estado?: Estado; onCambio: (e: Estado | undefined) => void; chico?: boolean }) {
  return (
    <div className={"estados" + (props.chico ? " chico" : "")}>
      {ESTADOS.map(({ e, texto, icono, ayuda }) => (
        <button
          key={e}
          className={"estado " + e + (props.estado === e ? " activo" : "")}
          title={`${texto}: ${ayuda}. Sin marcar = no visto.`}
          aria-pressed={props.estado === e}
          onClick={(ev) => {
            ev.stopPropagation();
            props.onCambio(props.estado === e ? undefined : e);
          }}
          onDoubleClick={(ev) => ev.stopPropagation()}
        >
          <span>{icono}</span>
          {!props.chico && <small>{texto}</small>}
        </button>
      ))}
    </div>
  );
}

/** Cinco aspectos de 1 a 10; la nota general es su promedio. */
export function Calificador(props: { notas?: Calificacion; onCambio: (c: Calificacion) => void }) {
  const general = notaGeneral(props.notas);
  return (
    <div className="calificador">
      {ASPECTOS.map((a) => {
        const v = props.notas?.[a.clave];
        return (
          <div key={a.clave} className="aspecto">
            <span className="aspecto-nombre">{a.nombre}</span>
            <span className="puntos">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <button
                  key={n}
                  className={v != null && n <= v ? "lleno" : ""}
                  onClick={() => props.onCambio({ ...props.notas, [a.clave]: v === n ? undefined : n })}
                  title={`${a.nombre}: ${n}`}
                >
                  {n}
                </button>
              ))}
            </span>
          </div>
        );
      })}
      <p className="general">
        Nota general: <b>{general ?? "—"}</b>
        {general != null && <small> (promedio de lo calificado)</small>}
      </p>
    </div>
  );
}

export function resumenPartes(s: Serie) {
  const tv = s.partes.filter((p) => p.formato !== "MOVIE").length;
  const pel = s.partes.length - tv;
  const t = [];
  if (tv) t.push(tv === 1 ? "1 temporada" : `${tv} temporadas`);
  if (pel) t.push(pel === 1 ? "1 película" : `${pel} películas`);
  return t.join(" · ");
}

export function Tarjeta(props: {
  serie: Serie;
  categorias: string[];
  plataformas: PlataformaVista[];
  estado?: Estado;
  nota?: number;
  novedad?: Novedad;
  razon?: string;
  avance?: { vistas: number; total: number };
  onEstado: (e: Estado | undefined) => void;
  onAbrir: () => void;
  asa?: ReactNode;
  estilo?: CSSProperties;
  refNodo?: (n: HTMLElement | null) => void;
}) {
  const s = props.serie;
  const anios = s.anio ? (s.anioFin && s.anioFin !== s.anio ? `${s.anio}–${s.anioFin}` : `${s.anio}`) : "año ?";
  const visibles = props.plataformas.filter((p) => p.esta !== false).slice(0, 4);
  return (
    <article
      ref={props.refNodo}
      style={props.estilo}
      className={"tarjeta" + (props.estado ? " marcada " + props.estado : "")}
      onDoubleClick={props.onAbrir}
      onClick={() => matchMedia("(pointer: coarse)").matches && props.onAbrir()} // en el teléfono basta un toque
      title="Doble clic: detalle y temporadas"
    >
      <div className="portada" style={{ background: s.color ?? "#333" }}>
        {s.portada && <img src={s.portada} alt="" loading="lazy" />}
        {props.asa}
        {props.novedad && <span className="nuevo" title={props.novedad.motivo}>Nuevo</span>}
        {props.nota != null && <span className="mi-nota" title="Mi nota">★ {props.nota}</span>}
      </div>
      <div className="cuerpo">
        <h3 title={s.tituloRomaji ?? ""}>{s.titulo}</h3>
        <p className="meta">
          {anios} ·{" "}
          <button className="desplegar" onClick={props.onAbrir} title="Ver temporadas y calificar">
            {resumenPartes(s)} ▾
          </button>
        </p>
        <p className="generos">{props.categorias.slice(0, 3).join(", ")}</p>
        {props.razon && <p className="razon">{props.razon}</p>}
        {props.avance && props.avance.total > 1 && props.avance.vistas > 0 && props.avance.vistas < props.avance.total && (
          <p className="avance">
            Vistas {props.avance.vistas} de {props.avance.total}
            <span className="barra"><span style={{ width: `${(100 * props.avance.vistas) / props.avance.total}%` }} /></span>
          </p>
        )}
        {visibles.length > 0 && (
          <p className="plataformas" title="Verde: confirmado por ti. Gris: sugerencia sin confirmar.">
            {visibles.map((p, i) => (
              <span key={p.clave} className={"pl " + (p.esta ? "si" : "sug")}>
                {i > 0 && " · "}
                {p.esta && "✓ "}
                {p.sitio}
              </span>
            ))}
          </p>
        )}
        <div className="acciones">
          <BotonesEstado estado={props.estado} onCambio={props.onEstado} chico />
          {s.notaAnilist != null && <span className="nota-anilist" title="Nota promedio en AniList">{s.notaAnilist}%</span>}
        </div>
      </div>
    </article>
  );
}
