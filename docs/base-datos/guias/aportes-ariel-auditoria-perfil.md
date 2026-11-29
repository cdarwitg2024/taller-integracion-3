# Aportes SQL históricos de Ariel para perfil y boleta

## Alcance de A16

Revisión del 29 de noviembre de 2026 sobre `develop` `b738c1a`.
El [inventario A16](../../calidad/validacion/A16-Aportes-Ariel-Diaz.md) relaciona los
commits T13/T14 con estos archivos conservados. Son SQL históricos, no una secuencia
de migración nueva ni una autorización para aplicarlos en Cloud. El esquema vigente
y las funciones V05–V14 pertenecen también al repositorio `db_CoffeeFaster`.

## Recorrido de actividad del perfil

1. El usuario autenticado abre Perfil.
   [PerfilScreen.js](../../../app-mobile/src/screens/PerfilScreen.js)::`cargarPerfil`
   obtiene la identidad y coordina `cargarActividad`.
2. El lector actual de actividad prioriza movimientos de Wallet/pedidos y usa
   `logs_auditoria` como respaldo. El aporte S1 de Ariel fue la vista inicial de
   actividad y la política necesaria para leer registros propios; no toda la
   conciliación actual de Wallet.
3. [politica_logs_auditoria_por_usuario.sql](../../../database/fixes/politica_logs_auditoria_por_usuario.sql)
   define `mi_usuario_id` (UUID Auth → ID interno), `es_dueno` (rol normalizado) y
   `mi_wallet_id` (Wallet propia). La política `logs_auditoria_select_dueno`
   permite leer registros propios y conserva el acceso del dueño definido en
   aquel esquema. No se presenta ese alcance histórico como aislamiento completo
   por cafetería ni se sustituye una política actual sin contrastar su definición.
4. Si el entorno tiene los permisos correspondientes, el resultado llega al render
   del perfil y sus tarjetas. Si no hay datos o faltan permisos se observa el estado
   que implementa la pantalla; la documentación no inventa actividad.

Las migraciones posteriores pueden redefinir estas funciones. Comprobar su
definición instalada y los permisos forma parte de una revisión de base de datos
separada; A16 solo modifica comentarios y guías, no ejecuta este SQL.

## Datos demostrativos de boleta

[agregar_direccion_rut_cafeterias.sql](../../../database/fixes/agregar_direccion_rut_cafeterias.sql)
fue incorporado en T14 (`8ed3e8c`). Añade columnas y completa datos ficticios de
demostración en IDs concretos. Su conservación en Git acredita el trabajo histórico,
no que las direcciones, teléfonos o RUT sean reales ni deban cargarse en el entorno.

La boleta vigente se presenta en
[PedidosScreen.js](../../../app-mobile/src/screens/PedidosScreen.js) para entregados
y cancelados. No se debe ejecutar este seed para hacer aparecer datos comerciales
faltantes. Las columnas y datos que existan realmente deben contrastarse con el
esquema de destino y la [guía de configuración](../promociones-configuracion-dueno.md).

## Resultado y coordinación

El recorrido documentado permite seguir entrada Perfil → lectura de actividad →
política/identidad → tarjeta visible, y separarlo del proceso histórico de carga de
datos de boleta. Los comentarios A16 identifican cada función/proceso y su destino.
No hay cambios de permisos, funciones SQL ni datos. Cualquier aplicación o
sustitución de políticas requiere coordinación con quienes mantienen la base.
