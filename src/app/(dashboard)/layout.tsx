import { AppShell } from "@/components/layouts/app-shell";
import { CifraProvider } from "@/hooks/use-cifra";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <CifraProvider>
      <AppShell>{children}</AppShell>
    </CifraProvider>
  );
}
