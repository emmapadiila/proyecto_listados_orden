"use client";

import { FormError, Formulario } from "@/components/ui/formulario";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { z } from "zod";
import { Notice } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/fields";
import { ES_DEMO, sesion } from "@/config/api";
import { useEnvio } from "@/hooks/use-envio";
import { mensajeDe } from "@/utils/errores";
import { nuevoEspacio } from "@/modules/espacios/validations/esquemas";
import { CLAVE_MINIMA, LARGO } from "@/validations/comunes";
import { revisar } from "@/validations/revisar";
import { cambioClave, ingreso, recuperacion, registro } from "../validations/esquemas";
import { rutaSegura } from "../validations/ruta-segura";

class ErrorDeCampo extends Error {
  constructor(
    readonly mensaje: string,
    readonly campos: Record<string, string>,
  ) {
    super(mensaje);
  }
}

function exigirIguales(clave: string, repetida: string) {
  const mensaje = "Las contraseñas no coinciden.";
  if (clave !== repetida) throw new ErrorDeCampo(mensaje, { repetida: mensaje });
}

/** Revisa con el mismo esquema que la API. El error lo muestra `useCuenta`. */
function exigir<T>(esquema: z.ZodType<T>, datos: unknown): T {
  const revision = revisar(esquema, datos);
  if (!revision.ok) throw new ErrorDeCampo(revision.mensaje, revision.campos);
  return revision.datos;
}

const entrar = (ruta: string) => window.location.replace(ruta);

/** Envía el formulario y muestra el error, o el mensaje si la operación devuelve uno. */
function useCuenta(operacion: () => Promise<string | void>) {
  const { error, pendiente, enviar } = useEnvio();
  const [mensaje, setMensaje] = useState<string>();
  return {
    error,
    pendiente,
    mensaje,
    onSubmit(evento: React.FormEvent) {
      evento.preventDefault();
      void enviar(async () => {
        try {
          setMensaje((await operacion()) ?? undefined);
        } catch (fallo) {
          return fallo instanceof ErrorDeCampo ? fallo : mensajeDe(fallo);
        }
      });
    },
  };
}

function Tarjeta({
  titulo,
  descripcion,
  demo,
  children,
}: {
  titulo: string;
  descripcion: string;
  /** Qué no es real en la demostración. */
  demo: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-4 rounded-[26px] border border-line bg-paper p-5 shadow-card sm:p-7">
      <div>
        <h1 className="font-display text-[34px] leading-tight font-semibold tracking-[-0.045em] text-plum-deep">
          {titulo}
        </h1>
        <p className="mt-1 text-sm text-subtle sm:text-base">{descripcion}</p>
      </div>
      {ES_DEMO && <Notice tone="warn">Modo de demostración. {demo}</Notice>}
      {children}
    </section>
  );
}

function Enlace({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="flex min-h-11 items-center text-sm font-extrabold text-berry">
      {children}
    </Link>
  );
}

function CampoCorreo({ value, onValue }: { value: string; onValue: (texto: string) => void }) {
  return (
    <Field label="Correo">
      <Input
        name="correo"
        type="email"
        required
        maxLength={LARGO.correo}
        autoComplete="email"
        value={value}
        onChange={(evento) => onValue(evento.target.value)}
        placeholder="nombre@correo.com"
      />
    </Field>
  );
}

function CampoClave({
  value,
  onValue,
  nueva = false,
  label = "Contraseña",
  name = "clave",
}: {
  value: string;
  onValue: (texto: string) => void;
  nueva?: boolean;
  label?: string;
  name?: string;
}) {
  return (
    <Field label={label}>
      <Input
        name={name}
        type="password"
        required
        minLength={nueva ? CLAVE_MINIMA : undefined}
        maxLength={nueva ? LARGO.clave : 200}
        autoComplete={nueva ? "new-password" : "current-password"}
        value={value}
        onChange={(evento) => onValue(evento.target.value)}
        placeholder={nueva ? "Al menos 8 caracteres" : undefined}
      />
    </Field>
  );
}

export function FormIngreso({
  volver,
  enlaceFallido,
}: {
  volver?: string;
  enlaceFallido: boolean;
}) {
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const { error, pendiente, onSubmit } = useCuenta(async () => {
    await sesion.iniciar(exigir(ingreso, { correo, clave }));
    entrar(rutaSegura(volver));
  });
  return (
    <Tarjeta
      titulo="Iniciar sesión"
      descripcion="Entra para ver tus listados y cobros."
      demo="Escribe cualquier correo y contraseña inventados: no se comprueban ni se guardan."
    >
      {enlaceFallido && (
        <Notice tone="danger" role="alert">
          El enlace no es válido o ya se usó. Si ya confirmaste tu correo, inicia sesión; si no,
          pide un enlace nuevo.
        </Notice>
      )}
      <Formulario error={error} onSubmit={onSubmit} className="grid gap-3">
        <CampoCorreo value={correo} onValue={setCorreo} />
        <CampoClave value={clave} onValue={setClave} />
        <FormError error={error} />
        <SubmitButton pending={pendiente} pendingLabel="Entrando…" icon="arrow">
          Entrar
        </SubmitButton>
      </Formulario>
      <div className="flex flex-wrap justify-between gap-x-4 border-t border-line pt-2">
        <Enlace href="/recuperar">Olvidé mi contraseña</Enlace>
        <Enlace href="/registro">Crear una cuenta</Enlace>
      </div>
    </Tarjeta>
  );
}

export function FormRegistro() {
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [repetida, setRepetida] = useState("");
  const { error, pendiente, mensaje, onSubmit } = useCuenta(async () => {
    const cuenta = exigir(registro, { correo, clave });
    exigirIguales(clave, repetida);
    return sesion.registrar(cuenta);
  });
  return (
    <Tarjeta
      titulo="Crear una cuenta"
      descripcion="Con ella crearás tu negocio o entrarás al que te invitó."
      demo="No se crea ninguna cuenta ni se envía un correo. No uses una contraseña real."
    >
      {mensaje ? (
        <Notice tone="ok" role="status">
          {mensaje}
        </Notice>
      ) : (
        <Formulario error={error} onSubmit={onSubmit} className="grid gap-3">
          <CampoCorreo value={correo} onValue={setCorreo} />
          <CampoClave value={clave} onValue={setClave} nueva />
          <CampoClave
            value={repetida}
            onValue={setRepetida}
            nueva
            label="Repite la contraseña"
            name="repetida"
          />
          <FormError error={error} />
          <SubmitButton pending={pendiente} pendingLabel="Creando…">
            Crear cuenta
          </SubmitButton>
        </Formulario>
      )}
      <div className="border-t border-line pt-2">
        <Enlace href="/ingresar">Ya tengo una cuenta</Enlace>
      </div>
    </Tarjeta>
  );
}

export function FormRecuperar() {
  const [correo, setCorreo] = useState("");
  const { error, pendiente, mensaje, onSubmit } = useCuenta(async () =>
    sesion.recuperar(exigir(recuperacion, { correo }).correo),
  );
  return (
    <Tarjeta
      titulo="Recuperar contraseña"
      descripcion="Te enviaremos un enlace para elegir una nueva. Ábrelo en este mismo navegador."
      demo="No se envía ningún correo."
    >
      {mensaje ? (
        <Notice tone="ok" role="status">
          {mensaje}
        </Notice>
      ) : (
        <Formulario error={error} onSubmit={onSubmit} className="grid gap-3">
          <CampoCorreo value={correo} onValue={setCorreo} />
          <FormError error={error} />
          <SubmitButton pending={pendiente} pendingLabel="Enviando…">
            Enviar enlace
          </SubmitButton>
        </Formulario>
      )}
      <div className="border-t border-line pt-2">
        <Enlace href="/ingresar">Volver a iniciar sesión</Enlace>
      </div>
    </Tarjeta>
  );
}

export function FormNuevaClave() {
  const [clave, setClave] = useState("");
  const [repetida, setRepetida] = useState("");
  const { error, pendiente, onSubmit } = useCuenta(async () => {
    const nueva = exigir(cambioClave, { clave });
    exigirIguales(clave, repetida);
    await sesion.cambiarClave(nueva.clave);
    entrar("/listados");
  });
  return (
    <Tarjeta
      titulo="Nueva contraseña"
      descripcion="Elige la contraseña con la que entrarás desde ahora."
      demo="No se cambia ninguna contraseña."
    >
      <Formulario error={error} onSubmit={onSubmit} className="grid gap-3">
        <CampoClave value={clave} onValue={setClave} nueva label="Contraseña nueva" />
        <CampoClave
          value={repetida}
          onValue={setRepetida}
          nueva
          label="Repite la contraseña"
          name="repetida"
        />
        <FormError error={error} />
        <SubmitButton pending={pendiente}>Guardar contraseña</SubmitButton>
      </Formulario>
    </Tarjeta>
  );
}

export function FormNegocio() {
  const [nombre, setNombre] = useState("");
  const [responsable, setResponsable] = useState("");
  const { error, pendiente, onSubmit } = useCuenta(async () => {
    await sesion.crearNegocio(exigir(nuevoEspacio, { nombre, responsable }));
    entrar("/listados");
  });
  const salida = useCuenta(async () => {
    await sesion.cerrar();
    entrar("/ingresar");
  });
  return (
    <Tarjeta
      titulo="Crea tu negocio"
      descripcion="Aquí vivirán tus listados y tu equipo. Tú serás su administrador."
      demo="Al continuar se reemplazan los datos de ejemplo de este navegador. Puedes restaurarlos en «Más»."
    >
      <Formulario error={error} onSubmit={onSubmit} className="grid gap-3">
        <Field label="Nombre del negocio">
          <Input
            name="nombre"
            required
            maxLength={LARGO.negocio}
            value={nombre}
            onChange={(evento) => setNombre(evento.target.value)}
            placeholder="Ej. Pollos La 45"
          />
        </Field>
        <Field label="Tu nombre">
          <Input
            name="responsable"
            required
            maxLength={LARGO.responsable}
            autoComplete="name"
            value={responsable}
            onChange={(evento) => setResponsable(evento.target.value)}
            placeholder="Ej. Laura Gómez"
          />
        </Field>
        <FormError error={error} />
        <SubmitButton pending={pendiente} pendingLabel="Creando…">
          Crear negocio
        </SubmitButton>
      </Formulario>
      <Formulario
        error={salida.error}
        onSubmit={salida.onSubmit}
        className="border-t border-line pt-2"
      >
        <p className="text-sm text-subtle">
          ¿Te invitaron a uno? Pide a su administrador que añada tu correo y vuelve a entrar.
        </p>
        <FormError error={salida.error} />
        <button type="submit" className="min-h-11 text-sm font-extrabold text-berry">
          Cerrar sesión
        </button>
      </Formulario>
    </Tarjeta>
  );
}
