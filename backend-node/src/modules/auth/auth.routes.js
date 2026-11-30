// CAM-306 · Aportes de Elias Caranza (ecaranza2024) vigentes en este archivo.
// - `router.post('/register')`, `router.post('/login')`, `router.get('/me')`: registran los endpoints de autenticación del backend legacy.
// Flujo: este archivo → `auth.controller.js:register/login/me`; `/me` pasa antes por `auth.middleware.js:autenticarToken` y termina en la respuesta HTTP.

const express = require('express');
const router = express.Router();
const { register, login, me } = require('./auth.controller');
const { autenticarToken } = require('./auth.middleware');

router.post('/register', register);
router.post('/login', login);
router.get('/me', autenticarToken, me);

module.exports = router;