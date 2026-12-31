import type { Metadata, Viewport } from "next";
import { Fraunces, Manrope } from "next/font/google";
import { RegistrarSw } from "@/components/layouts/registrar-sw";
import { VigilarErrores } from "@/components/layouts/vigilar-errores";
import { appConfig } from "@/config/app";
import "./globals.css";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope" });
const fraunces = Fraunces({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  variable: "--font-fraunces",
});

export const metadata: Metadata = {
  title: {
    default: `${appConfig.name} · ${appConfig.tagline}`,
    template: `%s · ${appConfig.name}`,
  },
  description: appConfig.description,
  robots: { index: false, follow: false },
  icons: { icon: "/icons/cifra.svg", apple: "/icons/cifra-180.png" },
  appleWebApp: { capable: true, title: appConfig.name },
};

export const viewport: Viewport = { themeColor: appConfig.themeColor, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={appConfig.lang} className={`${manrope.variable} ${fraunces.variable}`}>
      <body className="bg-canvas font-sans text-ink">
        {children}
        <RegistrarSw />
        <VigilarErrores />
      </body>
    </html>
  );
}
