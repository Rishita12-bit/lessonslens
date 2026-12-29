import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { IconGraduation } from "@/components/AppIcons";
import { APP_CONFIG } from "@/lib/appConfig";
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
  title: `${APP_CONFIG.name} — Your Personal AI Language Teacher`,
  description: APP_CONFIG.description,
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: APP_CONFIG.name,
  },
};

export const viewport: Viewport = {
  themeColor: "#4f46e5",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-[#fbfaff] text-slate-900">
        <div className="flex-1">{children}</div>
        <footer className="border-t border-slate-200/80 bg-white">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 md:grid-cols-[1.2fr_0.8fr]">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-500 text-white">
                  <IconGraduation className="h-4 w-4" />
                </span>
                <span className="text-base font-extrabold tracking-tight text-slate-900">
                  {APP_CONFIG.name}
                </span>
              </div>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                Your personal AI language teacher for CBSE Classes 6–8 French
                and German. {APP_CONFIG.tagline}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Private study companion for your own legally owned textbooks.
              </p>
            </div>
            <div className="flex flex-col gap-2 text-sm md:items-end">
              <div className="flex flex-wrap gap-x-5 gap-y-2 font-semibold text-slate-600 md:justify-end">
                <Link href="/" className="hover:text-indigo-700">
                  Home
                </Link>
                <Link href="/progress" className="hover:text-indigo-700">
                  Dashboard
                </Link>
                {APP_CONFIG.paymentsEnabled && (
                  <Link href="/pricing" className="hover:text-indigo-700">
                    Exam Passes
                  </Link>
                )}
                <Link href="/legal" className="hover:text-indigo-700">
                  Privacy &amp; Copyright
                </Link>
              </div>
              <p className="text-xs text-slate-500">
                Support: {APP_CONFIG.supportEmail}
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
