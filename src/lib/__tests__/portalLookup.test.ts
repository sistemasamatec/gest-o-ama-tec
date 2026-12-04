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

      return {
        where(field: string, op: string, value: any) {
          return makeQuery([{ field, op, value }]);
        },
        orderBy() {
          return makeQuery([]);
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
    expect(isAdminPermissionError({ message: "Could not load the default credentials" })).toBe(true);
    expect(isAdminPermissionError({ message: "Not found" })).toBe(false);
  });
});
