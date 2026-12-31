import { anularEntrega } from "@/modules/entregas/services/entregas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";
import { motivo } from "@/validations/comunes";

export const POST = ruta(async (p) => {
  const { motivo: texto } = await p.cuerpo(motivo);
  return anularEntrega(await exigirContexto(p), p.id(), texto);
});
