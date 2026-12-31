"use client";

import { useEffect } from "react";
import { alFallar } from "@/config/api";

/** Fallos que ocurren fuera de React, como en un temporizador o una promesa. */
export function VigilarErrores() {
  useEffect(() => {
    const deError = ({ error, message }: ErrorEvent) => alFallar(error ?? message);
    const dePromesa = ({ reason }: PromiseRejectionEvent) => alFallar(reason);
    window.addEventListener("error", deError);
    window.addEventListener("unhandledrejection", dePromesa);
    return () => {
      window.removeEventListener("error", deError);
      window.removeEventListener("unhandledrejection", dePromesa);
    };
  }, []);
  return null;
}
