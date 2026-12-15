// Ruta de servidor: farmacias de turno del MINSAL, filtradas por región.
// La usa la versión web (el navegador no puede consultar al MINSAL directamente por CORS).
// ?region=8 -> O'Higgins (por defecto), ?region=7 -> Metropolitana (códigos MINSAL)

export async function GET(request: Request) {
  const region = new URL(request.url).searchParams.get('region') ?? '8';
  if (!/^\d{1,2}$/.test(region)) {
    return Response.json({ error: 'Región inválida' }, { status: 400 });
  }

  try {
    const res = await fetch('https://midas.minsal.cl/farmacia_v2/WS/getLocalesTurnos.php', {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (TurnoYa)',
      },
    });

    if (!res.ok) {
      return Response.json({ error: 'Error al consultar MINSAL' }, { status: 502 });
    }

    const data = await res.json();
    const filtradas = Array.isArray(data) ? data.filter((f: any) => String(f.fk_region) === region) : [];

    return Response.json(filtradas, {
      headers: { 'Cache-Control': 'public, max-age=300' },
    });
  } catch {
    return Response.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
