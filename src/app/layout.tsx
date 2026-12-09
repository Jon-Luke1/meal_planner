import type { Metadata, Viewport } from "next";
import { Geist, Fraunces } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Get Groceries Get Cooking",
  description: "Plan meals, save recipes and build your grocery list.",
  icons: { apple: "/icons/apple-touch-icon.png" },
  // "title" is the name iPhone suggests when the app is added to the Home Screen.
  appleWebApp: { capable: true, title: "Groceries", statusBarStyle: "default" },
  applicationName: "Groceries",
};

export const viewport: Viewport = {
  themeColor: "#f3eee7",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
