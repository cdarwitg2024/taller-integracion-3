import { franjasRetiroDisponibles, normalizarHorarioRetiro } from './franjas';

const dia = (hora, minuto = 0) => new Date(Date.UTC(2026, 0, 15, hora + 3, minuto));

test('parte en la apertura y acorta la última franja al cierre', () => {
  const horario = normalizarHorarioRetiro('09:10:00', '10:03:00');
  expect(franjasRetiroDisponibles(dia(8), horario).map(franja => franja.id)).toEqual([
    '09:10-09:25', '09:25-09:40', '09:40-09:55', '09:55-10:03',
  ]);
  expect(franjasRetiroDisponibles(dia(9, 40), horario)[0].id).toBe('09:40-09:55');
  expect(franjasRetiroDisponibles(dia(10, 3), horario)).toEqual([]);
});

test('mantiene la franja elegida al cruzar medianoche y respeta el cierre nocturno', () => {
  const horario = normalizarHorarioRetiro('23:30', '01:00');
  const antes = franjasRetiroDisponibles(dia(23, 45), horario);
  expect(antes[0].id).toBe('23:45-00:00');
  expect(antes[1].label).toBe('00:00 - 00:15 (mañana)');
  expect(antes.at(-1).id).toBe('00:45-01:00');
  expect(franjasRetiroDisponibles(dia(24), horario)[0].inicio).toBe(antes[1].inicio);
});

test('usa la hora de Santiago y habilita desde el siguiente inicio de franja', () => {
  const horario = normalizarHorarioRetiro('08:00', '20:00');
  const franjas = franjasRetiroDisponibles(new Date('2026-11-28T18:33:00Z'), horario);
  expect(franjas[0].id).toBe('15:45-16:00');
});

test.each([[null, '10:00'], ['09:00', '09:00'], ['25:00', '10:00']])(
  'omite franjas cuando no hay un horario válido (%s, %s)', (apertura, cierre) => {
    expect(franjasRetiroDisponibles(dia(8), normalizarHorarioRetiro(apertura, cierre))).toEqual([]);
  }
);
