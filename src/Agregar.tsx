import { useEffect, useState } from "react";

interface Resultado {
  id: number;
  format: string | null;
  seasonYear: number | null;
  popularity: number;
  title: { romaji: string; english: string | null };
  coverImage: { medium: string | null };
}
const FORMATO: Record<string, string> = {
  TV: "Serie", TV_SHORT: "Serie corta", MOVIE: "Película", ONA: "Serie web", OVA: "OVA", SPECIAL: "Especial", MUSIC: "Video musical",
};

/** Busca en AniList por nombre aproximado y agrega el elegido al catálogo local. */
export function Agregar(props: {
  enCatalogo: (id: number) => number | undefined; // id de la serie si ya está
  onAgregado: (serieId: number) => void;
  onVer: (serieId: number) => void;
  onCerrar: () => void;
}) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Resultado[]>([]);
  const [estado, setEstado] = useState("");
  const [ocupado, setOcupado] = useState<number | null>(null);

  useEffect(() => {
    if (q.trim().length < 2) { setRes([]); return; }
    const t = setTimeout(async () => {
      setEstado("Buscando…");
      try {
        const r = await fetch("https://graphql.anilist.co", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            query: `query($s:String){Page(perPage:12){media(search:$s,type:ANIME,isAdult:false,sort:SEARCH_MATCH){
              id format seasonYear popularity title{romaji english} coverImage{medium}}}}`,
            variables: { s: q.trim() },
          }),
        });
        const d = await r.json();
        setRes(d.data?.Page?.media ?? []);
        setEstado(d.data?.Page?.media?.length ? "" : "AniList no encontró nada con ese nombre.");
      } catch {
        setEstado("No se pudo consultar AniList (¿sin internet?).");
      }
    }, 400);
    return () => clearTimeout(t);
  }, [q]);

  async function agregar(id: number) {
    setOcupado(id);
    setEstado("Agregando…");
    try {
      const r = await fetch("/api/agregar", { method: "POST", body: JSON.stringify({ id }) });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error);
      setEstado(`Agregado: ${d.titulo}`);
      props.onAgregado(d.serieId);
    } catch (e) {
      setEstado("No se pudo agregar: " + (e as Error).message);
    } finally {
      setOcupado(null);
    }
  }

  return (
    <div className="fondo" onClick={props.onCerrar}>
      <div className="detalle agregar" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Agregar anime">
        <button className="cerrar" onClick={props.onCerrar} aria-label="Cerrar">×</button>
        <h2>Agregar un anime que falta</h2>
        <input autoFocus type="search" placeholder="Nombre aproximado (ej. Blue Period, Pluto)…" value={q} onChange={(e) => setQ(e.target.value)} />
        {estado && <p className="aviso">{estado}</p>}
        <ul className="resultados">
          {res.map((m) => {
            const ya = props.enCatalogo(m.id);
            return (
              <li key={m.id}>
                {m.coverImage.medium && <img src={m.coverImage.medium} alt="" />}
                <div>
                  <b>{m.title.english ?? m.title.romaji}</b>
                  <small>
                    {m.title.english && m.title.english !== m.title.romaji ? m.title.romaji + " · " : ""}
                    {FORMATO[m.format ?? ""] ?? m.format ?? "?"} · {m.seasonYear ?? "año ?"} · {m.popularity.toLocaleString("es-CL")} lo siguen
                  </small>
                </div>
                {ya != null ? (
                  <button onClick={() => props.onVer(ya)}>Ya está · ver</button>
                ) : (
                  <button disabled={ocupado != null} onClick={() => agregar(m.id)}>{ocupado === m.id ? "…" : "+ Agregar"}</button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
