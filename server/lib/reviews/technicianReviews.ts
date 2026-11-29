/**
 * AVALIAÇÃO DE TÉCNICOS — NÚCLEO DE DOMÍNIO (server-side)
 * ---------------------------------------------------------------------------
 * Toda a lógica de elegibilidade, anti-duplicação, agregação e moderação vive
 * aqui, sem dependências de Firebase. O acesso a dados é feito através da
 * interface `ReviewStore`, implementada em produção por `firestoreReviewStore`
 * (Admin SDK) e nos testes por um armazenamento em memória.
 *
 * Coleções Firestore usadas (todas escritas EXCLUSIVAMENTE pelo servidor):
 *   - technicianReviews/{serviceOrderId}__{employeeId}   (1 por técnico por OS)
 *   - technicianReputation/{employeeId}                   (agregado público)
 *   - technicianReviewAudit/{autoId}                      (histórico imutável)
 *   - settings/technicianReviews                          (preModeration)
 *
 * REGRA DE CÁLCULO (documentada — ver docs/AVALIACAO_TECNICOS.md):
 *   A classificação conta para a média quando:
 *     validity === "valid"  E  publicationStatus !== "pending".
 *   Ou seja: ocultar um COMENTÁRIO (insultos, dados pessoais…) ou colocá-lo
 *   em análise após denúncia NÃO remove as estrelas do cliente — isto impede
 *   que a moderação seja usada para "limpar" avaliações negativas.
 *   Só uma decisão explícita de invalidação (fraude comprovada), feita por
 *   admin/gerente com motivo obrigatório e registada em auditoria, retira a
 *   avaliação do cálculo. Avaliações pendentes (pré-moderação ativa) não contam.
 */

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export type PublicationStatus = "pending" | "published" | "hidden" | "under_review";
export type Validity = "valid" | "invalid";
export type InternalStatus = "recebida" | "em_analise" | "reclamacao_associada" | "tratada";
export type CategoryKey = "competence" | "punctuality" | "professionalism" | "quality";

export const CATEGORY_KEYS: CategoryKey[] = ["competence", "punctuality", "professionalism", "quality"];

/** Estados de OS que significam serviço concluído (reaproveita OSStatus existente). */
export const COMPLETED_OS_STATUSES = ["concluido", "pronto", "entrega", "entregue"];

export const MAX_COMMENT_LENGTH = 1000;
export const MAX_RESPONSE_LENGTH = 1000;
export const MAX_REASON_LENGTH = 500;

export interface ServiceOrderLike {
  id: string;
  osNumber?: string;
  clientId?: string;
  status?: string;
  technician?: string;
  secondaryTechnician?: string;
  team?: { id?: string; name?: string; role?: string; photoUrl?: string }[];
  originScheduleId?: string;
  scheduleId?: string;
  convertedFromScheduleId?: string;
  updatedAt?: string;
  createdAt?: string;
  companyId?: string;
}

export interface ScheduleLike {
  id: string;
  clientId?: string;
  technicianId?: string;
  team?: { id?: string; name?: string; role?: string; photoUrl?: string }[];
  status?: string;
}

export interface EmployeeLike {
  id: string;
  name?: string;
  role?: string;
  function?: string;
  department?: string;
  photoUrl?: string;
  phone?: string;
  email?: string;
  nif?: string;
  status?: string;
}

export interface ClientLike {
  id: string;
  name?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  nif?: string;
}

export interface OfficialResponse {
  text: string;
  authorLabel: string; // sempre "Resposta oficial Ama Tec"
  createdAt: string;
  createdBy: string;
}

export interface InternalNote {
  status: InternalStatus;
  note: string;
  by: string;
  byName?: string;
  at: string;
}

export interface TechnicianReview {
  id: string;
  companyId: string;
  clientId: string;
  technicianId: string;
  technicianName: string;
  serviceOrderId: string;
  osNumber: string;
  scheduleId: string | null;
  participationRole: "principal" | "auxiliar";
  rating: number;
  categories: Partial<Record<CategoryKey, number>>;
  comment: string;
  serviceDate: string | null;
  createdAt: string;
  publicationStatus: PublicationStatus;
  validity: Validity;
  moderationReason: string | null;
  moderatedBy: string | null;
  moderatedAt: string | null;
  internalStatus: InternalStatus;
  internalNotes: InternalNote[];
  officialResponse: OfficialResponse | null;
  authorDisplayName: string;
  reportCount: number;
}

export interface ReputationAggregate {
  employeeId: string;
  name: string;
  photoUrl: string | null;
  specialty: string;
  average: number; // 0 quando não há avaliações
  count: number;
  distribution: Record<"1" | "2" | "3" | "4" | "5", number>;
  categoryAverages: Partial<Record<CategoryKey, number>>;
  lastReviewAt: string | null;
  featuredComment: { text: string; rating: number; createdAt: string; authorDisplayName: string } | null;
  updatedAt: string;
}

export interface AuditEntry {
  reviewId: string;
  action: string;
  actorId: string;
  actorRole: string;
  reason?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  at: string;
}

export interface ReviewSettings {
  preModeration: boolean;
}

export interface ReviewStore {
  getServiceOrder(id: string): Promise<ServiceOrderLike | null>;
  getSchedule(id: string): Promise<ScheduleLike | null>;
  getClient(id: string): Promise<ClientLike | null>;
  getEmployee(id: string): Promise<EmployeeLike | null>;
  findEmployeesByName(name: string): Promise<EmployeeLike[]>;
  getReview(id: string): Promise<TechnicianReview | null>;
  /** Criação atómica: devolve false se o documento já existir (anti-duplicação). */
  createReviewIfAbsent(review: TechnicianReview): Promise<boolean>;
  updateReview(id: string, patch: Partial<TechnicianReview>): Promise<void>;
  listReviewsByTechnician(employeeId: string): Promise<TechnicianReview[]>;
  listReviewsByServiceOrder(serviceOrderId: string): Promise<TechnicianReview[]>;
  listReviews(filter: { technicianId?: string; osNumber?: string; publicationStatus?: PublicationStatus; limit: number }): Promise<TechnicianReview[]>;
  getReputation(employeeId: string): Promise<ReputationAggregate | null>;
  setReputation(employeeId: string, aggregate: ReputationAggregate): Promise<void>;
  appendAudit(entry: AuditEntry): Promise<void>;
  getSettings(): Promise<ReviewSettings>;
  /**
   * Opcional: recalcula o agregado dentro de uma transação (lê funcionário +
   * avaliações e escreve a reputação atomicamente). Usado em produção para
   * evitar corridas entre avaliações simultâneas do mesmo técnico.
   */
  recomputeReputationAtomically?(
    employeeId: string,
    compute: (employee: EmployeeLike, reviews: TechnicianReview[]) => ReputationAggregate
  ): Promise<ReputationAggregate | null>;
}

export class ReviewError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface Actor {
  uid: string;
  role: string;
  name?: string;
}

const now = () => new Date().toISOString();

// ---------------------------------------------------------------------------
// Utilitários puros
// ---------------------------------------------------------------------------

export function reviewDocId(serviceOrderId: string, employeeId: string): string {
  return `${serviceOrderId}__${employeeId}`;
}

export function isValidStar(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5;
}

function normPhone(v?: string): string {
  const d = String(v || "").replace(/\D/g, "");
  return d.length >= 9 ? d.slice(-9) : "";
}
function normEmail(v?: string): string {
  return String(v || "").trim().toLowerCase();
}
function normNif(v?: string): string {
  return String(v || "").replace(/\s/g, "").toUpperCase();
}
function normName(v?: string): string {
  return String(v || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

/** Remove caracteres de controlo e limita tamanho. */
export function sanitizeText(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
}

/**
 * Deteta se a conta de cliente pertence ao próprio técnico (telefone, e-mail
 * ou NIF coincidentes) — impede autoavaliações através de contas controladas.
 */
export function isSelfReview(client: ClientLike | null, employee: EmployeeLike): boolean {
  if (!client) return false;
  const cPhones = [normPhone(client.phone), normPhone(client.whatsapp)].filter(Boolean);
  const ePhone = normPhone(employee.phone);
  if (ePhone && cPhones.includes(ePhone)) return true;
  const cEmail = normEmail(client.email);
  if (cEmail && cEmail === normEmail(employee.email)) return true;
  const cNif = normNif(client.nif);
  if (cNif && cNif.length >= 6 && cNif === normNif(employee.nif)) return true;
  return false;
}

export function specialtyOf(e: EmployeeLike): string {
  return (e.function || e.department || e.role || "Assistência técnica").toString();
}

export function emptyDistribution(): ReputationAggregate["distribution"] {
  return { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
}

export function countsInRating(r: Pick<TechnicianReview, "validity" | "publicationStatus">): boolean {
  return r.validity === "valid" && r.publicationStatus !== "pending";
}

export function isCommentPublic(r: Pick<TechnicianReview, "publicationStatus" | "validity">): boolean {
  return r.publicationStatus === "published" && r.validity === "valid";
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Cálculo puro do agregado a partir das avaliações reais do técnico. */
export function computeAggregate(employee: EmployeeLike, reviews: TechnicianReview[]): ReputationAggregate {
  const counted = reviews.filter(countsInRating);
  const distribution = emptyDistribution();
  let sum = 0;
  const catSum: Partial<Record<CategoryKey, number>> = {};
  const catCount: Partial<Record<CategoryKey, number>> = {};
  let lastReviewAt: string | null = null;

  for (const r of counted) {
    sum += r.rating;
    distribution[String(r.rating) as keyof typeof distribution] += 1;
    for (const k of CATEGORY_KEYS) {
      const v = r.categories?.[k];
      if (isValidStar(v)) {
        catSum[k] = (catSum[k] || 0) + v;
        catCount[k] = (catCount[k] || 0) + 1;
      }
    }
    if (!lastReviewAt || r.createdAt > lastReviewAt) lastReviewAt = r.createdAt;
  }

  const categoryAverages: Partial<Record<CategoryKey, number>> = {};
  for (const k of CATEGORY_KEYS) {
    if (catCount[k]) categoryAverages[k] = round1((catSum[k] || 0) / (catCount[k] || 1));
  }

  const featured = reviews
    .filter((r) => isCommentPublic(r) && r.comment)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0];

  return {
    employeeId: employee.id,
    name: employee.name || "Técnico",
    photoUrl: employee.photoUrl || null,
    specialty: specialtyOf(employee),
    average: counted.length ? round1(sum / counted.length) : 0,
    count: counted.length,
    distribution,
    categoryAverages,
    lastReviewAt,
    featuredComment: featured
      ? { text: featured.comment, rating: featured.rating, createdAt: featured.createdAt, authorDisplayName: featured.authorDisplayName }
      : null,
    updatedAt: now(),
  };
}

/** Projeção pública: nunca expõe clientId, contactos, notas internas ou dados de moderação. */
export function toPublicReview(r: TechnicianReview) {
  const showComment = isCommentPublic(r);
  return {
    id: r.id,
    rating: r.rating,
    categories: r.categories || {},
    comment: showComment ? r.comment : "",
    commentHidden: !showComment && !!r.comment,
    createdAt: r.createdAt,
    serviceDate: r.serviceDate,
    authorDisplayName: r.authorDisplayName || "Cliente verificado",
    officialResponse: showComment && r.officialResponse
      ? { text: r.officialResponse.text, authorLabel: r.officialResponse.authorLabel, createdAt: r.officialResponse.createdAt }
      : null,
  };
}

// ---------------------------------------------------------------------------
// Resolução dos técnicos que participaram na intervenção
// ---------------------------------------------------------------------------

export interface Participant {
  employeeId: string;
  name: string;
  photoUrl: string | null;
  specialty: string;
  participationRole: "principal" | "auxiliar";
  employee: EmployeeLike;
}

/**
 * Usa os identificadores reais: `team[].id` (ID do funcionário) quando existe;
 * caso contrário resolve `technician` / `secondaryTechnician` (guardados como
 * nome) para o registo em `employees`. Nunca cria funcionários.
 */
export async function resolveParticipants(store: ReviewStore, os: ServiceOrderLike): Promise<Participant[]> {
  const result = new Map<string, Participant>();

  const add = (e: EmployeeLike, role: "principal" | "auxiliar") => {
    if (result.has(e.id)) return;
    result.set(e.id, {
      employeeId: e.id,
      name: e.name || "Técnico",
      photoUrl: e.photoUrl || null,
      specialty: specialtyOf(e),
      participationRole: role,
      employee: e,
    });
  };

  const byName = async (name?: string): Promise<EmployeeLike | null> => {
    if (!name || !name.trim()) return null;
    const matches = await store.findEmployeesByName(name.trim());
    // Ambiguidade (homónimos) → não adivinhar.
    return matches.length === 1 ? matches[0] : null;
  };

  const principalName = normName(os.technician);

  if (Array.isArray(os.team) && os.team.length > 0) {
    for (const [idx, m] of os.team.entries()) {
      let e: EmployeeLike | null = null;
      if (m?.id) e = await store.getEmployee(m.id);
      if (!e) e = await byName(m?.name);
      if (!e) continue;
      const isPrincipal = principalName ? normName(e.name) === principalName : idx === 0;
      add(e, isPrincipal ? "principal" : "auxiliar");
    }
  }

  const p = await byName(os.technician);
  if (p) add(p, "principal");
  const s = await byName(os.secondaryTechnician);
  if (s) add(s, "auxiliar");

  return Array.from(result.values()).sort((a, b) =>
    a.participationRole === b.participationRole ? 0 : a.participationRole === "principal" ? -1 : 1
  );
}

// ---------------------------------------------------------------------------
// Elegibilidade
// ---------------------------------------------------------------------------

async function loadOwnedCompletedOS(store: ReviewStore, clientId: string, serviceOrderId: string) {
  if (!clientId) throw new ReviewError(401, "unauthenticated", "Sessão de cliente inválida.");
  if (!serviceOrderId || typeof serviceOrderId !== "string" || serviceOrderId.includes("/")) {
    throw new ReviewError(400, "invalid_os", "Ordem de serviço inválida.");
  }
  const os = await store.getServiceOrder(serviceOrderId);
  if (!os || os.clientId !== clientId) {
    // Mesma resposta para "não existe" e "não é sua" (evita enumeração).
    throw new ReviewError(404, "os_not_found", "Ordem de serviço não encontrada.");
  }
  if (!COMPLETED_OS_STATUSES.includes(String(os.status || ""))) {
    throw new ReviewError(409, "os_not_completed", "Só é possível avaliar após a conclusão do serviço.");
  }
  return os;
}

export async function getEligibility(store: ReviewStore, clientId: string, serviceOrderId: string) {
  const os = await loadOwnedCompletedOS(store, clientId, serviceOrderId);
  const [participants, existing, client] = await Promise.all([
    resolveParticipants(store, os),
    store.listReviewsByServiceOrder(os.id),
    store.getClient(clientId),
  ]);
  const reviewedIds = new Set(existing.map((r) => r.technicianId));

  return {
    serviceOrderId: os.id,
    osNumber: os.osNumber || os.id,
    serviceDate: os.updatedAt || os.createdAt || null,
    technicians: participants
      .filter((p) => !isSelfReview(client, p.employee))
      .map((p) => ({
        employeeId: p.employeeId,
        name: p.name,
        photoUrl: p.photoUrl,
        specialty: p.specialty,
        participationRole: p.participationRole,
        alreadyReviewed: reviewedIds.has(p.employeeId),
      })),
  };
}

// ---------------------------------------------------------------------------
// Submissão
// ---------------------------------------------------------------------------

export interface SubmitInput {
  serviceOrderId: string;
  technicianId: string;
  rating: unknown;
  categories?: unknown;
  comment?: unknown;
}

export async function submitReview(store: ReviewStore, clientId: string, input: SubmitInput) {
  if (!isValidStar(input.rating)) {
    throw new ReviewError(400, "invalid_rating", "A classificação geral (1 a 5 estrelas) é obrigatória.");
  }
  const categories: Partial<Record<CategoryKey, number>> = {};
  if (input.categories && typeof input.categories === "object") {
    for (const k of CATEGORY_KEYS) {
      const v = (input.categories as Record<string, unknown>)[k];
      if (v === undefined || v === null) continue;
      if (!isValidStar(v)) throw new ReviewError(400, "invalid_category", `Classificação inválida em "${k}".`);
      categories[k] = v;
    }
  }
  const comment = sanitizeText(input.comment, MAX_COMMENT_LENGTH);
  if (!input.technicianId || typeof input.technicianId !== "string") {
    throw new ReviewError(400, "invalid_technician", "Técnico inválido.");
  }

  const os = await loadOwnedCompletedOS(store, clientId, input.serviceOrderId);
  const participants = await resolveParticipants(store, os);
  const participant = participants.find((p) => p.employeeId === input.technicianId);
  if (!participant) {
    throw new ReviewError(403, "not_participant", "Este técnico não participou nesta intervenção.");
  }

  const client = await store.getClient(clientId);
  if (isSelfReview(client, participant.employee)) {
    throw new ReviewError(403, "self_review", "Não é permitido avaliar um técnico a partir de uma conta associada ao próprio técnico.");
  }

  const settings = await store.getSettings();
  const createdAt = now();
  const review: TechnicianReview = {
    id: reviewDocId(os.id, participant.employeeId),
    companyId: os.companyId || "amatec",
    clientId,
    technicianId: participant.employeeId,
    technicianName: participant.name,
    serviceOrderId: os.id,
    osNumber: os.osNumber || os.id,
    scheduleId: os.convertedFromScheduleId || os.originScheduleId || os.scheduleId || null,
    participationRole: participant.participationRole,
    rating: input.rating,
    categories,
    comment,
    serviceDate: os.updatedAt || os.createdAt || null,
    createdAt,
    publicationStatus: settings.preModeration ? "pending" : "published",
    validity: "valid",
    moderationReason: null,
    moderatedBy: null,
    moderatedAt: null,
    internalStatus: input.rating <= 2 ? "em_analise" : "recebida",
    internalNotes: [],
    officialResponse: null,
    authorDisplayName: "Cliente verificado",
    reportCount: 0,
  };

  const created = await store.createReviewIfAbsent(review);
  if (!created) {
    throw new ReviewError(409, "duplicate", "Já avaliou este técnico para esta ordem de serviço.");
  }

  await store.appendAudit({
    reviewId: review.id,
    action: "create",
    actorId: clientId,
    actorRole: "client",
    after: { rating: review.rating, publicationStatus: review.publicationStatus },
    at: createdAt,
  });

  await recomputeReputation(store, participant.employeeId);
  return { id: review.id, publicationStatus: review.publicationStatus };
}

// ---------------------------------------------------------------------------
// Reputação pública
// ---------------------------------------------------------------------------

export async function recomputeReputation(store: ReviewStore, employeeId: string): Promise<ReputationAggregate | null> {
  if (store.recomputeReputationAtomically) {
    return store.recomputeReputationAtomically(employeeId, computeAggregate);
  }
  const employee = await store.getEmployee(employeeId);
  if (!employee) return null;
  const reviews = await store.listReviewsByTechnician(employeeId);
  const agg = computeAggregate(employee, reviews);
  await store.setReputation(employeeId, agg);
  return agg;
}

/** Perfil público: agregado guardado (sem varrer avaliações) ou "novo técnico". */
export async function getPublicProfile(store: ReviewStore, employeeId: string) {
  const employee = await store.getEmployee(employeeId);
  if (!employee) return null;
  const agg = await store.getReputation(employeeId);
  // Dados de identificação vêm sempre do registo real do funcionário (foto atualizada).
  return {
    employeeId,
    name: employee.name || agg?.name || "Técnico",
    photoUrl: employee.photoUrl || null,
    specialty: specialtyOf(employee),
    average: agg?.count ? agg.average : 0,
    count: agg?.count || 0,
    distribution: agg?.distribution || emptyDistribution(),
    categoryAverages: agg?.categoryAverages || {},
    lastReviewAt: agg?.lastReviewAt || null,
    featuredComment: agg?.featuredComment || null,
    isNew: !agg || !agg.count,
  };
}

/** Resolve técnicos de um agendamento (technicianId + team) e devolve perfis públicos. */
export async function resolveScheduleTechnicianIds(store: ReviewStore, sched: ScheduleLike): Promise<string[]> {
  const ids = new Set<string>();
  if (sched.technicianId) ids.add(sched.technicianId);
  for (const m of sched.team || []) {
    if (m?.id) ids.add(m.id);
    else if (m?.name) {
      const found = await store.findEmployeesByName(m.name);
      if (found.length === 1) ids.add(found[0].id);
    }
  }
  return Array.from(ids);
}

export async function listPublicReviews(
  store: ReviewStore,
  employeeId: string,
  opts: { limit?: number; before?: string } = {}
) {
  const limit = Math.min(Math.max(Number(opts.limit) || 10, 1), 50);
  const all = (await store.listReviewsByTechnician(employeeId))
    .filter((r) => countsInRating(r))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const filtered = opts.before ? all.filter((r) => r.createdAt < String(opts.before)) : all;
  const page = filtered.slice(0, limit);
  return {
    reviews: page.map(toPublicReview),
    nextCursor: filtered.length > limit ? page[page.length - 1].createdAt : null,
  };
}

// ---------------------------------------------------------------------------
// Moderação, resposta oficial, acompanhamento interno, denúncias
// ---------------------------------------------------------------------------

export const MODERATOR_ROLES = ["admin", "gerente"];

export type ModerationAction = "publish" | "hide" | "under_review" | "invalidate" | "revalidate";

export async function moderateReview(store: ReviewStore, actor: Actor, reviewId: string, action: ModerationAction, reasonRaw: unknown) {
  if (!MODERATOR_ROLES.includes(actor.role)) throw new ReviewError(403, "forbidden", "Sem permissão para moderar avaliações.");
  const reason = sanitizeText(reasonRaw, MAX_REASON_LENGTH);
  const review = await store.getReview(reviewId);
  if (!review) throw new ReviewError(404, "not_found", "Avaliação não encontrada.");

  // Toda a ação exceto publicar exige motivo justificado.
  if (action !== "publish" && reason.length < 5) {
    throw new ReviewError(400, "reason_required", "Indique o motivo da decisão (mínimo 5 caracteres).");
  }

  const patch: Partial<TechnicianReview> = {};
  switch (action) {
    case "publish":
      patch.publicationStatus = "published";
      break;
    case "hide":
      patch.publicationStatus = "hidden";
      break;
    case "under_review":
      patch.publicationStatus = "under_review";
      break;
    case "invalidate":
      patch.validity = "invalid";
      break;
    case "revalidate":
      patch.validity = "valid";
      break;
    default:
      throw new ReviewError(400, "invalid_action", "Ação de moderação inválida.");
  }
  Object.assign(patch, { moderationReason: reason || null, moderatedBy: actor.uid, moderatedAt: now() });

  const before = { publicationStatus: review.publicationStatus, validity: review.validity };
  await store.updateReview(reviewId, patch);
  await store.appendAudit({
    reviewId,
    action: `moderate:${action}`,
    actorId: actor.uid,
    actorRole: actor.role,
    reason: reason || null,
    before,
    after: { publicationStatus: patch.publicationStatus ?? review.publicationStatus, validity: patch.validity ?? review.validity },
    at: now(),
  });
  await recomputeReputation(store, review.technicianId);
  return { ok: true };
}

export async function respondToReview(store: ReviewStore, actor: Actor, reviewId: string, textRaw: unknown) {
  if (!MODERATOR_ROLES.includes(actor.role)) throw new ReviewError(403, "forbidden", "Sem permissão para responder.");
  const text = sanitizeText(textRaw, MAX_RESPONSE_LENGTH);
  if (text.length < 2) throw new ReviewError(400, "empty_response", "A resposta não pode estar vazia.");
  const review = await store.getReview(reviewId);
  if (!review) throw new ReviewError(404, "not_found", "Avaliação não encontrada.");

  const officialResponse: OfficialResponse = {
    text,
    authorLabel: "Resposta oficial Ama Tec",
    createdAt: now(),
    createdBy: actor.uid,
  };
  // Apenas o campo officialResponse muda — a classificação do cliente nunca é tocada.
  await store.updateReview(reviewId, { officialResponse });
  await store.appendAudit({
    reviewId,
    action: review.officialResponse ? "response:update" : "response:create",
    actorId: actor.uid,
    actorRole: actor.role,
    before: review.officialResponse ? { text: review.officialResponse.text } : null,
    after: { text },
    at: now(),
  });
  await recomputeReputation(store, review.technicianId);
  return { ok: true };
}

export const INTERNAL_STATUSES: InternalStatus[] = ["recebida", "em_analise", "reclamacao_associada", "tratada"];

export async function setInternalStatus(store: ReviewStore, actor: Actor, reviewId: string, statusRaw: unknown, noteRaw: unknown) {
  if (!MODERATOR_ROLES.includes(actor.role)) throw new ReviewError(403, "forbidden", "Sem permissão.");
  const status = String(statusRaw) as InternalStatus;
  if (!INTERNAL_STATUSES.includes(status)) throw new ReviewError(400, "invalid_status", "Estado interno inválido.");
  const note = sanitizeText(noteRaw, MAX_REASON_LENGTH);
  const review = await store.getReview(reviewId);
  if (!review) throw new ReviewError(404, "not_found", "Avaliação não encontrada.");

  const entry: InternalNote = { status, note, by: actor.uid, byName: actor.name, at: now() };
  await store.updateReview(reviewId, {
    internalStatus: status,
    internalNotes: [...(review.internalNotes || []), entry],
  });
  await store.appendAudit({
    reviewId,
    action: "internal_status",
    actorId: actor.uid,
    actorRole: actor.role,
    reason: note || null,
    before: { internalStatus: review.internalStatus },
    after: { internalStatus: status },
    at: now(),
  });
  return { ok: true };
}

/** Denúncia (cliente autenticado ou staff): coloca o comentário em análise. Não mexe nas estrelas. */
export async function reportReview(store: ReviewStore, reporter: Actor, reviewId: string, reasonRaw: unknown) {
  const reason = sanitizeText(reasonRaw, MAX_REASON_LENGTH);
  if (reason.length < 5) throw new ReviewError(400, "reason_required", "Descreva o motivo da denúncia.");
  const review = await store.getReview(reviewId);
  if (!review || !isCommentPublic(review)) throw new ReviewError(404, "not_found", "Avaliação não encontrada.");

  await store.updateReview(reviewId, {
    publicationStatus: "under_review",
    reportCount: (review.reportCount || 0) + 1,
  });
  await store.appendAudit({
    reviewId,
    action: "report",
    actorId: reporter.uid,
    actorRole: reporter.role,
    reason,
    before: { publicationStatus: review.publicationStatus },
    after: { publicationStatus: "under_review" },
    at: now(),
  });
  await recomputeReputation(store, review.technicianId);
  return { ok: true };
}

/** Projeção para a área administrativa (inclui estados internos; nunca contactos do cliente). */
export function toAdminReview(r: TechnicianReview) {
  return {
    ...toPublicReview(r),
    comment: r.comment,
    technicianId: r.technicianId,
    technicianName: r.technicianName,
    serviceOrderId: r.serviceOrderId,
    osNumber: r.osNumber,
    participationRole: r.participationRole,
    publicationStatus: r.publicationStatus,
    validity: r.validity,
    moderationReason: r.moderationReason,
    moderatedBy: r.moderatedBy,
    moderatedAt: r.moderatedAt,
    internalStatus: r.internalStatus,
    internalNotes: r.internalNotes || [],
    reportCount: r.reportCount || 0,
    officialResponse: r.officialResponse,
  };
}
