import { Brand } from "@/components/navigation/brand";
import { NotebookArt } from "@/components/shared/notebook-art";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-linear-to-br from-vanilla via-[#ffeadc] to-petal px-4 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:grid sm:place-content-center">
      <div className="mx-auto grid w-full max-w-md animate-screen gap-4 lg:max-w-4xl lg:grid-cols-[1fr_440px] lg:items-center lg:gap-14">
        <div className="flex items-center justify-between lg:grid lg:justify-items-start lg:gap-8">
          <Brand />
          <div className="w-24 lg:w-[290px]">
            <NotebookArt />
          </div>
        </div>
        {children}
      </div>
    </main>
  );
}
