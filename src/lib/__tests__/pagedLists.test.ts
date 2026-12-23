import { describe, it, expect, vi, beforeEach } from "vitest";

// --- Firestore simulado: 250 faturas ordenadas (id inv-0 ... inv-249) ---
vi.mock("../../firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => {
  class Timestamp {
    constructor(private iso: string) {}
    toDate() { return new Date(this.iso); }
  }
  const mkdoc = (i: number) => ({
    id: `inv-${i}`,
    data: () => ({ number: i, date: new Timestamp("2026-03-05T10:00:00Z"), createdAt: new Timestamp("2026-03-05T10:00:00Z") }),
  });
  const ALL = Array.from({ length: 250 }, (_, i) => mkdoc(i));
  return {
    Timestamp,
    collection: (_db: any, name: string) => ({ name }),
    orderBy: (f: string, d: string) => ({ type: "orderBy", f, d }),
    limit: (n: number) => ({ type: "limit", n }),
    startAfter: (doc: any) => ({ type: "startAfter", doc }),
    query: (col: any, ...c: any[]) => ({ col, c }),
    getDocs: async (q: any) => {
      const lim = q.c.find((x: any) => x.type === "limit").n;
      const sa = q.c.find((x: any) => x.type === "startAfter");
      const start = sa ? ALL.findIndex((d) => d.id === sa.doc.id) + 1 : 0;
      return { docs: ALL.slice(start, start + lim) };
    },
  };
});

import { mergeById } from "../pagedLists";
import { useAppStore } from "../../store";
import { loadMore } from "../loadMore";

const inv = (n: number) => ({ id: `inv-${n}`, number: n } as any);

beforeEach(() => {
  useAppStore.setState({ invoices: [], pagedBase: {}, pagedExtra: {}, pagedMeta: {} } as any);
});

describe("mergeById", () => {
  it("mantém a lista em tempo real e acrescenta só o que falta", () => {
    const r = mergeById([inv(1), inv(2)], [inv(2), inv(3)]);
    expect(r.map((x) => x.id)).toEqual(["inv-1", "inv-2", "inv-3"]);
  });
  it("sem páginas extra devolve a própria lista", () => {
    const base = [inv(1)];
    expect(mergeById(base, [])).toBe(base);
  });
});

describe("store: páginas extra sobrevivem às atualizações em tempo real", () => {
  it("setInvoices mantém as páginas já carregadas", () => {
    const s = useAppStore.getState();
    s.setInvoices([inv(0), inv(1)]);
    s.addPagedExtra("invoices", [inv(2), inv(3)]);
    expect(useAppStore.getState().invoices.map((x: any) => x.id)).toEqual(["inv-0", "inv-1", "inv-2", "inv-3"]);
    // o listener volta a disparar (ex.: uma fatura mudou)
    useAppStore.getState().setInvoices([{ ...inv(0), edited: true }, inv(1)]);
    const out = useAppStore.getState().invoices as any[];
    expect(out).toHaveLength(4);
    expect(out[0].edited).toBe(true);
  });
  it("uma lista nova (ordens) usa o campo certo do store", () => {
    const s = useAppStore.getState();
    s.setOrders([{ id: "o1" } as any]);
    s.addPagedExtra("serviceOrders", [{ id: "o2" }]);
    expect(useAppStore.getState().orders.map((x: any) => x.id)).toEqual(["o1", "o2"]);
  });
});

describe("loadMore", () => {
  it("1.ª página: lê as 100 visíveis + 100 novas e guarda só as novas, com datas convertidas", async () => {
    useAppStore.getState().setInvoices(Array.from({ length: 100 }, (_, i) => inv(i)));
    await loadMore("invoices");
    const st = useAppStore.getState();
    expect(st.invoices).toHaveLength(200);
    expect((st.invoices[100] as any).id).toBe("inv-100");
    expect((st.invoices[100] as any).date).toBe("2026-03-05"); // Timestamp -> AAAA-MM-DD
    expect(st.pagedMeta.invoices?.exhausted).toBe(false);
  });
  it("2.ª página continua do último documento e termina quando há menos que uma página", async () => {
    useAppStore.getState().setInvoices(Array.from({ length: 100 }, (_, i) => inv(i)));
    await loadMore("invoices");
    await loadMore("invoices");
    const st = useAppStore.getState();
    expect(st.invoices).toHaveLength(250); // 100 + 100 + 50
    expect(new Set(st.invoices.map((x: any) => x.id)).size).toBe(250); // sem duplicados
    expect(st.pagedMeta.invoices?.exhausted).toBe(true);
    // já não vai buscar mais
    await loadMore("invoices");
    expect(useAppStore.getState().invoices).toHaveLength(250);
  });
});
