import type { NombreIcono } from "@/components/ui/icon";

export interface Destino {
  href: string;
  label: string;
  icon: NombreIcono;
  /** Pantallas que también marcan este destino como activo. */
  incluye?: string[];
}

export const DESTINOS: Destino[] = [
  { href: "/listados", label: "Listados", icon: "folder", incluye: ["/prestamos"] },
  { href: "/panel", label: "Panel", icon: "home" },
  { href: "/movimientos", label: "Movimientos", icon: "moves" },
  { href: "/reportes", label: "Reportes", icon: "chart" },
  {
    href: "/perfil",
    label: "Más",
    icon: "more",
    incluye: ["/clientes", "/pagos", "/entregas", "/configuracion", "/auditoria"],
  },
];

const TITULOS: Record<string, string> = {
  "/prestamos": "Préstamos",
  "/clientes": "Personas",
  "/pagos": "Historial de pagos",
  "/entregas": "Entregas de dinero",
  "/configuracion": "Configuración",
  "/auditoria": "Auditoría",
};

const empiezaCon = (ruta: string, base: string) => ruta === base || ruta.startsWith(`${base}/`);

export const estaActivo = ({ href, incluye = [] }: Destino, ruta: string) =>
  [href, ...incluye].some((base) => empiezaCon(ruta, base));

export const tituloRuta = (ruta: string) =>
  TITULOS[ruta] ?? DESTINOS.find((destino) => estaActivo(destino, ruta))?.label ?? "";

export const rutaListado = (id: string) => `/listados/${encodeURIComponent(id)}`;

/** Id del listado abierto, si la ruta es el detalle de un listado. */
export function listadoDeRuta(ruta: string): string | undefined {
  const id = /^\/listados\/([^/]+)$/.exec(ruta)?.[1];
  return id && decodeURIComponent(id);
}
