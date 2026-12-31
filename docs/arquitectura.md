# Arquitectura

Monolito modular: una sola aplicación Next.js, dividida por módulos de negocio.

## Flujo de una petición

```text
Página o endpoint   src/app
        ↓
Servicio            src/modules/<módulo>/services       reglas de negocio y permisos
        ↓
Repositorio         src/modules/<módulo>/repositories   consultas
        ↓
Cliente de datos    src/server/db                       PostgreSQL / Supabase
```

Cada capa solo llama a la siguiente.

## Reglas

1. **`src/app` no contiene lógica.** Las páginas componen componentes. Los endpoints validan la entrada, llaman a un servicio y devuelven la respuesta.
2. **La interfaz no importa código de servidor.** Usa la API o recibe los datos como propiedades. ESLint lo comprueba en las importaciones con alias `@/`.
3. **Los servicios, los repositorios y `src/server` empiezan con `import "server-only"`.** Así la compilación falla si llegan al navegador.
4. **Un módulo usa a otro a través de sus servicios**, nunca de sus repositorios.
5. **Algo pasa a una carpeta compartida cuando lo usan dos o más módulos.** Mientras tanto, vive en su módulo.
6. **Todo dato externo se valida en el servidor**, aunque el formulario ya lo haya validado.
7. **Un esquema no depende ni del navegador ni del servidor.** ESLint impide que `validations/` importe código de uno de los dos.

## Frontend y contrato con el backend

```text
Pantalla o formulario   src/modules/<módulo>/components
        ↓
Lecturas                src/hooks/use-datos.tsx      listas por páginas, detalle y totales
Cambios y ventanas      src/hooks/use-cifra.tsx      ejecuta operaciones y abre formularios
Copia en memoria        src/hooks/cache.ts           qué lecturas deja viejas cada cambio
Pagos en curso          src/hooks/cobros.ts          se muestran antes de confirmarse
        ↓
Contratos               src/types/api.ts             CifraApi (negocio) y SesionApi (cuentas)
        ↓
Interruptor             src/config/api.ts            según NEXT_PUBLIC_DATOS
        ├─ simulados    src/mocks                    datos en el navegador
        └─ servidor     src/cliente                  llama a los endpoints de src/app/api
```

Las pantallas no saben qué adaptador usan. ESLint impide que importen `src/mocks`. Los endpoints están en [api.md](api.md).

- **Demostración:** `src/mocks/operaciones.ts` imita las reglas de PostgreSQL para que los flujos se comporten igual, pero no es una medida de seguridad. No comprueba contraseñas ni envía correos, y las pantallas lo avisan. `activarResponsable` y `reiniciarDatos` solo existen aquí.
- **Lecturas por partes:** al abrir solo se lee el negocio (menos de 2 KB). Cada pantalla pide su primera página, y las siguientes al bajar. La búsqueda y los filtros se resuelven en el servidor.
- **Copia en memoria:** TanStack Query comparte lo leído entre pantallas mientras la aplicación está abierta. No se guarda en el dispositivo. Tras cada cambio, `cache.ts` decide qué lecturas repetir: un pago vuelve a leer su fila y los totales que se ven, no la lista entera.
- **Formularios, gráficos y exportaciones** se descargan al usarlos. Las bibliotecas de PDF y Excel, solo al exportar.
- **Archivos exportados:** se generan en el dispositivo (`src/modules/listados/exportacion`), no en el servidor. Los mensajes de WhatsApp se abren con el texto listo; Cifra no envía nada por su cuenta.
- **Reintentos:** si se corta la red al guardar, `src/cliente/peticiones.ts` conserva la clave de la solicitud. Volver a enviar el mismo formulario no duplica el cobro.
- **Sin sesión o sin negocio:** `use-cifra` sale con una carga completa de la página, para no dejar datos en memoria.
- **Traducción:** `aDetalle` convierte las filas de PostgreSQL al contrato. El movimiento `abono` es `ingreso` en la base; una confirmación de varias entregas se separa en una por entrega; un ajuste sobre dinero de un cobrador se expresa como una confirmación con la diferencia.
- Los totales de listas y resúmenes salen de las vistas de PostgreSQL. `src/utils/saldos.ts` solo calcula sobre el detalle ya cargado de una persona, y en la demostración. `tests/integration/consultas.test.ts` comprueba que ambos coinciden.

## Validación compartida

Cada regla de forma se escribe una vez, con Zod, en `src/modules/<módulo>/validations/esquemas.ts`.

```text
Formulario ─┐
            ├─ revisar(esquema, datos)   src/validations/revisar.ts   mismo resultado y mismo mensaje
Endpoint  ──┘
                   ↓
PostgreSQL         saldo, permisos, duplicados y restricciones: decide en el momento de guardar
```

- **Tipos:** los datos que se envían salen del esquema con `z.infer`; `src/types/api.ts` los reexporta.
- **Saldo:** `datosPagoHasta(saldo)` añade el saldo que se ve en pantalla. Es una ayuda para la persona. El endpoint no lo repite, porque leer el saldo antes de cobrar abriría una carrera: PostgreSQL bloquea la fila y compara.
- **Dinero escrito a mano:** `interpretarCop` solo lee el texto. No corrige negativos ni decimales, para que el esquema explique qué pasa.
- **Respuestas de PostgreSQL:** las funciones que devuelven JSON se comprueban con `validations/respuestas.ts`. Si la base y el código dejan de coincidir, falla en ese punto y no más adelante con una cifra vacía.
- **Pruebas:** `tests/unit/validacion-compartida.test.ts` envía los mismos datos al formulario y al endpoint. `tests/integration/consultas.test.ts` pasa cada función SQL por su esquema.

## Pagos optimistas

Al registrar un pago, la ventana se cierra y el saldo baja al instante, con la marca «Guardando…». Si el servidor lo rechaza, el saldo vuelve y queda un aviso para reintentar, revisar o descartar.

- **Los pagos en curso van en una lista aparte** (`src/utils/cobros.ts`) y se descuentan al mostrar. No se cambia lo leído ni se guarda una copia para restaurarla: esa copia borraría los pagos que llegaran mientras tanto. Deshacer uno es quitarlo de la lista.
- **Se muestra el menor** entre el saldo leído y el esperado. Una lectura que ya incluye el pago no lo descuenta dos veces.
- **Los de una misma persona se envían en fila** (`scope` de TanStack Query): el segundo puede depender del saldo que deja el primero.
- **Reintentar envía exactamente lo mismo**, así que `peticiones.ts` repite la clave y PostgreSQL no duplica.
- **Pagar todo** lleva el saldo que vio la persona. Si cambió, PostgreSQL no cobra.
- Solo los pagos son optimistas: es la operación que se repite muchas veces seguidas. Los totales del listado esperan la confirmación.

Para verlo en desarrollo, escribe en la consola del navegador `sessionStorage.setItem("cifra-fallos", "lento,rechazo,corte")`: cada pago gasta uno. No existe en una compilación normal.

## Filtros en la dirección

Las listas guardan sus filtros en la dirección: `/pagos?buscar=Kevin&tipo=abonos&page=2`. Se conservan al recargar, se pueden compartir y «Atrás» los deshace. Cada pantalla declara los suyos en `CAMPOS`; las reglas están en `src/utils/filtros-url.ts` y el historial en `src/hooks/use-filtros.ts`.

- **La dirección es la única fuente.** No hay una copia en el estado de React que se pueda desajustar.
- **La búsqueda espera 300 ms** antes de pasar a la dirección. Empezar o borrar una búsqueda añade un paso al historial; corregirla reemplaza el actual.
- **Al cambiar un filtro se cancela la lectura anterior** con un `AbortSignal` que llega hasta `fetch`. Los cambios de datos nunca se cancelan.
- **`page` dice hasta qué página estaba leída la lista**, porque se lee por partes y no salta de página. Al abrir el enlace se leen todas hasta ella, con un máximo de 20.
- **Lo que no se entiende se ignora**, incluido el identificador de un método o una persona de otro negocio. No da acceso a nada: los permisos los comprueba el servidor.
- **La búsqueda queda en el historial del navegador** y puede llevar el nombre de una persona. Se aceptó para poder compartirla; nunca se envía en los avisos de fallos.

## Protección de las pantallas

`src/proxy.ts` lleva a `/ingresar` a quien no ha entrado y renueva la sesión. Es una comodidad: las páginas no contienen datos. La barrera es cada endpoint, que comprueba la sesión y el rol, y PostgreSQL, que repite la comprobación con RLS. Ocultar un botón a un cobrador tampoco es una medida de seguridad.

## Errores y límites

- Todo endpoint pasa por `ruta()` (`src/server/http/ruta.ts`): límite de solicitudes, origen, formato de la respuesta y registro de fallos.
- `src/server/registro.ts` anota cada fallo inesperado sin nombres, correos ni importes. También recibe los de las páginas (`src/instrumentation.ts`) y los del navegador (`/api/errores`). La demostración no envía nada.
- `error.tsx` y `global-error.tsx` reemplazan una pantalla que falla y permiten reintentar.

Detalle en [produccion.md](produccion.md).

## Aplicación instalable (PWA)

`public/sw.js` guarda solo el código, los estilos, las fuentes, los iconos y `sin-conexion.html`. No intercepta `/api` ni guarda páginas, así que en el dispositivo no queda información financiera. Sin internet, Cifra lo dice en lugar de mostrar cifras viejas. Solo se activa en producción. (La demostración sí guarda sus datos ficticios en `localStorage`.)

## Reglas del dinero

- Los importes son pesos enteros, sin centavos.
- Si recibe un administrador, el dinero queda confirmado. Si recibe un cobrador, queda sin entregar hasta que lo entregue y un administrador lo confirme.
- Se guarda el rol que tenía el receptor al recibir el pago: cambiarlo después no altera el historial.
- «Gasto» es una salida de dinero. «Pago» y «abono» son cobros a personas.
- Los abonos de préstamos no cuentan como ingresos en Movimientos ni en Reportes.

## Nombres

- Términos del negocio en español: `prestamos`, `abonos`, `entregas`.
- Términos técnicos en inglés: `services`, `hooks`, `repositories`.
- Archivos y carpetas en `kebab-case`, sin tildes ni eñes.

## Mobile First

Los estilos base son para móvil. Las variantes `md:` y `lg:` de Tailwind los amplían para tabletas y computadores.

## Principios para el manejo de dinero

La base de datos los hace cumplir. Detalle en [base-de-datos.md](base-de-datos.md):

- Guardar los importes como pesos enteros (`bigint`), nunca en coma flotante.
- No borrar ni editar movimientos: anularlos, con motivo y autor.
- Registrar quién hizo cada movimiento y cuándo.
- Agrupar en una transacción las operaciones que cambian varios registros.
- Evitar duplicados por doble envío con una clave de idempotencia.
- Activar Row Level Security en todas las tablas expuestas por Supabase.

## Decisiones técnicas

| Decisión                       | Motivo                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------ |
| TypeScript 6 y no 7            | `eslint-config-next` 16.5 admite versiones anteriores a la 6.1                 |
| ESLint 9 y no 10               | `eslint-plugin-react`, que usa la configuración de Next.js, no declara soporte |
| Migraciones en `supabase/`     | Es la ubicación que usa la CLI de Supabase                                     |
| Sin ORM                        | Las operaciones son funciones de PostgreSQL y los tipos se generan del esquema |
| Sesión en cookies `httpOnly`   | El navegador no habla con Supabase: un script inyectado no puede leerla        |
| Reglas de dinero en PostgreSQL | Se cumplen también con envíos simultáneos o escrituras directas                |
| PGlite en las pruebas          | Ejecuta las migraciones reales sin Docker                                      |
