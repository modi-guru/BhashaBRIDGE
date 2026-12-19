
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BhashaBridge | Your AI Marathi Companion",
  description:
    "Learn Marathi through real-life conversations powered by Gemini AI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
