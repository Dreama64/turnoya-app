// Ruta de servidor: consulta la API oficial de la CNE (Bencina en Línea).
// Las credenciales se leen de variables de entorno del servidor y NUNCA viajan a la app:
//   CNE_EMAIL, CNE_PASSWORD
// En desarrollo van en el archivo .env (ignorado por git). En EAS Hosting, como variables secretas.

import { calculateDistanceKm } from '../../utils/distance';

const CNE_BASE_URL = 'https://api.cne.cl';
const LOGIN_PATH = '/api/login';
const ESTACIONES_PATH = '/api/v4/estaciones';
const TIMEOUT_MS = 30000;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutos

// Códigos de combustible de la CNE: asistido y autoservicio.
const CODIGOS_COMBUSTIBLE = ['93', '95', '97', 'DI', 'KE', 'A93', 'A95', 'A97', 'ADI', 'AKE'];

export interface PrecioCNE {
  precio: number;
  fecha: string | null;
  hora: string | null;
  autoservicio: boolean;
}

export interface EstacionCNE {
  id: string;
  marca: string;
  nombre: string | null;
  direccion: string;
  comuna: string | null;
  lat: number;
  lng: number;
  precios: Record<string, PrecioCNE>;
  distanciaKm?: number;
}

class CneAuthError extends Error {}

let tokenCache: string | null = null;
let estacionesCache: { data: EstacionCNE[]; obtenidoEn: number } | null = null;

async function fetchConTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function login(): Promise<string> {
  const email = process.env.CNE_EMAIL;
  const password = process.env.CNE_PASSWORD;
  if (!email || !password) {
    throw new CneAuthError('Faltan CNE_EMAIL y/o CNE_PASSWORD en las variables de entorno del servidor.');
  }

  const res = await fetchConTimeout(`${CNE_BASE_URL}${LOGIN_PATH}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ email, password }).toString(),
  });

  if (res.status === 401 || res.status === 403 || res.status === 422) {
    throw new CneAuthError('La CNE rechazó el correo o la contraseña.');
  }
  if (!res.ok) {
    throw new Error(`Login CNE falló con estado ${res.status}`);
  }

  const body = await res.json();
  if (!body || typeof body.token !== 'string' || body.token.length === 0) {
    throw new Error('La CNE no devolvió un token.');
  }
  tokenCache = body.token;
  return body.token;
}

// La CNE a veces responde 200 con un objeto de error tipo {"status": "..."} en vez de la lista.
function esSobreDeError(body: unknown): boolean {
  return !!body && !Array.isArray(body) && typeof body === 'object';
}

async function pedirEstaciones(): Promise<unknown[]> {
  for (let intento = 0; intento < 2; intento++) {
    const token = tokenCache ?? (await login());
    const res = await fetchConTimeout(`${CNE_BASE_URL}${ESTACIONES_PATH}`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    });

    if (res.status === 401 && intento === 0) {
      tokenCache = null; // token vencido: volver a hacer login
      continue;
    }
    if (!res.ok) {
      throw new Error(`Estaciones CNE falló con estado ${res.status}`);
    }

    const body = await res.json();
    if (esSobreDeError(body)) {
      if (intento === 0) {
        tokenCache = null;
        continue;
      }
      throw new Error('La CNE respondió con un error en vez de la lista de estaciones.');
    }
    return body as unknown[];
  }
  throw new Error('No se pudo obtener la lista de estaciones.');
}

function texto(valor: unknown): string | null {
  if (typeof valor === 'string' && valor.trim().length > 0) return valor.trim();
  if (typeof valor === 'number') return String(valor);
  return null;
}

function normalizar(raw: any): EstacionCNE | null {
  if (!raw || typeof raw !== 'object') return null;

  const ubic = raw.ubicacion ?? {};
  const lat = parseFloat(ubic.latitud);
  const lng = parseFloat(ubic.longitud);
  if (!isFinite(lat) || !isFinite(lng) || lat === 0 || lng === 0) return null;

  const precios: Record<string, PrecioCNE> = {};
  const rawPrecios = raw.precios && typeof raw.precios === 'object' ? raw.precios : {};
  for (const codigo of CODIGOS_COMBUSTIBLE) {
    const p = rawPrecios[codigo];
    if (!p || typeof p !== 'object') continue;
    const precio = parseFloat(p.precio);
    if (!isFinite(precio) || precio <= 0) continue; // sin precio real => no se muestra
    precios[codigo] = {
      precio,
      fecha: texto(p.fecha_actualizacion),
      hora: texto(p.hora_actualizacion),
      autoservicio: codigo.startsWith('A'),
    };
  }

  return {
    id: texto(raw.codigo) ?? `${lat},${lng}`,
    marca: texto(raw.distribuidor?.marca) ?? 'Sin marca',
    nombre: texto(raw.razon_social) ?? texto(raw.nombre),
    direccion: texto(ubic.direccion) ?? '',
    comuna: texto(ubic.nombre_comuna) ?? texto(ubic.comuna) ?? texto(raw.comuna),
    lat,
    lng,
    precios,
  };
}

async function obtenerEstaciones(): Promise<{ data: EstacionCNE[]; obtenidoEn: number }> {
  if (estacionesCache && Date.now() - estacionesCache.obtenidoEn < CACHE_TTL_MS) {
    return estacionesCache;
  }
  const lista = await pedirEstaciones();
  const data = lista.map(normalizar).filter((e): e is EstacionCNE => e !== null);
  estacionesCache = { data, obtenidoEn: Date.now() };
  return estacionesCache;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const lat = parseFloat(url.searchParams.get('lat') ?? '');
  const lng = parseFloat(url.searchParams.get('lng') ?? '');
  const radioKm = Math.min(parseFloat(url.searchParams.get('radio') ?? '') || 25, 200);
  const limite = Math.min(parseInt(url.searchParams.get('limite') ?? '', 10) || 150, 500);

  if (!isFinite(lat) || !isFinite(lng)) {
    return Response.json({ error: 'Faltan los parámetros lat y lng.' }, { status: 400 });
  }

  try {
    const { data, obtenidoEn } = await obtenerEstaciones();

    const cercanas = data
      .map((e) => ({ ...e, distanciaKm: calculateDistanceKm(lat, lng, e.lat, e.lng) }))
      .filter((e) => e.distanciaKm <= radioKm)
      .sort((a, b) => a.distanciaKm - b.distanciaKm)
      .slice(0, limite);

    return Response.json({ estaciones: cercanas, obtenidoEn });
  } catch (error) {
    if (error instanceof CneAuthError) {
      console.error('[bencina]', error.message);
      return Response.json(
        { error: 'El servidor no pudo autenticarse con la CNE.' },
        { status: 503 }
      );
    }
    console.error('[bencina] Error consultando la CNE:', error);
    // Si hay datos anteriores en caché, mejor mostrar esos marcados como antiguos que nada.
    if (estacionesCache) {
      const cercanas = estacionesCache.data
        .map((e) => ({ ...e, distanciaKm: calculateDistanceKm(lat, lng, e.lat, e.lng) }))
        .filter((e) => e.distanciaKm <= radioKm)
        .sort((a, b) => a.distanciaKm - b.distanciaKm)
        .slice(0, limite);
      return Response.json({ estaciones: cercanas, obtenidoEn: estacionesCache.obtenidoEn, desactualizado: true });
    }
    return Response.json({ error: 'No se pudo consultar la CNE.' }, { status: 502 });
  }
}
