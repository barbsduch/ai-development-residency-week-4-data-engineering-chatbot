import InitColorSchemeScript from "@mui/material/InitColorSchemeScript";
import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  title: "Pip · Your career coach",
  icons: { icon: "/icon.svg" },
  description:
    "Ask about careers. Answers come only from the U.S. Department of Labor's O*NET database.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <InitColorSchemeScript attribute="class" modeStorageKey="pip.theme" />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
