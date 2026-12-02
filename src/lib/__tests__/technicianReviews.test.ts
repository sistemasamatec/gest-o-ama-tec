/**
 * Testes do sistema de avaliação de técnicos (núcleo server-side).
 * Usa um ReviewStore em memória que imita a semântica do Firestore
 * (incluindo `create` atómico que falha se o documento já existir).
 */
import { describe, it, expect } from "vitest";
import {
  computeAggregate,
  getEligibility,
  getPublicProfile,
  isSelfReview,
  listPublicReviews,
  moderateReview,
  reportReview,
  respondToReview,
  ReviewError,
  setInternalStatus,
  submitReview,
  toPublicReview,
  type AuditEntry,
  type ClientLike,
  type EmployeeLike,
  type ReputationAggregate,
  type ReviewStore,
  type ScheduleLike,
  type ServiceOrderLike,
  type TechnicianReview,
} from "../../../server/lib/reviews/technicianReviews.ts";

function makeStore(seed: {
  orders?: ServiceOrderLike[];
  clients?: ClientLike[];
  employees?: EmployeeLike[];
  schedules?: ScheduleLike[];
  preModeration?: boolean;
}) {
  const orders = new Map((seed.orders || []).map((o) => [o.id, o]));
  const clients = new Map((seed.clients || []).map((c) => [c.id, c]));
  const employees = new Map((seed.employees || []).map((e) => [e.id, e]));
  const schedules = new Map((seed.schedules || []).map((s) => [s.id, s]));
  const reviews = new Map<string, TechnicianReview>();
  const reputation = new Map<string, ReputationAggregate>();
  const audit: AuditEntry[] = [];
  const settings = { preModeration: !!seed.preModeration };

  const store: ReviewStore = {
    getServiceOrder: async (id) => orders.get(id) || null,
    getSchedule: async (id) => schedules.get(id) || null,
    getClient: async (id) => clients.get(id) || null,
    getEmployee: async (id) => employees.get(id) || null,
    findEmployeesByName: async (name) => [...employees.values()].filter((e) => e.name === name),
    getReview: async (id) => (reviews.has(id) ? structuredClone(reviews.get(id)!) : null),
    createReviewIfAbsent: async (r) => {
      if (reviews.has(r.id)) return false;
      reviews.set(r.id, structuredClone(r));
      return true;
    },
    updateReview: async (id, patch) => {
      const cur = reviews.get(id);
      if (!cur) throw new Error("not found");
      reviews.set(id, { ...cur, ...structuredClone(patch) });
    },
    listReviewsByTechnician: async (t) => [...reviews.values()].filter((r) => r.technicianId === t).map((r) => structuredClone(r)),
    listReviewsByServiceOrder: async (o) => [...reviews.values()].filter((r) => r.serviceOrderId === o).map((r) => structuredClone(r)),
    listReviews: async ({ technicianId, limit }) =>
      [...reviews.values()].filter((r) => !technicianId || r.technicianId === technicianId).slice(0, limit),
    getReputation: async (id) => reputation.get(id) || null,
    setReputation: async (id, a) => void reputation.set(id, a),
    appendAudit: async (e) => void audit.push(e),
    getSettings: async () => settings,
  };
  return { store, reviews, reputation, audit, settings, orders };
}

const EMANUEL: EmployeeLike = { id: "emp_emanuel", name: "Emanuel Morais", function: "Assistência técnica", photoUrl: "https://x/emanuel.jpg", phone: "923111222" };
const PEDRO: EmployeeLike = { id: "emp_pedro", name: "Pedro Lopes", function: "Electrónica", phone: "924333444" };
const OUTRO: EmployeeLike = { id: "emp_outro", name: "Técnico Externo", phone: "925000000" };
const CLIENTE: ClientLike = { id: "cli_1", name: "Cliente Um", phone: "+244 912 000 111", email: "cliente@example.com" };
const CLIENTE2: ClientLike = { id: "cli_2", name: "Cliente Dois", phone: "913000222" };

function baseOS(over: Partial<ServiceOrderLike> = {}): ServiceOrderLike {
  return {
    id: "os_1",
    osNumber: "OS-1001",
    clientId: "cli_1",
    status: "entregue",
    technician: "Emanuel Morais",
    secondaryTechnician: "Pedro Lopes",
    team: [
      { id: "emp_emanuel", name: "Emanuel Morais", role: "Principal" },
      { id: "emp_pedro", name: "Pedro Lopes", role: "Auxiliar" },
    ],
    updatedAt: "2026-11-20T10:00:00.000Z",
    ...over,
  };
}

async function expectReviewError(p: Promise<unknown>, code: string) {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(ReviewError);
    expect((e as ReviewError).code).toBe(code);
    return;
  }
  throw new Error(`Esperava ReviewError(${code})`);
}

describe("Avaliação de técnicos", () => {
  it("1. envia avaliação após conclusão da OS e publica-a", async () => {
    const { store, reviews, audit } = makeStore({ orders: [baseOS()], clients: [CLIENTE], employees: [EMANUEL, PEDRO] });
    const r = await submitReview(store, "cli_1", {
      serviceOrderId: "os_1",
      technicianId: "emp_emanuel",
      rating: 5,
      categories: { competence: 5, punctuality: 4 },
      comment: "Foi pontual e resolveu a avaria.",
    });
    expect(r.publicationStatus).toBe("published");
    const saved = reviews.get("os_1__emp_emanuel")!;
    expect(saved.clientId).toBe("cli_1");
    expect(saved.technicianId).toBe("emp_emanuel");
    expect(saved.serviceOrderId).toBe("os_1");
    expect(saved.createdAt).toBeTruthy();
    expect(audit[0].action).toBe("create");
  });

  it("1b. classificação geral obrigatória; comentário opcional; OS não concluída bloqueada", async () => {
    const { store } = makeStore({ orders: [baseOS({ status: "reparacao" })], clients: [CLIENTE], employees: [EMANUEL] });
    await expectReviewError(submitReview(store, "cli_1", { serviceOrderId: "os_1", technicianId: "emp_emanuel", rating: undefined }), "invalid_rating");
    await expectReviewError(submitReview(store, "cli_1", { serviceOrderId: "os_1", technicianId: "emp_emanuel", rating: 6 }), "invalid_rating");
    await expectReviewError(submitReview(store, "cli_1", { serviceOrderId: "os_1", technicianId: "emp_emanuel", rating: 4 }), "os_not_completed");
  });

  it("2. bloqueia clientes não autorizados (OS de outro cliente ou sem sessão)", async () => {
    const { store } = makeStore({ orders: [baseOS()], clients: [CLIENTE, CLIENTE2], employees: [EMANUEL] });
    await expectReviewError(submitReview(store, "cli_2", { serviceOrderId: "os_1", technicianId: "emp_emanuel", rating: 1 }), "os_not_found");
    await expectReviewError(submitReview(store, "", { serviceOrderId: "os_1", technicianId: "emp_emanuel", rating: 1 }), "unauthenticated");
  });

  it("3. bloqueia avaliação de técnico que não participou", async () => {
    const { store } = makeStore({ orders: [baseOS()], clients: [CLIENTE], employees: [EMANUEL, PEDRO, OUTRO] });
    await expectReviewError(submitReview(store, "cli_1", { serviceOrderId: "os_1", technicianId: "emp_outro", rating: 1 }), "not_participant");
  });

  it("4. impede avaliações duplicadas (mesmo técnico, mesma OS), incluindo pedidos concorrentes", async () => {
    const { store, reviews } = makeStore({ orders: [baseOS()], clients: [CLIENTE], employees: [EMANUEL, PEDRO] });
    const input = { serviceOrderId: "os_1", technicianId: "emp_emanuel", rating: 4 };
    const results = await Promise.allSettled([submitReview(store, "cli_1", input), submitReview(store, "cli_1", input)]);
    expect(results.filter((r) => r.status === "fulfilled").length).toBe(1);
    expect(reviews.size).toBe(1);
    await expectReviewError(submitReview(store, "cli_1", input), "duplicate");
  });

  it("5. calcula corretamente a média (5,4,5,3,5 → 4,4)", () => {
    const mk = (n: number, i: number): TechnicianReview =>
      ({ id: `r${i}`, rating: n, validity: "valid", publicationStatus: "published", categories: {}, comment: "", createdAt: `2026-01-0${i + 1}`, authorDisplayName: "Cliente verificado" } as unknown as TechnicianReview);
    const agg = computeAggregate(EMANUEL, [5, 4, 5, 3, 5].map(mk));
    expect(agg.average).toBe(4.4);
    expect(agg.count).toBe(5);
    expect(agg.distribution).toEqual({ "1": 0, "2": 0, "3": 1, "4": 1, "5": 3 });
  });

  it("5b. pendentes e inválidas não contam; comentário oculto mantém as estrelas", () => {
    const base = { categories: {}, comment: "x", authorDisplayName: "Cliente verificado" };
    const list = [
      { id: "a", rating: 1, validity: "valid", publicationStatus: "hidden", createdAt: "2026-01-01", ...base },
      { id: "b", rating: 5, validity: "valid", publicationStatus: "pending", createdAt: "2026-01-02", ...base },
      { id: "c", rating: 5, validity: "invalid", publicationStatus: "published", createdAt: "2026-01-03", ...base },
      { id: "d", rating: 3, validity: "valid", publicationStatus: "published", createdAt: "2026-01-04", ...base },
    ] as unknown as TechnicianReview[];
    const agg = computeAggregate(EMANUEL, list);
    expect(agg.count).toBe(2);
    expect(agg.average).toBe(2);
  });

  it("6. reputação é atualizada após nova avaliação publicada", async () => {
    const { store, reputation } = makeStore({ orders: [baseOS()], clients: [CLIENTE], employees: [EMANUEL, PEDRO] });
    await submitReview(store, "cli_1", { serviceOrderId: "os_1", technicianId: "emp_emanuel", rating: 4, comment: "Bom trabalho" });
    expect(reputation.get("emp_emanuel")!.count).toBe(1);
    expect(reputation.get("emp_emanuel")!.average).toBe(4);
    expect(reputation.get("emp_emanuel")!.featuredComment?.text).toBe("Bom trabalho");
  });

  it("7/8. perfil público para novo agendamento traz foto real, especialidade e média", async () => {
    const { store } = makeStore({ orders: [baseOS()], clients: [CLIENTE], employees: [EMANUEL, PEDRO] });
    await submitReview(store, "cli_1", { serviceOrderId: "os_1", technicianId: "emp_emanuel", rating: 5 });
    const p = await getPublicProfile(store, "emp_emanuel");
    expect(p!.photoUrl).toBe("https://x/emanuel.jpg");
    expect(p!.specialty).toBe("Assistência técnica");
    expect(p!.average).toBe(5);
    expect(p!.count).toBe(1);
    expect(p!.isNew).toBe(false);
  });

  it("9. técnico sem avaliações aparece como novo, sem 5 estrelas automáticas", async () => {
    const { store } = makeStore({ employees: [PEDRO] });
    const p = await getPublicProfile(store, "emp_pedro");
    expect(p!.isNew).toBe(true);
    expect(p!.average).toBe(0);
    expect(p!.count).toBe(0);
  });

  it("10. avaliação individual de vários técnicos na mesma intervenção", async () => {
    const { store, reputation } = makeStore({ orders: [baseOS()], clients: [CLIENTE], employees: [EMANUEL, PEDRO] });
    const elig = await getEligibility(store, "cli_1", "os_1");
    expect(elig.technicians.map((t) => [t.employeeId, t.participationRole])).toEqual([
      ["emp_emanuel", "principal"],
      ["emp_pedro", "auxiliar"],
    ]);
    await submitReview(store, "cli_1", { serviceOrderId: "os_1", technicianId: "emp_emanuel", rating: 5 });
    await submitReview(store, "cli_1", { serviceOrderId: "os_1", technicianId: "emp_pedro", rating: 2 });
    expect(reputation.get("emp_emanuel")!.average).toBe(5);
    expect(reputation.get("emp_pedro")!.average).toBe(2);
    const after = await getEligibility(store, "cli_1", "os_1");
    expect(after.technicians.every((t) => t.alreadyReviewed)).toBe(true);
  });

  it("10b. resolve técnico guardado só por nome (OS antigas sem team)", async () => {
    const { store } = makeStore({ orders: [baseOS({ team: undefined, secondaryTechnician: undefined })], clients: [CLIENTE], employees: [EMANUEL] });
    const elig = await getEligibility(store, "cli_1", "os_1");
    expect(elig.technicians.map((t) => t.employeeId)).toEqual(["emp_emanuel"]);
  });

  it("11. privacidade: projeção pública não expõe dados do avaliador nem estados internos", async () => {
    const { store, reviews } = makeStore({ orders: [baseOS()], clients: [CLIENTE], employees: [EMANUEL, PEDRO] });
    await submitReview(store, "cli_1", { serviceOrderId: "os_1", technicianId: "emp_emanuel", rating: 1, comment: "Atrasou" });
    const pub = toPublicReview(reviews.get("os_1__emp_emanuel")!);
    const json = JSON.stringify(pub);
    expect(json).not.toContain("cli_1");
    expect(json).not.toContain("912");
    expect(json).not.toContain("internalStatus");
    expect(json).not.toContain("moderat");
    expect(pub.authorDisplayName).toBe("Cliente verificado");
  });

  it("12. moderação: ocultar exige motivo, fica auditado e não remove as estrelas", async () => {
    const { store, reviews, reputation, audit } = makeStore({ orders: [baseOS()], clients: [CLIENTE], employees: [EMANUEL, PEDRO] });
    await submitReview(store, "cli_1", { serviceOrderId: "os_1", technicianId: "emp_emanuel", rating: 1, comment: "insulto" });
    const admin = { uid: "u_admin", role: "admin" };
    await expectReviewError(moderateReview(store, admin, "os_1__emp_emanuel", "hide", ""), "reason_required");
    await moderateReview(store, admin, "os_1__emp_emanuel", "hide", "Contém insultos");
    expect(reviews.get("os_1__emp_emanuel")!.publicationStatus).toBe("hidden");
    expect(reviews.get("os_1__emp_emanuel")!.rating).toBe(1);
    expect(reputation.get("emp_emanuel")!.count).toBe(1);
    expect(reputation.get("emp_emanuel")!.featuredComment).toBeNull();
    const last = audit[audit.length - 1];
    expect(last.action).toBe("moderate:hide");
    expect(last.actorId).toBe("u_admin");
    expect(last.reason).toBe("Contém insultos");
    const page = await listPublicReviews(store, "emp_emanuel");
    expect(page.reviews[0].comment).toBe("");
    expect(page.reviews[0].commentHidden).toBe(true);
  });

  it("12b. pré-moderação: pendente não conta até ser publicada", async () => {
    const { store, reputation } = makeStore({ orders: [baseOS()], clients: [CLIENTE], employees: [EMANUEL, PEDRO], preModeration: true });
    const r = await submitReview(store, "cli_1", { serviceOrderId: "os_1", technicianId: "emp_emanuel", rating: 5 });
    expect(r.publicationStatus).toBe("pending");
    expect(reputation.get("emp_emanuel")!.count).toBe(0);
    await moderateReview(store, { uid: "u", role: "gerente" }, r.id, "publish", "");
    expect(reputation.get("emp_emanuel")!.count).toBe(1);
  });

  it("12c. denúncia coloca o comentário em análise sem alterar a classificação", async () => {
    const { store, reviews, reputation } = makeStore({ orders: [baseOS()], clients: [CLIENTE], employees: [EMANUEL, PEDRO] });
    await submitReview(store, "cli_1", { serviceOrderId: "os_1", technicianId: "emp_emanuel", rating: 2, comment: "Tel 923..." });
    await reportReview(store, { uid: "u_staff", role: "tecnico" }, "os_1__emp_emanuel", "Contém dados pessoais");
    expect(reviews.get("os_1__emp_emanuel")!.publicationStatus).toBe("under_review");
    expect(reputation.get("emp_emanuel")!.count).toBe(1);
  });

  it("13. proteção contra manipulação: só admin/gerente modera; resposta oficial não altera a nota; estado interno não altera a nota", async () => {
    const { store, reviews } = makeStore({ orders: [baseOS()], clients: [CLIENTE], employees: [EMANUEL, PEDRO] });
    await submitReview(store, "cli_1", { serviceOrderId: "os_1", technicianId: "emp_emanuel", rating: 1, comment: "Mau" });
    await expectReviewError(moderateReview(store, { uid: "t", role: "tecnico" }, "os_1__emp_emanuel", "invalidate", "quero subir a nota"), "forbidden");
    await expectReviewError(respondToReview(store, { uid: "t", role: "tecnico" }, "os_1__emp_emanuel", "Resposta"), "forbidden");
    await respondToReview(store, { uid: "a", role: "admin" }, "os_1__emp_emanuel", "Lamentamos, vamos contactá-lo.");
    await setInternalStatus(store, { uid: "a", role: "admin" }, "os_1__emp_emanuel", "tratada", "Cliente contactado");
    const r = reviews.get("os_1__emp_emanuel")!;
    expect(r.rating).toBe(1);
    expect(r.officialResponse!.authorLabel).toBe("Resposta oficial Ama Tec");
    expect(r.internalStatus).toBe("tratada");
  });

  it("13b. autoavaliação: técnico não avalia a si próprio com conta de cliente que controla", async () => {
    const tecnicoComoCliente: ClientLike = { id: "cli_tec", name: "Conta do técnico", phone: "923 111 222" };
    const { store } = makeStore({ orders: [baseOS({ clientId: "cli_tec" })], clients: [tecnicoComoCliente], employees: [EMANUEL, PEDRO] });
    expect(isSelfReview(tecnicoComoCliente, EMANUEL)).toBe(true);
    await expectReviewError(submitReview(store, "cli_tec", { serviceOrderId: "os_1", technicianId: "emp_emanuel", rating: 5 }), "self_review");
    const elig = await getEligibility(store, "cli_tec", "os_1");
    expect(elig.technicians.map((t) => t.employeeId)).toEqual(["emp_pedro"]);
  });

  it("14. compatibilidade: avaliar não altera a OS nem o funcionário existentes", async () => {
    const os = baseOS();
    const snapshot = JSON.stringify(os);
    const emp = JSON.stringify(EMANUEL);
    const { store } = makeStore({ orders: [os], clients: [CLIENTE], employees: [EMANUEL, PEDRO] });
    await submitReview(store, "cli_1", { serviceOrderId: "os_1", technicianId: "emp_emanuel", rating: 3 });
    expect(JSON.stringify(os)).toBe(snapshot);
    expect(JSON.stringify(EMANUEL)).toBe(emp);
  });
});
