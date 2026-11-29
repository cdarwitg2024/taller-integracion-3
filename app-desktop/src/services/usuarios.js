// login autentica con Supabase Auth, consulta el perfil y devuelve el rol a ../pages/auth/Login.jsx.
// ../app.jsx (destinoPorRol) usa ese rol para elegir el panel. AuthenticatedLayout llama a
// getPerfilSesion para recuperar el perfil de una sesión existente.
// loginDueno y loginEmpleado corresponden al flujo histórico con formularios separados.
import { supabase, isSupabaseConfigured } from './supabase';

const TABLE = 'usuarios';
// Campos seguros que nunca exponen password_hash ni tokens sensibles
const SAFE_USER_FIELDS = 'id, rol_id, nombre, apellido, email, telefono, foto_url, activo, ultima_conexion, creado_en, actualizado_en, auth_user_id';

// Perfil + rol son lo único que el login necesita para validar el acceso. La
// cafetería asignada es un dato complementario, y por eso va en una consulta
// aparte en vez de anidarse en el mismo select: dentro del select principal,
// que la relación cafeteria_usuarios no exista (todavía no está creada en
// todas las bases) hace que PostgREST rechace la consulta entera y el login
// termina diciendo "No se encontró el perfil" aunque el usuario exista y las
// credenciales sean correctas. Así se degrada a null, que es lo que el propio
// código ya esperaba con "?.[0]?.cafeteria_id || null".
async function fetchPerfilYCafeteria(authUserId) {
  const { data: userProfile, error: profileError } = await supabase
    .from(TABLE)
    .select(`${SAFE_USER_FIELDS}, roles(*)`)
    .eq('auth_user_id', authUserId)
    .single();

  if (profileError || !userProfile) {
    return { userProfile: null, cafeteriaAsignada: null, profileError };
  }

  let cafeteriaAsignada = null;
  try {
    const { data: asignacion, error: asignacionError } = await supabase
      .from('cafeteria_usuarios')
      .select('cafeteria_id')
      .eq('usuario_id', userProfile.id)
      .limit(1);

    if (!asignacionError && asignacion?.length) {
      cafeteriaAsignada = asignacion[0].cafeteria_id ?? null;
    }
  } catch (err) {
    // Sin asignación no se corta el acceso: el login sigue siendo válido.
    console.warn('No se pudo leer la cafetería asignada:', err);
  }

  return { userProfile, cafeteriaAsignada, profileError: null };
}

// Función para normalizar errores técnicos y presentar mensajes profesionales al usuario
export function normalizeAuthError(authError) {
  if (!authError) return 'Error de autenticación. Verifique sus credenciales.';

  const rawMsg = typeof authError === 'string' ? authError : authError?.message || '';
  const rawLower = rawMsg.toLowerCase();

  // Errores de red / conexión / fetch
  if (
    rawLower.includes('failed to fetch') ||
    rawLower.includes('network') ||
    rawLower.includes('fetch') ||
    rawLower.includes('load failed') ||
    rawLower.includes('connection') ||
    rawLower.includes('timeout') ||
    rawLower.includes('econnrefused') ||
    authError?.name === 'AuthRetryableFetchError' ||
    authError?.status === 0
  ) {
    return 'No se pudo conectar con el servidor. Verifique su conexión a internet o el estado del servicio.';
  }

  if (
    rawLower.includes('invalid login credentials') ||
    rawLower.includes('invalid_grant')
  ) {
    return 'Credenciales incorrectas. Verifique su correo y contraseña.';
  }

  if (rawLower.includes('email not confirmed')) {
    return 'El correo electrónico aún no ha sido verificado.';
  }

  if (authError?.status === 429 || rawLower.includes('too many') || rawLower.includes('rate limit')) {
    return 'Demasiados intentos fallidos. Intente más tarde por motivos de seguridad.';
  }

  if (rawLower.includes('user not found')) {
    return 'No existe una cuenta registrada con este correo electrónico.';
  }

  if (rawMsg && !rawLower.includes('error:') && !rawLower.includes('typeerror') && !rawLower.includes('fetch')) {
    return rawMsg;
  }

  return 'Ocurrió un error inesperado al validar sus credenciales. Intente nuevamente.';
}

export const usuarios = {
  async getAll() {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from(TABLE)
          .select(`${SAFE_USER_FIELDS}, roles(*)`)
          .eq('activo', true);
        if (!error && data) return data;
      } catch (err) {
        console.warn('Error al consultar usuarios:', err);
      }
    }
    return [];
  },

  async getById(id) {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from(TABLE)
          .select(`${SAFE_USER_FIELDS}, roles(*)`)
          .eq('id', id)
          .single();
        if (!error && data) return data;
      } catch (err) {
        console.warn('Error al consultar usuario por id:', err);
      }
    }
    return null;
  },

  async getByEmail(email) {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from(TABLE)
          .select(`${SAFE_USER_FIELDS}, roles(*)`)
          .eq('email', email)
          .single();
        if (!error && data) return data;
      } catch (err) {
        console.warn('Error al consultar usuario por email:', err);
      }
    }
    return null;
  },

  async getByRol(rolId) {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from(TABLE)
          .select(SAFE_USER_FIELDS)
          .eq('rol_id', rolId)
          .eq('activo', true);
        if (!error && data) return data;
      } catch (err) {
        console.warn('Error al consultar usuarios por rol:', err);
      }
    }
    return [];
  },

  async loginDueno(email, password) {
    if (!isSupabaseConfigured) {
      return {
        success: false,
        error: 'El servicio de autenticación Supabase no está configurado o no está disponible.',
      };
    }

    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (!cleanEmail || !cleanPassword) {
      return {
        success: false,
        error: 'Por favor ingresa tanto el correo como la contraseña.',
      };
    }

    try {
      // 1. Autenticación estricta con Supabase Auth (GoTrue)
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword,
      });

      if (authError || !authData?.user) {
        return { success: false, error: normalizeAuthError(authError) };
      }

      // 2. Consulta de perfil y rol en la tabla usuarios de Supabase
      const { userProfile, cafeteriaAsignada, profileError } =
        await fetchPerfilYCafeteria(authData.user.id);

      if (profileError || !userProfile) {
        await supabase.auth.signOut();
        return {
          success: false,
          error: 'No se encontró el perfil de usuario registrado en la base de datos de Supabase.',
        };
      }

      // 3. Verificación de estado de cuenta activa
      if (userProfile.activo === false || userProfile.activo === 'false') {
        await supabase.auth.signOut();
        return {
          success: false,
          error: 'Esta cuenta se encuentra desactivada. Contacte al administrador.',
        };
      }

      // 4. Verificación estricta de Rol: Debe ser Dueño
      const rolNombre = userProfile?.roles?.nombre || authData.user?.user_metadata?.rol;
      if (!rolNombre || rolNombre.toLowerCase() !== 'dueño') {
        await supabase.auth.signOut();
        return {
          success: false,
          error: 'Acceso denegado. Esta cuenta no cuenta con permisos de Dueño.',
        };
      }

      // 5. Registrar última conexión
      try {
        await supabase
          .from(TABLE)
          .update({ ultima_conexion: new Date().toISOString() })
          .eq('id', userProfile.id);
      } catch (e) {
        // No bloqueante
      }

      const usuarioFinal = {
        ...userProfile,
        cafeteria_id: cafeteriaAsignada ?? null,
      };

      return { success: true, user: usuarioFinal };
    } catch (err) {
      console.error('Error en loginDueno con Supabase:', err);
      return {
        success: false,
        error: normalizeAuthError(err),
      };
    }
  },

  async loginEmpleado(email, password) {
    if (!isSupabaseConfigured) {
      return {
        success: false,
        error: 'El servicio de autenticación Supabase no está configurado o no está disponible.',
      };
    }

    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (!cleanEmail || !cleanPassword) {
      return {
        success: false,
        error: 'Por favor ingresa tanto el correo como la contraseña.',
      };
    }

    try {
      // 1. Autenticación estricta con Supabase Auth (GoTrue)
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword,
      });

      if (authError || !authData?.user) {
        return { success: false, error: normalizeAuthError(authError) };
      }

      // 2. Consulta de perfil y rol en la tabla usuarios de Supabase
      const { userProfile, cafeteriaAsignada, profileError } =
        await fetchPerfilYCafeteria(authData.user.id);

      if (profileError || !userProfile) {
        await supabase.auth.signOut();
        return {
          success: false,
          error: 'No se encontró el perfil de usuario registrado en la base de datos de Supabase.',
        };
      }

      // 3. Verificación de estado de cuenta activa
      if (userProfile.activo === false || userProfile.activo === 'false') {
        await supabase.auth.signOut();
        return {
          success: false,
          error: 'Esta cuenta se encuentra desactivada. Contacte al administrador.',
        };
      }

      // 4. Verificación estricta de Rol: Debe ser Empleado
      const rolNombre = userProfile?.roles?.nombre || authData.user?.user_metadata?.rol;
      if (!rolNombre || rolNombre.toLowerCase() !== 'empleado') {
        await supabase.auth.signOut();
        return {
          success: false,
          error: 'Acceso denegado. Esta cuenta no cuenta con permisos de Empleado.',
        };
      }

      // 5. Registrar última conexión
      try {
        await supabase
          .from(TABLE)
          .update({ ultima_conexion: new Date().toISOString() })
          .eq('id', userProfile.id);
      } catch (e) {
        // No bloqueante
      }

      const usuarioFinal = {
        ...userProfile,
        cafeteria_id: cafeteriaAsignada ?? null,
      };

      return { success: true, user: usuarioFinal };
    } catch (err) {
      console.error('Error en loginEmpleado con Supabase:', err);
      return {
        success: false,
        error: normalizeAuthError(err),
      };
    }
  },

  // Login unificado de escritorio: autentica con Supabase Auth y devuelve el
  // perfil con el rol resuelto, SIN forzar un rol específico. Es la única vía
  // de acceso ahora que existe una sola pantalla de login: el rol se detecta
  // desde el perfil (tabla `usuarios` → `roles.nombre`) y la app enruta al
  // usuario a su panel correspondiente. Mantiene las mismas validaciones que
  // los antiguos loginDueno/loginEmpleado (cuenta activa, perfil existente).
  async login(email, password) {
    if (!isSupabaseConfigured) {
      return {
        success: false,
        error: 'El servicio de autenticación Supabase no está configurado o no está disponible.',
      };
    }

    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (!cleanEmail || !cleanPassword) {
      return {
        success: false,
        error: 'Por favor ingresa tanto el correo como la contraseña.',
      };
    }

    try {
      // 1. Autenticación estricta con Supabase Auth (GoTrue)
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword,
      });

      if (authError || !authData?.user) {
        return { success: false, error: normalizeAuthError(authError) };
      }

      // 2. Consulta de perfil y rol en la tabla usuarios de Supabase
      const { userProfile, cafeteriaAsignada, profileError } =
        await fetchPerfilYCafeteria(authData.user.id);

      if (profileError || !userProfile) {
        await supabase.auth.signOut();
        return {
          success: false,
          error: 'No se encontró el perfil de usuario registrado en la base de datos de Supabase.',
        };
      }

      // 3. Verificación de estado de cuenta activa
      if (userProfile.activo === false || userProfile.activo === 'false') {
        await supabase.auth.signOut();
        return {
          success: false,
          error: 'Esta cuenta se encuentra desactivada. Contacte al administrador.',
        };
      }

      // 4. Resolución de rol (sin restringir): se acepta cualquier rol activo.
      //    El nombre del rol viaja en el usuario para que la app decida a dónde
      //    enrutar. Si el perfil no trajera rol, se usa metadata de Auth como
      //    respaldo (mismo criterio que los flujos anteriores).
      const rolNombre = (
        userProfile?.roles?.nombre ||
        authData.user?.user_metadata?.rol ||
        ''
      )
        .trim()
        .toLowerCase();

      if (!rolNombre) {
        await supabase.auth.signOut();
        return {
          success: false,
          error: 'La cuenta no tiene un rol asignado. Contacte al administrador.',
        };
      }

      // 5. Registrar última conexión
      try {
        await supabase
          .from(TABLE)
          .update({ ultima_conexion: new Date().toISOString() })
          .eq('id', userProfile.id);
      } catch (e) {
        // No bloqueante
      }

      const usuarioFinal = {
        ...userProfile,
        rol: rolNombre,
        cafeteria_id: cafeteriaAsignada ?? null,
      };

      return { success: true, user: usuarioFinal };
    } catch (err) {
      console.error('Error en login unificado con Supabase:', err);
      return {
        success: false,
        error: normalizeAuthError(err),
      };
    }
  },

  // Reconsulta el perfil REAL del usuario autenticado (con su rol) desde la
  // base de datos. La usa la app en el arranque para no confiar únicamente en
  // lo guardado en localStorage: si el rol cambió, ya no existe o no es válido,
  // la sesión se invalida. Distingue respuestas definitivas (`fatal: true`,
  // como "perfil no encontrado") de errores de red (`fatal: false`), para no
  // cerrar la sesión de forma equivocada si el servidor no responde.
  async getPerfilSesion() {
    if (!isSupabaseConfigured) {
      return { success: false, error: 'supabase_no_configurado', fatal: false };
    }
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const authUserId = session?.user?.id;
      if (!authUserId) {
        return { success: false, error: 'sin_sesion', fatal: true };
      }
      const { userProfile, cafeteriaAsignada, profileError } = await fetchPerfilYCafeteria(authUserId);
      if (profileError || !userProfile) {
        return { success: false, error: 'perfil_no_encontrado', fatal: true };
      }
      const rolNombre = String(userProfile?.roles?.nombre || '')
        .trim()
        .toLowerCase();
      return { success: true, user: { ...userProfile, rol: rolNombre, cafeteria_id: cafeteriaAsignada ?? null }, rol: rolNombre };
    } catch (err) {
      // Error de red u otro no definitivo: no se cierra la sesión.
      console.warn('Error consultando perfil de sesión:', err);
      return { success: false, error: 'red', fatal: false };
    }
  },

  async create(usuario) {
    const { data, error } = await supabase
      .from(TABLE)
      .insert(usuario)
      .select(SAFE_USER_FIELDS)
      .single();
    if (error) throw error;
    return data;
  },

  async update(id, updates) {
    const { data, error } = await supabase
      .from(TABLE)
      .update({ ...updates, actualizado_en: new Date().toISOString() })
      .eq('id', id)
      .select(SAFE_USER_FIELDS)
      .single();
    if (error) throw error;
    return data;
  },

  async delete(id) {
    const { error } = await supabase
      .from(TABLE)
      .delete()
      .eq('id', id);
    if (error) throw error;
    return true;
  }
};

export default usuarios;
