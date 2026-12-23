/**
 * Listas que o sistema lê em tempo real só até um limite (ex.: as 100 mais recentes).
 * "Carregar mais" vai buscar as páginas seguintes e junta-as à lista sem mexer nos listeners.
 * Sem dependências do Firebase, para o store as poder usar.
 */
export type PagedKey =
  | "invoices"
  | "serviceOrders"
  | "equipment"
  | "stock"
  | "purchaseOrders"
  | "suppliers";

export const PAGED_KEYS: PagedKey[] = [
  "invoices",
  "serviceOrders",
  "equipment",
  "stock",
  "purchaseOrders",
  "suppliers",
];

/** Nome da lista no store (a coleção "serviceOrders" vive em `orders`). */
export const STORE_FIELD: Record<PagedKey, "invoices" | "orders" | "equipment" | "stock" | "purchaseOrders" | "suppliers"> = {
  invoices: "invoices",
  serviceOrders: "orders",
  equipment: "equipment",
  stock: "stock",
  purchaseOrders: "purchaseOrders",
  suppliers: "suppliers",
};

/** Têm de coincidir com a consulta em tempo real feita em App.tsx. */
export const PAGE_CONFIG: Record<
  PagedKey,
  { order?: { field: string; dir: "asc" | "desc" }; baseLimit: number; pageSize: number }
> = {
  invoices: { order: { field: "createdAt", dir: "desc" }, baseLimit: 100, pageSize: 100 },
  serviceOrders: { order: { field: "createdAt", dir: "desc" }, baseLimit: 100, pageSize: 100 },
  equipment: { baseLimit: 100, pageSize: 100 },
  stock: { baseLimit: 100, pageSize: 100 },
  purchaseOrders: { order: { field: "date", dir: "desc" }, baseLimit: 100, pageSize: 100 },
  suppliers: { baseLimit: 100, pageSize: 100 },
};

/** Junta a lista em tempo real com as páginas extra, sem duplicados (a lista em tempo real manda). */
export function mergeById<T extends { id?: string }>(base: T[], extra: T[]): T[] {
  if (!extra || extra.length === 0) return base;
  const ids = new Set(base.map((b) => b.id));
  const out = base.slice();
  for (const e of extra) {
    if (!ids.has(e.id)) {
      ids.add(e.id);
      out.push(e);
    }
  }
  return out;
}

/** `cursor` = último documento já carregado (para continuar a partir dele). Vive no store, por isso é limpo com ele. */
export type PagedMeta = { loading: boolean; exhausted: boolean; cursor?: unknown };
