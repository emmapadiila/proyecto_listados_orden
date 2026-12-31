import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center gap-3 px-4 text-center">
      <h1 className="font-display text-4xl font-semibold tracking-tight text-plum-deep">
        Página no encontrada
      </h1>
      <p className="text-subtle">El enlace no es correcto o la página ya no existe.</p>
      <Link
        href="/listados"
        className="mt-2 flex min-h-11 items-center rounded-[14px] bg-linear-to-br from-berry to-plum px-5 text-sm font-extrabold text-white"
      >
        Ir a mis listados
      </Link>
    </main>
  );
}
