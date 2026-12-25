import { describe, expect, it } from "vitest";
import {
  applyCategoryKAnonymity,
  buildZoneComparisonRows,
  computeZoneAnalytics,
  filterRecordsByPeriod,
  findMatchingZoneWithMethod,
  generateCampaignBriefingText,
  getClientCoordinates,
  getZonePeriodLabel,
  isValidLatLng,
  parseCoordinatesValue,
} from "../zoneIntelligence";
import type { Booking, Client, ServiceOrder, ServiceSchedule, Zone } from "../../types";

const zoneTalatona: Zone = {
  id: "z-talatona",
  name: "Talatona",
  center: { lat: -8.9189, lng: 13.1856 },
  radiusKm: 4,
  centerSource: "public_geocode",
  comunaId: "talatona",
  createdAt: "2026-12-01T00:00:00.000Z",
  createdByName: "Admin AmaTec",
};

const zoneTalatonaSul: Zone = {
  id: "z-talatona-sul",
  name: "Talatona Sul",
  center: { lat: -8.945, lng: 13.195 },
  radiusKm: 4,
  centerSource: "manual_pin",
  comunaId: "talatona",
  createdAt: "2026-12-01T00:00:00.000Z",
};

const zoneKilamba: Zone = {
  id: "z-kilamba",
  name: "Kilamba Centro",
  center: { lat: -8.995, lng: 13.256 },
  radiusKm: 5,
  centerSource: "public_geocode",
  comunaId: "kilamba",
  createdAt: "2026-12-01T00:00:00.000Z",
};

function makeClient(id: string, overrides: Partial<Client> = {}): Client {
  return {
    id,
    name: `Cliente ${id}`,
    phone: "923000000",
    createdAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  } as Client;
}

function makeOrder(id: string, clientId: string, overrides: Partial<ServiceOrder> = {}): ServiceOrder {
  return {
    id,
    clientId,
    equipmentType: "Smartphone",
    brand: "Samsung",
    budgetStatus: "aprovado",
    total: 30000,
    createdAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  } as ServiceOrder;
}

describe("zoneIntelligence — validação e correspondência", () => {
  it("valida coordenadas corretamente incluindo 0,0 e rejeitando NaN/fora do limite", () => {
    expect(isValidLatLng(0, 0)).toBe(true);
    expect(isValidLatLng(-8.9189, 13.1856)).toBe(true);
    expect(isValidLatLng(91, 13)).toBe(false);
    expect(isValidLatLng(-8, 181)).toBe(false);
    expect(isValidLatLng(Number.NaN, 13)).toBe(false);

    expect(getClientCoordinates(makeClient("c0", { location: { lat: 0, lng: 0 } }))).toEqual({
      lat: 0,
      lng: 0,
    });
    expect(getClientCoordinates(makeClient("cBad", { location: { lat: 99, lng: 13 } }))).toBeNull();
  });

  it("prioriza GPS mais próximo em zonas sobrepostas", () => {
    const client = makeClient("c1", { location: { lat: -8.944, lng: 13.194 } });
    const os = makeOrder("o1", "c1");
    const map = new Map([[client.id, client]]);

    const match = findMatchingZoneWithMethod(os, map, [zoneTalatona, zoneTalatonaSul]);
    expect(match?.zone.id).toBe("z-talatona-sul");
    expect(match?.method).toBe("gps");
  });

  it("no fallback textual escolhe o nome mais específico e respeita fronteira de palavra", () => {
    const cSul = makeClient("c2", { neighborhood: "Talatona Sul" });
    const osSul = makeOrder("o2", "c2");
    const map = new Map([[cSul.id, cSul]]);

    const match = findMatchingZoneWithMethod(osSul, map, [zoneTalatona, zoneTalatonaSul]);
    expect(match?.zone.id).toBe("z-talatona-sul");
    expect(match?.method).toBe("text");
  });

  it("usa o nome da comuna quando apenas uma zona está associada a essa comuna", () => {
    const cKilamba = makeClient("c3", { neighborhood: "Centralidade do Kilamba, Bloco Q" });
    const osKilamba = makeOrder("o3", "c3");
    const map = new Map([[cKilamba.id, cKilamba]]);

    const match = findMatchingZoneWithMethod(
      osKilamba,
      map,
      [zoneTalatona, zoneKilamba],
      [{ id: "kilamba", communeName: "Centralidade do Kilamba" }]
    );
    expect(match?.zone.id).toBe("z-kilamba");
    expect(match?.method).toBe("text");
  });
});

describe("zoneIntelligence — k-anonimidade e métricas reais", () => {
  it("junta maiúsculas/acentos e suprime 'Outros' quando a soma é menor que k=3", () => {
    const small = applyCategoryKAnonymity({ Samsung: 3, samsung: 2, Apple: 1, Sony: 1 }, 3);
    expect(small).toEqual({ Samsung: 5 });
    expect(small["Outros"]).toBeUndefined();

    const enough = applyCategoryKAnonymity({ Samsung: 4, Apple: 1, Sony: 1, LG: 1 }, 3);
    expect(enough).toEqual({ Samsung: 4, Outros: 3 });
  });

  it("exclui OS/clientes de teste, OS anuladas e clientId vazio", () => {
    const realClients = Array.from({ length: 10 }, (_, i) =>
      makeClient(`real-${i}`, { neighborhood: "Talatona" })
    );
    const fakeClient = makeClient("fake-1", {
      neighborhood: "Talatona",
      isTestData: true,
      isSimulated: true,
    } as any);

    const realOrders = realClients.map((c, i) =>
      makeOrder(`os-${i}`, c.id, {
        brand: i < 4 ? "Samsung" : i < 7 ? "Apple" : i === 7 ? "Sony" : i === 8 ? "LG" : "HP",
        equipmentType: i < 5 ? "Smartphone" : i < 8 ? "Laptop" : "Impressora",
        total: 40000,
      })
    );

    const ignoredOrders = [
      makeOrder("os-test", "real-0", { isTestData: true } as any),
      makeOrder("os-sim", "real-1", { isSimulated: true } as any),
      makeOrder("os-fake-client", fakeClient.id),
      makeOrder("os-cancel", "real-2", { status: "anulado" } as any),
    ];

    const analytics = computeZoneAnalytics(
      zoneTalatona,
      [...realOrders, ...ignoredOrders],
      [...realClients, fakeClient],
      [zoneTalatona]
    );

    expect(analytics.isEligibleForReport).toBe(true);
    expect(analytics.totalServiceOrders).toBe(10);
    expect(analytics.totalUniqueClients).toBe(10);
    expect(analytics.averageServiceValue).toBe(40000);
    expect(analytics.excludedOrdersCount).toBe(4);
    expect(analytics.matchedByTextCount).toBe(10);
    expect(analytics.brandCounts).toEqual({ Samsung: 4, Apple: 3, Outros: 3 });
    expect(analytics.equipmentTypeCounts).toEqual({ Smartphone: 5, Laptop: 3 });
  });

  it("nunca usa 'Outros' nem inventa dados demográficos no briefing sem registo INE", () => {
    const briefing = generateCampaignBriefingText(
      zoneTalatona,
      {
        id: "analytics_z-talatona",
        zoneId: zoneTalatona.id,
        totalServiceOrders: 10,
        totalUniqueClients: 10,
        equipmentTypeCounts: { Outros: 10 },
        brandCounts: { Outros: 10 },
        budgetStatusCounts: { aprovado: 10 },
        averageServiceValue: 35000,
        isEligibleForReport: true,
        lastCalculatedAt: "2026-12-24T00:00:00.000Z",
        matchedByGpsCount: 2,
        matchedByTextCount: 8,
      }
    );

    expect(briefing).not.toContain("Interesses Recomendados: Outros");
    expect(briefing).not.toContain("tecnico de outros");
    expect(briefing).not.toContain("Zona Urbana Luanda");
    expect(briefing).not.toContain("Média-Alta");
    expect(briefing).not.toContain("25 - 60");
    expect(briefing).not.toContain("Residencial urbano");
    expect(briefing).toContain("Sem dados socioeconómicos oficiais INE carregados");
    expect(briefing).toContain("Criada por: Admin AmaTec");
    expect(briefing).toContain("2 por GPS / 8 por morada ou comuna");
  });

  it("bloqueia o briefing quando há menos de 10 clientes únicos", () => {
    const clients = [makeClient("c1", { neighborhood: "Talatona" })];
    const orders = Array.from({ length: 12 }, (_, i) => makeOrder(`o-${i}`, "c1"));
    const analytics = computeZoneAnalytics(zoneTalatona, orders, clients, [zoneTalatona]);

    expect(analytics.isEligibleForReport).toBe(false);
    expect(analytics.totalServiceOrders).toBe(12);
    expect(analytics.totalUniqueClients).toBe(1);
    expect(generateCampaignBriefingText(zoneTalatona, analytics)).toContain("RELATÓRIO BLOQUEADO");
  });
});

describe("zoneIntelligence — integração /agendar (bookings) e agenda interna (serviceSchedules)", () => {
  it("faz parse de gpsCoordinates em string e objeto", () => {
    expect(parseCoordinatesValue("-8.9189, 13.1856")).toEqual({ lat: -8.9189, lng: 13.1856 });
    expect(parseCoordinatesValue({ lat: -8.92, lng: 13.19 })).toEqual({ lat: -8.92, lng: 13.19 });
    expect(parseCoordinatesValue("invalid")).toBeNull();
    expect(parseCoordinatesValue("99, 13")).toBeNull();
  });

  it("inclui bookings e serviceSchedules sem duplicar registos convertidos em OS", () => {
    const clients = [
      makeClient("c1", { neighborhood: "Talatona", phone: "923111001" }),
      makeClient("c2", { neighborhood: "Talatona", phone: "923111002" }),
    ];

    const orders: ServiceOrder[] = [
      makeOrder("os-1", "c1", { osNumber: "OS-001", total: 50000 }),
    ];

    const schedules: ServiceSchedule[] = [
      // Já convertido em OS-001 — NÃO deve duplicar
      {
        id: "sched-converted",
        clientId: "c1",
        clientName: "Cliente 1",
        scheduledDate: "2026-12-20T09:00:00.000Z",
        device: "Smartphone",
        equipmentBrand: "Samsung",
        defect: "Ecrã",
        observations: "",
        status: "concluido",
        createdAt: "2026-12-19T00:00:00.000Z",
        originBookingId: "bk-converted",
        serviceOrderId: "os-1",
        addressDetails: { neighborhood: "Talatona" },
      } as ServiceSchedule,
      // Ainda não convertido — deve contar (cliente c2)
      {
        id: "sched-open",
        clientId: "c2",
        clientName: "Cliente 2",
        scheduledDate: "2026-12-21T09:00:00.000Z",
        device: "Laptop",
        equipmentType: "Laptop",
        equipmentBrand: "Dell",
        defect: "Bateria",
        observations: "",
        status: "confirmado",
        createdAt: "2026-12-20T00:00:00.000Z",
        addressDetails: { coordinates: { lat: -8.919, lng: 13.186 } },
      } as ServiceSchedule,
    ];

    const bookings: Booking[] = [
      // Ligado ao sched-converted — NÃO deve duplicar
      {
        id: "bk-converted",
        clientName: "Cliente 1",
        clientPhone: "923111001",
        status: "confirmado",
        address: "Talatona",
        createdAt: "2026-12-18T00:00:00.000Z",
      },
      // Mesmo telefone de c1 sem clientId — conta como pedido mas NÃO aumenta clientes únicos
      {
        id: "bk-repeat-c1",
        clientName: "Cliente 1",
        clientPhone: "923111001",
        deviceType: "Smartphone",
        deviceBrand: "Samsung",
        gpsCoordinates: "-8.919, 13.186",
        source: "web",
        status: "pendente",
        createdAt: "2026-12-22T00:00:00.000Z",
      },
      // Novo cliente por telefone (8 clientes diferentes adicionais -> total 10 clientes diferentes)
      ...Array.from({ length: 8 }, (_, i) => ({
        id: `bk-new-${i}`,
        clientName: `Novo ${i}`,
        clientPhone: `92399900${i}`,
        deviceType: "Smartphone",
        deviceBrand: "Samsung",
        gpsCoordinates: "-8.9189, 13.1856",
        source: "web" as const,
        status: "pendente" as const,
        createdAt: "2026-12-23T00:00:00.000Z",
      })),
    ];

    const analytics = computeZoneAnalytics(
      zoneTalatona,
      orders,
      clients,
      [zoneTalatona],
      [],
      bookings,
      schedules
    );

    expect(analytics.serviceOrdersCount).toBe(1);
    expect(analytics.schedulesCount).toBe(1);
    expect(analytics.bookingsCount).toBe(9); // bk-converted ignorado
    expect(analytics.totalServiceOrders).toBe(11);
    expect(analytics.totalUniqueClients).toBe(10); // c1, c2 + 8 novos (bk-repeat-c1 colapsado em c1)
    expect(analytics.isEligibleForReport).toBe(true);
    expect(analytics.matchedByGpsCount).toBe(10);
    expect(analytics.matchedByTextCount).toBe(1);
    expect(analytics.channelCounts).toEqual({ web: 9 });

    const briefing = generateCampaignBriefingText(zoneTalatona, analytics, undefined, getZonePeriodLabel("30d"));
    expect(briefing).toContain("1 OS / 9 agendamentos online / 1 agenda interna");
    expect(briefing).toContain("Canais de Origem (k ≥ 3): web");
    expect(briefing).toContain("Período: Últimos 30 dias");
  });

  it("filtra registos por período (30d/90d/365d/all) ignorando datas inválidas em janelas finitas", () => {
    const nowMs = Date.parse("2026-12-24T12:00:00.000Z");
    const items = [
      { id: "recente", createdAt: "2026-12-10T00:00:00.000Z" },
      { id: "60d", createdAt: "2026-10-20T00:00:00.000Z" },
      { id: "antigo", createdAt: "2024-01-01T00:00:00.000Z" },
      { id: "sem-data" },
      { id: "firestore-ts", createdAt: { seconds: Math.floor(Date.parse("2026-12-20T00:00:00.000Z") / 1000) } },
    ];

    expect(filterRecordsByPeriod(items, "30d", nowMs).map((i) => i.id)).toEqual(["recente", "firestore-ts"]);
    expect(filterRecordsByPeriod(items, "90d", nowMs).map((i) => i.id)).toEqual(["recente", "60d", "firestore-ts"]);
    expect(filterRecordsByPeriod(items, "365d", nowMs).map((i) => i.id)).toEqual(["recente", "60d", "firestore-ts"]);
    expect(filterRecordsByPeriod(items, "all", nowMs)).toHaveLength(5);
  });

  it("ordena comparação de zonas colocando desbloqueadas primeiro e ocultando destaques abaixo de 10 clientes", () => {
    const zoneKilamba: Zone = {
      id: "z-kilamba",
      name: "Kilamba",
      center: { lat: -8.995, lng: 13.256 },
      radiusKm: 3,
      centerSource: "public_geocode",
      comunaId: "kilamba",
      createdAt: "2026-12-01T00:00:00.000Z",
    };

    const talatonaClients = Array.from({ length: 10 }, (_, i) =>
      makeClient(`tc-${i}`, { neighborhood: "Talatona" })
    );
    const kilambaClients = Array.from({ length: 2 }, (_, i) =>
      makeClient(`kc-${i}`, { neighborhood: "Kilamba" })
    );
    const allOrders = [
      ...talatonaClients.map((c, i) =>
        makeOrder(`tos-${i}`, c.id, { equipmentType: "Smartphone", brand: "Samsung", total: 40000 })
      ),
      ...kilambaClients.map((c, i) =>
        makeOrder(`kos-${i}`, c.id, { equipmentType: "Laptop", brand: "HP", total: 80000 })
      ),
    ];

    const rows = buildZoneComparisonRows(
      [zoneKilamba, zoneTalatona],
      allOrders,
      [...talatonaClients, ...kilambaClients]
    );

    expect(rows[0].zone.id).toBe("z-talatona");
    expect(rows[0].analytics.isEligibleForReport).toBe(true);
    expect(rows[0].topEquipment).toBe("Smartphone (10)");
    expect(rows[0].topBrand).toBe("Samsung (10)");
    expect(rows[0].missingClients).toBe(0);

    expect(rows[1].zone.id).toBe("z-kilamba");
    expect(rows[1].analytics.isEligibleForReport).toBe(false);
    expect(rows[1].topEquipment).toBeNull();
    expect(rows[1].topBrand).toBeNull();
    expect(rows[1].missingClients).toBe(8);
  });
});


