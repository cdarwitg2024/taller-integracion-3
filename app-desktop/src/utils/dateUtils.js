/**
 * A16 | Aportes de Ariel Díaz contrastados con develop aae7605.
 * Implementación y ajustes conservados; el archivo puede tener aportes posteriores de otros integrantes.
 * franjaRetiroPedido: recupera el texto persistido de la franja; origenRetiroPedido prioriza franja, hora real y estimación explícita de +15 minutos.
 * minutosHastaRetiro: calcula el indicador visual de proximidad sin decidir estados de negocio.
 * Continúa: components/PedidoCard.jsx::PedidoCard y components/DetallePedidoDialog.jsx::DetallePedidoDialog muestran el retiro; services/pedidosService.js ordena por su propio aInstanteRetiro.
 * Evidencia: f3aa692, 0003952, 97e2d91. Inventario: docs/calidad/validacion/A16-Aportes-Ariel-Diaz.md.
 */
// parsearFecha interpreta la fecha recibida. formatearHora y formatearHoraBucket devuelven la hora de
// presentación para las vistas y los gráficos.
/**
 * Utilidades para manejo robusto de fechas y horas en CoffeeFaster.
 * Corrige el desfase de 3 horas (UTC vs Hora local de Chile / navegador),
 * asegurando que los timestamps de la base de datos se interpreten en UTC
 * y se muestren en la hora local correcta del usuario.
 */

/**
 * Parsea cualquier timestamp o fecha garantizando que si viene en formato ISO/SQL
 * sin indicador explícito de zona horaria, se interprete como UTC (de PostgreSQL)
 * para que JavaScript lo convierta correctamente a la hora local del navegador.
 *
 * @param {string|number|Date} valor
 * @returns {Date|null}
 */
export function parsearFecha(valor) {
  if (!valor) return null;
  if (valor instanceof Date) {
    return Number.isNaN(valor.getTime()) ? null : valor;
  }
  if (typeof valor === 'number') {
    const d = new Date(valor);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof valor === 'string') {
    let s = valor.trim();
    if (!s) return null;

    // Si viene en formato SQL 'YYYY-MM-DD HH:mm:ss', sustituir espacio por 'T'
    if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}/.test(s)) {
      s = s.replace(' ', 'T');
    }

    // Normalizar sufijos de zona horaria de 2 dígitos como '+00' o '-03' a '+00:00' o '-03:00'
    if (/([+-]\d{2})$/.test(s)) {
      s = s.replace(/([+-]\d{2})$/, '$1:00');
    }

    // Si es una fecha-hora ISO sin zona horaria (sin 'Z' ni '+HH:mm'/'-HH:mm'),
    // agregar 'Z' para forzar que JS la interprete como UTC y no como hora local prematura.
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/i.test(s) && !/(Z|[+-]\d{2}(:\d{2})?)$/i.test(s)) {
      s += 'Z';
    }

    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

const calendarioSantiago = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function diaEnSantiago(valor) {
  const fecha = parsearFecha(valor);
  return fecha ? calendarioSantiago.format(fecha) : null;
}

/**
 * Formatea una fecha u hora a formato estándar de 24 horas "HH:mm" en la zona horaria local.
 * Convierte de forma transparente strings en formato 12 horas (AM/PM) o timestamps UTC a formato 24 horas.
 *
 * @param {string|number|Date} valor
 * @returns {string}
 */
export function formatearHora(valor) {
  if (!valor) return '--:--';

  // Si ya viene como string
  if (typeof valor === 'string') {
    const s = valor.trim();
    // Ya está en formato 24h directo "HH:mm" o "HH:mm:ss"
    const match24 = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
    if (match24) {
      return `${String(match24[1]).padStart(2, '0')}:${match24[2]}`;
    }
    // Viene en formato 12h con AM/PM (ej: "03:15 PM" -> "15:15")
    const match12 = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (match12) {
      let h = Number(match12[1]) % 12;
      if (/PM/i.test(match12[3])) h += 12;
      return `${String(h).padStart(2, '0')}:${match12[2]}`;
    }
  }

  const fecha = parsearFecha(valor);
  if (!fecha) return '--:--';

  const h24 = String(fecha.getHours()).padStart(2, '0');
  const min = String(fecha.getMinutes()).padStart(2, '0');
  return `${h24}:${min}`;
}

/**
 * Obtiene la hora en formato "HH:00" para agrupación de ventas por hora en gráficos.
 *
 * @param {string|number|Date} valor
 * @returns {string}
 */
export function formatearHoraBucket(valor) {
  const fecha = parsearFecha(valor) || new Date();
  return `${String(fecha.getHours()).padStart(2, '0')}:00`;
}

/**
 * Franja de retiro elegida por el estudiante, tal como llega en el pedido real.
 *
 * Devuelve el texto de la franja (ej: "12:00-12:15") solo cuando el pedido
 * trae una franja válida. Si viene vacía, con solo espacios o no es texto,
 * devuelve null para que la pantalla no muestre un dato inexistente.
 *
 * @param {{ franja_retiro?: string }} pedido
 * @returns {string|null}
 */
export function franjaRetiroPedido(pedido) {
  const franja = pedido?.franja_retiro;
  if (typeof franja !== 'string') return null;
  const limpia = franja.trim();
  return limpia ? limpia : null;
}

/**
 * Origen del dato de retiro de un pedido, para poder distinguir en pantalla lo
 * que es información REAL del pedido de lo que es una estimación nuestra:
 *  - "franja": franja de retiro elegida por el estudiante (dato real);
 *  - "hora":   hora exacta de retiro guardada en el pedido (dato real);
 *  - "estimado": calculado a partir de la creación (+15 min), no es un dato real;
 *  - null:     no hay ningún dato disponible.
 *
 * @param {{ hora_retiro?: string, franja_retiro?: string, creado_en?: string|Date }} pedido
 * @returns {{ tipo: 'franja'|'hora'|'estimado'|null, valor: string|null }}
 */
export function origenRetiroPedido(pedido) {
  // La franja elegida por el estudiante tiene prioridad: es el dato que el KDS
  // debe mostrar, porque es el que el pedido realmente trae.
  const franja = franjaRetiroPedido(pedido);
  if (franja) return { tipo: 'franja', valor: franja };

  if (pedido?.hora_retiro) {
    const hora = formatearHora(pedido.hora_retiro);
    if (hora !== '--:--') return { tipo: 'hora', valor: hora };
  }

  if (pedido?.creado_en) {
    const fecha = parsearFecha(pedido.creado_en);
    if (fecha) {
      return { tipo: 'estimado', valor: formatearHora(new Date(fecha.getTime() + 15 * 60000)) };
    }
  }

  return { tipo: null, valor: null };
}

/**
 * Calcula cuántos minutos faltan para el horario de retiro del pedido.
 * Prioriza franja_retiro (hora de inicio), luego hora_retiro y luego estimado +15 min.
 * Úsalo solo para señales visuales (no para lógica de negocio).
 */
export function minutosHastaRetiro(pedido) {
  if (!pedido) return null;

  const ahora = Date.now();
  let instante = null;

  // 1) Franja elegida por el estudiante: tomar hora de inicio
  const franja = franjaRetiroPedido(pedido);
  if (franja) {
    const inicio = franja.split(/[-–—]/)[0]?.trim();
    if (inicio) {
      const m = inicio.match(/^(\d{1,2}):(\d{2})/);
      if (m) {
        const h = Number(m[1]);
        const min = Number(m[2]);
        const base = parsearFecha(pedido.creado_en) || new Date();
        const d = new Date(base);
        d.setHours(h, min, 0, 0);
        instante = d.getTime();
      }
    }
  }

  // 2) Hora exacta de retiro
  if (instante === null && pedido.hora_retiro) {
    const hora = formatearHora(pedido.hora_retiro);
    if (hora && hora !== '--:--') {
      const m = hora.match(/^(\d{1,2}):(\d{2})/);
      if (m) {
        const h = Number(m[1]);
        const min = Number(m[2]);
        const base = parsearFecha(pedido.creado_en) || new Date();
        const d = new Date(base);
        d.setHours(h, min, 0, 0);
        instante = d.getTime();
      }
    }
  }

  // 3) Estimado: creado_en + 15 min
  if (instante === null && pedido.creado_en) {
    const fecha = parsearFecha(pedido.creado_en);
    if (fecha) instante = fecha.getTime() + 15 * 60000;
  }

  if (instante === null) return null;
  return Math.round((instante - ahora) / 60000);
}
