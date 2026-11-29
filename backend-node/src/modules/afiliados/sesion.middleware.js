'use strict';

const { HttpError } = require('../../utils/httpError');
const { usuarioDeToken } = require('../../lib/supabaseSesion');

function extraerToken(req) {
  const header = req.headers && req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const partes = header.trim().split(/\s+/);
  if (partes.length !== 2 || partes[0].toLowerCase() !== 'bearer') return null;
  return partes[1] || null;
}

/**
 * Exige un JWT de Supabase válido. Usa getUser para rechazar tokens revocados,
 * y deja el token para el cliente autenticado de la RPC.
 */
async function exigirSesion(req, res, next) {
  const token = extraerToken(req);
  if (!token) return res.status(401).json({ error: 'sesion_invalida' });

  try {
    const { data, error } = await usuarioDeToken(token);
    if (error || !data || !data.user) {
      return res.status(401).json({ error: 'sesion_invalida' });
    }
    req.accessToken = token;
    req.user = { id: data.user.id, email: data.user.email || null };
    return next();
  } catch (error) {
    if (error instanceof HttpError && error.status < 500) {
      return res.status(error.status).json({ error: error.message });
    }
    return res.status(503).json({ error: 'servicio_identidad_no_disponible' });
  }
}

module.exports = { exigirSesion, extraerToken };
