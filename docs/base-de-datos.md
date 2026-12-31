# Base de datos

PostgreSQL 17 en Supabase. Las migraciones de `supabase/migrations/` son la única fuente del esquema: no lo cambies desde el panel de Supabase.

## Modelo entidad-relación

```mermaid
erDiagram
  auth_users |o--o{ responsables : "inicia sesión como"
  espacios ||--o{ responsables : tiene
  espacios ||--o{ categorias : tiene
  espacios ||--o{ listados : tiene
  espacios ||--o{ clientes : tiene
  espacios ||--o{ movimientos : tiene
  categorias |o--o{ listados : clasifica
  listados ||--o{ registros : contiene
  clientes ||--o{ registros : "aparece en"
  registros ||--o{ productos : detalla
  registros ||--o{ registro_cambios : historial
  registros ||--o{ pagos : recibe
  metodos_pago ||--o{ pagos : "se paga con"
  responsables ||--o{ pagos : "registra y recibe"
  pagos ||--o{ entrega_partidas : "se entrega en"
  entregas ||--|{ entrega_partidas : agrupa
  responsables ||--o{ entregas : registra
  confirmaciones ||--|{ confirmacion_partidas : agrupa
  pagos ||--o{ confirmacion_partidas : "se confirma en"
  pagos ||--o{ ajustes : "se corrige con"
  responsables ||--o{ ajustes : registra
  entrega_partidas |o--o{ confirmacion_partidas : confirma
  responsables ||--o{ confirmaciones : registra
```

- Un **espacio** es un negocio. Todo cuelga de él, y las claves foráneas entre tablas incluyen `espacio_id`: no se pueden enlazar datos de dos negocios.
- Un **registro** es una persona dentro de un listado. Un cliente puede tener registros en muchos listados, cada uno con su propia deuda.
- `auditoria` no tiene claves foráneas, para que el rastro sobreviva a lo que describe.

## Diccionario de datos

Todas las claves primarias son `uuid`, salvo la de `entrega_partidas`, que es compuesta. Todas las fechas son `timestamptz` y se ponen solas. El dinero es `bigint` en pesos enteros, de 1 a 99.999.999.999: es exacto, y un importe con decimales se rechaza en lugar de redondearse.

### Negocio y personas que cobran

**`espacios`**: `id`, `nombre`, `creado_en` y las preferencias del negocio: `moneda` (`COP` por defecto; cambiarla no convierte importes), `precio_libra` (se propone al crear un listado), `nota_cobro` (al final de los mensajes de cobro), `metodo_predeterminado_id` y `metodos_ocultos` (los métodos comunes que este negocio no usa).

**`responsables`**: quién usa la aplicación, con qué rol.

| Columna      | Tipo              | Nulo | Descripción                                               |
| ------------ | ----------------- | ---- | --------------------------------------------------------- |
| `id`         | `uuid`            | no   | Clave primaria                                            |
| `espacio_id` | `uuid`            | no   | Negocio                                                   |
| `usuario_id` | `uuid`            | sí   | Cuenta de Supabase Auth. Vacío hasta que la persona entra |
| `nombre`     | `text`            | no   | Hasta 64 caracteres                                       |
| `rol`        | `rol_responsable` | no   | `Administrador` o `Cobrador`                              |
| `correo`     | `text`            | sí   | En minúsculas. Sirve para unir la cuenta                  |
| `activo`     | `boolean`         | no   | Si es falso, pierde el acceso y no recibe pagos nuevos    |
| `creado_en`  | `timestamptz`     | no   |                                                           |

**`categorias`**: `id`, `espacio_id`, `nombre`, `nombre_normalizado` (calculada, única por negocio), `creado_en`.

**`metodos_pago`**: `id`, `espacio_id`, `nombre`, `nombre_normalizado` (calculada, única por negocio), `posicion`, `activo`. Sin `espacio_id` es común a todos: Efectivo, Nequi, Daviplata, Transferencia y Otro. Con él, solo existe en ese negocio. No se eliminan, porque los pagos los citan: se ocultan.

### Listados

**`listados`**

| Columna              | Tipo            | Nulo | Descripción                                  |
| -------------------- | --------------- | ---- | -------------------------------------------- |
| `id`                 | `uuid`          | no   | Clave primaria                               |
| `espacio_id`         | `uuid`          | no   | Negocio                                      |
| `categoria_id`       | `uuid`          | sí   | Queda vacía si se elimina la categoría       |
| `nombre`             | `text`          | no   | Hasta 64 caracteres                          |
| `nombre_normalizado` | `text`          | no   | Calculada, para buscar sin tildes            |
| `clase`              | `clase_listado` | no   | `venta` o `prestamo`. No se puede cambiar    |
| `precio`             | `bigint`        | sí   | Precio sugerido, solo en ventas              |
| `unidad`             | `unidad_precio` | no   | El precio es por `libra` o por `unidad`      |
| `creado_en`          | `timestamptz`   | no   |                                              |
| `creado_por`         | `uuid`          | no   | Responsable. Lo pone la base según la sesión |
| `archivado_en`       | `timestamptz`   | sí   | Con valor, sus personas y pagos no cambian   |
| `archivado_por`      | `uuid`          | sí   | Administrador que lo archivó                 |

**`clientes`**: `id`, `espacio_id`, `nombre`, `nombre_normalizado` (calculada, única por negocio), `creado_en`, `creado_por`. «Ana Ríos» y «ana rios» son la misma persona.

**`registros`**: `id`, `espacio_id`, `listado_id`, `cliente_id`, `creado_en`, `creado_por`, `actualizado_en`, `fecha_devolucion` (opcional, solo préstamos). Una persona aparece una sola vez por listado. `actualizado_en` cambia con cada operación de dinero.

**`productos`**: lo que la persona compró o recibió prestado.

| Columna          | Tipo            | Nulo | Descripción                                  |
| ---------------- | --------------- | ---- | -------------------------------------------- |
| `id`             | `uuid`          | no   | Clave primaria                               |
| `espacio_id`     | `uuid`          | no   | Negocio                                      |
| `registro_id`    | `uuid`          | no   | Persona dentro del listado                   |
| `posicion`       | `integer`       | no   | Orden en pantalla                            |
| `concepto`       | `text`          | no   | Hasta 80 caracteres                          |
| `monto`          | `bigint`        | no   | Valor total de la línea                      |
| `peso_oz`        | `numeric(14,6)` | sí   | Peso total en onzas                          |
| `peso_libras`    | `integer`       | sí   | Calculada: libras completas                  |
| `peso_onzas`     | `numeric(8,6)`  | sí   | Calculada: onzas restantes (16 oz = 1 libra) |
| `cantidad`       | `numeric(9,3)`  | sí   | Unidades                                     |
| `creado_en`      | `timestamptz`   | no   |                                              |
| `registrado_por` | `uuid`          | no   | Responsable                                  |

**`registro_cambios`**: historial de ediciones. `id`, `espacio_id`, `registro_id`, `autor_id`, `creado_en`, `antes` y `despues` (`jsonb` con cliente, total y productos).

### Dinero

**`pagos`**: lo que paga un cliente.

| Columna              | Tipo              | Nulo | Descripción                                                  |
| -------------------- | ----------------- | ---- | ------------------------------------------------------------ |
| `id`                 | `uuid`            | no   | Clave primaria                                               |
| `espacio_id`         | `uuid`            | no   | Negocio                                                      |
| `registro_id`        | `uuid`            | no   | Deuda que se paga                                            |
| `tipo`               | `tipo_pago`       | no   | `completo` o `abono`                                         |
| `monto`              | `bigint`          | no   | Nunca supera el saldo                                        |
| `metodo_pago_id`     | `uuid`            | no   |                                                              |
| `fecha`              | `timestamptz`     | no   | Cuándo pagó. Por defecto, ahora; nunca en el futuro          |
| `registrado_en`      | `timestamptz`     | no   | Cuándo se anotó                                              |
| `registrado_por`     | `uuid`            | no   | Quién lo anotó                                               |
| `receptor_id`        | `uuid`            | no   | Quién recibió el dinero                                      |
| `rol_receptor`       | `rol_responsable` | no   | Rol del receptor en ese momento. Lo copia la base            |
| `clave_idempotencia` | `uuid`            | no   | Única por negocio. Evita el doble envío                      |
| `anulado_en`         | `timestamptz`     | sí   | Los tres campos de anulación van juntos o están todos vacíos |
| `anulado_por`        | `uuid`            | sí   | Administrador que anuló                                      |
| `motivo_anulacion`   | `text`            | sí   | Hasta 300 caracteres                                         |

**`entregas`**: dinero que un cobrador reporta como entregado. `id`, `espacio_id`, `fecha`, `registrado_por`, `clave_idempotencia`, `anulado_en`, `anulado_por`, `motivo_anulacion`.

**`entrega_partidas`**: qué parte de cada pago va en la entrega. `entrega_id` + `pago_id` (clave primaria), `espacio_id`, `monto`.

**`confirmaciones`**: un administrador confirma que recibió. `id`, `espacio_id`, `fecha`, `registrado_por`, `clave_idempotencia`.

**`confirmacion_partidas`**: `id`, `confirmacion_id`, `entrega_id` (vacía si se confirmó sin entrega previa), `pago_id`, `espacio_id`, `monto`.

**`movimientos`**: gastos e ingresos ajenos a los listados. `id`, `espacio_id`, `tipo` (`gasto` o `ingreso`), `titulo`, `monto`, `fecha`, `registrado_por`, `clave_idempotencia`, `anulado_en`, `anulado_por`, `motivo_anulacion`.

**`ajustes`**: corrige un pago ya confirmado sin modificarlo. `id`, `espacio_id`, `pago_id`, `tipo`, `monto` (diferencia, puede ser negativa), `efecto_pagado` y `efecto_confirmado` (calculadas), `motivo`, `fecha`, `registrado_por`. Tipos:

- `pago`: el cliente pagó más o menos de lo anotado.
- `sin_entregar`: parte de lo que el cobrador debía entregar nunca existió.
- `recepcion`: se confirmó dinero que no llegó; vuelve a manos del cobrador.

### Rastro

**`privado.operaciones`**: claves contra solicitudes repetidas (`usuario_id`, `clave`, `accion`, `huella`, `resultado`). No es accesible desde la API.

**`auditoria`**: cada alta, cambio y eliminación en `espacios`, `responsables`, `categorias`, `metodos_pago`, `listados`, `clientes`, `registros`, `productos`, `pagos`, `entregas`, `confirmaciones`, `movimientos` y `ajustes`. Columnas: `id`, `espacio_id`, `tabla`, `fila_id`, `accion`, `antes`, `despues`, `responsable_id`, `usuario_id`, `creado_en`. La escriben los disparadores. Las partidas y `registro_cambios` no se copian: nunca cambian.

## Vistas

Los saldos se calculan al consultar. No se guardan, así que no pueden desfasarse.

| Vista                | Responde a                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------- |
| `saldos_registros`   | Total, pagado y deuda de cada persona. `estado_pago`: `sin_compras`, `pendiente`, `parcial`, `pagado`         |
| `filas_registros`    | Cada persona de un listado como se ve en pantalla: saldo, peso, métodos y dónde está su dinero                |
| `resumen_cobradores` | Lo recibido por cada responsable, sin entregar y por confirmar                                                |
| `dinero_pagos`       | Dónde está el dinero de cada pago. `estado_entrega`: `sin_entregar`, `por_confirmar`, `parcial`, `confirmado` |
| `estado_entregas`    | Total y confirmado de cada entrega: `reportada`, `parcial`, `confirmada`, `anulada`                           |
| `resumen_listados`   | Totales por listado                                                                                           |
| `historial_pagos`    | Cada pago con persona, listado, receptor, monto con ajustes y dónde está el dinero                            |
| `resumen_clientes`   | Totales de cada persona en todos sus listados                                                                 |
| `resumen_espacios`   | Totales del negocio, separados en ventas y préstamos                                                          |
| `flujo_caja`         | Ingresos y gastos del negocio, sin entregas internas ni préstamos                                             |

El estado de pago del cliente y el estado de entrega del dinero son independientes: un cliente puede haber pagado todo mientras el cobrador aún tiene el dinero.

## Consultas por partes

Ninguna pantalla descarga el negocio completo. Estas funciones filtran, ordenan y paginan en PostgreSQL, y son `SECURITY INVOKER`: aplican las políticas RLS de quien consulta.

| Función                                                 | Devuelve                                                                       |
| ------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `datos_negocio`                                         | Preferencias, responsables, categorías y métodos: lo único que se lee al abrir |
| `resumen_negocio`                                       | Totales de ventas, préstamos, deudores y pagos                                 |
| `buscar_pagos`, `buscar_clientes`, `buscar_movimientos` | Una página, el total de filas y la suma de todas                               |
| `resumen_caja`                                          | Saldo total y movimientos por día                                              |
| `historial_traslados`                                   | Entregas y confirmaciones                                                      |
| `dinero_disponible`                                     | Cuánto se puede entregar o confirmar de una selección o de un cobrador         |
| `datos_registros`                                       | Compras, pagos, cambios y entregas de una persona o un registro                |

Los listados y sus personas se leen de `resumen_listados` y `filas_registros` con los filtros de la API de Supabase.

### Medidas

Con 12.500 registros, 9.375 pagos y 250 listados en un negocio (25.760 registros en la base). Supabase local completo: aplicación, API REST, RLS y PostgreSQL 17 en un equipo de 8 núcleos. Es el tiempo de la solicitud a la API de Cifra; en producción se suma la red.

| Lectura                                           | Mediana     | Percentil 95 | Tamaño    |
| ------------------------------------------------- | ----------- | ------------ | --------- |
| Antes: el negocio completo                        | 3.900 ms    |              | 20 MB     |
| Abrir (`/espacio`)                                | 22 ms       | 54 ms        | 0,9 KB    |
| Totales del negocio                               | 154 ms      | 187 ms       | 0,4 KB    |
| Listados, primera página                          | 134 ms      | 162 ms       | 17 KB     |
| Personas de un listado                            | 33 ms       | 45 ms        | 20 KB     |
| Pagos, primera y última página                    | 121 ms      | 151 ms       | 39 KB     |
| Pagos, buscar por nombre                          | 260 ms      | 285 ms       | 39 KB     |
| Clientes, movimientos y caja                      | 81 a 107 ms | 193 ms       | 2 a 13 KB |
| Detalle de una persona                            | 33 a 39 ms  | 48 ms        | 1 a 8 KB  |
| Registrar un abono                                | 42 ms       | 43 ms        |           |
| Entregar dinero de un cobrador con miles de pagos | 377 ms      | 423 ms       |           |

Con 12 personas leyendo sin pausa: 44 lecturas por segundo, 298 ms de mediana, 505 ms en el percentil 95 y ningún error. PostgreSQL ocupó unos 7 núcleos y 550 MB. Ese es el recurso que limita: conviene medir otra vez en la instancia que se contrate.

### Índices

- `productos_espacio_registro_idx` incluye `monto`: suma las compras sin leer la tabla.
- `pagos_receptor_fecha_idx` y `pagos_metodo_fecha_idx` sirven el historial por cobrador y por método ya ordenado.
- Se quitaron `registros_espacio_idx`, `pagos_receptor_idx` y `productos_espacio_idx`, cubiertos por otros.

## Operaciones

Cada función es una transacción: se guarda todo o nada.

| Función                                                                                              | Quién         | Qué hace                                                                                                                                       |
| ---------------------------------------------------------------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `crear_espacio(p_nombre, p_nombre_responsable, p_clave)`                                             | Con sesión    | Crea el negocio y su administrador                                                                                                             |
| `vincular_mi_cuenta()`                                                                               | Con sesión    | Une la cuenta con los responsables que tienen su correo confirmado                                                                             |
| `crear_responsable` (con `p_clave`)                                                                  | Administrador | Añade a quien cobra o confirma                                                                                                                 |
| `crear_listado`, `registrar_movimiento` (con `p_clave`)                                              | Miembro       | Crean un listado, un gasto o un ingreso                                                                                                        |
| `archivar_listado(id, archivar)`                                                                     | Administrador | Archiva o restaura                                                                                                                             |
| `fijar_devolucion(p_registro_id, p_fecha)`                                                           | Miembro       | Pone o quita la fecha de un préstamo                                                                                                           |
| `importar_personas(p_listado_id, p_filas, p_receptor_id, p_clave)`                                   | Miembro       | Hasta 500 personas, todo o nada                                                                                                                |
| `registrar_ajuste` (con `p_clave`)                                                                   | Administrador | Corrige un pago confirmado                                                                                                                     |
| `configurar_espacio(p_espacio_id, p_cambios)`                                                        | Administrador | Cambia el nombre y las preferencias. Solo lo que viene en `p_cambios`                                                                          |
| `guardar_metodo(p_espacio_id, p_nombre, p_activo?, p_metodo_id?)`                                    | Administrador | Crea, renombra, oculta o muestra un método. Siempre queda uno activo                                                                           |
| `duplicar_listado(p_listado_id, p_nombre, p_con_personas, p_clave)`                                  | Miembro       | Copia la configuración y, si se pide, las personas, sin compras, pagos ni deudas                                                               |
| `guardar_persona(p_listado_id, p_nombre, p_productos, p_clave, p_registro_id?, p_fecha_devolucion?)` | Miembro       | Sin `p_registro_id` añade productos. Con él, reemplaza el registro y guarda el cambio                                                          |
| `registrar_pago(p_registro_id, p_monto, p_metodo, p_receptor_id, p_clave, p_fecha?, p_saldo?)`       | Miembro       | Un abono, o todo el saldo si `p_monto` es `null`; con `p_saldo`, solo si el saldo sigue siendo ese. Un cobrador solo registra lo que él recibe |
| `registrar_entrega(p_registro_ids, p_clave, p_monto?, p_cobrador_id?)`                               | Miembro       | Agrupa cobros en una entrega, total o parcial. Con `p_registro_ids` null, todo lo de `p_cobrador_id`. Un cobrador solo entrega lo suyo         |
| `confirmar_recepcion(p_registro_ids, p_clave, p_monto?, p_cobrador_id?)`                             | Administrador | Confirma total o parcialmente, primero lo ya reportado. Con `p_registro_ids` null, todo lo de `p_cobrador_id`                                  |
| `anular_pago`, `anular_entrega`, `anular_movimiento` `(id, p_motivo)`                                | Administrador | Anula con motivo. La fila se conserva                                                                                                          |

`p_productos` es una lista de `{ id?, concepto, monto, peso_oz?, cantidad? }`.

Los errores de permisos usan el código `42501`; los de datos no válidos, `22023`; los de reglas de dinero, `23514`; los de duplicados, `23505`. El mensaje de los errores lanzados por estas funciones está en español y se puede mostrar.

### Cómo se protege el dinero

- **Doble envío:** `p_clave` la genera el cliente una vez por formulario. Repetirla devuelve el pago original; usarla con otro monto falla.
- **Operaciones simultáneas:** toda operación bloquea primero la fila de `registros`. Dos abonos a la misma deuda van en fila, y el segundo ve el saldo ya actualizado.
- **Reglas en disparadores:** el límite del saldo y de lo entregado se comprueba también si alguien escribe directo en las tablas.
- **Sin borrado:** pagos, entregas, confirmaciones y movimientos no se editan ni se eliminan. No se anula un pago ya entregado o confirmado, ni una entrega confirmada en parte.

## Políticas de seguridad

RLS está activo en las 17 tablas públicas, y las vistas lo respetan (`security_invoker`). Sin sesión no se lee ni se ejecuta nada.

| Tabla          | Leer                                           | Crear                  | Editar                                              | Eliminar      |
| -------------- | ---------------------------------------------- | ---------------------- | --------------------------------------------------- | ------------- |
| `espacios`     | Miembros                                       | `crear_espacio`        | `configurar_espacio`                                | No            |
| `responsables` | Miembros                                       | `crear_responsable`    | Administrador (`nombre`, `rol`, `correo`, `activo`) | No            |
| `categorias`   | Miembros                                       | Miembros               | Miembros (`nombre`)                                 | Administrador |
| `metodos_pago` | Los comunes, con sesión; los propios, miembros | `guardar_metodo`       | `guardar_metodo`                                    | No            |
| `listados`     | Miembros                                       | `crear_listado`        | Miembros (nombre, precio, unidad y categoría)       | No            |
| `movimientos`  | Miembros                                       | `registrar_movimiento` | Solo anular, con su función                         | No            |
| `auditoria`    | Administrador                                  | No                     | No                                                  | No            |
| Las otras diez | Miembros                                       | Solo con funciones     | Solo con funciones                                  | No\*          |

\* `guardar_persona` puede quitar productos al editar un registro. Queda en `registro_cambios` y en `auditoria`.

La clave secreta de Supabase (`service_role`) omite RLS, y las funciones la rechazan porque no hay una persona detrás. El backend debe llamarlas con la sesión del usuario.

## Configurar Supabase

### En tu computador

Requiere Docker Desktop abierto.

```bash
npm run db:start    # la primera vez descarga las imágenes
npm run db:reset    # aplica migraciones y carga los datos ficticios
npx supabase status # muestra las URL y claves locales para .env.local
```

Si hay poca memoria, arranca solo lo que se usa:

```bash
npx supabase start -x realtime,storage-api,imgproxy,edge-runtime,logflare,vector,supavisor
```

`db:reset` borra la base local. Para entrar con los datos de ejemplo, registra una cuenta con `laura@example.com` (administradora) o `andres@example.com` (cobrador), y abre el correo de confirmación en Mailpit (`npx supabase status` muestra su dirección). La aplicación une la cuenta sola.

### En la nube

La lista completa para publicar está en [produccion.md](produccion.md).

1. Crea un proyecto en [supabase.com](https://supabase.com/dashboard), con PostgreSQL 17, y guarda la contraseña de la base en un gestor de contraseñas.
2. En **Authentication**, deja activa la **confirmación de correo**. Es imprescindible: `vincular_mi_cuenta()` confía en que el correo es de quien se registra.
3. En la configuración de URL de Authentication, pon la dirección de la aplicación y autoriza `<APP_URL>/api/auth/confirmacion` como dirección de retorno.
4. Enlaza y revisa antes de aplicar:

   ```bash
   npx supabase login
   npx supabase link --project-ref <referencia-del-proyecto>
   npx supabase db push --remote --dry-run
   npx supabase db push --remote
   ```

   No uses `--include-seed`: los datos son ficticios.

5. Copia `.env.example` como `.env.local` y complétalo con los valores de **Settings → API Keys** y `NEXT_PUBLIC_DATOS=servidor`.
6. Crea la primera cuenta en `/registro` y su negocio. Después añade a los demás con su correo en «Más»: entrarán al negocio al crear su cuenta.

### Cambiar el esquema

1. `npx supabase migration new nombre_del_cambio`. No edites una migración ya aplicada en la nube.
2. En una tabla nueva: activa RLS, concede permisos y crea sus políticas. No se concede nada por defecto.
3. `npm run db:reset`, `npm run db:types` y `npm run test`.

## Tipos de TypeScript

`src/types/database.ts` se genera con `npm run db:types`. No lo edites a mano. `registrar_pago` admite `p_monto: null`, aunque el tipo generado diga `number`: es una limitación del generador. El parámetro es obligatorio a propósito, para que olvidarlo dé un error y no cobre todo el saldo.

## Límites conocidos

- Los préstamos no tienen intereses.
- Los listados se archivan, pero no se eliminan.
- `privado.operaciones` se purga con una tarea programada que hay que activar en producción: ver [produccion.md](produccion.md#supabase).
- La moneda es un símbolo, no una conversión: solo hay monedas que se escriben con «$», y todos los importes son enteros.
- El resultado de la validación está en [pendientes.md](pendientes.md).
