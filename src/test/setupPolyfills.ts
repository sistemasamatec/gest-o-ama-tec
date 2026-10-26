// Variáveis de ambiente para execução de testes unitários locais
if (typeof process !== "undefined" && process.env) {
  process.env.AGT_MODE = "mock";
  process.env.AGT_WEBHOOK_SECRET = "test-webhook-secret-fase1";
}

// Polyfill globals for Node execution of client code containing window or browser references
if (typeof global !== "undefined") {
  Object.defineProperty(global, "window", {
    value: {
      addEventListener: () => {},
      removeEventListener: () => {},
      location: { href: "", hostname: "localhost" }
    },
    writable: true,
    configurable: true
  });

  Object.defineProperty(global, "navigator", {
    value: { onLine: true },
    writable: true,
    configurable: true
  });

  Object.defineProperty(global, "fetch", {
    value: async (url: string, options: any) => {
      return {
        ok: true,
        json: async () => ({
          success: true,
          status: "RECEIVED_OK",
          receiptId: "REC-AGT-2026-F4-88492",
          receivedAt: new Date().toISOString()
        })
      };
    },
    writable: true,
    configurable: true
  });
}
export {};
