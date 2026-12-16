import type { Metadata } from "next";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/manrope/index.css";
import "leaflet/dist/leaflet.css";
import "react-day-picker/style.css";
import "./globals.css";
import { Measure } from "@/components/Measure";
import { Toaster } from "react-hot-toast";
export const metadata: Metadata = {
  metadataBase: new URL("https://www.homeawaygear.com"),
  title: "HomeAwayGear | Rent travel gear from local hosts",
  description:
    "Find baby gear, beach chairs, surfboards, bikes and more at your destination. Talk directly to local hosts and arrange pickup or delivery.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased">
        <Toaster containerStyle={{ bottom: 85 }} position="bottom-center" />
        {children}
        <Measure />
      </body>
    </html>
  );
}
