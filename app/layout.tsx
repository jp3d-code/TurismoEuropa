import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/manrope/index.css";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import "./layouts.css";
export const metadata = {
  title: "TurismoEuropa · Aprovecha tus horas libres en Europa",
  description:
    "Organiza visitas entre reuniones, clases y competencias. Itinerarios para estudiantes y profesionales de Latinoamérica que viajan a Europa.",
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
