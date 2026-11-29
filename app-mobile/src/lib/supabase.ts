/**
 * A16 | Aportes de Ariel Díaz contrastados con develop b738c1a.
 * Configuración cliente inicial S1; exporta datos y una instancia, no una RPC ni una función de negocio propia.
 * supabase: instancia creada con createClient y AsyncStorage para persistir la sesión; isSupabaseConfigured informa si existe configuración.
 * Continúa: LoginScreen::handleLogin y las pantallas/servicios consumidores llaman auth, from o channel sobre esta instancia.
 * Evidencia: 51b8351, 9d1fd2f. Inventario: docs/calidad/validacion/A16-Aportes-Ariel-Diaz.md.
 */
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Las variables vienen de app-mobile/.env (prefijo EXPO_PUBLIC_ de Expo).
// Ese archivo NO se versiona: está en .gitignore. Si da error, copia
// .env.example -> .env.
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

if (!isSupabaseConfigured) {
  // Fallar claro acá es mejor que dejar que cada consulta reviente sola con
  // "fetch failed" sin contexto.
  console.error(
    '[supabase] Faltan las variables de entorno.\n' +
      '  1. Creá el archivo:  app-mobile/.env   (copiá .env.example)\n' +
      '  2. Llename EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY\n' +
      '  3. Reiniciá Metro:    npx expo start -c'
  );
}

export const supabase = createClient(
  SUPABASE_URL ?? 'http://127.0.0.1:54321',
  SUPABASE_ANON_KEY ?? 'anon-key-faltante',
  {
    auth: {
      storage: AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  }
);
