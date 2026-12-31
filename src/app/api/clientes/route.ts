import { buscarClientes } from "@/modules/clientes/services/clientes";
import { filtroClientes } from "@/modules/clientes/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) =>
  buscarClientes(await exigirContexto(p), p.consulta(filtroClientes)),
);
