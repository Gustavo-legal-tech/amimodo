import { useEffect, useState } from "react";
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

const ERRORES: Record<string, string> = {
  "Invalid login credentials": "Correo o contraseña incorrectos. Es la misma contraseña de tu otra app en este Supabase; si no la recuerdas, usa «¿Olvidaste tu contraseña?».",
  "Email not confirmed": "Falta confirmar el correo: revisa tu bandeja de entrada.",
};
const traducir = (m: string) => ERRORES[m] ?? (/rate limit/i.test(m) ? "Demasiados intentos: espera unos minutos." : m);

export function Cuenta(props: { sesion: Session | null; estado: EstadoNube }) {
  const [abierto, setAbierto] = useState(false);
  const [recuperando, setRecuperando] = useState(false); // volví desde el enlace del correo
  const [nueva, setNueva] = useState("");

  // el enlace del correo de recuperación abre la app con una sesión temporal: pedir la contraseña nueva
  useEffect(() => {
    if (!supa) return;
    const { data } = supa.auth.onAuthStateChange((evento) => {
      if (evento === "PASSWORD_RECOVERY") { setRecuperando(true); setAbierto(true); }
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [aviso, setAviso] = useState("");
  if (!supa || props.estado === "sin-configurar") return null;

  async function entrar(crear: boolean) {
    setAviso(crear ? "Creando cuenta…" : "Entrando…");
    const r = crear
      ? await supa!.auth.signUp({ email: correo.trim(), password: clave })
      : await supa!.auth.signInWithPassword({ email: correo.trim(), password: clave });
    if (r.error) { setAviso(traducir(r.error.message)); return; }
    if (crear && !r.data.session) { setAviso("Revisa tu correo para confirmar la cuenta y luego entra."); return; }
    setClave("");
    setAviso("");
    setAbierto(false);
  }

  async function olvide() {
    if (!correo) { setAviso("Escribe tu correo arriba y vuelve a tocar «¿Olvidaste tu contraseña?»."); return; }
    const { error } = await supa!.auth.resetPasswordForEmail(correo.trim(), { redirectTo: location.origin + location.pathname });
    setAviso(error ? traducir(error.message) : "Te mandé un correo con un enlace. Ábrelo en este mismo aparato y aquí eliges la contraseña nueva.");
  }

  async function guardarNueva() {
    const { error } = await supa!.auth.updateUser({ password: nueva });
    if (error) { setAviso(traducir(error.message)); return; }
    setNueva("");
    setRecuperando(false);
    setAviso("");
    setAbierto(false);
  }

  return (
    <>
      <button className={"boton-agregar nube " + props.estado} onClick={() => setAbierto(true)} title={props.sesion?.user.email ?? "Sincroniza tu lista entre el computador y el teléfono"}>
        ☁<span className="largo">{TEXTO[props.estado].replace("☁", "")}</span>
      </button>
      {abierto && (
        <div className="fondo" onClick={() => setAbierto(false)}>
          <div className="detalle compartir" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Sincronizar">
            <button className="cerrar" onClick={() => setAbierto(false)} aria-label="Cerrar">×</button>
            <h2>Sincronizar</h2>
            {recuperando ? (
              <form onSubmit={(e) => { e.preventDefault(); guardarNueva(); }}>
                <p>Elige tu contraseña nueva. Ojo: también cambia en tu otra app que usa este mismo Supabase.</p>
                <label>Contraseña nueva<input type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} /></label>
                <div className="botones-compartir"><button type="submit" disabled={nueva.length < 6}>Guardar</button></div>
                {aviso && <p className="aviso">{aviso}</p>}
              </form>
            ) : props.sesion ? (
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
                  <button type="button" onClick={olvide}>¿Olvidaste tu contraseña?</button>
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
