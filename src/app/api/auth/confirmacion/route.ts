import { NextResponse } from "next/server";
import { confirmarEnlace } from "@/modules/sesion/services/sesion";
import { confirmacion } from "@/modules/sesion/validations/esquemas";
import { ruta } from "@/server/http/ruta";

/** Destino de los enlaces de los correos. */
export const GET = ruta(async (p) =>
  NextResponse.redirect(await confirmarEnlace(p.consulta(confirmacion)), 303),
);
