"use client";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider, createTheme } from "@mui/material/styles";

const theme = createTheme({
  cssVariables: { colorSchemeSelector: "class" },
  colorSchemes: {
    dark: {
      palette: {
        primary: { main: "#adbaff" },
        secondary: { main: "#7cdec9" },
        background: { default: "#0e1425", paper: "#1c2640" },
      },
    },
    light: {
      palette: {
        primary: { main: "#4653d5" },
        secondary: { main: "#0f6b5c" },
        background: { default: "#ffffff" },
      },
    },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily:
      "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif",
  },
});

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AppRouterCacheProvider>
      <ThemeProvider
        theme={theme}
        modeStorageKey="pip.theme"
        disableTransitionOnChange
      >
        <CssBaseline />
        {children}
      </ThemeProvider>
    </AppRouterCacheProvider>
  );
}
