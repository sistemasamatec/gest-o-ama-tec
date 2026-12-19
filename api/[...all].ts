import type { IncomingMessage, ServerResponse } from "node:http";

// O servidor é compilado para api/_server.mjs (npm run build:api) porque o Vercel não executa server.ts diretamente
export const config = {
  maxDuration: 60,
};

let appPromise: Promise<(req: any, res: any) => any> | null = null;

async function loadApp() {
  if (!appPromise) {
    appPromise = import("./_server.mjs").then((mod) => mod.getApiApp());
  }
  return appPromise;
}

export default async function handler(
  req: IncomingMessage & Record<string, any>,
  res: ServerResponse & Record<string, any>,
) {
  try {
    const app = await loadApp();
    return app(req, res);
  } catch (err: any) {
    console.error("[Vercel API Init Error]:", err?.stack || err?.message || err);
    appPromise = null;
    if (!res.headersSent) {
      res.statusCode = 503;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          error: "Serviço API temporariamente indisponível no arranque.",
          code: "API_INIT_FAILED",
        }),
      );
    }
  }
}
