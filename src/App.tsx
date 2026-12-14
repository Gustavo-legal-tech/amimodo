import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import catalogoUrl from "../datos/catalogo.json?url";
import tmdbUrl from "../datos/plataformas-tmdb.json?url";
import { ASPECTOS, type Aspecto, type Calificacion, type Catalogo, type DatoSerie, type Estado, type MisDatos, type Serie } from "./tipos";
import { enChile, recomendaciones } from "./recomendar";
import { cambiarSerie, estadoSerie, exportar, importar, notaAspecto, notaSerie, ponerEstado, ponerNotaParte, useMisDatos } from "./almacen";
import { CATEGORIAS, categoriasDe, nombreCategoria } from "./categorias";
import { PLATAFORMAS_CHILE, normalizar, plataformasDe, type DatosTmdb } from "./plataformas";
import { novedadDe } from "./novedades";
import { ESTADOS, Tarjeta } from "./Tarjeta";
import { Detalle } from "./Detalle";
import { Agregar } from "./Agregar";
import { Compartir } from "./Compartir";
import { Cuenta } from "./Cuenta";
import { useSincronizacion } from "./nube";
import { avance, desglose, textoDesglose } from "./desglose";
import { aplicarCortes, cortesActivos, CORTES_DEFECTO } from "./cortes";

type Orden = "popularidad" | "alfabetico" | "reciente" | "antiguo" | "minota" | "anilist" | "genero" | "manual" | "recomendado" | `asp:${Aspecto}`;
const ORDENES: [Orden, string][] = [
  ["popularidad", "Más famosos"],
  ["alfabetico", "Alfabético"],
  ["genero", "Por género"],
  ["minota", "Mi nota general"],
  ...ASPECTOS.map((a): [Orden, string] => [`asp:${a.clave}`, `Mi nota en ${a.nombre.toLowerCase()}`]),
  ["anilist", "Nota AniList"],
  ["reciente", "Más recientes"],
  ["antiguo", "Más antiguos"],
  ["manual", "Mi orden (arrastrar)"],
  ["recomendado", "Recomendados primero"],
];
type Filtro = "todos" | "sin" | "marcados" | "nuevos" | "recomendados" | Estado;
const POR_TANDA = 60;
const sinTildes = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function App() {
  const [catalogo, setCatalogo] = useState<Catalogo | null>(null);
  const [tmdb, setTmdb] = useState<DatosTmdb | null>(null);
  const [error, setError] = useState("");
  const [datos, setDatos] = useMisDatos();
  const nube = useSincronizacion(datos, setDatos);
  const [texto, setTexto] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [categoria, setCategoria] = useState("");
  const [notaMin, setNotaMin] = useState("");
  const [orden, setOrden] = useState<Orden>("popularidad");
  const [plataforma, setPlataforma] = useState("");
  const [cuantos, setCuantos] = useState(POR_TANDA);
  const [abiertaId, setAbiertaId] = useState<number | null>(null);
  const [agregando, setAgregando] = useState(false);
  const [compartiendo, setCompartiendo] = useState(false);
  const [panelAbierto, setPanelAbierto] = useState(false); // filtros en el teléfono

  const cargarCatalogo = useCallback(
    () =>
      fetch(catalogoUrl, { cache: "no-store" })
        .then((r) => r.json())
        .then(setCatalogo)
        .catch(() => setError("No se pudo cargar el catálogo (datos/catalogo.json). Corre: npm run catalogo")),
    [],
  );
  useEffect(() => {
    cargarCatalogo();
    fetch(tmdbUrl).then((r) => r.json()).then(setTmdb).catch(() => {});
  }, []);

  // series con mis cortes aplicados (p. ej. Boruto aparte de Naruto)
  const claveCortes = [...cortesActivos(datos)].sort().join(",");
  const series = useMemo(
    () => (catalogo ? aplicarCortes(catalogo.series, cortesActivos(datos)) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalogo, claveCortes],
  );
  const abierta = useMemo(() => series.find((s) => s.id === abiertaId) ?? null, [series, abiertaId]);
  const setAbierta = useCallback((s: Serie | null) => setAbiertaId(s?.id ?? null), []);

  const porParte = useMemo(() => {
    const m = new Map<number, Serie>();
    series.forEach((s) => s.partes.forEach((p) => m.set(p.id, s)));
    return m;
  }, [series]);

  const posManual = useMemo(() => {
    const m = new Map<number, number>();
    datos.orden.forEach((id, i) => {
      const s = porParte.get(id);
      if (s && !m.has(s.id)) m.set(s.id, i);
    });
    return m;
  }, [datos.orden, porParte]);

  const recos = useMemo(() => recomendaciones(series, datos, tmdb), [series, datos, tmdb]);

  const lista = useMemo(() => {
    if (!catalogo) return [];
    // búsqueda tolerante: sin palabras vacías y por raíz (boticario ≈ boticaria, diario ≈ diarios)
    const VACIAS = new Set(["de", "del", "la", "las", "el", "los", "un", "una", "y", "en", "the", "of", "a", "no"]);
    const palabras = sinTildes(texto.trim())
      .split(/\s+/)
      .filter((w) => w && !VACIAS.has(w))
      .map((w) => (w.length >= 8 ? w.slice(0, -2) : w.length >= 6 ? w.slice(0, -1) : w));
    const r = series.filter((s) => {
      if (palabras.length && !palabras.every((w) => s.buscar.includes(w))) return false;
      if (categoria && !categoriasDe(s, datos).includes(categoria)) return false;
      if (notaMin) {
        const n = notaSerie(s, datos);
        if (notaMin === "sin" ? n != null : notaMin === "con" ? n == null : n == null || n < Number(notaMin)) return false;
      }
      if (plataforma && !enChile(s, tmdb, datos).some((p) => p.clave === plataforma)) return false;
      if (filtro === "nuevos") return !!novedadDe(s);
      if (filtro === "recomendados") return recos.has(s.id);
      const e = estadoSerie(s, datos);
      if (filtro === "sin") return !e;
      if (filtro === "marcados") return !!e;
      if (filtro !== "todos") return e === filtro;
      return true;
    });
    const tit = (s: Serie) => sinTildes(s.titulo);
    const gen = (s: Serie) => nombreCategoria(categoriasDe(s, datos)[0] ?? "~");
    const cmp: Record<Exclude<Orden, `asp:${string}`>, (a: Serie, b: Serie) => number> = {
      popularidad: (a, b) => b.popularidad - a.popularidad,
      alfabetico: (a, b) => tit(a).localeCompare(tit(b)),
      genero: (a, b) => gen(a).localeCompare(gen(b)) || tit(a).localeCompare(tit(b)),
      minota: (a, b) => (notaSerie(b, datos) ?? -1) - (notaSerie(a, datos) ?? -1) || b.popularidad - a.popularidad,
      anilist: (a, b) => (b.notaAnilist ?? -1) - (a.notaAnilist ?? -1),
      reciente: (a, b) => (b.anioFin ?? b.anio ?? 0) - (a.anioFin ?? a.anio ?? 0),
      antiguo: (a, b) => (a.anio ?? 9999) - (b.anio ?? 9999),
      manual: (a, b) => (posManual.get(a.id) ?? Infinity) - (posManual.get(b.id) ?? Infinity) || b.popularidad - a.popularidad,
      recomendado: (a, b) => (recos.get(b.id)?.puntaje ?? -1) - (recos.get(a.id)?.puntaje ?? -1) || b.popularidad - a.popularidad,
    };
    const porAspecto = (x: Aspecto) => (a: Serie, b: Serie) =>
      (notaAspecto(b, datos, x) ?? -1) - (notaAspecto(a, datos, x) ?? -1) || b.popularidad - a.popularidad;
    return [...r].sort(orden.startsWith("asp:") ? porAspecto(orden.slice(4) as Aspecto) : cmp[orden as Exclude<Orden, `asp:${string}`>]);
  }, [catalogo, series, texto, categoria, notaMin, filtro, orden, datos, posManual, plataforma, tmdb, recos]);

  useEffect(() => setCuantos(POR_TANDA), [texto, categoria, notaMin, filtro, orden, plataforma]);

  const centinela = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = centinela.current;
    if (!el) return;
    const obs = new IntersectionObserver((e) => e[0].isIntersecting && setCuantos((c) => c + POR_TANDA), { rootMargin: "800px" });
    obs.observe(el);
    return () => obs.disconnect();
  }, [catalogo]);

  const cuenta = useMemo(() => {
    const c: Record<string, number> = { sin: 0, nuevos: 0 };
    series.forEach((s) => {
      const e = estadoSerie(s, datos) ?? "sin";
      c[e] = (c[e] ?? 0) + 1;
      if (novedadDe(s)) c.nuevos++;
    });
    return c;
  }, [series, datos]);

  const resumenVisto = useMemo(() => textoDesglose(desglose(series, datos)), [series, datos]);

  const cambiarEstado = useCallback((ids: number[], e: Estado | undefined) => setDatos((d) => ponerEstado(d, ids, e)), [setDatos]);
  const cambiarNotaParte = useCallback((id: number, c: Calificacion) => setDatos((d) => ponerNotaParte(d, id, c)), [setDatos]);
  const cerrar = useCallback(() => setAbiertaId(null), []);
  const cortar = useCallback(
    (idParte: number, separar: boolean) =>
      setDatos((d) => {
        const cortes = new Set(d.cortes ?? []), unidos = new Set(d.unidos ?? []);
        if (separar) { unidos.delete(idParte); if (!CORTES_DEFECTO.has(idParte)) cortes.add(idParte); }
        else { cortes.delete(idParte); if (CORTES_DEFECTO.has(idParte)) unidos.add(idParte); }
        return { ...d, cortes: [...cortes], unidos: [...unidos] };
      }),
    [setDatos],
  );

  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const visibles = lista.slice(0, cuantos);

  function alSoltar(ev: DragEndEvent) {
    const { active, over } = ev;
    if (!over || active.id === over.id) return;
    const ids = visibles.map((s) => s.id);
    const nuevo = arrayMove(ids, ids.indexOf(Number(active.id)), ids.indexOf(Number(over.id)));
    setDatos((d: MisDatos) => {
      const enNuevo = new Set(nuevo);
      const resto = d.orden.filter((id) => !enNuevo.has(porParte.get(id)?.id ?? id));
      return { ...d, orden: [...nuevo, ...resto] };
    });
  }

  const archivo = useRef<HTMLInputElement>(null);
  const filtrosActivos = [filtro !== "todos", !!categoria, !!notaMin, !!plataforma].filter(Boolean).length;
  const chip = (f: Filtro, texto: string, clase: string) => (
    <button key={f} className={"contador " + clase + (filtro === f ? " activo" : "")} onClick={() => setFiltro(filtro === f ? "todos" : f)}>
      {texto}: <b>{cuenta[f] ?? 0}</b>
    </button>
  );

  return (
    <div className="app">
      <header>
        <div className="barra-top">
          <h1>Amimodo</h1>
          <span className="acciones-top">
            {import.meta.env.DEV && (
              <button className="boton-agregar" onClick={() => setAgregando(true)} title="Agregar anime">+<span className="largo"> Agregar anime</span></button>
            )}
            <button className="boton-agregar" onClick={() => setCompartiendo(true)} title="Compartir mi lista">↗<span className="largo"> Compartir mi lista</span></button>
            <Cuenta sesion={nube.sesion} estado={nube.estado} />
          </span>
        </div>
        <p className="contadores">
          {ESTADOS.map(({ e, texto, icono }) => chip(e, `${icono} ${texto}`, e))}
          {chip("sin", "No visto", "sin")}
          <button className={"contador recos" + (filtro === "recomendados" ? " activo" : "")} onClick={() => { const on = filtro !== "recomendados"; setFiltro(on ? "recomendados" : "todos"); setOrden(on ? "recomendado" : "popularidad"); }}>
            💡 Recomendados: <b>{recos.size}</b>
          </button>
          {cuenta.nuevos > 0 && chip("nuevos", "🆕 Nuevos", "nuevos")}
        </p>
        <div className="buscar-fila">
          <input type="search" placeholder="Buscar (inglés, japonés o español)…" value={texto} onChange={(e) => setTexto(e.target.value)} />
          <select className="orden" value={orden} onChange={(e) => setOrden(e.target.value as Orden)} aria-label="Ordenar por" title="Ordenar por">
            {ORDENES.map(([v, t]) => <option key={v} value={v}>⇅ {t}</option>)}
          </select>
          <button className={"boton-filtros" + (panelAbierto ? " activo" : "")} onClick={() => setPanelAbierto(!panelAbierto)}>
            ☰ Filtros{filtrosActivos ? ` (${filtrosActivos})` : ""}
          </button>
        </div>
        <div className={"panel" + (panelAbierto ? " abierto" : "")}>
        {resumenVisto && <p className="desglose">📊 {resumenVisto}</p>}
        <div className="filtros">
          <select value={filtro} onChange={(e) => setFiltro(e.target.value as Filtro)} aria-label="Estado">
            <option value="todos">Todos</option>
            <option value="marcados">Mi lista (marcados)</option>
            {ESTADOS.map(({ e, texto }) => <option key={e} value={e}>{texto}</option>)}
            <option value="sin">No visto</option>
            <option value="nuevos">Nuevos</option>
            <option value="recomendados">Recomendados</option>
          </select>
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)} aria-label="Género">
            <option value="">Todos los géneros</option>
            {CATEGORIAS.map((c) => <option key={c.clave} value={c.clave}>{c.nombre}</option>)}
          </select>
          <select value={notaMin} onChange={(e) => setNotaMin(e.target.value)} aria-label="Mi nota">
            <option value="">Cualquier nota</option>
            {[9, 8, 7, 6, 5].map((n) => <option key={n} value={n}>Mi nota ≥ {n}</option>)}
            <option value="con">Con nota</option>
            <option value="sin">Sin nota</option>
          </select>
          <select value={plataforma} onChange={(e) => setPlataforma(e.target.value)} aria-label="Plataforma en Chile">
            <option value="">Cualquier plataforma</option>
            {PLATAFORMAS_CHILE.filter((p) => p !== "Otra").map((p) => <option key={p} value={normalizar(p)}>En {p}</option>)}
          </select>
        </div>
        <p className="info">
          {catalogo ? `${lista.length} de ${series.length} series` : "Cargando…"}
          <span className="largo">{" · doble clic en una tarjeta para ver temporadas y calificar"}</span>
          {orden === "manual" && " · arrastra por ⠿ para ordenar"}
          <span className="respaldo">
            <button onClick={() => exportar(datos)}>Guardar respaldo</button>
            <button onClick={() => archivo.current?.click()}>Cargar respaldo</button>
            <input
              ref={archivo}
              type="file"
              accept="application/json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try {
                  const d = await importar(f);
                  if (confirm("Esto reemplaza tu lista actual por la del respaldo. ¿Seguir?")) setDatos(d);
                } catch (err) {
                  alert((err as Error).message);
                }
              }}
            />
          </span>
        </p>
        </div>
      </header>

      {error && <p className="error">{error}</p>}

      <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={alSoltar}>
        <SortableContext items={visibles.map((s) => s.id)} strategy={rectSortingStrategy} disabled={orden !== "manual"}>
          <main className="grilla">
            {visibles.map((s) => (
              <Ordenable key={s.id} razon={recos.get(s.id)?.razon} serie={s} manual={orden === "manual"} datos={datos} tmdb={tmdb} onEstado={cambiarEstado} onAbrir={setAbierta} />
            ))}
          </main>
        </SortableContext>
      </DndContext>
      <div ref={centinela} className="centinela" />

      {compartiendo && <Compartir series={series} datos={datos} onCerrar={() => setCompartiendo(false)} />}

      {agregando && (
        <Agregar
          enCatalogo={(id) => porParte.get(id)?.id}
          onAgregado={async (serieId) => {
            await cargarCatalogo();
            setAgregando(false);
            setAbiertaId(serieId);
          }}
          onVer={(serieId) => {
            setAgregando(false);
            setAbiertaId(serieId);
          }}
          onCerrar={() => setAgregando(false)}
        />
      )}

      {abierta && (
        <Detalle
          serie={abierta}
          categorias={categoriasDe(abierta, datos)}
          plataformas={plataformasDe(abierta, tmdb, datos)}
          novedad={novedadDe(abierta)}
          datos={datos}
          onEstado={cambiarEstado}
          onNotaParte={cambiarNotaParte}
          onCortar={cortar}
          onSerie={(cambio: (x: DatoSerie) => DatoSerie) => setDatos((d) => cambiarSerie(d, abierta.id, cambio))}
          onCerrar={cerrar}
        />
      )}
    </div>
  );
}

function Ordenable(props: {
  serie: Serie;
  manual: boolean;
  datos: MisDatos;
  tmdb: DatosTmdb | null;
  razon?: string;
  onEstado: (ids: number[], e: Estado | undefined) => void;
  onAbrir: (s: Serie) => void;
}) {
  const s = props.serie;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: s.id, disabled: !props.manual });
  const ids = s.partes.map((p) => p.id);
  return (
    <Tarjeta
      serie={s}
      categorias={categoriasDe(s, props.datos).map(nombreCategoria)}
      plataformas={plataformasDe(s, props.tmdb, props.datos)}
      estado={estadoSerie(s, props.datos)}
      nota={notaSerie(s, props.datos)}
      novedad={novedadDe(s)}
      razon={props.razon}
      avance={avance(s, props.datos)}
      onEstado={(e) => props.onEstado(ids, e)}
      onAbrir={() => props.onAbrir(s)}
      refNodo={setNodeRef}
      estilo={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 5 : undefined, opacity: isDragging ? 0.8 : 1 }}
      asa={
        props.manual ? (
          <button className="asa" {...attributes} {...listeners} onClick={(e) => e.stopPropagation()} aria-label="Arrastrar para ordenar">⠿</button>
        ) : undefined
      }
    />
  );
}
