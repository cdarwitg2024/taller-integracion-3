/**
 * A16 | Aportes de Ariel Díaz contrastados con develop aae7605.
 * Implementación y ajustes conservados; el archivo puede tener aportes posteriores de otros integrantes.
 * formatAuthError: traduce fallos de acceso; Login/handleSubmit autentican y entregan el perfil al callback onLogin.
 * Continúa: services/usuarios.js::login -> Supabase Auth; app.jsx::handleLogin/destinoPorRol abren el panel del rol autorizado.
 * Evidencia: ea8c194. Inventario: docs/calidad/validacion/A16-Aportes-Ariel-Diaz.md.
 */
import { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Stack,
  IconButton,
  InputAdornment,
  CircularProgress,
  Alert,
  AlertTitle,
  Collapse,
} from '@mui/material';

import { useNavigate } from 'react-router-dom';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import LocalCafeOutlinedIcon from '@mui/icons-material/LocalCafeOutlined';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import { usuarios } from '../../services/usuarios';

// Convierte los mensajes técnicos de autenticación en avisos claros para el
// usuario (mismos criterios que usaban los antiguos login de Dueño/Empleado).
const formatAuthError = (msg) => {
  if (!msg) return null;
  const raw = String(msg).trim();
  const lower = raw.toLowerCase();

  if (
    lower.includes('failed to fetch') ||
    lower.includes('conexión') ||
    lower.includes('conexion') ||
    lower.includes('servidor') ||
    lower.includes('network') ||
    lower.includes('fetch') ||
    lower.includes('timeout')
  ) {
    return {
      title: 'Error de conexión con el servidor',
      message:
        'No fue posible establecer comunicación con el servidor. Comprueba tu conexión a internet o intenta nuevamente en unos momentos.',
    };
  }

  if (
    lower.includes('credenciales') ||
    lower.includes('contraseña incorrecta') ||
    lower.includes('invalid')
  ) {
    return {
      title: 'Credenciales inválidas',
      message:
        'El correo electrónico o la contraseña ingresados no son correctos. Por favor verifica tus datos de acceso.',
    };
  }

  if (lower.includes('desactivada') || lower.includes('inactiva') || lower.includes('suspendida')) {
    return {
      title: 'Cuenta inactiva',
      message:
        'Esta cuenta se encuentra desactivada. Por favor contacta al administrador del sistema.',
    };
  }

  if (lower.includes('rol')) {
    return {
      title: 'Rol no asignado',
      message: raw,
    };
  }

  if (lower.includes('permisos') || lower.includes('denegado') || lower.includes('exclusiv')) {
    return {
      title: 'Acceso no autorizado',
      message: raw,
    };
  }

  if (lower.includes('demasiados intentos') || lower.includes('429') || lower.includes('rate limit')) {
    return {
      title: 'Demasiados intentos fallidos',
      message:
        'Por motivos de seguridad, el acceso se ha pausado temporalmente. Espera unos minutos antes de reintentar.',
    };
  }

  if (lower.includes('verificado') || lower.includes('confirmado')) {
    return {
      title: 'Cuenta pendiente de verificación',
      message:
        'El correo electrónico aún no ha sido verificado. Por favor revisa tu bandeja de entrada.',
    };
  }

  if (lower.includes('ingresa') || lower.includes('formato') || lower.includes('al menos 6')) {
    return {
      title: 'Información incompleta',
      message: raw,
    };
  }

  return {
    title: 'Error al iniciar sesión',
    message: raw || 'Ocurrió un problema inesperado. Por favor intenta de nuevo.',
  };
};

// ─── Pantalla única de inicio de sesión (CoffeeFast) ─────────────────────────
// Reemplazó la selección manual de rol (Dueño / Empleado). El usuario solo
// ingresa credenciales; el rol se resuelve en el backend y la app lo enruta.
function Login({ onLogin }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('Por favor ingresa tu correo electrónico.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      setErrorMsg('Por favor ingresa un formato de correo electrónico válido.');
      return;
    }

    if (!password) {
      setErrorMsg('Por favor ingresa tu contraseña.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setLoading(true);
    try {
      const res = await usuarios.login(cleanEmail, password);
      if (res.success) {
        if (onLogin) onLogin(res.user);
      } else {
        setErrorMsg(res.error || 'Credenciales inválidas.');
      }
    } catch (err) {
      console.error('Error en login unificado:', err);
      setErrorMsg('Error de conexión con el servidor. Inténtalo nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        width: '100%',
        backgroundColor: '#F5F2EB',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 2,
      }}
    >
      <Paper
        elevation={0}
        sx={{
          width: '100%',
          maxWidth: 860,
          minHeight: 460,
          borderRadius: '24px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          boxShadow: '0 16px 48px rgba(67, 50, 37, 0.12)',
          border: '1px solid #EAE2D8',
        }}
      >
        {/* Panel Izquierdo: Café Oscuro con Marca CoffeeFast */}
        <Box
          sx={{
            flex: { xs: 'none', md: '0 0 42%' },
            backgroundColor: '#433225',
            color: '#FFFFFF',
            p: { xs: 4, md: 5 },
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: '10px',
                  backgroundColor: 'rgba(200, 98, 55, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#FFA07A',
                }}
              >
                <LocalCafeOutlinedIcon fontSize="small" />
              </Box>
              <Typography
                variant="caption"
                sx={{
                  color: '#D5C7BC',
                  fontWeight: 700,
                  letterSpacing: '0.8px',
                  textTransform: 'uppercase',
                  fontSize: '0.72rem',
                }}
              >
                CoffeeFast
              </Typography>
            </Box>

            <Typography
              variant="h5"
              fontWeight={800}
              sx={{ letterSpacing: '-0.5px', color: '#FFFFFF', mb: 2.5 }}
            >
              Bienvenido
            </Typography>

            <Typography
              variant="body2"
              sx={{
                color: '#D5C7BC',
                lineHeight: 1.65,
                fontSize: '0.88rem',
                mb: 3,
              }}
            >
              Inicia sesión con tus credenciales y el sistema te llevará automáticamente a tu panel:
              administración para el dueño o la terminal de comandas (KDS) para el personal.
            </Typography>

            <Stack spacing={1.2}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CheckCircleOutlineRoundedIcon sx={{ fontSize: 16, color: '#C86237' }} />
                <Typography variant="caption" sx={{ color: '#E0D4CA', fontSize: '0.8rem' }}>
                  Acceso según tu rol asignado
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CheckCircleOutlineRoundedIcon sx={{ fontSize: 16, color: '#C86237' }} />
                <Typography variant="caption" sx={{ color: '#E0D4CA', fontSize: '0.8rem' }}>
                  Un solo inicio de sesión para toda la plataforma
                </Typography>
              </Box>
            </Stack>
          </Box>

          <Box sx={{ mt: { xs: 4, md: 0 } }}>
            <Typography
              variant="caption"
              sx={{
                color: 'rgba(255, 255, 255, 0.45)',
                fontSize: '0.72rem',
                display: 'block',
              }}
            >
              Plataforma de gestión cafetería CoffeeFast
            </Typography>
          </Box>
        </Box>

        {/* Panel Derecho: Formulario Único de Inicio de Sesión */}
        <Box
          component="form"
          onSubmit={handleSubmit}
          sx={{
            flex: 1,
            backgroundColor: '#FFFFFF',
            p: { xs: 4, md: 5 },
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            position: 'relative',
          }}
        >
          <Typography
            variant="h6"
            fontWeight={800}
            sx={{ color: '#3E2D22', fontSize: '1.3rem', mb: 0.5 }}
          >
            Iniciar Sesión
          </Typography>
          <Typography
            variant="caption"
            sx={{ color: '#8C7A6F', mb: 3, display: 'block', fontSize: '0.82rem' }}
          >
            Ingresa tu correo y contraseña para acceder
          </Typography>

          <Stack spacing={2.5}>
            {/* Campo Correo */}
            <Box>
              <Typography
                variant="caption"
                fontWeight={700}
                sx={{
                  color: '#8C7A6F',
                  letterSpacing: '0.4px',
                  textTransform: 'uppercase',
                  fontSize: '0.7rem',
                  display: 'block',
                  mb: 0.8,
                }}
              >
                Correo electrónico
              </Typography>
              <TextField
                size="small"
                fullWidth
                disabled={loading}
                placeholder="tu@coffeefast.cl"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: '10px',
                    backgroundColor: '#FAF7F5',
                    fontSize: '0.88rem',
                    '& fieldset': { borderColor: '#E8E1DA' },
                    '&:hover fieldset': { borderColor: '#C8B2A1' },
                    '&.Mui-focused fieldset': { borderColor: '#C86237' },
                  },
                }}
              />
            </Box>

            {/* Campo Contraseña */}
            <Box>
              <Typography
                variant="caption"
                fontWeight={700}
                sx={{
                  color: '#8C7A6F',
                  letterSpacing: '0.4px',
                  textTransform: 'uppercase',
                  fontSize: '0.7rem',
                  display: 'block',
                  mb: 0.8,
                }}
              >
                Contraseña
              </Typography>
              <TextField
                size="small"
                fullWidth
                disabled={loading}
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                slotProps={{
                  input: {
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          size="small"
                          onClick={() => setShowPassword(!showPassword)}
                          edge="end"
                          disabled={loading}
                          sx={{ color: '#8C7A6F' }}
                        >
                          {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  },
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: '10px',
                    backgroundColor: '#FAF7F5',
                    fontSize: '0.88rem',
                    '& fieldset': { borderColor: '#E8E1DA' },
                    '&:hover fieldset': { borderColor: '#C8B2A1' },
                    '&.Mui-focused fieldset': { borderColor: '#C86237' },
                  },
                }}
              />
            </Box>

            {/* Mensaje de error */}
            <Collapse in={Boolean(errorMsg)}>
              {errorMsg && (() => {
                const err = formatAuthError(errorMsg);
                return (
                  <Alert
                    severity="error"
                    onClose={() => setErrorMsg('')}
                    sx={{
                      borderRadius: '12px',
                      backgroundColor: '#FFF5F5',
                      border: '1px solid #FED7D7',
                      color: '#9B1C1C',
                      py: 1.2,
                      px: 2,
                      boxShadow: '0 2px 8px rgba(220, 38, 38, 0.08)',
                      '& .MuiAlert-icon': { color: '#E53E3E', mt: 0.25, fontSize: '1.35rem' },
                      '& .MuiAlert-action': { pt: 0, alignItems: 'flex-start' },
                      '& .MuiAlert-message': { width: '100%', overflow: 'hidden' },
                    }}
                  >
                    <AlertTitle sx={{ fontWeight: 700, fontSize: '0.88rem', color: '#9B1C1C', mb: 0.3, lineHeight: 1.25 }}>
                      {err.title}
                    </AlertTitle>
                    <Typography variant="body2" sx={{ fontSize: '0.81rem', color: '#742A2A', lineHeight: 1.45 }}>
                      {err.message}
                    </Typography>
                  </Alert>
                );
              })()}
            </Collapse>

            {/* Botón Ingresar */}
            <Button
              type="submit"
              variant="contained"
              fullWidth
              disabled={loading}
              sx={{
                mt: 1,
                py: 1.2,
                borderRadius: '10px',
                backgroundColor: '#C86237',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: '0.92rem',
                textTransform: 'none',
                boxShadow: 'none',
                '&:hover': { backgroundColor: '#B2522B', boxShadow: 'none' },
              }}
            >
              {loading ? (
                <Stack direction="row" alignItems="center" spacing={1}>
                  <CircularProgress size={18} color="inherit" />
                  <span>Verificando credenciales...</span>
                </Stack>
              ) : (
                'Ingresar'
              )}
            </Button>
          </Stack>
        </Box>
      </Paper>
    </Box>
  );
}

export default Login;
