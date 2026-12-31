# API

Endpoints en `src/app/api`. Los usa la propia aplicación; el adaptador que los llama es `src/cliente/api-remota.ts`.

## Convenciones

- **Respuesta:** `{ "datos": … }`, o `204` sin cuerpo. **Error:** `{ "error": { "codigo", "mensaje", "campos"? } }`. El mensaje está en español y se puede mostrar. Si fallan los datos, `mensaje` explica el primer problema, igual que el formulario, y `campos` tiene un mensaje por cada dato.
- **Sesión:** cookies `httpOnly` de Supabase Auth. El código del navegador no puede leerlas.
- **Origen:** una solicitud que cambia datos solo se acepta desde `APP_URL`.
- **`Idempotency-Key`** (UUID): obligatoria donde la tabla dice «clave». Repetir la solicitud con la misma clave y el mismo contenido devuelve el primer resultado sin duplicar. Con otro contenido da `409`.
- **`X-Espacio-Id`:** negocio con el que se trabaja. Solo es obligatorio si la persona pertenece a varios.
- **Listas:** admiten `pagina` y `porPagina` (50 por defecto, 200 como máximo) y devuelven `{ filas, pagina, porPagina, total }`.
- **Dinero:** pesos enteros. **Fechas:** ISO 8601 con zona; los días, `AAAA-MM-DD`.
- Cuerpos JSON de hasta 1 MB. Los campos desconocidos se rechazan. Nada se guarda en caché (`private, no-store`).

## Cuenta y negocio

| Método y ruta                       | Quién         | Entrada                                                                                            | Resultado                                                                                                |
| ----------------------------------- | ------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `POST /auth/registro`               | Cualquiera    | `correo`, `clave` (8 a 72)                                                                         | `202`. Igual si el correo ya existe                                                                      |
| `POST /auth/sesion`                 | Cualquiera    | `correo`, `clave`                                                                                  | Usuario y sus negocios                                                                                   |
| `GET /auth/sesion`                  | Con sesión    |                                                                                                    | `{ usuario, espacios: [{ id, nombre, responsable }] }`                                                   |
| `DELETE /auth/sesion`               | Cualquiera    |                                                                                                    | `204`. Cierra solo este dispositivo                                                                      |
| `POST /auth/recuperacion`           | Cualquiera    | `correo`                                                                                           | `202`. No revela si existe la cuenta                                                                     |
| `PUT /auth/clave`                   | Con sesión    | `clave`                                                                                            | `204`                                                                                                    |
| `GET /auth/confirmacion`            | Cualquiera    | Enlace del correo                                                                                  | Redirige a la app, `/nueva-clave` o `/ingresar?error=enlace`                                             |
| `POST /espacios` (clave)            | Con sesión    | `nombre`, `responsable`                                                                            | `{ id }`. Quien lo crea es administrador                                                                 |
| `GET /espacio`                      | Miembro       |                                                                                                    | Lo que se lee al abrir: `Negocio` (`types/api.ts`), con preferencias, responsables, categorías y métodos |
| `PATCH /espacio`                    | Administrador | `nombre?`, `moneda?`, `precioLibra?`, `metodoPredeterminadoId?`, `notaCobro?`. Null quita el valor | Preferencias                                                                                             |
| `POST /metodos`, `PUT /metodos/:id` | Administrador | `nombre`, `activo?`                                                                                | `{ id }`. Los comunes solo se ocultan o muestran                                                         |
| `GET /resumen`                      | Miembro       |                                                                                                    | Totales de ventas y de préstamos                                                                         |
| `GET /responsables`                 | Miembro       |                                                                                                    | Lista                                                                                                    |
| `POST /responsables` (clave)        | Administrador | `nombre`, `rol`, `correo?`                                                                         | `{ id }`                                                                                                 |
| `PATCH /responsables/:id`           | Administrador | `nombre?`, `rol?`, `correo?` (o null), `activo?`                                                   | Responsable                                                                                              |
| `GET /auditoria`                    | Administrador | `seccion?`, `tabla?`, `filaId?`, `responsableId?`                                                  | Página, con cada cambio descrito en español                                                              |

## Listados, personas y préstamos

| Método y ruta                                      | Quién         | Entrada                                                                                                                                |
| -------------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /listados`                                    | Miembro       | `q?`, `clase?`, `estado?` (`activos`, `archivados`, `todos`), `categoriaId?`                                                           |
| `POST /listados` (clave)                           | Miembro       | `nombre`, `clase`, `precio?`, `unidad?`, `categoriaId?`                                                                                |
| `GET`, `PATCH /listados/:id`                       | Miembro       | `nombre?`, `precio?`, `unidad?`, `categoriaId?`                                                                                        |
| `PUT`, `DELETE /listados/:id/archivo`              | Administrador | Archiva o restaura                                                                                                                     |
| `POST /listados/:id/duplicado` (clave)             | Miembro       | `nombre`, `conPersonas`. Nunca copia compras, pagos ni deudas                                                                          |
| `GET /listados/:id/registros`                      | Miembro       | `q?`, `estado?` (`pendiente`, `parcial`, `pagado`, `deben`, `sin_entregar`), `metodoId?`, `receptorId?`, `registroId?`                 |
| `GET /detalle`                                     | Miembro       | `registroId` o `clienteId`: compras, pagos, cambios y entregas. Con `clienteId`, en todos sus listados (10 por página, 50 como máximo) |
| `POST /listados/:id/registros` (clave)             | Miembro       | `nombre`, `productos`, `fechaDevolucion?`                                                                                              |
| `POST /listados/:id/importaciones/revision`        | Miembro       | `texto`. Lo interpreta sin guardar                                                                                                     |
| `POST /listados/:id/importaciones` (clave)         | Miembro       | `receptorId`, `filas` (hasta 500). Se guarda todo o nada                                                                               |
| `GET`, `PUT /registros/:id` (clave en `PUT`)       | Miembro       | Igual que al crear. `PUT` reemplaza los productos                                                                                      |
| `PUT /registros/:id/devolucion`                    | Miembro       | `fecha` o null                                                                                                                         |
| `GET /prestamos`                                   | Miembro       | `estado?` (`pendientes`, `vencidos`, `pagados`)                                                                                        |
| `GET /clientes`, `GET /clientes/:id`               | Miembro       | `q?` (nombre), `conDeuda?` (`si`, `no`), `orden?` (`nombre`, `deuda`)                                                                  |
| `GET`, `POST /categorias`, `PATCH /categorias/:id` | Miembro       | `nombre`                                                                                                                               |
| `DELETE /categorias/:id`                           | Administrador |                                                                                                                                        |

Cada producto es `{ id?, concepto, monto?, pesoOz?, cantidad? }`. Una libra son 16 onzas. Sin `monto` se calcula con el precio del listado.

## Dinero

| Método y ruta                                         | Quién                        | Entrada                                                                                                                               |
| ----------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /registros/:id/pagos` (clave)                   | Miembro                      | `monto` (null paga todo el saldo), `metodo`, `receptorId`, `fecha?`                                                                   |
| `GET /pagos`, `GET /pagos/:id`                        | Miembro                      | `q?`, `tipo?`, `metodoId?`, `registroId?`, `listadoId?`, `clienteId?`, `receptorId?`, `estado?` (no se combina con los tres primeros) |
| `POST /pagos/:id/anulacion`                           | Administrador                | `motivo`. Solo si el dinero no se ha entregado ni confirmado                                                                          |
| `POST /pagos/:id/ajustes` (clave)                     | Administrador                | `tipo` (`pago`, `sin_entregar`, `recepcion`), `monto` (diferencia), `motivo`                                                          |
| `POST /entregas` (clave)                              | Miembro                      | `registroIds?`, `monto` (null usa todo), `cobradorId?`. Sin `registroIds`, todo lo del cobrador                                       |
| `POST /dinero`                                        | Miembro                      | `registroIds?`, `cobradorId?`. Cuánto se puede entregar o confirmar. No cambia nada                                                   |
| `GET /cobradores`                                     | Miembro                      | Lo recibido por cada responsable y lo que falta entregar o confirmar                                                                  |
| `GET /traslados`                                      | Miembro                      | Entregas y confirmaciones, de la más reciente a la más antigua                                                                        |
| `GET /caja`                                           | Miembro                      | `desde` (día). Saldo total y movimientos por día                                                                                      |
| `GET /entregas`, `GET /entregas/:id`                  | Miembro                      | `estado?`, `responsableId?`                                                                                                           |
| `POST /entregas/:id/anulacion`                        | Administrador                | `motivo`. Solo si no se ha confirmado nada                                                                                            |
| `POST /confirmaciones` (clave), `GET /confirmaciones` | Administrador; leer, miembro | Igual que `POST /entregas`                                                                                                            |
| `POST /movimientos` (clave), `GET /movimientos`       | Miembro                      | `tipo` (`gasto`, `abono`), `titulo`, `monto`. Leer: `q?`, `tipo?`, `orden?` (`fecha`, `monto`), `desde?`, `hasta?`                    |
| `POST /movimientos/:id/anulacion`                     | Administrador                | `motivo`                                                                                                                              |

Un cobrador solo registra dinero que recibió él y solo entrega lo suyo.

## Funcionamiento

| Método y ruta   | Quién                           | Resultado                                                                                                       |
| --------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `GET /salud`    | Cualquiera                      | `200` si la aplicación y Supabase Auth responden; `503` si no. Para un vigilante externo                        |
| `POST /errores` | Cualquiera, desde la aplicación | `204`. Fallos de la interfaz: `tipo`, `mensaje`, `ruta`, `digest?`. Se guardan sin nombres, correos ni importes |

## Límites de solicitudes

Por dirección IP y minuto, en cada instancia del servidor: 20 a `/auth` (entrar, crear cuenta, recuperar), 20 a `/errores` y 600 al resto. Al superarlos responde `429` con `Retry-After`. En producción se completan con el cortafuegos: ver [produccion.md](produccion.md#límites-de-solicitudes).

## Códigos de error

| Código                                                                                                                                | Estado   |
| ------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `datos_invalidos`, `falta_clave`, `falta_espacio`, `clave_debil`, `clave_repetida`                                                    | 400      |
| `sin_sesion`, `credenciales_invalidas`                                                                                                | 401      |
| `sin_permiso`, `sin_espacio`, `correo_sin_confirmar`, `sesion_antigua`, `cuenta_bloqueada`, `registro_cerrado`, `origen_no_permitido` | 403      |
| `no_encontrado` (también lo de otro negocio)                                                                                          | 404      |
| `duplicado`, `conflicto`                                                                                                              | 409      |
| `demasiado_grande`, `formato_no_admitido`                                                                                             | 413, 415 |
| `regla_incumplida`                                                                                                                    | 422      |
| `demasiados_intentos`                                                                                                                 | 429      |
| `error_interno`                                                                                                                       | 500      |
| `reintentar`, `sin_configurar`, `autenticacion_no_disponible`                                                                         | 503      |

## Límites conocidos

- Las páginas se piden por número: si alguien añade una fila mientras otra persona baja por la lista, esa fila puede no verse hasta actualizar. La interfaz descarta las repetidas.
- Supabase limita los intentos de acceso por dirección IP, y todos salen de la del servidor: un ataque distribuido podría bloquear el acceso a los demás. Ver [produccion.md](produccion.md#límites-de-solicitudes).
- Cifra no envía invitaciones. El administrador registra el correo y avisa a la persona.
