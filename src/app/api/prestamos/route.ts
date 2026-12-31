import { listarPrestamos } from "@/modules/prestamos/services/prestamos";
import { filtroPrestamos } from "@/modules/prestamos/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) =>
  listarPrestamos(await exigirContexto(p), p.consulta(filtroPrestamos)),
);
