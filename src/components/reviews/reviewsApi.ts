/**
 * Cliente HTTP do sistema de avaliação de técnicos.
 * Todas as leituras/escritas passam pela API do servidor (server/lib/reviews);
 * o frontend nunca escreve diretamente nas coleções de avaliações.
 */
import { auth } from "../../firebase";

export type CategoryKey = "competence" | "punctuality" | "professionalism" | "quality";

export const CATEGORY_LABELS: Record<CategoryKey, string> = {
  competence: "Competência técnica",
  punctuality: "Pontualidade",
  professionalism: "Educação e profissionalismo",
  quality: "Qualidade do serviço realizado",
};

export const STAR_LABELS: Record<number, string> = {
  1: "Muito insatisfeito",
  2: "Insatisfeito",
  3: "Satisfatório",
  4: "Muito bom",
  5: "Excelente",
};

export interface PublicTechnicianProfile {
  employeeId: string;
  name: string;
  photoUrl: string | null;
  specialty: string;
  average: number;
  count: number;
  distribution: Record<"1" | "2" | "3" | "4" | "5", number>;
  categoryAverages: Partial<Record<CategoryKey, number>>;
  lastReviewAt: string | null;
  featuredComment: { text: string; rating: number; createdAt: string; authorDisplayName: string } | null;
  isNew: boolean;
  participationRole?: "principal" | "auxiliar";
}

export interface PublicReview {
  id: string;
  rating: number;
  categories: Partial<Record<CategoryKey, number>>;
  comment: string;
  commentHidden: boolean;
  createdAt: string;
  serviceDate: string | null;
  authorDisplayName: string;
  officialResponse: { text: string; authorLabel: string; createdAt: string } | null;
}

export interface EligibleTechnician {
  employeeId: string;
  name: string;
  photoUrl: string | null;
  specialty: string;
  participationRole: "principal" | "auxiliar";
  alreadyReviewed: boolean;
}

export interface Eligibility {
  serviceOrderId: string;
  osNumber: string;
  serviceDate: string | null;
  technicians: EligibleTechnician[];
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => null) : null;
  if (!token) throw new ApiError(401, "Sessão expirada. Inicie sessão novamente no portal.");
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data?.error || "Ocorreu um erro. Tente novamente.", data?.code);
  return data as T;
}

const enc = encodeURIComponent;

export const reviewsApi = {
  eligibility: (serviceOrderId: string) => request<Eligibility>(`/api/portal/reviews/eligibility/${enc(serviceOrderId)}`),
  submit: (body: {
    serviceOrderId: string;
    technicianId: string;
    rating: number;
    categories?: Partial<Record<CategoryKey, number>>;
    comment?: string;
  }) => request<{ id: string; publicationStatus: string }>(`/api/portal/reviews`, { method: "POST", body: JSON.stringify(body) }),
  report: (reviewId: string, reason: string) =>
    request<{ ok: true }>(`/api/portal/reviews/${enc(reviewId)}/report`, { method: "POST", body: JSON.stringify({ reason }) }),
  serviceOrderTechnicians: (serviceOrderId: string) =>
    request<{ technicians: PublicTechnicianProfile[] }>(`/api/portal/service-orders/${enc(serviceOrderId)}/technicians`),
  scheduleTechnicians: (scheduleId: string) =>
    request<{ technicians: PublicTechnicianProfile[] }>(`/api/portal/schedules/${enc(scheduleId)}/technicians`),
  reputation: (employeeId: string) => request<PublicTechnicianProfile>(`/api/portal/technicians/${enc(employeeId)}/reputation`),
  reviews: (employeeId: string, before?: string) =>
    request<{ reviews: PublicReview[]; nextCursor: string | null }>(
      `/api/portal/technicians/${enc(employeeId)}/reviews?limit=10${before ? `&before=${enc(before)}` : ""}`
    ),

  // Administração
  adminList: (params: { technicianId?: string; osNumber?: string; status?: string }) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v && q.set(k, v));
    return request<{ reviews: AdminReview[] }>(`/api/admin/technician-reviews?${q.toString()}`);
  },
  adminModerate: (id: string, action: string, reason: string) =>
    request<{ ok: true }>(`/api/admin/technician-reviews/${enc(id)}/moderate`, { method: "POST", body: JSON.stringify({ action, reason }) }),
  adminRespond: (id: string, text: string) =>
    request<{ ok: true }>(`/api/admin/technician-reviews/${enc(id)}/response`, { method: "POST", body: JSON.stringify({ text }) }),
  adminInternalStatus: (id: string, status: string, note: string) =>
    request<{ ok: true }>(`/api/admin/technician-reviews/${enc(id)}/internal-status`, { method: "POST", body: JSON.stringify({ status, note }) }),
};

export interface AdminReview extends PublicReview {
  technicianId: string;
  technicianName: string;
  serviceOrderId: string;
  osNumber: string;
  participationRole: "principal" | "auxiliar";
  publicationStatus: "pending" | "published" | "hidden" | "under_review";
  validity: "valid" | "invalid";
  moderationReason: string | null;
  moderatedBy: string | null;
  moderatedAt: string | null;
  internalStatus: "recebida" | "em_analise" | "reclamacao_associada" | "tratada";
  internalNotes: { status: string; note: string; by: string; byName?: string; at: string }[];
  reportCount: number;
}

export function formatPtDate(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-PT", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatAverage(n: number): string {
  return n.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
