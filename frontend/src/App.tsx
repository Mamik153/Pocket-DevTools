import { useEffect } from "react";
import { bind } from "cuelume";
import { RouterProvider } from "@tanstack/react-router";
import { router } from "@/router";
import { ThemeProvider } from "@/hooks/useTheme";
import { AppErrorBoundary } from "@/routes/ErrorPage";

export default function App() {
  useEffect(() => bind(), []);

  return (
    <AppErrorBoundary>
      <ThemeProvider>
        <RouterProvider router={router} />
      </ThemeProvider>
    </AppErrorBoundary>
  );
}
