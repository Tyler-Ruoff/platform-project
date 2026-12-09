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
        {/* Each page sets its own width and its own <main>, so pages can have full-width sections. */}
        {children}
        <footer className="border-t border-border py-6 text-center text-sm text-muted">
          Exercise data from{" "}
          <a
            href="https://wger.de"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-accent underline-offset-4 hover:underline"
          >
            wger
          </a>
        </footer>
      </body>
    </html>
  );
}
