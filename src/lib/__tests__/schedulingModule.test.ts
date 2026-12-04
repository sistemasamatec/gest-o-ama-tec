import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  buildSanitizedPortalScheduleView,
  buildScheduleTeamSummary,
  canTransitionScheduleStatus,
  checkScheduleAvailability,
  combineLuandaDateAndTime,
  computeEndIso,
  computeSlotLockKeys,
  extractLuandaDateAndTime,
  findDuplicateClient,
  generateScheduleCode,
  getInitials,
  getScheduleStatusMeta,
  normalizeScheduleStatus,
  suggestAlternativeSlotsAndTechnicians,
} from "../schedulingUtils";
import {
  cancelScheduleServer,
  checkAvailabilityServer,
  convertScheduleToOSServer,
  createScheduleServer,
  dispatchScheduleNotificationServer,
  getNotificationChannelStatus,
  handlePortalScheduleRequestServer,
  SchedulingHttpError,
  updateScheduleServer,
  type ServerOperator,
} from "../../../server/lib/scheduling/schedulingHandlers";
import { canPerformAction } from "../../utils/rbac";
import type { Client, Employee, LeaveRequest, ServiceOrder, ServiceSchedule, TechnicianWorkBlock } from "../../types";

/**
 * In-memory Firestore Admin mock with real optimistic-concurrency transaction retry
 * so concurrent booking races behave just like Cloud Firestore transactions.
 */
class InMemoryAdminFirestore {
  private collections = new Map<string, Map<string, { data: any; version: number }>>();
  private autoCounter = 0;

  private ensureCol(name: string) {
    let col = this.collections.get(name);
    if (!col) {
      col = new Map();
      this.collections.set(name, col);
    }
    return col;
  }

  seed(colName: string, id: string, data: Record<string, any>) {
    this.ensureCol(colName).set(id, {
      data: JSON.parse(JSON.stringify(data)),
      version: 1,
    });
  }

  getRaw(colName: string, id: string) {
    const entry = this.ensureCol(colName).get(id);
    return entry ? JSON.parse(JSON.stringify({ id, ...entry.data })) : undefined;
  }

  listRaw(colName: string) {
    return Array.from(this.ensureCol(colName).entries()).map(([id, e]) =>
      JSON.parse(JSON.stringify({ id, ...e.data }))
    );
  }

  collection(colName: string) {
    const self = this;

    const makeDocRef = (docId?: string) => {
      const id = docId || `${colName}_${++self.autoCounter}`;
      return {
        id,
        path: `${colName}/${id}`,
        colName,
        async get() {
          const entry = self.ensureCol(colName).get(id);
          return {
            id,
            exists: Boolean(entry),
            data: () => (entry ? JSON.parse(JSON.stringify(entry.data)) : undefined),
          };
        },
        async set(data: any, opts?: { merge?: boolean }) {
          const col = self.ensureCol(colName);
          const prev = col.get(id);
          const nextData =
            opts?.merge && prev
              ? { ...prev.data, ...JSON.parse(JSON.stringify(data)) }
              : JSON.parse(JSON.stringify(data));
          col.set(id, { data: nextData, version: (prev?.version || 0) + 1 });
        },
        async update(data: any) {
          const col = self.ensureCol(colName);
          const prev = col.get(id);
          if (!prev) throw new Error(`Doc ${colName}/${id} not found`);
          col.set(id, {
            data: { ...prev.data, ...JSON.parse(JSON.stringify(data)) },
            version: prev.version + 1,
          });
        },
        async delete() {
          self.ensureCol(colName).delete(id);
        },
      };
    };

    const makeQuery = (filters: Array<{ field: string; op: string; val: any }> = [], maxLimit?: number) => ({
      where(field: string, op: string, val: any) {
        return makeQuery([...filters, { field, op, val }], maxLimit);
      },
      limit(n: number) {
        return makeQuery(filters, n);
      },
      async get() {
        const col = self.ensureCol(colName);
        let docs = Array.from(col.entries())
          .map(([id, e]) => ({
            id,
            exists: true,
            data: () => JSON.parse(JSON.stringify(e.data)),
            _raw: e.data,
          }))
          .filter((doc) => {
            return filters.every((f) => {
              const v = doc._raw[f.field];
              if (f.op === "==") return v === f.val;
              if (f.op === "in" && Array.isArray(f.val)) return f.val.includes(v);
              return false;
            });
          });
        if (typeof maxLimit === "number") {
          docs = docs.slice(0, maxLimit);
        }
        return {
          empty: docs.length === 0,
          docs,
        };
      },
    });

    return {
      doc(id?: string) {
        return makeDocRef(id);
      },
      async add(data: any) {
        const ref = makeDocRef();
        await ref.set(data);
        return ref;
      },
      where(field: string, op: string, val: any) {
        return makeQuery([{ field, op, val }]);
      },
      async get() {
        return makeQuery().get();
      },
    };
  }

  async runTransaction<T>(fn: (tx: any) => Promise<T>): Promise<T> {
    const maxAttempts = 5;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const readVersions = new Map<string, number>();
      const pendingOps: Array<() => void> = [];

      const tx = {
        async get(ref: any) {
          // Micro-yield to allow interleaved promises to contend in concurrency tests
          await Promise.resolve();
          const col = this.ensureCol ? this.ensureCol(ref.colName) : undefined;
          void col;
          const entry = selfEntry(ref.colName, ref.id);
          readVersions.set(ref.path, entry?.version || 0);
          return {
            id: ref.id,
            exists: Boolean(entry),
            data: () => (entry ? JSON.parse(JSON.stringify(entry.data)) : undefined),
          };
        },
        set(ref: any, data: any, opts?: { merge?: boolean }) {
          pendingOps.push(() => {
            const col = ensure(ref.colName);
            const prev = col.get(ref.id);
            const next =
              opts?.merge && prev
                ? { ...prev.data, ...JSON.parse(JSON.stringify(data)) }
                : JSON.parse(JSON.stringify(data));
            col.set(ref.id, { data: next, version: (prev?.version || 0) + 1 });
          });
        },
        update(ref: any, data: any) {
          pendingOps.push(() => {
            const col = ensure(ref.colName);
            const prev = col.get(ref.id);
            if (!prev) throw new Error(`Document ${ref.path} not found`);
            col.set(ref.id, {
              data: { ...prev.data, ...JSON.parse(JSON.stringify(data)) },
              version: prev.version + 1,
            });
          });
        },
        delete(ref: any) {
          pendingOps.push(() => {
            ensure(ref.colName).delete(ref.id);
          });
        },
      } as any;

      const ensure = (c: string) => this.ensureCol(c);
      const selfEntry = (c: string, id: string) => this.ensureCol(c).get(id);

      const result = await fn(tx);

      // Optimistic concurrency check on commit
      let conflict = false;
      for (const [path, expectedVersion] of readVersions.entries()) {
        const [cName, dId] = path.split("/");
        const currentVersion = this.ensureCol(cName).get(dId)?.version || 0;
        if (currentVersion !== expectedVersion) {
          conflict = true;
          break;
        }
      }

      if (!conflict) {
        for (const op of pendingOps) op();
        return result;
      }
      // Retry transaction on optimistic write conflict
    }
    throw new SchedulingHttpError(409, "Conflito de transação simultânea na base de dados.");
  }
}

describe("Ama Tec 365 — Módulo Profissional de Agendamentos", () => {
  let adminDb: InMemoryAdminFirestore;

  const adminOp: ServerOperator = {
    uid: "op-admin-1",
    name: "Josué Admin",
    email: "admin@amatec.ao",
    role: "admin",
    companyId: "amatec",
    branchId: "luanda-sede",
  };

  const atendenteOp: ServerOperator = {
    uid: "op-atend-1",
    name: "Maria Atendente",
    email: "rececao@amatec.ao",
    role: "atendente",
    companyId: "amatec",
  };

  const gerenteOp: ServerOperator = {
    uid: "op-gerente-1",
    name: "Carlos Gerente",
    email: "gerencia@amatec.ao",
    role: "gerente",
    companyId: "amatec",
  };

  const tech1Op: ServerOperator = {
    uid: "emp-tech-1",
    name: "António Manuel",
    email: "antonio@amatec.ao",
    role: "tecnico",
    companyId: "amatec",
  };

  const tech2Op: ServerOperator = {
    uid: "emp-tech-2",
    name: "Beatriz Pedro",
    email: "beatriz@amatec.ao",
    role: "tecnico",
    companyId: "amatec",
  };

  beforeEach(() => {
    adminDb = new InMemoryAdminFirestore();

    adminDb.seed("clients", "cli-1", {
      name: "Empresa Kamba Lda",
      phone: "923456789",
      phoneNormalized: "923456789",
      whatsapp: "923456789",
      email: "kamba@empresa.ao",
      nif: "5401234567",
      address: "Rua da Missão 45, Luanda",
      neighborhood: "Ingombota",
      municipality: "Luanda",
      province: "Luanda",
      companyId: "amatec",
    });

    adminDb.seed("clients", "cli-2", {
      name: "João Domingos",
      phone: "912000111",
      phoneNormalized: "912000111",
      email: "joao@mail.ao",
      companyId: "amatec",
    });

    adminDb.seed("employees", "emp-tech-1", {
      name: "António Manuel",
      role: "tecnico",
      function: "Técnico Sénior de Refrigeração & HVAC",
      specialty: "Climatização e Refrigeração",
      department: "Campo",
      status: "active",
      photoUrl: "https://cdn.amatec.ao/photos/antonio.jpg",
      phone: "+244 922 111 222",
      baseSalary: 350000,
      biNumber: "001122334LA041",
      companyId: "amatec",
      createdAt: "2025-01-01T00:00:00Z",
    });

    adminDb.seed("employees", "emp-tech-2", {
      name: "Beatriz Pedro",
      role: "tecnico",
      function: "Técnica de Electrónica Industrial",
      specialty: "Placas & Inversores",
      department: "Laboratório",
      status: "active",
      // Sem photoUrl propositado para validar initials fallback sem imagens fictícias
      phone: "+244 922 333 444",
      companyId: "amatec",
      createdAt: "2025-01-01T00:00:00Z",
    });

    adminDb.seed("employees", "emp-tech-inactive", {
      name: "Paulo Inativo",
      role: "tecnico",
      function: "Técnico",
      status: "inactive",
      companyId: "amatec",
      createdAt: "2025-01-01T00:00:00Z",
    });

    adminDb.seed("serviceOrders", "os-open-1", {
      osNumber: "OS-2026/0010",
      clientId: "cli-1",
      clientName: "Empresa Kamba Lda",
      equipmentType: "Servidor Rack Dell",
      reportedDefect: "Fonte redundante não arranca",
      status: "reparacao",
      priority: "alta",
      companyId: "amatec",
      createdAt: "2026-12-01T08:00:00Z",
    });
  });

  afterEach(() => {
    delete process.env.RESEND_API_KEY;
    delete process.env.WHATSAPP_API_KEY;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    delete process.env.SMS_API_KEY;
  });

  // Cenário 1: Criação direta no módulo Agendamentos
  it("1. Cria agendamento diretamente com código sequencial AG-YYYY/NNNN e histórico auditável", async () => {
    const startIso = combineLuandaDateAndTime("2026-12-10", "09:00");
    const created = await createScheduleServer(adminDb, atendenteOp, {
      clientId: "cli-1",
      origin: "agendamentos",
      locationType: "instalacoes_cliente",
      serviceType: "manutencao_preventiva",
      desiredService: "Manutenção preventiva de 4 unidades AC",
      equipmentType: "Ar Condicionado Split",
      equipmentBrand: "LG",
      equipmentModel: "Dual Inverter 24000",
      defect: "Revisão periódica e limpeza de filtros",
      priority: "normal",
      scheduledDate: startIso,
      durationMinutes: 90,
      technicianId: "emp-tech-1",
      technicianAssignmentStatus: "confirmed",
    });

    const year = new Date().getFullYear();
    expect(created.scheduleNumber).toBe(`AG-${year}/0001`);
    expect(created.timezone).toBe("Africa/Luanda");
    expect(created.durationMinutes).toBe(90);
    expect(created.technicianId).toBe("emp-tech-1");
    expect(created.technicianName).toBe("António Manuel");
    expect(created.status).toBe("tecnico_atribuido");
    expect(created.statusHistory?.length).toBe(1);
    expect(created.statusHistory?.[0].changedByUid).toBe("op-atend-1");
    expect(adminDb.listRaw("audit_logs").length).toBe(1);
  });

  // Cenário 2: Criação a partir de Clientes e Ordens de Serviço usando a mesma fonte de dados
  it("2. Cria agendamentos a partir de Clientes e de OS na mesma coleção serviceSchedules", async () => {
    const fromClient = await createScheduleServer(adminDb, atendenteOp, {
      clientId: "cli-1",
      origin: "clientes",
      locationType: "instalacoes_amatec",
      serviceType: "diagnostico",
      defect: "Equipamento reinicia sozinho",
      scheduledDate: combineLuandaDateAndTime("2026-12-11", "10:00"),
      durationMinutes: 60,
    });

    const fromOS = await createScheduleServer(adminDb, atendenteOp, {
      clientId: "cli-1",
      origin: "ordem_servico",
      serviceOrderId: "os-open-1",
      locationType: "domicilio",
      serviceType: "reparacao",
      defect: "Instalação da fonte reparada no servidor",
      scheduledDate: combineLuandaDateAndTime("2026-12-11", "14:00"),
      durationMinutes: 60,
      technicianId: "emp-tech-2",
      technicianAssignmentStatus: "confirmed",
    });

    const allSchedules = adminDb.listRaw("serviceSchedules");
    expect(allSchedules).toHaveLength(2);
    expect(fromClient.origin).toBe("clientes");
    expect(fromOS.origin).toBe("ordem_servico");
    expect(fromOS.serviceOrderId).toBe("os-open-1");
    expect(fromOS.serviceOrderNumber).toBe("OS-2026/0010");

    const updatedOS = adminDb.getRaw("serviceOrders", "os-open-1");
    expect(updatedOS.linkedScheduleId).toBe(fromOS.id);
    expect(updatedOS.linkedScheduleNumber).toBe(fromOS.scheduleNumber);
  });

  // Cenário 3: Registo inline de cliente com deduplicação
  it("3. Evita duplicação de cliente ao criar agendamento com telefone/NIF já existente", async () => {
    const clients = adminDb.listRaw("clients") as Client[];
    const dupByPhone = findDuplicateClient(clients, { phone: "+244 923 456 789" });
    expect(dupByPhone?.id).toBe("cli-1");

    const dupByNif = findDuplicateClient({ nif: "5401234567" }, clients);
    expect(dupByNif?.id).toBe("cli-1");

    const created = await createScheduleServer(adminDb, atendenteOp, {
      newClient: {
        name: "Empresa Kamba Repetida",
        phone: "+244 923 456 789",
      },
      origin: "agendamentos",
      locationType: "instalacoes_amatec",
      serviceType: "diagnostico",
      defect: "Teste de deduplicação",
      scheduledDate: combineLuandaDateAndTime("2026-12-12", "09:00"),
    });

    expect(created.clientId).toBe("cli-1");
    expect(adminDb.listRaw("clients")).toHaveLength(2); // Nenhum duplicado criado
  });

  // Cenário 4: Equipa real dos funcionários e fallback neutro de iniciais sem fotos fictícias
  it("4. Hidrata técnicos reais do ERP, mantém participação técnica sem comissão e gera iniciais neutras", async () => {
    const employees = adminDb.listRaw("employees") as Employee[];
    const summary = buildScheduleTeamSummary(
      [
        { id: "emp-tech-1", name: "António Manuel", role: "Líder", percentage: 70, isResponsible: true },
        { id: "emp-tech-2", name: "Beatriz Pedro", role: "Apoio", percentage: 30, isResponsible: false },
      ],
      undefined,
      employees
    );

    expect(summary.technicianId).toBe("emp-tech-1");
    expect(summary.technicianName).toBe("António Manuel");
    expect(summary.technicianIds).toEqual(["emp-tech-1", "emp-tech-2"]);
    expect(summary.team[0].photoUrl).toBe("https://cdn.amatec.ao/photos/antonio.jpg");
    expect(summary.team[0].percentage).toBe(70);
    expect(summary.team[0].assignmentRole).toBe("responsavel");
    expect(summary.team[1].photoUrl).toBeUndefined();
    expect(summary.team[1].assignmentRole).toBe("membro");
    expect(getInitials(summary.team[1].name)).toBe("BP");

    // Rejeita técnico inativo no servidor
    await expect(
      createScheduleServer(adminDb, adminOp, {
        clientId: "cli-1",
        origin: "agendamentos",
        locationType: "instalacoes_amatec",
        serviceType: "reparacao",
        defect: "Teste técnico inativo",
        scheduledDate: combineLuandaDateAndTime("2026-12-12", "11:00"),
        technicianId: "emp-tech-inactive",
      })
    ).rejects.toThrow(/não está ativo/i);
  });

  // Cenário 5: Conflitos, ausências/bloqueios e sugestão de alternativas
  it("5. Deteta sobreposições, ausências/bloqueios e sugere horários e técnicos alternativos", async () => {
    const slotStart = combineLuandaDateAndTime("2026-12-15", "09:00");
    await createScheduleServer(adminDb, adminOp, {
      clientId: "cli-1",
      origin: "agendamentos",
      locationType: "domicilio",
      serviceType: "reparacao",
      defect: "Chiller industrial",
      scheduledDate: slotStart,
      durationMinutes: 120,
      technicianId: "emp-tech-1",
      technicianAssignmentStatus: "confirmed",
    });

    // Tentar marcar outro agendamento às 10:00 (sobrepõe 09:00-11:00) para emp-tech-1
    const overlapStart = combineLuandaDateAndTime("2026-12-15", "10:00");
    const check = await checkAvailabilityServer(adminDb, {
      scheduledDate: overlapStart,
      durationMinutes: 60,
      technicianIds: ["emp-tech-1"],
    });

    expect(check.available).toBe(false);
    expect(check.ok).toBe(false);
    expect(check.conflicts[0].type).toBe("schedule_overlap");
    expect(check.suggestedSlots.length).toBeGreaterThan(0);
    expect(check.suggestedTechnicians.some((t: Employee) => t.id === "emp-tech-2")).toBe(true);

    // Bloqueio por pedido de ausência aprovado
    adminDb.seed("leaveRequests", "leave-1", {
      employeeId: "emp-tech-2",
      employeeName: "Beatriz Pedro",
      type: "Férias",
      startDate: "2026-12-20",
      endDate: "2026-12-22",
      status: "approved",
      companyId: "amatec",
    });

    // Bloqueio manual na agenda
    adminDb.seed("schedule_blocks", "blk-1", {
      technicianId: "emp-tech-1",
      type: "folga",
      startDate: combineLuandaDateAndTime("2026-12-21", "08:00"),
      endDate: combineLuandaDateAndTime("2026-12-21", "18:00"),
      reason: "Folga compensatória",
      companyId: "amatec",
      createdAt: "2026-12-01T00:00:00Z",
    });

    const leaveAvail = checkScheduleAvailability({
      startIso: combineLuandaDateAndTime("2026-12-21", "10:00"),
      endIso: combineLuandaDateAndTime("2026-12-21", "11:00"),
      technicianIds: ["emp-tech-1", "emp-tech-2"],
      schedules: [],
      employees: adminDb.listRaw("employees") as Employee[],
      leaveRequests: adminDb.listRaw("leaveRequests") as LeaveRequest[],
      workBlocks: adminDb.listRaw("schedule_blocks") as TechnicianWorkBlock[],
    });

    expect(leaveAvail.available).toBe(false);
    expect(leaveAvail.perTechnician["emp-tech-1"].conflicts[0].type).toBe("work_block");
    expect(leaveAvail.perTechnician["emp-tech-2"].conflicts[0].type).toBe("leave");

    // Sem escala/ausências registadas, reporta limitação honestamente sem inventar disponibilidade
    const noScheduleData = checkScheduleAvailability({
      startIso: combineLuandaDateAndTime("2026-12-28", "10:00"),
      endIso: combineLuandaDateAndTime("2026-12-28", "11:00"),
      technicianIds: ["emp-tech-1"],
      schedules: [],
      employees: adminDb.listRaw("employees") as Employee[],
      leaveRequests: [],
      workBlocks: [],
    });
    expect(noScheduleData.available).toBe(true);
    expect(noScheduleData.requiresAuthorizedValidation).toBe(true);
    expect(noScheduleData.limitations.length).toBeGreaterThan(0);
  });

  // Cenário 6: Prevenção de dupla marcação em submissões simultâneas
  it("6. Bloqueia dupla marcação em duas submissões simultâneas via schedule_slot_locks", async () => {
    const startIso = combineLuandaDateAndTime("2026-12-16", "09:30");
    const payloadA = {
      clientId: "cli-1",
      origin: "agendamentos",
      locationType: "instalacoes_amatec",
      serviceType: "reparacao",
      defect: "Pedido simultâneo A",
      scheduledDate: startIso,
      durationMinutes: 60,
      technicianId: "emp-tech-1",
      technicianAssignmentStatus: "confirmed",
    };
    const payloadB = {
      ...payloadA,
      clientId: "cli-2",
      defect: "Pedido simultâneo B",
    };

    const results = await Promise.allSettled([
      createScheduleServer(adminDb, adminOp, payloadA),
      createScheduleServer(adminDb, atendenteOp, payloadB),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    const err = (rejected[0] as PromiseRejectedResult).reason;
    expect(err.statusCode).toBe(409);
    expect(adminDb.listRaw("serviceSchedules")).toHaveLength(1);
  });

  // Cenário 7: Reagendamento com motivo, contador e libertação/atualização de locks
  it("7. Reagenda com motivo obrigatório, liberta locks antigos e atualiza contador/histórico", async () => {
    const originalIso = combineLuandaDateAndTime("2026-12-17", "09:00");
    const created = await createScheduleServer(adminDb, adminOp, {
      clientId: "cli-1",
      origin: "agendamentos",
      locationType: "domicilio",
      serviceType: "reparacao",
      defect: "Placa inverter",
      scheduledDate: originalIso,
      durationMinutes: 60,
      technicianId: "emp-tech-1",
      technicianAssignmentStatus: "confirmed",
    });

    const newIso = combineLuandaDateAndTime("2026-12-17", "15:00");
    // Exige motivo no reagendamento
    await expect(
      updateScheduleServer(adminDb, gerenteOp, created.id, { scheduledDate: newIso })
    ).rejects.toThrow(/motivo do reagendamento/i);

    const rescheduled = await updateScheduleServer(adminDb, gerenteOp, created.id, {
      scheduledDate: newIso,
      reason: "Cliente solicitou passagem para a tarde",
    });

    expect(rescheduled.status).toBe("reagendado");
    expect(rescheduled.rescheduledCount).toBe(1);
    expect(rescheduled.statusHistory?.at(-1)?.reason).toContain("Cliente solicitou");

    // Horário antigo ficou livre para outro agendamento!
    const reuseOldSlot = await createScheduleServer(adminDb, atendenteOp, {
      clientId: "cli-2",
      origin: "agendamentos",
      locationType: "instalacoes_amatec",
      serviceType: "diagnostico",
      defect: "Horário libertado",
      scheduledDate: originalIso,
      durationMinutes: 60,
      technicianId: "emp-tech-1",
      technicianAssignmentStatus: "confirmed",
    });
    expect(reuseOldSlot.id).toBeTruthy();
  });

  // Cenário 8: Cancelamento com motivo obrigatório e libertação dos bloqueios
  it("8. Cancela com motivo obrigatório, liberta schedule_slot_locks e regista autor", async () => {
    const startIso = combineLuandaDateAndTime("2026-12-18", "10:00");
    const created = await createScheduleServer(adminDb, adminOp, {
      clientId: "cli-1",
      origin: "agendamentos",
      locationType: "domicilio",
      serviceType: "reparacao",
      defect: "Diagnóstico",
      scheduledDate: startIso,
      durationMinutes: 60,
      technicianId: "emp-tech-2",
      technicianAssignmentStatus: "confirmed",
    });

    expect(adminDb.listRaw("schedule_slot_locks").length).toBeGreaterThan(0);

    await expect(cancelScheduleServer(adminDb, adminOp, created.id, "")).rejects.toThrow(
      /motivo do cancelamento/i
    );

    const cancelled = await cancelScheduleServer(adminDb, gerenteOp, created.id, "Equipamento reparado antes");
    expect(cancelled.status).toBe("cancelled");
    expect(cancelled.cancellationReason).toBe("Equipamento reparado antes");
    expect(cancelled.cancelledByUid).toBe("op-gerente-1");
    expect(adminDb.listRaw("schedule_slot_locks")).toHaveLength(0);
  });

  // Cenário 9: Portal do cliente sanitizado, atribuição provisória oculta e isolamento entre clientes
  it("9. Sanitiza visão do portal, oculta técnico provisório e bloqueia pedidos de outro cliente", async () => {
    const provisional = await createScheduleServer(adminDb, atendenteOp, {
      clientId: "cli-1",
      origin: "agendamentos",
      locationType: "domicilio",
      serviceType: "reparacao",
      defect: "UPS não segura carga",
      scheduledDate: combineLuandaDateAndTime("2026-12-19", "09:00"),
      technicianId: "emp-tech-1",
      technicianAssignmentStatus: "provisional",
    });

    const employees = adminDb.listRaw("employees") as Employee[];
    const portalPending = buildSanitizedPortalScheduleView(provisional as ServiceSchedule, employees);

    // Pendente / provisório NÃO pode expor técnico como confirmado nem salários/BI/telefones privados!
    expect(portalPending.isPendingConfirmation).toBe(true);
    expect(portalPending.technicianConfirmed).toBe(false);
    expect(portalPending.assignedTechnicians).toHaveLength(0);
    expect(portalPending.technicianAssignmentMessage).toMatch(/Pendente de confirmação/i);

    // Confirmar agendamento & atribuição
    const confirmed = await updateScheduleServer(adminDb, gerenteOp, provisional.id, {
      status: "tecnico_atribuido",
      technicianAssignmentStatus: "confirmed",
      reason: "Equipa confirmada",
    });

    const portalConfirmed = buildSanitizedPortalScheduleView(confirmed as ServiceSchedule, employees);
    expect(portalConfirmed.technicianConfirmed).toBe(true);
    expect(portalConfirmed.assignedTechnicians[0].name).toBe("António Manuel");
    expect(portalConfirmed.assignedTechnicians[0].photoUrl).toBe("https://cdn.amatec.ao/photos/antonio.jpg");
    expect(JSON.stringify(portalConfirmed)).not.toContain("350000"); // sem baseSalary
    expect(JSON.stringify(portalConfirmed)).not.toContain("001122334LA041"); // sem BI
    expect(JSON.stringify(portalConfirmed)).not.toContain("+244 922 111 222"); // sem telefone privado do funcionário

    // Isolamento: cli-2 não pode pedir alteração no agendamento de cli-1
    await expect(
      handlePortalScheduleRequestServer(adminDb, {
        scheduleId: provisional.id,
        requestType: "reschedule",
        reason: "Tentativa cruzada",
        authenticatedClientId: "cli-2",
      })
    ).rejects.toThrow(/Não autorizado/i);

    // Cliente dono cli-1 pode pedir reagendamento
    const portalReq = await handlePortalScheduleRequestServer(adminDb, {
      scheduleId: provisional.id,
      requestType: "reschedule",
      reason: "Posso receber apenas às 14h",
      requestedDate: "2026-12-19",
      requestedTime: "14:00",
      authenticatedClientId: "cli-1",
    });
    expect(portalReq.success).toBe(true);
    expect(portalReq.request.status).toBe("pending");
  });

  // Cenário 10: Notificações idempotentes e estado honesto dos canais externos
  it("10. Evita notificações duplicadas por idempotencyKey e reporta canais não configurados sem simular sucesso", async () => {
    const status = getNotificationChannelStatus();
    expect(status.inApp.configured).toBe(true);
    expect(status.email.status).toBe("not_configured");
    expect(status.whatsapp.status).toBe("not_configured");
    expect(status.sms.status).toBe("not_configured");

    const first = await dispatchScheduleNotificationServer(adminDb, {
      idempotencyKey: "evt_unique_001",
      scheduleId: "sched-x",
      eventType: "portal_change_request",
      title: "Pedido interno de alteração",
      message: "Cliente pediu reagendamento.",
      channels: ["in_app", "email", "whatsapp"],
      recipientEmail: "cliente@mail.ao",
      recipientPhone: "923456789",
      isInternalApproval: true,
    });

    expect(first.alreadyDispatched).toBe(false);
    expect(first.channelResults.email.status).toBe("not_configured");
    expect(first.channelResults.whatsapp.status).toBe("blocked_policy"); // Aprovação interna bloqueada para WhatsApp comercial!

    const second = await dispatchScheduleNotificationServer(adminDb, {
      idempotencyKey: "evt_unique_001",
      scheduleId: "sched-x",
      eventType: "portal_change_request",
      title: "Pedido interno duplicado",
      message: "Não deve duplicar.",
    });

    expect(second.alreadyDispatched).toBe(true);
    expect(adminDb.listRaw("notifications")).toHaveLength(1);
  });

  // Cenário 11: Integração idempotente com Ordens de Serviço e preservação de OS aberta ao concluir agendamento
  it("11. Converte agendamento para OS de forma idempotente e concluir visita não encerra OS aberta", async () => {
    const sched = await createScheduleServer(adminDb, adminOp, {
      clientId: "cli-1",
      origin: "agendamentos",
      locationType: "instalacoes_amatec",
      serviceType: "reparacao",
      defect: "Inversor sem saída AC",
      scheduledDate: combineLuandaDateAndTime("2026-12-22", "09:00"),
      technicianId: "emp-tech-1",
      technicianAssignmentStatus: "confirmed",
    });

    const firstConv = await convertScheduleToOSServer(adminDb, adminOp, sched.id);
    const secondConv = await convertScheduleToOSServer(adminDb, adminOp, sched.id);

    expect(firstConv.alreadyExisted).toBe(false);
    expect(secondConv.alreadyExisted).toBe(true);
    expect(secondConv.serviceOrderId).toBe(firstConv.serviceOrderId);

    // Concluir agendamento vinculado a os-open-1 NÃO altera nem fecha os-open-1
    const schedWithOpenOS = await createScheduleServer(adminDb, adminOp, {
      clientId: "cli-1",
      origin: "ordem_servico",
      serviceOrderId: "os-open-1",
      locationType: "domicilio",
      serviceType: "diagnostico",
      defect: "Recolha técnica",
      scheduledDate: combineLuandaDateAndTime("2026-12-22", "14:00"),
      technicianId: "emp-tech-1",
      technicianAssignmentStatus: "confirmed",
    });

    const completed = await updateScheduleServer(adminDb, tech1Op, schedWithOpenOS.id, {
      status: "concluido",
      observations: "Recolha efetuada, equipamento segue em bancada.",
    });

    expect(completed.status).toBe("concluido");
    const openOSAfter = adminDb.getRaw("serviceOrders", "os-open-1");
    expect(openOSAfter.status).toBe("reparacao"); // OS continua aberta!
  });

  // Cenário 12: Controlo de permissões (RBAC) rigoroso no backend e helpers
  it("12. Aplica RBAC rigoroso para técnico, atendente e gestão", async () => {
    expect(canPerformAction("tecnico", "create_schedule")).toBe(false);
    expect(canPerformAction("tecnico", "cancel_schedule")).toBe(false);
    expect(canPerformAction("atendente", "create_schedule")).toBe(true);
    expect(canPerformAction("atendente", "set_urgent_schedule_priority")).toBe(false);
    expect(canPerformAction("gerente", "set_urgent_schedule_priority")).toBe(true);

    // Técnico não pode criar agendamento no servidor
    await expect(
      createScheduleServer(adminDb, tech1Op, {
        clientId: "cli-1",
        origin: "agendamentos",
        locationType: "instalacoes_amatec",
        serviceType: "diagnostico",
        defect: "Sem permissão",
        scheduledDate: combineLuandaDateAndTime("2026-12-23", "09:00"),
      })
    ).rejects.toThrow(/não tem permissão/i);

    // Atendente não pode definir prioridade urgente
    await expect(
      createScheduleServer(adminDb, atendenteOp, {
        clientId: "cli-1",
        origin: "agendamentos",
        locationType: "instalacoes_amatec",
        serviceType: "diagnostico",
        defect: "Urgência indevida",
        priority: "urgente",
        scheduledDate: combineLuandaDateAndTime("2026-12-23", "09:00"),
      })
    ).rejects.toThrow(/Urgente/i);

    // Técnico atribuído pode passar para em_deslocacao, mas NÃO pode alterar outros campos nem reabrir cancelado
    const sched = await createScheduleServer(adminDb, adminOp, {
      clientId: "cli-1",
      origin: "agendamentos",
      locationType: "domicilio",
      serviceType: "reparacao",
      defect: "Assistência campo",
      scheduledDate: combineLuandaDateAndTime("2026-12-23", "11:00"),
      technicianId: "emp-tech-1",
      technicianAssignmentStatus: "confirmed",
    });

    const onTheWay = await updateScheduleServer(adminDb, tech1Op, sched.id, {
      status: "em_deslocacao",
      observations: "A caminho do cliente",
    });
    expect(onTheWay.status).toBe("em_deslocacao");

    // Outro técnico (não atribuído) é bloqueado
    await expect(
      updateScheduleServer(adminDb, tech2Op, sched.id, { status: "em_atendimento" })
    ).rejects.toThrow(/não tem permissão/i);
  });

  // Cenário 13: Fuso horário Africa/Luanda (+01:00) e retrocompatibilidade de estados legados
  it("13. Mantém consistência no fuso Africa/Luanda e retrocompatibilidade com registos legados", () => {
    const iso = combineLuandaDateAndTime("2026-12-24", "08:30");
    // 08:30 em Luanda (UTC+1) = 07:30 UTC
    expect(iso).toBe("2026-12-24T07:30:00.000Z");
    const extracted = extractLuandaDateAndTime(iso);
    expect(extracted.date).toBe("2026-12-24");
    expect(extracted.time).toBe("08:30");

    expect(normalizeScheduleStatus("pendente")).toBe("pending");
    expect(normalizeScheduleStatus("cancelado")).toBe("cancelled");
    expect(getScheduleStatusMeta("converted").isTerminal).toBe(true);
    expect(canTransitionScheduleStatus("pending", "confirmado", "atendente").allowed).toBe(true);
    expect(generateScheduleCode([{ scheduleNumber: "AG-2026/0009" }], 2026)).toBe("AG-2026/0010");
    expect(computeSlotLockKeys("amatec", ["t1"], iso, computeEndIso(iso, 60))).toHaveLength(2);
  });
});
