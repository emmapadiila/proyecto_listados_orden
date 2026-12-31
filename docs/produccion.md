# Producción

Guía para publicar Cifra en Vercel y Supabase. **Nada de esto se ha ejecutado todavía.** Antes hay que completar la validación de [pendientes.md](pendientes.md).

## Orden

1. Supabase: proyecto, migraciones, autenticación y correo.
2. Vercel: proyecto, variables y primer despliegue.
3. Límites, avisos de error y vigilancia.
4. Copias de seguridad, con una restauración de ensayo.
5. Recorrido completo con cuentas de prueba. Después, datos reales.

## Demostración y producción

El modo se fija al compilar con `NEXT_PUBLIC_DATOS`, así que un mismo despliegue nunca mezcla los dos. Para conservar una demostración pública, crea **dos proyectos de Vercel** sobre el mismo repositorio:

| Proyecto     | `NEXT_PUBLIC_DATOS` | Resto de variables                 |
| ------------ | ------------------- | ---------------------------------- |
| Demostración | `simulados`         | Ninguna. No necesita Supabase      |
| Producción   | `servidor`          | Todas las obligatorias de la tabla |

Si se olvida la variable, la aplicación arranca en demostración y lo dice en pantalla.

## Variables de entorno

| Variable                   | Obligatoria en `servidor` | Secreta | Valor en producción                                           |
| -------------------------- | ------------------------- | ------- | ------------------------------------------------------------- |
| `NEXT_PUBLIC_DATOS`        | Sí                        | No      | `servidor`. Al cambiarla hay que volver a compilar            |
| `APP_URL`                  | Sí                        | No      | La dirección exacta, con `https://` y sin barra final         |
| `SUPABASE_URL`             | Sí                        | No      | `https://<referencia>.supabase.co`                            |
| `SUPABASE_PUBLISHABLE_KEY` | Sí                        | No      | La clave **publicable** de Settings → API Keys                |
| `ERRORES_WEBHOOK_URL`      | No                        | **Sí**  | Dirección de avisos de Slack, Discord o similar               |
| `LIMITE_SOLICITUDES`       | No                        | No      | Vacía. `no` quita el freno y solo es para pruebas automáticas |

- No añadas la clave secreta (`service_role`): Cifra no la usa y omite todas las políticas de seguridad.
- `APP_URL` debe coincidir con la dirección del navegador. Con otra, guardar responde `origen_no_permitido`.

## Supabase

1. Crea el proyecto en la región **South America (São Paulo)**, la misma que `vercel.json` (`gru1`). La base y las funciones deben estar juntas: cada pantalla hace varias consultas.
2. Revisa y aplica las migraciones:

   ```bash
   npx supabase login
   npx supabase link --project-ref <referencia-del-proyecto>
   npx supabase db push --remote --dry-run
   npx supabase db push --remote
   ```

   No uses `--include-seed`: los datos son ficticios. No uses `supabase config push`: `config.jsonc` tiene valores para el computador local.

3. En **Authentication**:
   - Confirmación de correo **activa**. Es imprescindible: quien confirma un correo invitado entra al negocio.
   - Contraseña de 8 caracteres como mínimo.
   - Duración del token (JWT expiry): 900 segundos en vez de 3.600. Es el tiempo que una cookie robada seguiría sirviendo después de cerrar la sesión. La renovación es automática.
   - Site URL: la de `APP_URL`. Dirección de retorno: `<APP_URL>/api/auth/confirmacion`.
4. Activa la extensión `pg_cron` en Database → Extensions y programa la purga diaria de claves contra duplicados. Conserva las de los últimos 30 días:

   ```sql
   select cron.schedule('limpiar-operaciones', '15 8 * * *', 'select privado.limpiar_operaciones()');
   ```

5. Pasa los asesores de seguridad y rendimiento del panel (Advisors) y revisa lo que indiquen.

El plan gratuito pausa los proyectos sin actividad y no incluye copias automáticas: no es adecuado para datos reales.

## Servicio de correo

Cifra solo envía correos de cuenta: confirmación y recuperación de contraseña. Los envía Supabase Auth. Su servidor de prueba tiene un límite muy bajo y no sirve para producción.

1. Contrata un proveedor SMTP (por ejemplo Resend, Brevo, Postmark o Amazon SES) y verifica un dominio propio con sus registros SPF, DKIM y DMARC.
2. En Authentication → Emails → SMTP Settings, escribe servidor, puerto, usuario, contraseña y remitente. La contraseña vive ahí, no en Vercel ni en el repositorio.
3. Traduce las plantillas «Confirm signup» y «Reset password». Conserva la variable del enlace.
4. Desactiva en el proveedor el seguimiento de clics: reescribe los enlaces y puede invalidarlos.
5. Ajusta el límite de correos por hora en Authentication → Rate Limits.
6. Prueba con Gmail y Outlook que ambos correos llegan a la bandeja de entrada.

## Vercel

`vercel.json` ya fija el framework y la región.

1. Importa el repositorio como proyecto nuevo, con Node.js 24. Si el repositorio incluye carpetas superiores, elige `proyecto_listados_orden` como directorio raíz.
2. Añade las variables en Settings → Environment Variables, solo en **Production**.
3. Para las vistas previas usa `NEXT_PUBLIC_DATOS=simulados`. Nunca les des acceso a la base de producción.
4. Conecta el dominio, actualiza `APP_URL` y la Site URL de Supabase, y vuelve a desplegar.
5. Comprueba `<APP_URL>/api/salud`: debe decir `"estado":"ok"` y `"modo":"servidor"`.

**Volver atrás:** Vercel permite reactivar el despliegue anterior al instante. La base no retrocede con él: publica primero las migraciones compatibles con el código que ya está en uso, y después el código nuevo.

## Límites de solicitudes

| Barrera               | Qué hace                                                                              |
| --------------------- | ------------------------------------------------------------------------------------- |
| Propia (`limite.ts`)  | Por IP y minuto: 20 a cuentas y 600 al resto. Ya activa                               |
| Cortafuegos de Vercel | Por configurar. Es la barrera real, porque cuenta entre todas las instancias          |
| Supabase Auth         | Por configurar. Sus límites por IP ven la dirección del servidor, no la de la persona |
| Base de datos         | Corta las consultas largas. La API limita las páginas a 200 filas y los datos a 1 MB  |

El límite propio cuenta en la memoria de cada instancia: frena a un cliente que insiste, no un ataque distribuido.

1. En Vercel → Firewall crea una regla de límite para `/api/auth/` (método POST), por IP: 20 solicitudes por minuto. Si el plan permite más reglas, otra para `/api/`: 600 por minuto. Empieza en modo registro y pásala a bloqueo tras revisar el tráfico real.
2. En Supabase → Authentication → Rate Limits sube los límites por IP de inicio de sesión y renovación. Todas las personas comparten la dirección del servidor: con los valores iniciales, un grupo grande que entra a la vez podría quedar bloqueado.
3. Si hay ataques, un captcha es el paso siguiente. Supabase lo admite, pero requiere cambiar las pantallas de acceso.

## Copias de seguridad

| Qué                 | Cómo                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------- |
| Automáticas         | Plan de pago de Supabase: una diaria. Comprueba en Database → Backups cuántos días guarda |
| A un momento exacto | Complemento de recuperación (PITR). Conviene si perder un día de cobros es inaceptable    |
| Fuera de Supabase   | Semanal, y antes de cada migración                                                        |

```bash
npx supabase db dump --linked -f copia-esquema.sql
npx supabase db dump --linked --data-only --use-copy -f copia-datos.sql
```

- La copia contiene nombres, correos y deudas: guárdala cifrada, fuera del repositorio y con acceso limitado.
- Las cuentas de acceso están en el esquema `auth`. Comprueba en el ensayo si la copia las incluye; si no, añade `--schema auth`.
- **Ensaya la restauración** en un proyecto vacío antes de cargar datos reales, y después cada tres meses. Compara `GET /api/resumen` en ambos.
- Exportar un listado a Excel no es una copia de seguridad.

## Monitoreo de errores

Cada fallo inesperado se anota en una línea JSON con `origen` (`api`, `base`, `pagina` o `navegador`), `ruta`, `codigo`, `mensaje`, `traza` y `version`. Antes se quitan correos, textos citados, identificadores y cifras. Los errores previstos, como una contraseña incorrecta, no se anotan.

1. **Consultar:** Vercel → Logs, buscando `"nivel":"error"`. El tiempo que se conservan depende del plan.
2. **Avisar:** con `ERRORES_WEBHOOK_URL`, cada error llega a un canal, con un máximo de 5 iguales por minuto e instancia.
3. **Vigilar:** configura un servicio externo (UptimeRobot, Better Stack o similar) que consulte `/api/salud` cada 5 minutos. Responde `503` si Supabase Auth no contesta. No comprueba la base de datos.
4. **Base de datos:** revisa cada semana Reports y Query Performance en Supabase.

Para usar Sentry u otro servicio, basta con cambiar `src/server/registro.ts`: todo pasa por ahí.

## Lista final

- [ ] [pendientes.md](pendientes.md) completo, en especial la seguridad.
- [ ] `npm run lint`, `npm run typecheck`, `npm run test`, `npm run test:supabase` y `npm run test:mutaciones` sin fallos.
- [ ] `/api/salud` responde `ok` en modo `servidor`.
- [ ] Una cuenta nueva recibe el correo, confirma, crea su negocio e invita a un cobrador.
- [ ] Con dos negocios de prueba, ninguno ve datos del otro.
- [ ] Un error provocado llega al canal de avisos.
- [ ] Restauración ensayada.
- [ ] Datos de prueba eliminados.
