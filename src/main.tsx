import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { AuthProvider } from "./contexts/AuthContext";
import { Toaster } from "sonner";
import { Analytics } from "@vercel/analytics/react";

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
    errMessage.includes("INTERNAL ASSERTION FAILED")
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
        <Toaster richColors position="top-right" />
        <Analytics />
      </AuthProvider>
    </ErrorBoundary>
  </StrictMode>,
);
