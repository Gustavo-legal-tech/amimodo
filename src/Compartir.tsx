import { useState } from "react";
import type { Estado, MisDatos, Serie } from "./tipos";
import { descargar, htmlCompartir, textoCompartir, type OpcionesCompartir } from "./exportarLista";
import { estadoSerie } from "./almacen";
import { ESTADOS } from "./Tarjeta";

const GUARDADO = "anime.compartir.v1";

export function Compartir(props: { series: Serie[]; datos: MisDatos; onCerrar: () => void }) {
  const [o, setO] = useState<OpcionesCompartir>(() => {
    try { return { nombre: "", estados: ["visto"], conNotas: true, conAspectos: false, ...JSON.parse(localStorage.getItem(GUARDADO) ?? "{}") }; }
    catch { return { nombre: "", estados: ["visto"], conNotas: true, conAspectos: false }; }
  });
  const [aviso, setAviso] = useState("");
  const cambiar = (x: Partial<OpcionesCompartir>) => {
    const n = { ...o, ...x };
    setO(n);
    localStorage.setItem(GUARDADO, JSON.stringify(n));
  };
  const cuantos = props.series.filter((s) => o.estados.includes(estadoSerie(s, props.datos)!)).length;

  return (
    <div className="fondo" onClick={props.onCerrar}>
      <div className="detalle compartir" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Compartir mi lista">
        <button className="cerrar" onClick={props.onCerrar} aria-label="Cerrar">×</button>
        <h2>Compartir mi lista</h2>
        <label>
          Tu nombre (opcional, para el título)
          <input value={o.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} placeholder="Gustavo" />
        </label>
        <fieldset>
          <legend>Qué incluir</legend>
          {ESTADOS.map(({ e, texto }) => (
            <label key={e} className="check">
              <input
                type="checkbox"
                checked={o.estados.includes(e)}
                onChange={(ev) => cambiar({ estados: ev.target.checked ? [...o.estados, e] : o.estados.filter((x: Estado) => x !== e) })}
              />
              {texto}
            </label>
          ))}
          <label className="check">
            <input type="checkbox" checked={o.conNotas} onChange={(e) => cambiar({ conNotas: e.target.checked })} />
            Mis notas
          </label>
          <label className="check">
            <input type="checkbox" disabled={!o.conNotas} checked={o.conNotas && o.conAspectos} onChange={(e) => cambiar({ conAspectos: e.target.checked })} />
            Detalle por aspecto (historia, villanos…)
          </label>
        </fieldset>
        <p className="aviso">{cuantos} animes en la lista. Solo se comparte lo que marques aquí; tus otras listas y respaldos no.</p>
        <div className="botones-compartir">
          <button
            disabled={!cuantos}
            onClick={() => descargar(htmlCompartir(props.series, props.datos, o), `lista-anime${o.nombre.trim() ? "-" + o.nombre.trim().toLowerCase().replace(/\s+/g, "-") : ""}.html`)}
          >
            ⬇ Descargar página (HTML)
          </button>
          <button
            disabled={!cuantos}
            onClick={async () => {
              await navigator.clipboard.writeText(textoCompartir(props.series, props.datos, o));
              setAviso("Copiado. Pégalo en WhatsApp o donde quieras.");
            }}
          >
            📋 Copiar como texto
          </button>
        </div>
        {aviso && <p className="aviso">{aviso}</p>}
        <p className="aviso">El archivo HTML se abre en cualquier navegador o teléfono; las portadas se cargan desde AniList (necesita internet).</p>
      </div>
    </div>
  );
}
