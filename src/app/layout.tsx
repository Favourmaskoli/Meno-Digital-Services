import type { Metadata } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: "Meno Digital Services",
  description: "Digital services and digital marketing training.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-mist font-sans text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
