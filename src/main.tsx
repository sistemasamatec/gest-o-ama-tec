import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import "./index.css";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { AuthProvider } from "./contexts/AuthContext";
import { Toaster } from "sonner";

if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  if (import.meta.env.PROD) {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        window.dispatchEvent(
          new CustomEvent("amatec-pwa-update-available", { detail: { updateSW } })
        );
      },
      onOfflineReady() {
        window.dispatchEvent(new CustomEvent("amatec-pwa-offline-ready"));
      },
    });
  } else {
    navigator.serviceWorker
      .getRegistrations()
      .then(async (registrations) => {
        if (registrations.length === 0) return;
        const hadController = Boolean(navigator.serviceWorker.controller);
        await Promise.all(registrations.map((r) => r.unregister()));
        if ("caches" in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        if (hadController && !sessionStorage.getItem("amatec_dev_sw_cleared")) {
          sessionStorage.setItem("amatec_dev_sw_cleared", "1");
          window.location.reload();
        }
      })
      .catch(() => {});
  }
}

window.addEventListener("unhandledrejection", (event) => {
  // Ignore benign Firebase offline/polling unhandled rejections that happen internally
  if (
    event.reason &&
    event.reason.name === "FirebaseError" &&
    event.reason.code === "unavailable"
  ) {
    event.preventDefault(); // Stop it from littering the console
    return;
  }
  // Ignore empty rejections often caused by internal SDK aborts
  if (!event.reason) {
    event.preventDefault();
    return;
  }

  // Safely extract error string without polluting terminal too much
  const errMessage =
    event.reason?.message ||
    event.reason?.toString() ||
    "Unknown Promise Rejection";
  if (
    errMessage.includes("Missing or insufficient permissions") ||
    errMessage.includes("Could not reach Cloud Firestore") ||
    errMessage.includes("Pending promise was never set") ||
    errMessage.includes("INTERNAL ASSERTION FAILED") ||
    errMessage.includes("WebSocket closed without opened")
  ) {
    event.preventDefault();
    return;
  }

  console.warn("Unhandled Promise Rejection:", errMessage);
});

window.addEventListener("error", (event) => {
  const msg = event.message || event.error?.message || "";
  if (
    msg.includes("Pending promise was never set") ||
    msg.includes("INTERNAL ASSERTION FAILED")
  ) {
    event.preventDefault();
  }
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <AuthProvider>
        <App />
        <Toaster
          richColors
          position="top-right"
          style={{ zIndex: 99999 }}
          toastOptions={{ style: { zIndex: 99999 } }}
        />
      </AuthProvider>
    </ErrorBoundary>
  </StrictMode>,
);
