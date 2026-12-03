import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "@/components/app/toaster";
import { APP_NAME, APP_TAGLINE } from "@/constants/app";
import { RouteProvider } from "@/providers/route-provider";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: `${APP_NAME}: ${APP_TAGLINE} Skills, projects and peer mentorship for your campus.`,
};

/** Applies the remembered sidebar state before first paint (no layout jump). */
const SIDEBAR_SCRIPT = `try{var s=JSON.parse(localStorage.getItem("cb-ui")||"{}");if(s.state&&s.state.sidebarCollapsed)document.documentElement.dataset.sidebar="collapsed"}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static inline script, no user input */}
        <script dangerouslySetInnerHTML={{ __html: SIDEBAR_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-primary text-primary antialiased">
        <RouteProvider>{children}</RouteProvider>
        <Toaster />
      </body>
    </html>
  );
}
