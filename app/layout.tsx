import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FitFinder",
  description: "Find exercises and build workouts quickly by muscle group and equipment.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-16">
          {children}
        </main>
        <footer className="border-t border-border py-6 text-center text-sm text-muted">
          Exercise data from{" "}
          <a
            href="https://wger.de"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-brand-600 underline-offset-4 hover:underline dark:text-brand-400"
          >
            wger
          </a>
        </footer>
      </body>
    </html>
  );
}
