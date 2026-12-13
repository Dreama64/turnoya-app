import { getApiUrl } from '../utils/api';

// Tipos que devuelve nuestra ruta /api/bencina (datos oficiales de la CNE).
export interface PrecioCombustible {
  precio: number;
  fecha: string | null;
  hora: string | null;
  autoservicio: boolean;
}

export type RegionBencina = 'ohiggins' | 'rm';

export interface Estacion {
  id: string;
  region: RegionBencina | null;
  marca: string;
  nombre: string | null;
  direccion: string;
  comuna: string | null;
  lat: number;
  lng: number;
  precios: Record<string, PrecioCombustible>;
  distanciaKm?: number;
}

export type TipoCombustible = '93' | '95' | '97' | 'DI' | 'KE';

export const COMBUSTIBLES: { id: TipoCombustible; nombre: string }[] = [
  { id: '93', nombre: '93' },
  { id: '95', nombre: '95' },
  { id: '97', nombre: '97' },
  { id: 'DI', nombre: 'Diésel' },
  { id: 'KE', nombre: 'Kerosene' },
];

export interface ResultadoBencina {
  estaciones: Estacion[];
  obtenidoEn: number | null;
  desactualizado: boolean;
  error: string | null;
}

// Devuelve el precio de un combustible priorizando atención asistida; si no hay, autoservicio.
export function precioDe(estacion: Estacion, tipo: TipoCombustible): PrecioCombustible | null {
  return estacion.precios[tipo] ?? estacion.precios[`A${tipo}`] ?? null;
}

// Trae todas las estaciones de la región. Si hay coordenadas, vienen ordenadas por cercanía.
export async function getBencinerasRegion(
  region: RegionBencina,
  coords?: { lat: number; lng: number } | null
): Promise<ResultadoBencina> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 40000);

  try {
    const params = coords ? `region=${region}&lat=${coords.lat}&lng=${coords.lng}` : `region=${region}`;
    const res = await fetch(getApiUrl(`/api/bencina?${params}`), {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const body = await res.json().catch(() => null);

    if (!res.ok || !body || !Array.isArray(body.estaciones)) {
      return {
        estaciones: [],
        obtenidoEn: null,
        desactualizado: false,
        error: body?.error ?? 'No se pudieron cargar los precios.',
      };
    }

    return {
      estaciones: body.estaciones,
      obtenidoEn: typeof body.obtenidoEn === 'number' ? body.obtenidoEn : null,
      desactualizado: body.desactualizado === true,
      error: null,
    };
  } catch {
    return {
      estaciones: [],
      obtenidoEn: null,
      desactualizado: false,
      error: 'No hay conexión con el servidor de TurnoYa.',
    };
  } finally {
    clearTimeout(timeout);
  }
}
