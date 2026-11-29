/**
 * Implementação de ReviewStore sobre o Firestore (Admin SDK).
 * Escreve só nas coleções novas de avaliações; lê (sem alterar) serviceOrders,
 * serviceSchedules, clients e employees existentes.
 */
import type { Firestore, Query } from "firebase-admin/firestore";
import type {
  AuditEntry,
  ClientLike,
  EmployeeLike,
  PublicationStatus,
  ReputationAggregate,
  ReviewSettings,
  ReviewStore,
  ScheduleLike,
  ServiceOrderLike,
  TechnicianReview,
} from "./technicianReviews.ts";

export const REVIEWS_COLLECTION = "technicianReviews";
export const REPUTATION_COLLECTION = "technicianReputation";
export const AUDIT_COLLECTION = "technicianReviewAudit";

function safeId(id: string): boolean {
  return typeof id === "string" && id.length > 0 && id.length < 300 && !id.includes("/");
}

export function createFirestoreReviewStore(db: Firestore): ReviewStore {
  const getDoc = async <T>(col: string, id: string): Promise<T | null> => {
    if (!safeId(id)) return null;
    const snap = await db.collection(col).doc(id).get();
    return snap.exists ? ({ id: snap.id, ...(snap.data() as object) } as T) : null;
  };

  return {
    getServiceOrder: (id) => getDoc<ServiceOrderLike>("serviceOrders", id),
    getSchedule: (id) => getDoc<ScheduleLike>("serviceSchedules", id),
    getClient: (id) => getDoc<ClientLike>("clients", id),
    getEmployee: (id) => getDoc<EmployeeLike>("employees", id),

    async findEmployeesByName(name) {
      const snap = await db.collection("employees").where("name", "==", name).limit(3).get();
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) } as EmployeeLike));
    },

    getReview: (id) => getDoc<TechnicianReview>(REVIEWS_COLLECTION, id),

    async createReviewIfAbsent(review) {
      const { id, ...data } = review;
      try {
        // `create` falha atomicamente com ALREADY_EXISTS — garante 1 avaliação por técnico/OS
        // mesmo com pedidos concorrentes.
        await db.collection(REVIEWS_COLLECTION).doc(id).create(data);
        return true;
      } catch (err: any) {
        if (err?.code === 6 || /already exists/i.test(String(err?.message))) return false;
        throw err;
      }
    },

    async updateReview(id, patch) {
      const { id: _ignored, ...data } = patch as TechnicianReview;
      await db.collection(REVIEWS_COLLECTION).doc(id).update(data as Record<string, unknown>);
    },

    async listReviewsByTechnician(employeeId) {
      const snap = await db.collection(REVIEWS_COLLECTION).where("technicianId", "==", employeeId).get();
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) } as TechnicianReview));
    },

    async listReviewsByServiceOrder(serviceOrderId) {
      const snap = await db.collection(REVIEWS_COLLECTION).where("serviceOrderId", "==", serviceOrderId).get();
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) } as TechnicianReview));
    },

    async listReviews({ technicianId, osNumber, publicationStatus, limit }) {
      // Apenas filtros de igualdade num campo para não exigir índices compostos novos;
      // os restantes filtros e a ordenação são aplicados em memória.
      let q: Query = db.collection(REVIEWS_COLLECTION);
      if (technicianId) q = q.where("technicianId", "==", technicianId);
      else if (osNumber) q = q.where("osNumber", "==", osNumber);
      else if (publicationStatus) q = q.where("publicationStatus", "==", publicationStatus);
      const snap = await q.limit(500).get();
      let list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) } as TechnicianReview));
      if (osNumber) list = list.filter((r) => r.osNumber === osNumber);
      if (publicationStatus) list = list.filter((r) => r.publicationStatus === (publicationStatus as PublicationStatus));
      list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      return list.slice(0, limit);
    },

    getReputation: (id) => getDoc<ReputationAggregate>(REPUTATION_COLLECTION, id),

    async setReputation(employeeId, aggregate: ReputationAggregate) {
      await db.collection(REPUTATION_COLLECTION).doc(employeeId).set(aggregate);
    },

    async appendAudit(entry: AuditEntry) {
      await db.collection(AUDIT_COLLECTION).add(entry);
    },

    async getSettings(): Promise<ReviewSettings> {
      const snap = await db.collection("settings").doc("technicianReviews").get();
      const data = snap.exists ? snap.data() || {} : {};
      return { preModeration: data.preModeration === true };
    },

    async recomputeReputationAtomically(employeeId, compute) {
      if (!safeId(employeeId)) return null;
      return db.runTransaction(async (tx) => {
        const empSnap = await tx.get(db.collection("employees").doc(employeeId));
        if (!empSnap.exists) return null;
        const reviewsSnap = await tx.get(db.collection(REVIEWS_COLLECTION).where("technicianId", "==", employeeId));
        const employee = { id: empSnap.id, ...(empSnap.data() as object) } as EmployeeLike;
        const reviews = reviewsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as object) } as TechnicianReview));
        const agg = compute(employee, reviews);
        tx.set(db.collection(REPUTATION_COLLECTION).doc(employeeId), agg);
        return agg;
      });
    },
  };
}
