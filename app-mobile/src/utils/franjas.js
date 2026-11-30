const DURACION = 15;
const MINUTOS_POR_DIA = 24 * 60;

function minutos(hora) {
  const partes = typeof hora === 'string' && /^(\d{2}):(\d{2})(?::00(?:\.0+)?)?$/.exec(hora);
  if (!partes || Number(partes[1]) > 23 || Number(partes[2]) > 59) return null;
  return Number(partes[1]) * 60 + Number(partes[2]);
}

export function normalizarHorarioRetiro(apertura, cierre) {
  const desde = minutos(apertura);
  const hasta = minutos(cierre);
  return desde === null || hasta === null || desde === hasta ? null : { desde, hasta };
}

const relojCafeteria = new Intl.DateTimeFormat('es-CL', {
  timeZone: 'America/Santiago', year: 'numeric', month: 'numeric', day: 'numeric',
  hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
});

function horaCafeteria(referencia) {
  // Coordenadas UTC para operar sobre el calendario de Santiago, sin usar el huso del dispositivo.
  const partes = Object.fromEntries(relojCafeteria.formatToParts(referencia).map(({ type, value }) => [type, Number(value)]));
  return new Date(Date.UTC(partes.year, partes.month - 1, partes.day, partes.hour, partes.minute));
}

const horaLocal = fecha => `${String(fecha.getUTCHours()).padStart(2, '0')}:${String(fecha.getUTCMinutes()).padStart(2, '0')}`;

export function franjasDelHorario(referencia, horario) {
  if (!horario) return [];
  const ahora = horaCafeteria(referencia);
  const { desde, hasta } = horario;
  const nocturno = hasta < desde;
  const minutoDelDia = ahora.getUTCHours() * 60 + ahora.getUTCMinutes();
  const diaApertura = ahora.getUTCDate() - (nocturno && minutoDelDia < hasta ? 1 : 0);
  const fecha = minuto => new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), diaApertura, 0, minuto));
  const cierre = hasta + (nocturno ? MINUTOS_POR_DIA : 0);
  const manana = Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate() + 1);
  const franjas = [];
  for (let minuto = desde; minuto < cierre; minuto += DURACION) {
    const inicio = fecha(minuto);
    const fin = fecha(Math.min(minuto + DURACION, cierre));
    if (fin <= inicio) continue;
    const de = horaLocal(inicio);
    const a = horaLocal(fin);
    franjas.push({ id: `${de}-${a}`, label: `${de} - ${a}${inicio >= manana ? ' (mañana)' : ''}`,
      inicio: inicio.getTime(), vencida: inicio < ahora });
  }
  return franjas;
}

export function franjasRetiroDisponibles(referencia, horario) {
  return franjasDelHorario(referencia, horario).filter(franja => !franja.vencida);
}
