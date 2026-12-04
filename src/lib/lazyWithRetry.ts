import React from "react";

/**
 * Wraps React.lazy with automatic retry logic and fallback reload for chunk/module fetch failures.
 * This prevents crashes when users have cached stale bundle chunks after a new deployment or dev server restart.
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  componentImport: () => Promise<{ default?: T; [key: string]: any }>,
  namedExport?: string
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    const retryKey = `retry_lazy_${namedExport || "default"}`;
    const pageHasAlreadyBeenRefreshed = sessionStorage.getItem(retryKey) === "true";

    try {
      const module = await componentImport();
      sessionStorage.removeItem(retryKey);
      if (namedExport && module[namedExport]) {
        return { default: module[namedExport] as T };
      }
      if (module.default) {
        return { default: module.default as T };
      }
      const firstKey = Object.keys(module)[0];
      return { default: module[firstKey] as T };
    } catch (error: any) {
      console.warn(`[lazyWithRetry] Falha ao carregar módulo dinâmico ${namedExport || "default"}:`, error);

      // Check if it is a module loading / network chunk error
      const isChunkError =
        error?.message?.includes("Failed to fetch dynamically imported module") ||
        error?.message?.includes("Importing a module script failed") ||
        error?.message?.includes("error loading dynamically imported module") ||
        error?.name === "ChunkLoadError";

      // Never trigger reload loops when the user is offline
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        throw error;
      }

      if (isChunkError && !pageHasAlreadyBeenRefreshed) {
        sessionStorage.setItem(retryKey, "true");
        // Attempt quick retry after a short delay
        try {
          await new Promise((resolve) => setTimeout(resolve, 800));
          const retryModule = await componentImport();
          sessionStorage.removeItem(retryKey);
          if (namedExport && retryModule[namedExport]) {
            return { default: retryModule[namedExport] as T };
          }
          if (retryModule.default) {
            return { default: retryModule.default as T };
          }
          const firstKey = Object.keys(retryModule)[0];
          return { default: retryModule[firstKey] as T };
        } catch (retryError) {
          console.error("[lazyWithRetry] Segunda tentativa falhou. A recarregar página para obter versão atualizada...", retryError);
          window.location.reload();
          return { default: (() => null) as unknown as T };
        }
      }

      throw error;
    }
  });
}
