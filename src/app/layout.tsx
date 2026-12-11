import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { Nav } from "@/components/Nav";
import { OnboardingGate } from "@/components/OnboardingGate";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Jobhunt",
  description: "Håll koll på dina jobbansökningar",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="sv" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full font-sans">
        <StoreProvider>
          <Suspense>
            <Nav />
            <OnboardingGate />
          </Suspense>
          <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
        </StoreProvider>
      </body>
    </html>
  );
}
