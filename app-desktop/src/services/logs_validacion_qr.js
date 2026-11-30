import { supabase, isSupabaseConfigured } from './supabase';

export default {
  async getAll() {
    if (!isSupabaseConfigured) throw new Error('Supabase sin configurar.');

    const { data, error } = await supabase
      .from('logs_validacion_qr')
      .select('id, pedido_id, usuario_id, metodo, resultado, detalle, validado_en, usuarios(nombre, apellido)')
      .order('validado_en', { ascending: false, nullsFirst: false })
      .order('id', { ascending: false });
    if (error) throw error;
    return data ?? [];
  },
};
