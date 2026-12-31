import { describe, expect, it } from "vitest";
import {
  conFiltros,
  conPagina,
  idConocido,
  leerFiltros,
  leerPagina,
  MAXIMO_PAGINA,
  opcion,
  texto,
} from "@/utils/filtros-url";

const CAMPOS = {
  buscar: texto,
  tipo: opcion("todos", { todos: "todos", completo: "completos", abono: "abonos" }),
};
const url = (consulta: string) => new URLSearchParams(consulta);

describe("filtros en la dirección", () => {
  it("lee los que hay y completa los demás", () => {
    expect(leerFiltros(CAMPOS, url("buscar=Kevin&tipo=abonos"))).toEqual({
      buscar: "Kevin",
      tipo: "abono",
    });
    expect(leerFiltros(CAMPOS, url(""))).toEqual({ buscar: "", tipo: "todos" });
  });

  it.each(["tipo=otro", "tipo=", "tipo=abono", "tipo=__proto__", "tipo=toString"])(
    "ignora una opción que no existe: %s",
    (consulta) => expect(leerFiltros(CAMPOS, url(consulta)).tipo).toBe("todos"),
  );

  it("limpia el texto con las reglas de la API", () => {
    expect(leerFiltros(CAMPOS, url("buscar=%20Ana%00%20")).buscar).toBe("Ana");
    expect(leerFiltros(CAMPOS, url(`buscar=${"a".repeat(500)}`)).buscar).toHaveLength(80);
  });

  it("cambiar uno conserva los demás, vuelve a la primera página y omite lo que no filtra", () => {
    const antes = url("buscar=Kevin&tipo=abonos&page=3");
    expect(conFiltros(CAMPOS, antes, { tipo: "completo" })).toBe("buscar=Kevin&tipo=completos");
    expect(conFiltros(CAMPOS, antes, { tipo: "todos", buscar: "" })).toBe("");
  });

  it("lo que se escribe se vuelve a leer igual", () => {
    const filtros = { buscar: "Ñandú & Cía = 50% #1", tipo: "abono" } as const;
    expect(leerFiltros(CAMPOS, url(conFiltros(CAMPOS, url(""), filtros)))).toEqual(filtros);
  });
});

describe("página en la dirección", () => {
  it.each([
    ["", 1],
    ["page=2", 2],
    ["page=0", 1],
    ["page=-4", 1],
    ["page=1.5", 1],
    ["page=2e3", 1],
    ["page=abc", 1],
    ["page=999999", MAXIMO_PAGINA],
  ])("%s → %i", (consulta, pagina) => expect(leerPagina(url(consulta))).toBe(pagina));

  it("la primera no se escribe, y las demás conservan los filtros", () => {
    expect(conPagina(url("tipo=abonos&page=4"), 1)).toBe("tipo=abonos");
    expect(conPagina(url("tipo=abonos"), 2)).toBe("tipo=abonos&page=2");
  });
});

it("un id que no es del negocio no filtra", () => {
  expect(idConocido([{ id: "a" }], "a")).toBe("a");
  expect(idConocido([{ id: "a" }], "b")).toBe("");
});
