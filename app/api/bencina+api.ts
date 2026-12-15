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

// Algunas estaciones informan precios de relleno (ej. $1). Fuera de este rango (CLP por litro)
// el precio se considera erróneo y no se muestra.
const PRECIO_MIN = 300;
const PRECIO_MAX = 5000;

// Códigos de combustible de la CNE: asistido y autoservicio.
const CODIGOS_COMBUSTIBLE = ['93', '95', '97', 'DI', 'KE', 'A93', 'A95', 'A97', 'ADI', 'AKE'];

export interface PrecioCNE {
  precio: number;
  fecha: string | null;
  hora: string | null;
  autoservicio: boolean;
}

export type RegionApp = 'ohiggins' | 'rm';

export interface EstacionCNE {
  id: string;
  region: RegionApp | null;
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

// Comunas por región, para clasificar estaciones cuando la CNE no trae el código de región.
const COMUNAS_OHIGGINS = [
  'rancagua', 'codegua', 'coinco', 'coltauco', 'donihue', 'graneros', 'las cabras', 'machali',
  'malloa', 'mostazal', 'san francisco de mostazal', 'olivar', 'el olivar', 'peumo', 'pichidegua',
  'quinta de tilcoco', 'rengo', 'requinoa', 'san vicente', 'san vicente de tagua tagua', 'pichilemu',
  'la estrella', 'litueche', 'marchigue', 'navidad', 'paredones', 'san fernando', 'chepica',
  'chimbarongo', 'lolol', 'nancagua', 'palmilla', 'peralillo', 'placilla', 'pumanque', 'santa cruz',
];
const COMUNAS_RM = [
  'santiago', 'cerrillos', 'cerro navia', 'conchali', 'el bosque', 'estacion central', 'huechuraba',
  'independencia', 'la cisterna', 'la florida', 'la granja', 'la pintana', 'la reina', 'las condes',
  'lo barnechea', 'lo espejo', 'lo prado', 'macul', 'maipu', 'nunoa', 'pedro aguirre cerda',
  'penalolen', 'providencia', 'pudahuel', 'quilicura', 'quinta normal', 'recoleta', 'renca',
  'san joaquin', 'san miguel', 'san ramon', 'vitacura', 'puente alto', 'pirque', 'san jose de maipo',
  'colina', 'lampa', 'tiltil', 'til til', 'san bernardo', 'buin', 'calera de tango', 'paine',
  'melipilla', 'alhue', 'curacavi', 'maria pinto', 'san pedro', 'talagante', 'el monte',
  'isla de maipo', 'padre hurtado', 'penaflor',
];

function normalizarTexto(v: string): string {
  return v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function regionDe(raw: any, comuna: string | null): RegionApp | null {
  const ubic = raw.ubicacion ?? {};
  // 1) Código de región (6 = O'Higgins, 13 = Metropolitana)
  const codigos = [ubic.id_region, ubic.codigo_region, ubic.region_id, raw.id_region, raw.codigo_region];
  for (const c of codigos) {
    const n = parseInt(String(c ?? ''), 10);
    if (n === 6) return 'ohiggins';
    if (n === 13) return 'rm';
  }
  // 2) Nombre de región
  const nombres = [ubic.nombre_region, ubic.region, raw.nombre_region, raw.region];
  for (const n of nombres) {
    if (typeof n !== 'string') continue;
    const t = normalizarTexto(n);
    if (t.includes('higgins')) return 'ohiggins';
    if (t.includes('metropolitana')) return 'rm';
  }
  // 3) Nombre de comuna
  if (comuna) {
    const t = normalizarTexto(comuna);
    if (COMUNAS_OHIGGINS.includes(t)) return 'ohiggins';
    if (COMUNAS_RM.includes(t)) return 'rm';
  }
  return null;
}

let tokenCache: string | null = null;
let estacionesCache: { data: EstacionCNE[]; obtenidoEn: number } | null = null;
let avisoRegionMostrado = false;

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
    if (!isFinite(precio) || precio < PRECIO_MIN || precio > PRECIO_MAX) continue; // precio irreal => no se muestra
    precios[codigo] = {
      precio,
      fecha: texto(p.fecha_actualizacion),
      hora: texto(p.hora_actualizacion),
      autoservicio: codigo.startsWith('A'),
    };
  }

  const comuna = texto(ubic.nombre_comuna) ?? texto(ubic.comuna) ?? texto(raw.comuna);

  return {
    id: texto(raw.codigo) ?? `${lat},${lng}`,
    region: regionDe(raw, comuna),
    marca: texto(raw.distribuidor?.marca) ?? 'Sin marca',
    nombre: texto(raw.razon_social) ?? texto(raw.nombre),
    direccion: texto(ubic.direccion) ?? '',
    comuna,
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
  if (!avisoRegionMostrado && data.length > 0 && data.every((e) => e.region === null)) {
    avisoRegionMostrado = true;
    console.warn(
      '[bencina] No se pudo detectar la región de ninguna estación. Ejemplo de estación cruda:',
      JSON.stringify(lista[0]).slice(0, 1500)
    );
  }
  estacionesCache = { data, obtenidoEn: Date.now() };
  return estacionesCache;
}

function filtrar(
  data: EstacionCNE[],
  opciones: { region: RegionApp | null; lat: number; lng: number; radioKm: number; limite: number }
): EstacionCNE[] {
  const tieneUbicacion = isFinite(opciones.lat) && isFinite(opciones.lng);
  let lista = data;

  if (opciones.region) {
    lista = lista.filter((e) => e.region === opciones.region);
  }
  if (tieneUbicacion) {
    lista = lista.map((e) => ({
      ...e,
      distanciaKm: calculateDistanceKm(opciones.lat, opciones.lng, e.lat, e.lng),
    }));
    if (!opciones.region) {
      lista = lista.filter((e) => (e.distanciaKm ?? Infinity) <= opciones.radioKm);
    }
    lista = [...lista].sort((a, b) => (a.distanciaKm ?? 0) - (b.distanciaKm ?? 0));
  }
  return lista.slice(0, opciones.limite);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const regionParam = url.searchParams.get('region');
  const region: RegionApp | null =
    regionParam === 'ohiggins' || regionParam === 'rm' ? regionParam : null;
  const lat = parseFloat(url.searchParams.get('lat') ?? '');
  const lng = parseFloat(url.searchParams.get('lng') ?? '');
  const radioKm = Math.min(parseFloat(url.searchParams.get('radio') ?? '') || 25, 200);
  const limite = Math.min(parseInt(url.searchParams.get('limite') ?? '', 10) || 800, 2000);

  if (!region && (!isFinite(lat) || !isFinite(lng))) {
    return Response.json({ error: 'Indica una región o los parámetros lat y lng.' }, { status: 400 });
  }
  const opciones = { region, lat, lng, radioKm, limite };

  try {
    const { data, obtenidoEn } = await obtenerEstaciones();
    return Response.json({ estaciones: filtrar(data, opciones), obtenidoEn });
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
      return Response.json({
        estaciones: filtrar(estacionesCache.data, opciones),
        obtenidoEn: estacionesCache.obtenidoEn,
        desactualizado: true,
      });
    }
    return Response.json({ error: 'No se pudo consultar la CNE.' }, { status: 502 });
  }
}
