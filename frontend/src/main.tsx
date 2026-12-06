import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as Sentry from "@sentry/react";
import "./index.css";
import App from "./App.tsx";
import { AuthProvider } from "./context/AuthContext.tsx";
import { ErrorFallback } from "./components/layout/ErrorFallback.tsx";
import { SmoothScroll } from "./components/layout/SmoothScroll.tsx";
import { ScrollbarAutoHide } from "./components/layout/ScrollbarAutoHide.tsx";
import { initSentry } from "./lib/sentry.ts";
import { registerServiceWorker } from "./lib/installPrompt.ts";
import "@fontsource-variable/geist/index.css";
import "@fontsource-variable/geist-mono/index.css";
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/anek-telugu/index.css";

initSentry();
registerServiceWorker();

const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Sentry.ErrorBoundary fallback={<ErrorFallback />}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SmoothScroll>
            <ScrollbarAutoHide />
            <App />
          </SmoothScroll>
        </AuthProvider>
      </QueryClientProvider>
    </Sentry.ErrorBoundary>
  </StrictMode>
);