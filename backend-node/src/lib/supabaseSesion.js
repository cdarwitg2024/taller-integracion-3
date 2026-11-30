'use strict';

/**
 * Cliente Supabase con la sesión de cada solicitud.
 *
 * Las rutas de afiliados crean un cliente por solicitud con el JWT del
 * usuario, para que auth.uid() conserve la identidad y el alcance.
 */

const { createClient } = require('@supabase/supabase-js');
const { HttpError } = require('../utils/httpError');

function configuracion() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY;
  return { url, key };
}

function crearClientePublico() {
  const { url, key } = configuracion();
  if (!url || !key) {
    throw new HttpError(503, 'Configuración de Supabase incompleta', {
      causa: 'Se requieren SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY o SUPABASE_ANON_KEY',
    });
  }
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function crearClienteAutenticado(accessToken) {
  if (!accessToken) throw new HttpError(401, 'sesion_invalida');
  const { url, key } = configuracion();
  if (!url || !key) {
    throw new HttpError(503, 'Configuración de Supabase incompleta', {
      causa: 'Se requieren SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY o SUPABASE_ANON_KEY',
    });
  }
  return createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/** Valida el JWT contra el servidor de Auth para aceptar revocaciones. */
async function usuarioDeToken(accessToken) {
  return crearClientePublico().auth.getUser(accessToken);
}

module.exports = { crearClienteAutenticado, crearClientePublico, usuarioDeToken };
