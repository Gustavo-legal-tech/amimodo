import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supa, type EstadoNube } from "./nube";

// En la versión publicada no se crean cuentas nuevas en mi proyecto de Supabase (sí en local o si se habilita).
const PERMITIR_REGISTRO = import.meta.env.DEV || import.meta.env.VITE_PERMITIR_REGISTRO === "1";

const TEXTO: Record<EstadoNube, string> = {
  "sin-configurar": "",
  "sin-sesion": "☁ Sincronizar",
  sincronizando: "☁ Sincronizando…",
  "al-dia": "☁ Sincronizado",
  error: "☁ Error al sincronizar",
};

export function Cuenta(props: { sesion: Session | null; estado: EstadoNube }) {
  const [abierto, setAbierto] = useState(false);
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [aviso, setAviso] = useState("");
  if (!supa || props.estado === "sin-configurar") return null;

  async function entrar(crear: boolean) {
    setAviso(crear ? "Creando cuenta…" : "Entrando…");
    const r = crear
      ? await supa!.auth.signUp({ email: correo.trim(), password: clave })
      : await supa!.auth.signInWithPassword({ email: correo.trim(), password: clave });
    if (r.error) { setAviso(r.error.message); return; }
    if (crear && !r.data.session) { setAviso("Revisa tu correo para confirmar la cuenta y luego entra."); return; }
    setClave("");
    setAviso("");
    setAbierto(false);
  }

  return (
    <>
      <button className={"boton-agregar nube " + props.estado} onClick={() => setAbierto(true)} title={props.sesion?.user.email ?? "Sincroniza tu lista entre el computador y el teléfono"}>
        {TEXTO[props.estado]}
      </button>
      {abierto && (
        <div className="fondo" onClick={() => setAbierto(false)}>
          <div className="detalle compartir" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Sincronizar">
            <button className="cerrar" onClick={() => setAbierto(false)} aria-label="Cerrar">×</button>
            <h2>Sincronizar</h2>
            {props.sesion ? (
              <>
                <p>Conectado como <b>{props.sesion.user.email}</b>. Tu lista se guarda en la nube y se actualiza sola en tus otros aparatos.</p>
                <p className="aviso">Estado: {TEXTO[props.estado].replace("☁ ", "")}</p>
                <div className="botones-compartir">
                  <button onClick={() => supa!.auth.signOut().then(() => setAbierto(false))}>Cerrar sesión</button>
                </div>
              </>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); entrar(false); }}>
                <p className="aviso">Entra con tu correo y contraseña en cada aparato (computador y teléfono) para tener la misma lista en todos.</p>
                <label>Correo<input type="email" autoComplete="email" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="tu@correo.com" /></label>
                <label>Contraseña<input type="password" autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} placeholder="••••••••" /></label>
                <div className="botones-compartir">
                  <button type="submit" disabled={!correo || !clave}>Entrar</button>
                  {PERMITIR_REGISTRO && (
                    <button type="button" disabled={!correo || clave.length < 6} onClick={() => entrar(true)}>Crear cuenta</button>
                  )}
                </div>
                {aviso && <p className="aviso">{aviso}</p>}
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
