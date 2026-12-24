import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/manrope/index.css";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import "./layouts.css";
export const metadata = {
  title: "TurismoEuropa · Guía de viajes para estudiantes",
  description:
    "Descubre ciudades y crea planes con el tiempo y el dinero que tienes.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
