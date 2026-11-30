import { apiGet } from './backendClient';
import { normalizarHorarioRetiro } from '../utils/franjas';

export async function consultarHorarioRetiro(cafeteriaId) {
  const { data } = await apiGet(`/api/cafeterias/${cafeteriaId}`, { publico: true });
  return normalizarHorarioRetiro(data?.hora_apertura, data?.hora_cierre);
}
