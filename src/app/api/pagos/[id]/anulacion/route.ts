import { anularPago } from "@/modules/pagos/services/pagos";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";
import { motivo } from "@/validations/comunes";

export const POST = ruta(async (p) => {
  const { motivo: texto } = await p.cuerpo(motivo);
  return anularPago(await exigirContexto(p), p.id(), texto);
});
