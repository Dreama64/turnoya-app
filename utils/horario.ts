// Convierte "09:00:00" en "09:00". Devuelve null si el valor no es una hora válida.
function horaCorta(valor: string | null | undefined): string | null {
  if (!valor) return null;
  const m = valor.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

// Texto del horario para mostrar en pantalla, a partir de la apertura y el cierre del MINSAL.
export function formatHorario(apertura: string | null | undefined, cierre: string | null | undefined): string {
  const desde = horaCorta(apertura);
  const hasta = horaCorta(cierre);

  if (!desde || !hasta) return 'Horario no informado';
  if ((desde === '00:00' && (hasta === '23:59' || hasta === '00:00')) || desde === hasta) {
    return 'Abierta 24 horas';
  }
  return `${desde} a ${hasta} hrs`;
}
