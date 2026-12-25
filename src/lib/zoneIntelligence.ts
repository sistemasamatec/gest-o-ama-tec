import { Zone, ZoneAnalytics, IneCommuneData, ServiceOrder, Client, Booking, ServiceSchedule } from "../types";

/**
 * Real geographic reference landmarks (coordinates only — no invented demographic data).
 */
export const DEFAULT_INE_COMMUNES: IneCommuneData[] = [];

/**
 * Known public reference centers for address geocoding matching
 */
export const PUBLIC_REFERENCE_LOCATIONS: { name: string; lat: number; lng: number }[] = [
  { name: "Talatona - Nó de Via S10", lat: -8.9189, lng: 13.1856 },
  { name: "Centralidade do Kilamba - Bloco A", lat: -8.9950, lng: 13.2560 },
  { name: "Maianga - Rotunda da Maianga", lat: -8.8350, lng: 13.2320 },
  { name: "Morro Bento - Rotunda do Gamek", lat: -8.8920, lng: 13.1950 },
  { name: "Camama - Hospital Geral de Luanda", lat: -8.9480, lng: 13.2420 },
  { name: "Viana - Rotunda de Viana", lat: -8.9050, lng: 13.3720 },
  { name: "Cazenga - Marco Histórico", lat: -8.8150, lng: 13.2920 },
  { name: "Benfica - Mercado do Artesanato", lat: -8.9550, lng: 13.1650 },
];

/**
 * Calculates distance in kilometers between two lat/lng coordinates using Haversine formula
 */
export function calculateHaversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const CANCELLED_STATUSES = new Set([
  "anulado",
  "anulada",
  "cancelado",
  "cancelada",
  "cancelled",
  "canceled",
]);

const NON_ACTIONABLE_AD_LABELS = new Set([
  "outros",
  "nao especificado",
  "generico / sem marca",
  "generico",
  "sem marca",
  "pendente",
]);

export function normalizeGeoText(value?: string | null): string {
  if (!value || typeof value !== "string") return "";
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function isValidLatLng(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesWordBoundary(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  const re = new RegExp(`(^|[^a-z0-9])${escapeRegExp(needle)}([^a-z0-9]|$)`, "i");
  return re.test(haystack);
}

/**
 * Checks whether a service order or client record is marked as simulated/test data.
 */
export function isSimulatedOrTestRecord(record?: { isTestData?: boolean; isSimulated?: boolean } | null): boolean {
  return Boolean(record && (record.isTestData === true || record.isSimulated === true));
}

/**
 * Checks whether a service order has been cancelled/annulled.
 */
export function isCancelledServiceOrder(os?: Partial<ServiceOrder> | null): boolean {
  if (!os) return true;
  const status = normalizeGeoText((os as any).status);
  const budgetStatus = normalizeGeoText(os.budgetStatus);
  return CANCELLED_STATUSES.has(status) || CANCELLED_STATUSES.has(budgetStatus);
}

/**
 * Parses coordinates from either { lat, lng } object or string "lat, lng".
 */
export function parseCoordinatesValue(raw: unknown): { lat: number; lng: number } | null {
  if (!raw) return null;
  if (typeof raw === "object") {
    const obj = raw as { lat?: unknown; lng?: unknown; latitude?: unknown; longitude?: unknown };
    const lat = typeof obj.lat === "number" ? obj.lat : typeof obj.latitude === "number" ? obj.latitude : Number.NaN;
    const lng = typeof obj.lng === "number" ? obj.lng : typeof obj.longitude === "number" ? obj.longitude : Number.NaN;
    if (isValidLatLng(lat, lng)) {
      return { lat, lng };
    }
    return null;
  }
  if (typeof raw === "string") {
    const parts = raw.split(/[,;\s]+/).filter(Boolean);
    if (parts.length >= 2) {
      const lat = Number(parts[0]);
      const lng = Number(parts[1]);
      if (isValidLatLng(lat, lng)) {
        return { lat, lng };
      }
    }
  }
  return null;
}

/**
 * Extracts lat/lng location for a Client (accepting 0 coordinates, rejecting NaN/out-of-range).
 */
export function getClientCoordinates(client?: Client): { lat: number; lng: number } | null {
  return parseCoordinatesValue(client?.location);
}

function normalizePhoneDigits(value?: string | null): string {
  if (!value || typeof value !== "string") return "";
  return value.replace(/\D/g, "");
}

function normalizeEmailKey(value?: string | null): string {
  if (!value || typeof value !== "string") return "";
  const cleaned = value.trim().toLowerCase();
  return cleaned.includes("@") ? cleaned : "";
}

function buildClientLookupMaps(clients: Client[]) {
  const clientMap = new Map<string, Client>();
  const phoneToClientId = new Map<string, string>();
  const emailToClientId = new Map<string, string>();

  for (const c of clients) {
    if (isSimulatedOrTestRecord(c as any)) continue;
    clientMap.set(c.id, c);
    const phoneDigits = normalizePhoneDigits(c.phone || (c as any).whatsapp);
    if (phoneDigits.length >= 7 && !phoneToClientId.has(phoneDigits)) {
      phoneToClientId.set(phoneDigits, c.id);
    }
    const emailKey = normalizeEmailKey(c.email);
    if (emailKey && !emailToClientId.has(emailKey)) {
      emailToClientId.set(emailKey, c.id);
    }
  }

  return { clientMap, phoneToClientId, emailToClientId };
}

function getUniqueCustomerKey(
  candidate: {
    clientId?: string | null;
    phone?: string | null;
    whatsapp?: string | null;
    email?: string | null;
  },
  phoneToClientId: Map<string, string>,
  emailToClientId: Map<string, string>
): string | null {
  const explicitId = typeof candidate.clientId === "string" ? candidate.clientId.trim() : "";
  if (explicitId) return `cid:${explicitId}`;

  const phoneDigits = normalizePhoneDigits(candidate.phone || candidate.whatsapp);
  if (phoneDigits.length >= 7) {
    const knownId = phoneToClientId.get(phoneDigits);
    return knownId ? `cid:${knownId}` : `tel:${phoneDigits}`;
  }

  const emailKey = normalizeEmailKey(candidate.email);
  if (emailKey) {
    const knownId = emailToClientId.get(emailKey);
    return knownId ? `cid:${knownId}` : `email:${emailKey}`;
  }

  return null;
}

export interface ZoneMatchResult {
  zone: Zone;
  method: "gps" | "text";
}

function matchCoordinatesOrTextToZone(
  coords: { lat: number; lng: number } | null,
  rawLocationText: string,
  allZones: Zone[],
  ineCommunes: IneCommuneData[] = DEFAULT_INE_COMMUNES
): ZoneMatchResult | null {
  if (!allZones || allZones.length === 0) return null;

  const candidateZones: { zone: Zone; dist: number }[] = [];

  if (coords) {
    for (const zone of allZones) {
      if (!isValidLatLng(zone.center?.lat, zone.center?.lng) || !Number.isFinite(zone.radiusKm) || zone.radiusKm <= 0) {
        continue;
      }
      const dist = calculateHaversineDistanceKm(
        coords.lat,
        coords.lng,
        zone.center.lat,
        zone.center.lng
      );
      if (dist <= zone.radiusKm) {
        candidateZones.push({ zone, dist });
      }
    }
  }

  if (candidateZones.length > 0) {
    candidateZones.sort((a, b) => a.dist - b.dist);
    return { zone: candidateZones[0].zone, method: "gps" };
  }

  const textToMatch = normalizeGeoText(rawLocationText);
  if (!textToMatch) return null;

  // Step 2: Match zone name (longest name wins to avoid broad matches overriding specific ones)
  const nameMatches = allZones
    .map((zone) => ({ zone, normalizedName: normalizeGeoText(zone.name) }))
    .filter(({ normalizedName }) => normalizedName.length >= 3 && matchesWordBoundary(textToMatch, normalizedName))
    .sort((a, b) => b.normalizedName.length - a.normalizedName.length);

  if (nameMatches.length > 0) {
    return { zone: nameMatches[0].zone, method: "text" };
  }

  // Step 3: Match unique commune name mapped to a single zone
  const comunaZoneCounts = new Map<string, number>();
  for (const zone of allZones) {
    if (zone.comunaId) {
      comunaZoneCounts.set(zone.comunaId, (comunaZoneCounts.get(zone.comunaId) || 0) + 1);
    }
  }

  const communeMap = new Map<string, string>();
  for (const c of ineCommunes) {
    communeMap.set(c.id, normalizeGeoText(c.communeName));
  }

  const communeMatches = allZones
    .filter((zone) => zone.comunaId && comunaZoneCounts.get(zone.comunaId) === 1)
    .map((zone) => {
      const communeName = communeMap.get(zone.comunaId) || normalizeGeoText(zone.comunaId.replace(/_/g, " "));
      return { zone, communeName };
    })
    .filter(({ communeName }) => communeName.length >= 3 && matchesWordBoundary(textToMatch, communeName))
    .sort((a, b) => b.communeName.length - a.communeName.length);

  if (communeMatches.length > 0) {
    return { zone: communeMatches[0].zone, method: "text" };
  }

  return null;
}

/**
 * Determines which single zone an OS belongs to and how it matched (GPS radius vs geographic text).
 * 1. Spatial matching inside radius (closest center wins).
 * 2. Word-boundary match on zone name (longest/most specific name wins).
 * 3. Word-boundary match on commune name ONLY when a single zone uses that comunaId.
 */
export function findMatchingZoneWithMethod(
  os: ServiceOrder,
  clientMap: Map<string, Client>,
  allZones: Zone[],
  ineCommunes: IneCommuneData[] = DEFAULT_INE_COMMUNES
): ZoneMatchResult | null {
  const client = os.clientId ? clientMap.get(os.clientId) : undefined;
  const coords = getClientCoordinates(client);
  const rawLocationText = [
    client?.neighborhood,
    client?.address,
    client?.province,
    client?.city,
  ]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .join(" | ");

  return matchCoordinatesOrTextToZone(coords, rawLocationText, allZones, ineCommunes);
}

/**
 * Determines which single zone an OS belongs to, applying the strict tie-breaking rule.
 */
export function findMatchingZoneForOS(
  os: ServiceOrder,
  clientMap: Map<string, Client>,
  allZones: Zone[],
  ineCommunes: IneCommuneData[] = DEFAULT_INE_COMMUNES
): Zone | null {
  return findMatchingZoneWithMethod(os, clientMap, allZones, ineCommunes)?.zone || null;
}

/**
 * Category k-Anonymity Filter (k = 3).
 * - Merges case/diacritic variants (e.g., "samsung" + "Samsung").
 * - Groups categories with count < kMin into "Outros".
 * - Suppresses "Outros" if its combined count is still < kMin so small counts are never exposed.
 */
export function applyCategoryKAnonymity(
  rawCounts: Record<string, number>,
  kMin = 3
): Record<string, number> {
  const merged = new Map<string, { label: string; count: number }>();

  for (const [rawKey, count] of Object.entries(rawCounts)) {
    const trimmed = rawKey?.trim();
    if (!trimmed || !Number.isFinite(count) || count <= 0) continue;
    const normKey = normalizeGeoText(trimmed);
    if (!normKey) continue;
    const existing = merged.get(normKey);
    if (existing) {
      existing.count += count;
    } else {
      merged.set(normKey, { label: trimmed, count });
    }
  }

  const result: Record<string, number> = {};
  let outrosCount = 0;

  for (const { label, count } of merged.values()) {
    if (count < kMin) {
      outrosCount += count;
    } else {
      result[label] = count;
    }
  }

  if (outrosCount >= kMin) {
    result["Outros"] = (result["Outros"] || 0) + outrosCount;
  }

  return result;
}

/**
 * Aggregates Zone Analytics safely adhering to:
 * - Real data only: excludes simulated/test records (isTestData/isSimulated) and cancelled records
 * - Combines serviceOrders + non-converted serviceSchedules + non-converted bookings (/agendar) without double-counting
 * - Zone-level Anonymization: isEligibleForReport = (totalServiceOrders >= 10 && totalUniqueClients >= 10)
 *   (repeated orders/bookings from the same client count as ONE unique client)
 * - Category k-Anonymity (k=3) for equipment types, brands, budget status, and channels (no sub-k "Outros")
 * - Strict client privacy (no PII in output)
 * - Total isolation from geo_attendance
 */
export function computeZoneAnalytics(
  zone: Zone,
  allServiceOrders: ServiceOrder[],
  allClients: Client[],
  allZones: Zone[],
  ineCommunes: IneCommuneData[] = DEFAULT_INE_COMMUNES,
  allBookings: Booking[] = [],
  allServiceSchedules: ServiceSchedule[] = []
): ZoneAnalytics {
  const rawClientsById = new Map<string, Client>();
  allClients.forEach((c) => rawClientsById.set(c.id, c));

  const { clientMap, phoneToClientId, emailToClientId } = buildClientLookupMaps(allClients);

  const osIds = new Set<string>();
  const osNumbers = new Set<string>();
  for (const os of allServiceOrders) {
    if (isSimulatedOrTestRecord(os as any) || isCancelledServiceOrder(os)) continue;
    if (os.id) osIds.add(os.id);
    if (os.osNumber) osNumbers.add(String(os.osNumber).trim());
  }

  const scheduleIds = new Set<string>();
  const linkedOriginBookingIds = new Set<string>();
  for (const sched of allServiceSchedules) {
    if (sched.id) scheduleIds.add(sched.id);
    if (sched.originBookingId) linkedOriginBookingIds.add(sched.originBookingId);
  }

  let excludedOrdersCount = 0;
  let matchedByGpsCount = 0;
  let matchedByTextCount = 0;
  let serviceOrdersCount = 0;
  let bookingsCount = 0;
  let schedulesCount = 0;

  const uniqueClientKeys = new Set<string>();
  const rawEquipmentTypes: Record<string, number> = {};
  const rawBrands: Record<string, number> = {};
  const rawBudgetStatuses: Record<string, number> = {};
  const rawChannels: Record<string, number> = {};
  let totalValueSum = 0;
  let valuedOrdersCount = 0;

  const recordMatch = (params: {
    sourceType: "os" | "booking" | "schedule";
    matchMethod: "gps" | "text";
    customerKey: string | null;
    equipmentType?: string;
    brand?: string;
    status?: string;
    value?: number;
    channel?: string;
  }) => {
    if (params.sourceType === "os") serviceOrdersCount++;
    else if (params.sourceType === "booking") bookingsCount++;
    else schedulesCount++;

    if (params.matchMethod === "gps") matchedByGpsCount++;
    else matchedByTextCount++;

    if (params.customerKey) uniqueClientKeys.add(params.customerKey);

    const eqType = (params.equipmentType || "Não especificado").trim();
    rawEquipmentTypes[eqType] = (rawEquipmentTypes[eqType] || 0) + 1;

    const brand = (params.brand || "Generico / Sem Marca").trim();
    rawBrands[brand] = (rawBrands[brand] || 0) + 1;

    const status = (params.status || "Pendente").trim();
    rawBudgetStatuses[status] = (rawBudgetStatuses[status] || 0) + 1;

    if (params.channel && params.channel.trim()) {
      const ch = params.channel.trim().toLowerCase();
      rawChannels[ch] = (rawChannels[ch] || 0) + 1;
    }

    const orderVal = Number(params.value || 0);
    if (Number.isFinite(orderVal) && orderVal > 0) {
      totalValueSum += orderVal;
      valuedOrdersCount++;
    }
  };

  // 1. Service Orders (always primary source of truth)
  for (const os of allServiceOrders) {
    const rawClient = os.clientId ? rawClientsById.get(os.clientId) : undefined;
    if (isSimulatedOrTestRecord(os as any) || isSimulatedOrTestRecord(rawClient as any) || isCancelledServiceOrder(os)) {
      excludedOrdersCount++;
      continue;
    }

    const match = findMatchingZoneWithMethod(os, clientMap, allZones, ineCommunes);
    if (match?.zone.id === zone.id) {
      const customerKey = getUniqueCustomerKey(
        {
          clientId: os.clientId,
          phone: rawClient?.phone,
          whatsapp: (rawClient as any)?.whatsapp,
          email: rawClient?.email,
        },
        phoneToClientId,
        emailToClientId
      );
      recordMatch({
        sourceType: "os",
        matchMethod: match.method,
        customerKey,
        equipmentType: os.equipmentType || os.equipmentName,
        brand: os.brand,
        status: os.budgetStatus || os.paymentStatus,
        value: Number(os.total || os.suggestedBudget || os.finalApprovedAmount || 0),
        channel: (os as any).source || (os as any).origin,
      });
    }
  }

  // 2. Internal Schedules (only those not already converted to an OS)
  for (const sched of allServiceSchedules) {
    const rawClient = sched.clientId ? rawClientsById.get(sched.clientId) : undefined;
    const schedStatus = normalizeGeoText(sched.status);
    if (
      isSimulatedOrTestRecord(sched as any) ||
      isSimulatedOrTestRecord(rawClient as any) ||
      CANCELLED_STATUSES.has(schedStatus)
    ) {
      excludedOrdersCount++;
      continue;
    }

    const convertedToOs =
      (sched.serviceOrderId && osIds.has(sched.serviceOrderId)) ||
      (sched.serviceOrderNumber && osNumbers.has(String(sched.serviceOrderNumber).trim())) ||
      (sched.osNumber && osNumbers.has(String(sched.osNumber).trim()));
    if (convertedToOs) continue;

    const coords =
      parseCoordinatesValue(sched.addressDetails?.coordinates) ||
      getClientCoordinates(rawClient);

    const rawLocationText = [
      sched.addressDetails?.neighborhood,
      sched.addressDetails?.municipality,
      sched.addressDetails?.fullAddress,
      sched.addressDetails?.address,
      sched.addressDetails?.province,
      sched.address,
      sched.location,
      rawClient?.neighborhood,
      rawClient?.address,
      rawClient?.province,
      rawClient?.city,
    ]
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .join(" | ");

    const match = matchCoordinatesOrTextToZone(coords, rawLocationText, allZones, ineCommunes);
    if (match?.zone.id === zone.id) {
      const customerKey = getUniqueCustomerKey(
        {
          clientId: sched.clientId,
          phone: sched.clientPhone || rawClient?.phone,
          email: sched.clientEmail || rawClient?.email,
        },
        phoneToClientId,
        emailToClientId
      );
      recordMatch({
        sourceType: "schedule",
        matchMethod: match.method,
        customerKey,
        equipmentType: sched.equipmentType || sched.serviceCategory || sched.device,
        brand: sched.equipmentBrand,
        status: sched.status,
        channel: sched.origin,
      });
    }
  }

  // 3. Online Bookings /agendar (only those not already converted to a schedule or OS)
  for (const booking of allBookings) {
    const rawClient = booking.clientId ? rawClientsById.get(booking.clientId) : undefined;
    const bookingStatus = normalizeGeoText(booking.status);
    if (
      isSimulatedOrTestRecord(booking as any) ||
      isSimulatedOrTestRecord(rawClient as any) ||
      CANCELLED_STATUSES.has(bookingStatus)
    ) {
      excludedOrdersCount++;
      continue;
    }

    const alreadyLinkedToSchedule =
      (booking.id && linkedOriginBookingIds.has(booking.id)) ||
      (booking.convertedScheduleId && scheduleIds.has(booking.convertedScheduleId)) ||
      (booking.relatedScheduleId && scheduleIds.has(booking.relatedScheduleId));
    if (alreadyLinkedToSchedule) continue;

    const coords =
      parseCoordinatesValue(booking.gpsCoordinates) ||
      getClientCoordinates(rawClient);

    const rawLocationText = [
      booking.address,
      rawClient?.neighborhood,
      rawClient?.address,
      rawClient?.province,
      rawClient?.city,
    ]
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .join(" | ");

    const match = matchCoordinatesOrTextToZone(coords, rawLocationText, allZones, ineCommunes);
    if (match?.zone.id === zone.id) {
      const customerKey = getUniqueCustomerKey(
        {
          clientId: booking.clientId,
          phone: booking.clientPhone || rawClient?.phone,
          whatsapp: booking.clientWhatsapp || (rawClient as any)?.whatsapp,
          email: booking.clientEmail || rawClient?.email,
        },
        phoneToClientId,
        emailToClientId
      );
      recordMatch({
        sourceType: "booking",
        matchMethod: match.method,
        customerKey,
        equipmentType: booking.deviceType || booking.serviceType,
        brand: booking.deviceBrand,
        status: booking.status,
        value: Number(booking.price || 0),
        channel: booking.source || booking.channel,
      });
    }
  }

  const totalServiceOrders = serviceOrdersCount + bookingsCount + schedulesCount;
  const totalUniqueClients = uniqueClientKeys.size;
  const isEligibleForReport = totalServiceOrders >= 10 && totalUniqueClients >= 10;

  const averageServiceValue = valuedOrdersCount > 0 ? Math.round(totalValueSum / valuedOrdersCount) : 0;

  const equipmentTypeCounts = applyCategoryKAnonymity(rawEquipmentTypes, 3);
  const brandCounts = applyCategoryKAnonymity(rawBrands, 3);
  const budgetStatusCounts = applyCategoryKAnonymity(rawBudgetStatuses, 3);
  const channelCounts = applyCategoryKAnonymity(rawChannels, 3);

  return {
    id: `analytics_${zone.id}`,
    zoneId: zone.id,
    companyId: zone.companyId || "amatec",
    branchId: zone.branchId,
    totalServiceOrders,
    totalUniqueClients,
    equipmentTypeCounts,
    brandCounts,
    budgetStatusCounts,
    averageServiceValue,
    isEligibleForReport,
    lastCalculatedAt: new Date().toISOString(),
    matchedByGpsCount,
    matchedByTextCount,
    excludedOrdersCount,
    serviceOrdersCount,
    bookingsCount,
    schedulesCount,
    channelCounts,
  };
}

export type ZonePeriodFilter = "30d" | "90d" | "365d" | "all";

const PERIOD_DAYS: Record<Exclude<ZonePeriodFilter, "all">, number> = {
  "30d": 30,
  "90d": 90,
  "365d": 365,
};

export function getZonePeriodLabel(period: ZonePeriodFilter): string {
  switch (period) {
    case "30d":
      return "Últimos 30 dias";
    case "90d":
      return "Últimos 90 dias";
    case "365d":
      return "Últimos 12 meses";
    default:
      return "Todo o histórico carregado";
  }
}

export function parseRecordTimestampMs(raw: unknown): number | null {
  if (!raw) return null;
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw > 1e12 ? raw : raw * 1000;
  }
  if (typeof raw === "string") {
    const ms = Date.parse(raw);
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof raw === "object") {
    const obj = raw as { toDate?: () => Date; seconds?: number; _seconds?: number };
    if (typeof obj.toDate === "function") {
      const d = obj.toDate();
      const ms = d instanceof Date ? d.getTime() : Number.NaN;
      return Number.isFinite(ms) ? ms : null;
    }
    const secs = typeof obj.seconds === "number" ? obj.seconds : typeof obj._seconds === "number" ? obj._seconds : Number.NaN;
    if (Number.isFinite(secs)) {
      return secs * 1000;
    }
  }
  return null;
}

export function filterRecordsByPeriod<
  T extends { createdAt?: unknown; scheduledDate?: unknown; entryDate?: unknown }
>(records: T[], period: ZonePeriodFilter, nowMs = Date.now()): T[] {
  if (period === "all") return records;
  const days = PERIOD_DAYS[period];
  const cutoffMs = nowMs - days * 24 * 60 * 60 * 1000;

  return records.filter((rec) => {
    const ts =
      parseRecordTimestampMs(rec.createdAt) ??
      parseRecordTimestampMs(rec.entryDate) ??
      parseRecordTimestampMs(rec.scheduledDate);
    return ts !== null && ts >= cutoffMs && ts <= nowMs + 24 * 60 * 60 * 1000;
  });
}

function getActionableTopEntries(counts: Record<string, number>): [string, number][] {
  return Object.entries(counts)
    .filter(([label, count]) => count > 0 && !NON_ACTIONABLE_AD_LABELS.has(normalizeGeoText(label)))
    .sort((a, b) => b[1] - a[1]);
}

export function getActionableTopLabel(counts?: Record<string, number>): string | null {
  if (!counts) return null;
  const top = getActionableTopEntries(counts)[0];
  return top ? `${top[0]} (${top[1]})` : null;
}

export interface ZoneComparisonRow {
  zone: Zone;
  analytics: ZoneAnalytics;
  topEquipment: string | null;
  topBrand: string | null;
  missingOrders: number;
  missingClients: number;
}

export function buildZoneComparisonRows(
  zones: Zone[],
  orders: ServiceOrder[],
  clients: Client[],
  ineCommunes: IneCommuneData[] = DEFAULT_INE_COMMUNES,
  bookings: Booking[] = [],
  schedules: ServiceSchedule[] = []
): ZoneComparisonRow[] {
  return zones
    .map((zone) => {
      const analytics = computeZoneAnalytics(zone, orders, clients, zones, ineCommunes, bookings, schedules);
      return {
        zone,
        analytics,
        topEquipment: analytics.isEligibleForReport ? getActionableTopLabel(analytics.equipmentTypeCounts) : null,
        topBrand: analytics.isEligibleForReport ? getActionableTopLabel(analytics.brandCounts) : null,
        missingOrders: Math.max(0, 10 - analytics.totalServiceOrders),
        missingClients: Math.max(0, 10 - analytics.totalUniqueClients),
      };
    })
    .sort((a, b) => {
      if (a.analytics.isEligibleForReport !== b.analytics.isEligibleForReport) {
        return a.analytics.isEligibleForReport ? -1 : 1;
      }
      if (b.analytics.totalUniqueClients !== a.analytics.totalUniqueClients) {
        return b.analytics.totalUniqueClients - a.analytics.totalUniqueClients;
      }
      if (b.analytics.totalServiceOrders !== a.analytics.totalServiceOrders) {
        return b.analytics.totalServiceOrders - a.analytics.totalServiceOrders;
      }
      return a.zone.name.localeCompare(b.zone.name, "pt-AO");
    });
}

/**
 * Generates exportable Ad Campaign Briefing text for Meta Ads Manager & Google Ads
 */
export function generateCampaignBriefingText(
  zone: Zone,
  analytics: ZoneAnalytics,
  ineCommune?: IneCommuneData,
  periodLabel?: string
): string {
  if (!analytics.isEligibleForReport) {
    return "RELATÓRIO BLOQUEADO: Dados insuficientes para anonimização (Mínimo de 10 pedidos reais e 10 clientes diferentes exigido).";
  }

  const formatShareList = (counts: Record<string, number>): string =>
    Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([label, count]) => `${label} (${Math.round((count / analytics.totalServiceOrders) * 100)}%)`)
      .join(", ");

  const topBrandsDisplay = formatShareList(analytics.brandCounts);
  const topEquipmentsDisplay = formatShareList(analytics.equipmentTypeCounts);
  const statusDisplay = formatShareList(analytics.budgetStatusCounts);
  const channelsDisplay = analytics.channelCounts ? formatShareList(analytics.channelCounts) : "";

  const originLine =
    typeof analytics.serviceOrdersCount === "number"
      ? `• Origem dos Registos: ${analytics.serviceOrdersCount} OS / ${analytics.bookingsCount || 0} agendamentos online / ${analytics.schedulesCount || 0} agenda interna`
      : null;

  const channelLine = channelsDisplay ? `• Canais de Origem (k ≥ 3): ${channelsDisplay}` : null;

  const actionableBrands = getActionableTopEntries(analytics.brandCounts).map(([label]) => label);
  const actionableEquipments = getActionableTopEntries(analytics.equipmentTypeCounts).map(([label]) => label);

  const metaInterests =
    actionableBrands.length > 0
      ? actionableBrands.slice(0, 5).join(", ")
      : "Sem marcas com k ≥ 3 — definir manualmente no Ads Manager";

  const locationKeywordLabel = ineCommune?.communeName || zone.name;
  const primaryEquipKeyword = actionableEquipments[0]
    ? `tecnico de ${actionableEquipments[0].toLowerCase()} em ${locationKeywordLabel}`
    : `assistencia tecnica em ${locationKeywordLabel}`;

  const primaryBrandKeyword = actionableBrands[0]
    ? `reparacao ${actionableBrands[0]} ${zone.name}`
    : `reparacao de equipamentos ${zone.name}`;

  const ineLines: string[] = [];
  if (ineCommune?.communeName) ineLines.push(`• Comuna: ${ineCommune.communeName}${ineCommune.municipalityName ? ` (${ineCommune.municipalityName})` : ""}`);
  if (ineCommune?.socioEconomicClass) ineLines.push(`• Classificação Socioeconómica: Classe ${ineCommune.socioEconomicClass}`);
  if (typeof ineCommune?.estimatedPopulation === "number" && ineCommune.estimatedPopulation > 0) {
    ineLines.push(`• População: ${ineCommune.estimatedPopulation.toLocaleString("pt-AO")} habitantes`);
  }
  if (typeof ineCommune?.avgMonthlyIncomeKz === "number" && ineCommune.avgMonthlyIncomeKz > 0) {
    ineLines.push(`• Rendimento Mensal Médio: ${ineCommune.avgMonthlyIncomeKz.toLocaleString("pt-AO")} Kz`);
  }
  if (ineCommune?.housingTypePredominance) ineLines.push(`• Predominância Habitacional: ${ineCommune.housingTypePredominance}`);

  const ineSection =
    ineLines.length > 0
      ? ineLines.join("\n")
      : "• Sem dados socioeconómicos oficiais INE carregados na base de dados para esta zona.";

  const matchLine =
    typeof analytics.matchedByGpsCount === "number" && typeof analytics.matchedByTextCount === "number"
      ? `• Qualidade da Correspondência: ${analytics.matchedByGpsCount} por GPS / ${analytics.matchedByTextCount} por morada ou comuna`
      : null;

  return `===============================================================
BRIEFING DE CAMPANHA DE MARKETING - GESTÃO TEC
MÓDULO: INTELIGÊNCIA DE MERCADO POR ZONA (ANONIMIZADO)
===============================================================

1. ALVO GEOGRÁFICO (META ADS MANAGER / GOOGLE ADS)
---------------------------------------------------------------
• Nome da Zona Interna: ${zone.name}
• Localização Central: Lat ${zone.center.lat.toFixed(4)}, Lng ${zone.center.lng.toFixed(4)}
• Raio de Segmentação Recomendado: ${zone.radiusKm} km
• Fonte das Coordenadas: ${zone.centerSource === "manual_pin" ? "Pin Geométrico Manual" : "Marco Público de Referência"}
${ineCommune?.communeName ? `• Comuna Associada: ${ineCommune.communeName}${ineCommune.municipalityName ? ` (${ineCommune.municipalityName})` : ""}\n` : ""}${zone.createdByName ? `• Criada por: ${zone.createdByName}` : ""}

2. ENQUADRAMENTO SOCIOECONÓMICO (DADOS INE DA BASE)
---------------------------------------------------------------
${ineSection}

3. INSIGHTS DE MERCADO INTERNOS (DADOS REAIS AGREGADOS)
---------------------------------------------------------------
• Volume Analisado: ${analytics.totalServiceOrders} pedidos reais (${analytics.totalUniqueClients} clientes diferentes)${periodLabel ? `\n• Período: ${periodLabel}` : ""}
${originLine ? `${originLine}\n` : ""}${matchLine ? `${matchLine}\n` : ""}• Ticket Médio de Serviço na Zona: ${analytics.averageServiceValue.toLocaleString("pt-AO")} Kz
• Marcas Predominantes: ${topBrandsDisplay || "Sem categoria com k ≥ 3"}
• Equipamentos Mais Frequentes: ${topEquipmentsDisplay || "Sem categoria com k ≥ 3"}
• Estado de Orçamento / Pagamento: ${statusDisplay || "Sem categoria com k ≥ 3"}
${channelLine ? `${channelLine}\n` : ""}
4. SUGESTÕES DE CONFIGURAÇÃO DE CAMPANHA (COPIAR PARA META/GOOGLE)
---------------------------------------------------------------
[META ADS MANAGER]
• Localização: Pino na coordenada (${zone.center.lat.toFixed(4)}, ${zone.center.lng.toFixed(4)}) com Raio de ${zone.radiusKm}km
• Idades / Dispositivos: definir manualmente no Ads Manager (não recolhidos pela base interna)
• Interesses Baseados nos Pedidos Reais: ${metaInterests}
• Texto de Anúncio Sugerido: "Serviço técnico especializado de reparação em ${zone.name}. Atendimento rápido com garantia!"

[GOOGLE ADS - PESQUISA & DISPLAY]
• Palavras-Chave Alvo: "reparacao de equipamentos ${zone.name}", "${primaryEquipKeyword}", "${primaryBrandKeyword}"
• Extensões de Local de Anúncio: Ativar raio de ${zone.radiusKm}km em torno de ${zone.name}

5. DECLARAÇÃO DE PRIVACIDADE E ANONIMIZAÇÃO
---------------------------------------------------------------
✔ Cumprimento estrito de k-anonimidade (mínimo de 10 pedidos reais e 10 clientes diferentes por zona; k=3 por categoria, incluindo supressão de "Outros" < 3).
✔ Registos de teste/simulação e registos anulados/cancelados foram excluídos deste briefing.
✔ NENHUM DADO PESSOAL (nome, telefone, morada exata ou ID) de clientes individuais está incluído neste relatório.
✔ Dados de rastreio de ponto de técnicos (geo_attendance) estão 100% isolados e não foram utilizados.
===============================================================`;
}
