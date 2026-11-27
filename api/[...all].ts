import { getApiApp } from "../server.ts";

export const config = {
  maxDuration: 60,
};

export default async function handler(req: any, res: any) {
  const app = await getApiApp();
  return app(req, res);
}
