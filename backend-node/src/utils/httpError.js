'use strict';

/** Error con status HTTP para conservar los contratos de las rutas migradas. */
class HttpError extends Error {
  constructor(status, mensaje, opciones = {}) {
    super(mensaje);
    this.name = 'HttpError';
    this.status = status;
    Object.assign(this, opciones);
  }
}

module.exports = { HttpError };
