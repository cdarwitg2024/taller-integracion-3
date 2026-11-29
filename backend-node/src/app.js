const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

// Rutas legacy aún conservadas. El catálogo y el pago Wallet actuales viven
// en Microservices/ y Supabase; no montar aquí implementaciones duplicadas.
const healthRoutes = require('./routes/healthRoutes');
// ✅ Importar rutas QR y Pedidos
const qrRoutes = require('./modules/qr/routes/qrRoutes');
const pedidosRoutes = require('./modules/pedidos/pedidos.routes');
const authRoutes = require('./modules/auth/auth.routes');
// Rutas de afiliados. Mantienen las RPC y el JWT
// del usuario; el gateway conserva la URL pública /api/afiliados.
const afiliadosRoutes = require('./modules/afiliados/afiliados.routes');

const app = express();

// Middleware global
app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Servir archivos estáticos
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Rutas
app.use('/api/qr', qrRoutes);
app.use('/api/pedidos', pedidosRoutes);
app.use('/api/afiliados', afiliadosRoutes);
app.use('/auth', authRoutes);
app.use('/health', healthRoutes);

// Ruta raíz
app.get('/', (req, res) => {
  res.json({
    name: 'Backend Cafetería Universitaria',
    version: '1.0.0',
    status: 'online',
    endpoints: {
      health: '/health',
      auth: '/auth',
      qr: '/api/qr',
      pedidos: '/api/pedidos',
      afiliados: '/api/afiliados',
      inventario: '(microservicio independiente: inventario-service)'
    }
  });
});

// Middleware de error 404
app.use((req, res) => {
  res.status(404).json({
    error: 'Ruta no encontrada',
    path: req.originalUrl
  });
});

// Middleware de manejo de errores global
app.use((err, req, res, next) => {
  // Los rechazos 4xx de las rutas migradas son parte del contrato; no son
  // errores inesperados y no deben llenar los logs con stacks.
  if (!err.status || err.status >= 500) {
    console.error('❌ Error no manejado:', err.message);
    console.error(err.stack);
  }

  res.status(err.status || 500).json({
    error: err.message || 'Error interno del servidor',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

module.exports = app;
