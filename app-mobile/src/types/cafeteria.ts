/**
 * A16 | Aportes de Ariel Díaz contrastados con develop b738c1a.
 * Implementación y ajustes conservados; el archivo puede tener aportes posteriores de otros integrantes.
 * Cafeteria: contrato de datos del catálogo, con identificador y datos opcionales de la cafetería; no ejecuta procesos.
 * Continúa: App.tsx::handleSelectCafeteria y screens/MenuScreen.js::MenuScreen consumen el tipo recibido del catálogo.
 * Evidencia: 64fccb5, b898d03. Inventario: docs/calidad/validacion/A16-Aportes-Ariel-Diaz.md.
 */
export interface Cafeteria {
  /**
   * En la base `cafeterias.id` es un bigint, así que el tipo correcto es
   * number. Estaba declarado como `string`, lo que hacía que los ids del
   * catálogo de demostración ('mock-1') se aceptaran en TypeScript y llegaran
   * a la consulta del menú, donde no hayían match contra la columna numérica.
   */
  id: number;
  nombre: string;
  campus?: string;
  ubicacion?: string;
  demora?: string;
  rating?: string;
  horario?: string;
  imagen_url?: string;
  activa?: boolean;
}
