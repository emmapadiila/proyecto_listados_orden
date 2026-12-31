# Pendientes

## Validación con Supabase local

Hecha el 24 de diciembre de 2026 con PostgreSQL 17, Auth, API REST y buzón de prueba, desde una base vacía y con las 12 migraciones.

| Qué                                                                              | Resultado                                                                                                               |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Migraciones, tipos generados y analizador de la base                             | Sin errores en el código de Cifra                                                                                       |
| Pruebas de base de datos y de la API (`npm run test:supabase`)                   | Todas pasan                                                                                                             |
| Vulnerabilidades introducidas a propósito en la base (`npm run test:mutaciones`) | 27 de 27 detectadas                                                                                                     |
| Vulnerabilidades introducidas a propósito en la API, en una copia aislada        | 10 de 11 detectadas. La otra, no verificar la firma de la cookie, no abre nada: la API de Supabase la verifica otra vez |
| Recorrido en el navegador con cuentas y correos reales de prueba                 | 26 pasos: registro, roles, cobros, entregas, correcciones, importación, exportación y recuperación de contraseña        |
| Operaciones simultáneas con cortes de conexión                                   | Miles de operaciones, sin duplicados ni descuadres                                                                      |
| Volumen de 12.500 registros                                                      | Ver [base-de-datos.md](base-de-datos.md#medidas)                                                                        |

### Errores corregidos

- Un envío de más de 1 MB, o rechazado antes de leerlo, dejaba colgada 6 segundos la siguiente solicitud de la misma conexión y la cortaba.
- La prueba de saldos leía todos los negocios y fallaba según el orden. La de concurrencia archivaba en todas las vueltas y a veces casi no probaba nada.
- Faltaban pruebas del límite de entregas al escribir directo en las tablas, de los enlaces de correo que llevan a otra web, de las páginas protegidas y de las sesiones manipuladas o vencidas.

### Límites conocidos

- **Cerrar sesión no invalida al instante una copia robada de la cookie.** Deja de renovarse, pero sirve hasta que vence su token: 1 hora por defecto. La cookie no es legible por scripts. En producción conviene bajar la duración: ver [produccion.md](produccion.md#supabase). Desactivar a un responsable sí le quita el acceso al instante.
- Si una entrega se corta y el reintento llega antes que el envío original, la persona puede ver un rechazo aunque la entrega se guarde después. Ocurrió unas 6 veces en miles de operaciones forzadas. No duplica, y repetir devuelve la misma entrega.

## Mejoras en curso

### «Pagar todo» y los cambios de saldo simultáneos

El botón muestra «Cobrar $50.000», pero se envía `monto: null`, que significa «todo el saldo». Si otra persona registra un abono de $20.000 justo antes, PostgreSQL cobra los $30.000 que quedan. Las cuentas son correctas y no se cobra de más, pero quien pulsó el botón autorizó otra cifra.

Se resolverá con la actualización optimista:

- [ ] Enviar también el monto que la persona vio.
- [ ] Si ya no coincide con el saldo, PostgreSQL rechaza el cobro dentro de la misma transacción.
- [ ] La pantalla deshace el cambio, muestra el saldo nuevo y pide confirmar de nuevo.
- [ ] Probarlo con dos cobros simultáneos contra Supabase local.

### Comprobaciones que esperan a Docker

- [ ] `npm run test:supabase` y `npm run test:mutaciones` con los cambios de diciembre de 2026: relectura de saldos, validación compartida y esquemas de respuesta.
- [ ] Abonos seguidos y simultáneos, comparando la pantalla, la API y PostgreSQL.

### `ERR_FAILED` en la consola sin conexión

Es el aviso del navegador cuando el service worker no puede entregar un archivo. Se reproduce si la red se corta justo después de abrir, antes de que termine de guardarse un archivo que se descarga por adelantado. No aparece si el archivo ya está guardado. No afecta los datos: el código controla ese fallo y, al volver la red, la ventana abre con normalidad.

## Antes de publicar

La guía es [produccion.md](produccion.md). Está preparada, pero ningún paso se ha ejecutado. Hasta completar esta lista no se deben cargar datos reales.

- [ ] Crear los proyectos de Supabase y Vercel, y sus variables. Empezar por un entorno de preproducción con datos ficticios.
- [ ] En ese entorno: `db push`, cookies seguras con HTTPS, direcciones de retorno, y repetir los recorridos y la medición. Una instancia pequeña de Supabase tiene mucha menos capacidad que el equipo donde se midió.
- [ ] Contratar y configurar el servicio de correo (SMTP) con un dominio propio.
- [ ] Activar las reglas del cortafuegos y ajustar los límites de Supabase Auth.
- [ ] Activar las copias de seguridad y ensayar una restauración.
- [ ] Programar la purga de `privado.operaciones`.
- [ ] Elegir dónde llegan los avisos de error y vigilar `/api/salud`.
- [ ] Probar la instalación en un iPhone y un Android reales, también compartir por WhatsApp y descargar PDF y Excel desde la aplicación instalada.
- [ ] Revisión de seguridad por alguien ajeno al desarrollo.
