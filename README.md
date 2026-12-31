# Cifra

Aplicación web para gestionar listados, ventas, pagos, abonos, préstamos y entregas de dinero. Mobile First, también para tabletas y computadores.

> **Estado:** pantallas, API, cuentas y base de datos están desarrolladas. Por defecto la aplicación arranca en **modo de demostración**, con datos ficticios en el navegador y sin cuentas reales. El modo con Supabase está validado en local, pero no en la nube: no cargues datos reales. Ver [docs/pendientes.md](docs/pendientes.md).

## Tecnologías

Next.js (App Router), React, TypeScript, Tailwind CSS, Vitest y PostgreSQL con Supabase.

## Puesta en marcha

Requiere Node.js 22 o superior (recomendado: 24).

```bash
npm install
cp .env.example .env.local
npm run dev
```

Abre <http://localhost:3000>. En modo de demostración no hace falta completar nada más.

### Con Supabase

1. Arranca Supabase local ([guía](docs/base-de-datos.md#configurar-supabase)).
2. En `.env.local`, pon `NEXT_PUBLIC_DATOS=servidor` y completa `APP_URL`, `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY`.
3. Reinicia `npm run dev`, o vuelve a compilar: el modo se fija al compilar.

## Pantallas

| Ruta             | Contenido                                                   |
| ---------------- | ----------------------------------------------------------- |
| `/listados`      | Todos los listados. Es la página de inicio                  |
| `/listados/[id]` | Personas, pagos, filtros, importación, compartir y exportar |
| `/prestamos`     | Listados de préstamos                                       |
| `/panel`         | Resumen general                                             |
| `/movimientos`   | Cobros, ingresos y gastos                                   |
| `/reportes`      | Flujo de efectivo y balance de 7 o 30 días                  |
| `/clientes`      | Personas y su saldo en todos los listados                   |
| `/pagos`         | Historial de pagos y abonos                                 |
| `/entregas`      | Quién tiene el dinero y qué falta por confirmar             |
| `/perfil`        | Responsables, negocio y cierre de sesión                    |
| `/configuracion` | Preferencias, métodos de pago y categorías                  |
| `/auditoria`     | Quién cambió qué y cuándo. Solo administradores             |
| `/ingresar`      | Inicio de sesión                                            |
| `/registro`      | Crear una cuenta                                            |
| `/recuperar`     | Pedir el enlace para cambiar la contraseña                  |
| `/nueva-clave`   | Elegir la contraseña nueva                                  |
| `/crear-negocio` | Primer negocio de una cuenta                                |

## Comandos

| Comando                   | Uso                                                                      |
| ------------------------- | ------------------------------------------------------------------------ |
| `npm run dev`             | Servidor de desarrollo                                                   |
| `npm run build`           | Compilación de producción                                                |
| `npm run start`           | Servir la compilación                                                    |
| `npm run lint`            | Revisar el código con ESLint                                             |
| `npm run typecheck`       | Comprobar los tipos                                                      |
| `npm run test`            | Ejecutar las pruebas                                                     |
| `npm run test:e2e`        | Recorrer la aplicación en un navegador, con datos ficticios y sin Docker |
| `npm run test:supabase`   | Probar la API y la base con Supabase local. Compila en modo servidor     |
| `npm run test:mutaciones` | Romper reglas a propósito y ver que se detectan                          |
| `npm run format`          | Dar formato al código                                                    |
| `npm run db:start`        | Arrancar Supabase en local (requiere Docker)                             |
| `npm run db:stop`         | Detener Supabase local                                                   |
| `npm run db:reset`        | Recrear la base local con los datos de ejemplo                           |
| `npm run db:types`        | Generar los tipos desde la base local                                    |

## Estructura

```text
src/
  app/          Páginas, layouts y endpoints (api/)
  components/   Componentes compartidos, layouts y navegación
  modules/      Módulos de negocio: listados, clientes, pagos, entregas, movimientos, responsables…
  server/       Autenticación, permisos, base de datos y utilidades HTTP
  cliente/      Adaptador del navegador que llama a la API
  mocks/        Datos de ejemplo y backend simulado
  proxy.ts      Protección de páginas y renovación de la sesión
  hooks/        Estado compartido y hooks
  types/        Tipos compartidos
  validations/  Validaciones compartidas
  utils/        Funciones puras compartidas
  config/       Configuración de la aplicación
supabase/       Migraciones y datos iniciales
public/         Recursos estáticos
tests/          Pruebas unitarias, de integración y de extremo a extremo
docs/           Documentación
```

Lee [docs/arquitectura.md](docs/arquitectura.md) antes de programar: explica las capas, las reglas de dependencias y las convenciones. El modelo de datos, las políticas y la configuración de Supabase están en [docs/base-de-datos.md](docs/base-de-datos.md), y los endpoints en [docs/api.md](docs/api.md). Para publicar, sigue [docs/produccion.md](docs/produccion.md).

## Seguridad

- No subas archivos `.env`; solo se versiona `.env.example`.
- Cifra no usa la clave secreta de Supabase (`service_role`). No la añadas.
- No pongas secretos en variables `NEXT_PUBLIC_`: llegan al navegador.
