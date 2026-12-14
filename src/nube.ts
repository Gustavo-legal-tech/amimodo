import { createClient, type Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MisDatos } from "./tipos";

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const CLAVE = import.meta.env.VITE_SUPABASE_CLAVE as string | undefined;
export const supa = URL_ && CLAVE ? createClient(URL_, CLAVE) : null;

const TS = "anime.misDatos.actualizado"; // cuándo cambió por última vez la lista de este navegador
export type EstadoNube = "sin-configurar" | "sin-sesion" | "sincronizando" | "al-dia" | "error";

const vacia = (d: MisDatos) => !Object.keys(d.partes).length && !Object.keys(d.series).length && !d.orden.length;

/**
 * Sincroniza mi lista con Supabase (tabla amimodo_lista, una fila por usuario).
 * Gana la versión modificada más recientemente. Nunca pisa una lista con datos sin preguntar
 * la primera vez, y guarda una copia de lo que se reemplaza.
 */
export function useSincronizacion(datos: MisDatos, setDatos: (d: MisDatos) => void) {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [estado, setEstado] = useState<EstadoNube>(supa ? "sin-sesion" : "sin-configurar");
  const listo = useRef(false);
  const previo = useRef(JSON.stringify(datos));
  const aplicado = useRef("");
  const temporizador = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (!supa) return;
    supa.auth.getSession().then(({ data }) => setSesion(data.session));
    const { data } = supa.auth.onAuthStateChange((_e, s) => setSesion(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const subir = useCallback(async (d: MisDatos) => {
    if (!supa) return;
    setEstado("sincronizando");
    const actualizado = localStorage.getItem(TS) ?? new Date().toISOString();
    const { error } = await supa.from("amimodo_lista").upsert({ datos: d, actualizado });
    if (error) { setEstado("error"); return; }
    aplicado.current = JSON.stringify(d);
    setEstado("al-dia");
  }, []);

  const aplicar = useCallback((d: MisDatos, actualizado: string) => {
    const local = localStorage.getItem("anime.misDatos.v2");
    if (local) localStorage.setItem("anime.misDatos.respaldo-antes-de-nube", local);
    aplicado.current = previo.current = JSON.stringify(d);
    localStorage.setItem(TS, actualizado);
    setDatos(d);
  }, [setDatos]);

  const traer = useCallback(async () => {
    if (!supa || !sesion) return;
    setEstado("sincronizando");
    const { data, error } = await supa.from("amimodo_lista").select("datos, actualizado").maybeSingle();
    if (error) { setEstado("error"); return; }
    const local = JSON.parse(previo.current) as MisDatos;
    const tsLocal = localStorage.getItem(TS);
    if (!data || vacia(data.datos as MisDatos)) {
      if (!vacia(local)) await subir(local);
      else setEstado("al-dia");
    } else if (vacia(local)) {
      aplicar(data.datos as MisDatos, data.actualizado);
      setEstado("al-dia");
    } else if (!listo.current && !tsLocal) {
      // primera vez en un navegador que ya tenía lista propia: que decida el usuario
      const nube = confirm(
        "Hay una lista en la nube y otra en este navegador.\n\nAceptar: usar la de la nube (la de aquí queda respaldada).\nCancelar: subir la de este navegador.",
      );
      if (nube) { aplicar(data.datos as MisDatos, data.actualizado); setEstado("al-dia"); }
      else { localStorage.setItem(TS, new Date().toISOString()); await subir(local); }
    } else if (Date.parse(data.actualizado) > Date.parse(tsLocal ?? "0")) {
      aplicar(data.datos as MisDatos, data.actualizado);
      setEstado("al-dia");
    } else if (Date.parse(data.actualizado) < Date.parse(tsLocal ?? "0")) {
      await subir(local);
    } else {
      aplicado.current = JSON.stringify(data.datos);
      setEstado("al-dia");
    }
    listo.current = true;
  }, [sesion, subir, aplicar]);

  // al iniciar sesión y cada vez que vuelvo a la app
  useEffect(() => {
    if (!sesion) { listo.current = false; setEstado(supa ? "sin-sesion" : "sin-configurar"); return; }
    traer();
    const alVolver = () => document.visibilityState === "visible" && traer();
    document.addEventListener("visibilitychange", alVolver);
    addEventListener("focus", alVolver);
    return () => { document.removeEventListener("visibilitychange", alVolver); removeEventListener("focus", alVolver); };
  }, [sesion, traer]);

  // cambios hechos aquí: anotar la hora y subir (con una pausa para juntar varios clics)
  useEffect(() => {
    const json = JSON.stringify(datos);
    if (json === previo.current) return;
    previo.current = json;
    if (json === aplicado.current) return; // vino de la nube
    localStorage.setItem(TS, new Date().toISOString());
    if (!sesion || !listo.current) return;
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => subir(datos), 1500);
  }, [datos, sesion, subir]);

  return { sesion, estado };
}
