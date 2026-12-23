import { useAppStore } from "../store";
import { collection, getDocs, limit, orderBy, query, startAfter, Timestamp } from "firebase/firestore";
import type { QueryDocumentSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import { PAGE_CONFIG, PagedKey } from "./pagedLists";

const iso = (v: any) => (v instanceof Timestamp ? v.toDate().toISOString() : v);
const isoDate = (v: any) => (v instanceof Timestamp ? v.toDate().toISOString().split("T")[0] : v);

/** Mesmo mapeamento dos listeners em tempo real de App.tsx. */
const MAPPERS: Record<PagedKey, (doc: QueryDocumentSnapshot) => any> = {
  invoices: (doc) => {
    const d: any = doc.data();
    return { id: doc.id, ...d, date: isoDate(d.date), dueDate: isoDate(d.dueDate) };
  },
  serviceOrders: (doc) => {
    const d: any = doc.data();
    return { id: doc.id, ...d, createdAt: iso(d.createdAt), updatedAt: iso(d.updatedAt) };
  },
  equipment: (doc) => ({ id: doc.id, ...(doc.data() as any) }),
  stock: (doc) => ({ id: doc.id, ...(doc.data() as any) }),
  purchaseOrders: (doc) => ({ id: doc.id, ...(doc.data() as any) }),
  suppliers: (doc) => ({ id: doc.id, ...(doc.data() as any) }),
};

/** Vai buscar a página seguinte de uma lista e junta-a à que o utilizador já vê. */
export async function loadMore(key: PagedKey): Promise<void> {
  const st = useAppStore.getState();
  const meta = st.pagedMeta[key];
  if (meta?.loading || meta?.exhausted) return;
  st.setPagedMeta(key, { loading: true });
  try {
    const cfg = PAGE_CONFIG[key];
    const order = cfg.order ? [orderBy(cfg.order.field, cfg.order.dir)] : [];
    let docs: QueryDocumentSnapshot[];
    let done = false;
    const cursor = meta?.cursor as QueryDocumentSnapshot | undefined;
    let nextCursor: QueryDocumentSnapshot | undefined = cursor;
    if (!cursor) {
      // 1.ª vez: lê as já visíveis + a página seguinte e guarda só as novas
      const snap = await getDocs(query(collection(db, key), ...order, limit(cfg.baseLimit + cfg.pageSize)));
      docs = snap.docs.slice(cfg.baseLimit);
      if (snap.docs.length > 0) nextCursor = snap.docs[snap.docs.length - 1];
      done = snap.docs.length < cfg.baseLimit + cfg.pageSize;
    } else {
      const snap = await getDocs(query(collection(db, key), ...order, startAfter(cursor), limit(cfg.pageSize)));
      docs = snap.docs;
      if (docs.length > 0) nextCursor = docs[docs.length - 1];
      done = docs.length < cfg.pageSize;
    }
    useAppStore.getState().addPagedExtra(key, docs.map(MAPPERS[key]));
    useAppStore.getState().setPagedMeta(key, { loading: false, exhausted: done, cursor: nextCursor });
  } catch (e) {
    console.error(`[loadMore] ${key}:`, e);
    useAppStore.getState().setPagedMeta(key, { loading: false });
    throw e;
  }
}

/** Estado do botão "Carregar mais" de uma lista. */
export function usePagedStatus(key: PagedKey) {
  const baseCount = useAppStore((s) => (s.pagedBase[key] ?? []).length);
  const loading = useAppStore((s) => s.pagedMeta[key]?.loading ?? false);
  const exhausted = useAppStore((s) => s.pagedMeta[key]?.exhausted ?? false);
  const hasMore = !exhausted && baseCount >= PAGE_CONFIG[key].baseLimit;
  return { hasMore, loading };
}
