import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const getIdTokenMock = vi.fn();

vi.mock("../../firebase", () => ({
  auth: {
    currentUser: {
      uid: "user-1",
      email: "admin@amatec.ao",
      getIdToken: (...args: any[]) => getIdTokenMock(...args),
    },
    authStateReady: vi.fn().mockResolvedValue(undefined),
  },
  db: {},
}));

import { callSchedulingBackend, SchedulingServiceError } from "../../services/schedulingService";
import { isAdminPermissionError } from "../../../server/lib/portalLookup";

describe("Agendamentos — Auth & Fallback Preview/Offline", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    getIdTokenMock.mockReset();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("faz fallback para transação Firestore quando servidor responde 503 ADMIN_NOT_CONFIGURED ou ADMIN_PERMISSION_DENIED", async () => {
    getIdTokenMock.mockResolvedValue("valid-token");

    for (const code of ["ADMIN_NOT_CONFIGURED", "ADMIN_PERMISSION_DENIED"]) {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        json: async () => ({ error: "Admin SDK indisponível", code }),
      }) as any;

      const res = await callSchedulingBackend("/api/schedules", "POST", { defect: "Teste" });
      expect(res.fallback).toBe(true);
    }
  });

  it("renova o token Firebase com forceRefresh quando o servidor devolve 401 e conclui com sucesso se o novo token for aceite", async () => {
    getIdTokenMock.mockResolvedValueOnce("stale-token").mockResolvedValueOnce("fresh-token");

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ error: "Não autorizado: Token inválido ou expirado." }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({ success: true, schedule: { id: "sched-1" } }),
      });
    globalThis.fetch = fetchMock as any;

    const res = await callSchedulingBackend("/api/schedules", "POST", { defect: "Teste" });
    expect(res.fallback).toBe(false);
    expect(res.data?.schedule?.id).toBe("sched-1");
    expect(getIdTokenMock).toHaveBeenNthCalledWith(1, false);
    expect(getIdTokenMock).toHaveBeenNthCalledWith(2, true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("propaga erro 401 quando mesmo após refresh o token continua inválido", async () => {
    getIdTokenMock.mockResolvedValue("invalid-token");
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: "Não autorizado: Token inválido ou expirado." }),
    }) as any;

    await expect(
      callSchedulingBackend("/api/schedules", "POST", { defect: "Teste" })
    ).rejects.toMatchObject({
      name: "Error",
      statusCode: 401,
      message: "Não autorizado: Token inválido ou expirado.",
    } satisfies Partial<SchedulingServiceError>);
  });

  it("classifica erros PERMISSION_DENIED / ADC do Admin SDK corretamente para não mascarar como 401", () => {
    expect(isAdminPermissionError({ code: 7, message: "7 PERMISSION_DENIED: Missing or insufficient permissions." })).toBe(true);
    expect(isAdminPermissionError(new Error("Could not load the default credentials"))).toBe(true);
    expect(isAdminPermissionError(new Error("UNAUTHENTICATED"))).toBe(true);
    expect(isAdminPermissionError(new Error("Firebase ID token has expired"))).toBe(false);
  });
});
