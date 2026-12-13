// Novedades que se muestran una vez al abrir una versión nueva.
// Al publicar otra versión: cambia NOVEDADES_VERSION (igual a "version" de app.json) y la lista.
export const NOVEDADES_VERSION = '1.2.0';

export const NOVEDADES: { icono: string; color: string; titulo: string; detalle: string }[] = [
  {
    icono: 'car',
    color: '#F59E0B',
    titulo: 'Nueva pestaña Bencina',
    detalle: 'Precios oficiales de la CNE para 93, 95, 97, diésel y kerosene. Filtra por comuna o busca la más cercana con GPS.',
  },
  {
    icono: 'home',
    color: '#10B981',
    titulo: 'Inicio renovado',
    detalle: 'Accesos rápidos a todos los servicios y los números de emergencia siempre a mano.',
  },
  {
    icono: 'time',
    color: '#0284C7',
    titulo: 'Horarios más claros',
    detalle: 'Las farmacias ahora muestran "Abierta 24 horas" o el horario sin segundos.',
  },
  {
    icono: 'construct',
    color: '#8B5CF6',
    titulo: 'Mejoras y correcciones',
    detalle: 'La app ya no muestra datos de ejemplo cuando un servicio no responde.',
  },
];
