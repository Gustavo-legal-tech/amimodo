// Sin marcar = "No visto" (ni lo vi ni pienso verlo por ahora).
export type Estado = "visto" | "viendo" | "quiero";

export interface Parte {
  id: number;
  titulo: string;
  formato: "TV" | "TV_SHORT" | "MOVIE" | "ONA";
  anio: number | null;
  episodios: number | null;
  portada: string | null;
  url: string;
}

export interface Serie {
  id: number;
  titulo: string;
  tituloRomaji: string | null;
  tituloNativo: string | null;
  otrosTitulos: string[];
  buscar: string;
  portada: string | null;
  color: string | null;
  generos: string[];
  categorias?: string[];
  fuente?: string | null;
  anio: number | null;
  anioFin: number | null;
  popularidad: number;
  notaAnilist: number | null;
  episodios: number | null;
  sinopsisEn: string | null;
  plataformas: { sitio: string; url: string }[];
  partes: Parte[];
  padre?: number; // si salió de separar otra serie: id de la original
  padreTitulo?: string;
}

export interface Catalogo {
  generado: string;
  fuente: string;
  series: Serie[];
}

export const ASPECTOS = [
  { clave: "historia", nombre: "Historia" },
  { clave: "protagonistas", nombre: "Protagonistas" },
  { clave: "villanos", nombre: "Villanos" },
  { clave: "musica", nombre: "Música" },
  { clave: "animacion", nombre: "Animación" },
] as const;
export type Aspecto = (typeof ASPECTOS)[number]["clave"];
export type Calificacion = Partial<Record<Aspecto, number>>;

export interface DatoParte {
  estado?: Estado;
  notas?: Calificacion;
}

export interface MiPlataforma {
  sitio: string;
  esta: boolean; // true: confirmé que está; false: confirmé que no está
}

export interface DatoSerie {
  notas?: Calificacion; // nota de la serie completa
  categorias?: string[]; // si las cambié a mano
  plataformas?: Record<string, MiPlataforma>; // por plataforma normalizada
}

export interface MisDatos {
  version: 2;
  partes: Record<string, DatoParte>; // por id de parte (temporada o película)
  series: Record<string, DatoSerie>; // por id de serie
  orden: number[]; // ids de serie (o de cualquiera de sus partes) en el orden manual
  cortes?: number[]; // partes donde yo separé una serie nueva
  unidos?: number[]; // cortes por defecto que volví a unir
}
