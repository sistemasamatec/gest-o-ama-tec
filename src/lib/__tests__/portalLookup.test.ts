import { describe, it, expect } from "vitest";
import {
  isAdminPermissionError,
  lookupPortalRecordServer,
  resolvePortalClientContact,
} from "../../../server/lib/portalLookup";

interface MockDoc {
  id: string;
  data: Record<string, any>;
}

function createMockAdminDb(collections: Record<string, MockDoc[]>) {
  return {
    collection(colName: string) {
      const rows = collections[colName] || [];

      const makeQuery = (filters: Array<{ field: string; op: string; value: any }>, maxLimit?: number) => ({
        where(field: string, op: string, value: any) {
          return makeQuery([...filters, { field, op, value }], maxLimit);
        },
        orderBy() {
          return makeQuery(filters, maxLimit);
        },
        limit(n: number) {
          return makeQuery(filters, n);
        },
        async get() {
          let matched = rows.filter((row) =>
            filters.every((f) => {
              const val = row.data[f.field];
              if (f.op === "==") return val === f.value;
              if (f.op === "in" && Array.isArray(f.value)) return f.value.includes(val);
              return false;
            })
          );
          if (typeof maxLimit === "number") {
            matched = matched.slice(0, maxLimit);
          }
          const docs = matched.map((m) => ({
            id: m.id,
            exists: true,
            ref: { id: m.id, colName },
            data: () => ({ ...m.data }),
          }));
          return {
            empty: docs.length === 0,
            docs,
          };
        },
      });

      const makeOrderedQuery = (orderField: string, maxLimit?: number) => ({
        where(field: string, op: string, value: any) {
          return makeQuery([{ field, op, value }], maxLimit);
        },
        orderBy(f: string) {
          return makeOrderedQuery(f, maxLimit);
        },
        limit(n: number) {
          return makeOrderedQuery(orderField, n);
        },
        async get() {
          // Simula o comportamento real do Firestore: orderBy exclui documentos sem o campo
          let matched = rows.filter((row) => row.data[orderField] !== undefined);
          if (typeof maxLimit === "number") {
            matched = matched.slice(0, maxLimit);
          }
          const docs = matched.map((m) => ({
            id: m.id,
            exists: true,
            ref: { id: m.id, colName },
            data: () => ({ ...m.data }),
          }));
          return {
            empty: docs.length === 0,
            docs,
          };
        },
      });

      return {
        where(field: string, op: string, value: any) {
          return makeQuery([{ field, op, value }]);
        },
        orderBy(field: string) {
          return makeOrderedQuery(field);
        },
        limit(n: number) {
          return makeQuery([], n);
        },
        doc(docId: string) {
          return {
            id: docId,
            async get() {
              const found = rows.find((r) => r.id === docId);
              return {
                id: docId,
                exists: Boolean(found),
                ref: { id: docId, colName },
                data: () => (found ? { ...found.data } : undefined),
              };
            },
          };
        },
      };
    },
  };
}

describe("Server Portal Lookup (lookupPortalRecordServer & resolvePortalClientContact)", () => {
  it("locates OS-ATPS2026/0038 across serviceOrders regardless of prefix/separator variation", async () => {
    const adminDb = createMockAdminDb({
      serviceOrders: [
        {
          id: "os_doc_38",
          data: {
            osNumber: "ATPS2026/0038",
            clientId: "cli_38",
            clientName: "Maria João",
            status: "reparacao",
          },
        },
      ],
      serviceSchedules: [],
      bookings: [],
      clients: [
        {
          id: "cli_38",
          data: {
            name: "Maria João",
            phone: "923456789",
            whatsapp: "923456789",
          },
        },
      ],
    });

    const res = await lookupPortalRecordServer(adminDb, "OS-ATPS2026/0038");
    expect(res).not.toBeNull();
    expect(res?.docType).toBe("order");
    expect(res?.collectionName).toBe("serviceOrders");
    expect(res?.foundDoc.id).toBe("os_doc_38");

    // Deve resolver o telefone a partir de clients/{clientId} mesmo quando clientPhone não está denormalizado na OS
    const contact = await resolvePortalClientContact(adminDb, res?.foundDoc);
    expect(contact.clientPhone).toBe("923456789");
    expect(contact.clientName).toBe("Maria João");
  });

  it("locates legacy orders without createdAt, mixed-case doc IDs, and schedules converted to OS", async () => {
    const adminDb = createMockAdminDb({
      serviceOrders: [
        {
          id: "OsMixedCaseId99",
          data: {
            osNumber: "OS - ATPS 2026 / 0077",
            clientId: "cli_legacy",
          },
        },
        {
          id: "os_from_sched",
          data: {
            osNumber: "OS-ATPS2026/0088",
            clientId: "cli_1",
            createdAt: "2026-06-01T10:00:00Z",
          },
        },
      ],
      serviceSchedules: [
        {
          id: "sched_conv",
          data: {
            scheduleNumber: "AG-2026/0088",
            serviceOrderId: "os_from_sched",
            clientId: "cli_1",
          },
        },
      ],
      bookings: [],
    });

    const byMixedId = await lookupPortalRecordServer(adminDb, "OsMixedCaseId99");
    expect(byMixedId?.foundDoc.id).toBe("OsMixedCaseId99");
    expect(byMixedId?.docType).toBe("order");

    const byLegacySpacing = await lookupPortalRecordServer(adminDb, "OS-ATPS2026/0077");
    expect(byLegacySpacing?.foundDoc.id).toBe("OsMixedCaseId99");

    const byConvertedSched = await lookupPortalRecordServer(adminDb, "AG-2026/0088");
    expect(byConvertedSched?.docType).toBe("order");
    expect(byConvertedSched?.collectionName).toBe("serviceOrders");
    expect(byConvertedSched?.foundDoc.id).toBe("os_from_sched");
  });

  it("falls back to serviceSchedules and bookings when OS does not exist yet", async () => {
    const adminDb = createMockAdminDb({
      serviceOrders: [],
      serviceSchedules: [
        {
          id: "sched_1",
          data: {
            scheduleNumber: "AG-2026/0038",
            osNumber: "OS-ATPS2026/0038",
            clientId: "cli_1",
            clientPhone: "930372597",
          },
        },
      ],
      bookings: [
        {
          id: "bk_99",
          data: {
            bookingNumber: "BK-2026/0099",
            clientName: "Carlos Silva",
            phone: "951158866",
          },
        },
      ],
    });

    const schedRes = await lookupPortalRecordServer(adminDb, "os-atps2026/0038");
    expect(schedRes?.docType).toBe("schedule");
    expect(schedRes?.collectionName).toBe("serviceSchedules");
    expect(schedRes?.foundDoc.id).toBe("sched_1");

    const bkRes = await lookupPortalRecordServer(adminDb, "BK-2026/0099");
    expect(bkRes?.docType).toBe("schedule");
    expect(bkRes?.collectionName).toBe("bookings");
    expect(bkRes?.foundDoc.osNumber).toBe("BK-2026/0099");
  });

  it("propagates Firestore Admin permission errors so server returns 503 instead of false 404", async () => {
    const deniedDb = {
      collection() {
        return {
          where() {
            return {
              limit() {
                return {
                  async get() {
                    const err: any = new Error("7 PERMISSION_DENIED: Missing or insufficient permissions.");
                    err.code = 7;
                    throw err;
                  },
                };
              },
            };
          },
        };
      },
    };

    await expect(lookupPortalRecordServer(deniedDb, "OS-ATPS2026/0038")).rejects.toThrow(/PERMISSION_DENIED/);
    expect(isAdminPermissionError({ code: 7, message: "7 PERMISSION_DENIED" })).toBe(true);
    expect(isAdminPermissionError({ code: 16, message: "UNAUTHENTICATED" })).toBe(true);
    expect(isAdminPermissionError({ code: "auth/insufficient-permission", message: "Insufficient permission" })).toBe(true);
    expect(isAdminPermissionError({ code: "app/invalid-credential", message: "Invalid credential" })).toBe(true);
    expect(isAdminPermissionError({ message: "Could not load the default credentials" })).toBe(true);
    expect(isAdminPermissionError({ message: "Not found" })).toBe(false);
  });
});
