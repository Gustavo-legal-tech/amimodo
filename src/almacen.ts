import { useEffect, useState } from "react";
import { ASPECTOS, type Calificacion, type DatoSerie, type Estado, type MisDatos, type Serie } from "./tipos";

const CLAVE = "anime.misDatos.v2";
const VACIO: MisDatos = { version: 2, partes: {}, series: {}, orden: [] };

function valido(d: unknown): d is MisDatos {
  const x = d as MisDatos;
  return !!x && x.version === 2 && typeof x.partes === "object" && typeof x.series === "object" && Array.isArray(x.orden);
}

/** Convierte el formato anterior (v1: estado y nota por parte). "No me interesa" pasa a sin marcar. */
function desdeV1(v1: { partes: Record<string, { estado?: string }>; orden: number[] }): MisDatos {
  const partes: MisDatos["partes"] = {};
  for (const [id, x] of Object.entries(v1.partes ?? {}))
    if (x.estado === "visto" || x.estado === "viendo" || x.estado === "quiero") partes[id] = { estado: x.estado };
  return { ...VACIO, partes, orden: v1.orden ?? [] };
}

function leer(): MisDatos {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE) ?? "null");
    if (valido(d)) return d;
    const v1 = JSON.parse(localStorage.getItem("anime.misDatos.v1") ?? "null");
    if (v1?.partes) return desdeV1(v1);
  } catch {
    /* datos dañados: se parte de cero sin borrar lo guardado */
  }
  return VACIO;
}

export function useMisDatos() {
  const [datos, setDatos] = useState<MisDatos>(leer);
  useEffect(() => localStorage.setItem(CLAVE, JSON.stringify(datos)), [datos]);
  return [datos, setDatos] as const;
}

export function estadoSerie(s: Serie, d: MisDatos): Estado | undefined {
  const est = s.partes.map((p) => d.partes[p.id]?.estado);
  if (est.every((e) => e === est[0])) return est[0];
  if (est.some((e) => e === "visto" || e === "viendo")) return "viendo";
  if (est.some((e) => e === "quiero")) return "quiero";
  return undefined;
}

/** Promedio de los aspectos calificados, con un decimal. */
export function notaGeneral(c?: Calificacion): number | undefined {
  const v = ASPECTOS.map((a) => c?.[a.clave]).filter((x): x is number => x != null);
  if (!v.length) return undefined;
  return Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10;
}

/** Nota de la serie: la suya si la tiene; si no, el promedio de sus temporadas calificadas. */
export function notaSerie(s: Serie, d: MisDatos): number | undefined {
  const propia = notaGeneral(d.series[s.id]?.notas);
  if (propia != null) return propia;
  const v = s.partes.map((p) => notaGeneral(d.partes[p.id]?.notas)).filter((x): x is number => x != null);
  if (!v.length) return undefined;
  return Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10;
}

export function ponerEstado(d: MisDatos, ids: number[], e: Estado | undefined): MisDatos {
  const partes = { ...d.partes };
  for (const id of ids) {
    const x = { ...(partes[id] ?? {}) };
    if (e) x.estado = e;
    else delete x.estado;
    if (x.estado == null && x.notas == null) delete partes[id];
    else partes[id] = x;
  }
  return { ...d, partes };
}

function limpiar(c: Calificacion): Calificacion | undefined {
  const r = Object.fromEntries(Object.entries(c).filter(([, v]) => v != null));
  return Object.keys(r).length ? r : undefined;
}

export function ponerNotaParte(d: MisDatos, id: number, c: Calificacion): MisDatos {
  const x = { ...(d.partes[id] ?? {}), notas: limpiar(c) };
  if (!x.notas) delete x.notas;
  const partes = { ...d.partes };
  if (x.estado == null && x.notas == null) delete partes[id];
  else partes[id] = x;
  return { ...d, partes };
}

export function cambiarSerie(d: MisDatos, id: number, cambio: (x: DatoSerie) => DatoSerie): MisDatos {
  const x = cambio({ ...(d.series[id] ?? {}) });
  if (x.notas) x.notas = limpiar(x.notas);
  for (const k of Object.keys(x) as (keyof DatoSerie)[]) if (x[k] == null) delete x[k];
  const series = { ...d.series };
  if (Object.keys(x).length) series[id] = x;
  else delete series[id];
  return { ...d, series };
}

export function exportar(d: MisDatos) {
  const blob = new Blob([JSON.stringify(d, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `amimodo-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export async function importar(archivo: File): Promise<MisDatos> {
  const d = JSON.parse(await archivo.text());
  if (valido(d)) return d;
  if (d?.partes && Array.isArray(d.orden)) return desdeV1(d);
  throw new Error("El archivo no es un respaldo de esta app.");
}

/** Mi nota de un aspecto: la de la serie; si no, el promedio de ese aspecto en sus temporadas. */
export function notaAspecto(s: Serie, d: MisDatos, a: keyof Calificacion): number | undefined {
  const propia = d.series[s.id]?.notas?.[a];
  if (propia != null) return propia;
  const v = s.partes.map((p) => d.partes[p.id]?.notas?.[a]).filter((x): x is number => x != null);
  return v.length ? Math.round((v.reduce((x, y) => x + y, 0) / v.length) * 10) / 10 : undefined;
}
