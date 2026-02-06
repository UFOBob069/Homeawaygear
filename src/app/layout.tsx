import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "react-hot-toast";

export const metadata: Metadata = {
  title: "HomeAwayGear — Rent Outdoor Gear at Your Destination",
  description:
    "Find one local provider who covers all the outdoor gear you need for your trip. Camping, beach, skiing, and more.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <Toaster position="top-right" />
        {children}
      </body>
    </html>
  );
}
