// O servidor é compilado para api/_server.mjs (npm run build:api) porque o Vercel não executa server.ts diretamente
import { getApiApp } from "./_server.mjs";

export const config = {
  maxDuration: 60,
};

export default async function handler(req: any, res: any) {
  const app = await getApiApp();
  return app(req, res);
}
