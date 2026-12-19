import { generatePortalSearchVariants, matchesPortalRecord } from "../../src/lib/portalUtils.ts";

export type PortalLookupDocType = "order" | "schedule";

export interface PortalLookupResult {
  foundDoc: Record<string, any>;
  docRef: any;
  docType: PortalLookupDocType;
  collectionName: "serviceOrders" | "serviceSchedules" | "bookings";
}

export interface PortalContactInfo {
  clientId: string | null;
  clientPhone: string;
  clientWhatsapp: string;
  clientName: string;
  clientAccessPin: string;
}

export function isAdminPermissionError(err: any): boolean {
  const code = err?.code;
  const codeStr = typeof code === "string" ? code.toLowerCase() : "";
  const msg = String(err?.message || err || "").toUpperCase();
  return (
    code === 7 ||
    code === 16 ||
    code === "PERMISSION_DENIED" ||
    code === "UNAUTHENTICATED" ||
    codeStr === "app/invalid-credential" ||
    codeStr === "auth/insufficient-permission" ||
    msg.includes("PERMISSION_DENIED") ||
    msg.includes("PERMISSION DENIED") ||
    msg.includes("MISSING OR INSUFFICIENT PERMISSIONS") ||
    msg.includes("INSUFFICIENT_PERMISSION") ||
    msg.includes("INSUFFICIENT PERMISSION") ||
    msg.includes("COULD NOT LOAD THE DEFAULT CREDENTIALS") ||
    msg.includes("ERROR FETCHING ACCESS TOKEN") ||
    msg.includes("FAILED TO FETCH A VALID GOOGLE OAUTH2 ACCESS TOKEN") ||
    msg.includes("UNAUTHENTICATED")
  );
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

function normalizeBookingRecord(id: string, bData: Record<string, any>): Record<string, any> {
  return {
    ...bData,
    id,
    osNumber: bData.osNumber || bData.bookingNumber || `BK-${id.substring(0, 6).toUpperCase()}`,
    clientId: bData.clientId || "",
    clientName: bData.clientName || bData.name || "Cliente",
    clientPhone: bData.clientPhone || bData.phone || bData.whatsapp || "",
    device: bData.device || bData.equipment || bData.serviceType || "Equipamento",
    defect: bData.defect || bData.description || bData.notes || "Agendamento Online",
    observations: bData.observations || "",
    scheduledDate: bData.scheduledDate || bData.date || new Date().toISOString(),
    status: bData.status || "pending",
    accessCode: bData.accessCode || "",
  };
}

async function queryCollectionByVariants(
  adminDb: any,
  collectionName: "serviceOrders" | "serviceSchedules" | "bookings",
  fields: string[],
  variants: string[],
): Promise<{ id: string; data: Record<string, any>; ref: any } | null> {
  const uniqueVariants = Array.from(new Set(variants.map((v) => v.trim()).filter(Boolean)));
  const batches = chunkArray(uniqueVariants, 30);

  for (const field of fields) {
    for (const batch of batches) {
      try {
        const snap = await adminDb
          .collection(collectionName)
          .where(field, "in", batch)
          .limit(1)
          .get();
        if (snap && !snap.empty) {
          const doc = snap.docs[0];
          return { id: doc.id, data: doc.data() || {}, ref: doc.ref };
        }
      } catch (err: any) {
        if (isAdminPermissionError(err)) {
          throw err;
        }
        // Fallback para ambientes onde operador `in` não esteja disponível ou receba erro de índice
        for (const v of batch) {
          try {
            const singleSnap = await adminDb
              .collection(collectionName)
              .where(field, "==", v)
              .limit(1)
              .get();
            if (singleSnap && !singleSnap.empty) {
              const doc = singleSnap.docs[0];
              return { id: doc.id, data: doc.data() || {}, ref: doc.ref };
            }
          } catch (innerErr: any) {
            if (isAdminPermissionError(innerErr)) {
              throw innerErr;
            }
          }
        }
      }
    }
  }

  // Tentativa por ID direto do documento (apenas variantes sem "/" porque "/" separa subcoleções no Firestore)
  const docIdCandidates = uniqueVariants.filter((v) => !v.includes("/")).slice(0, 6);
  for (const candidateId of docIdCandidates) {
    try {
      const directDoc = await adminDb.collection(collectionName).doc(candidateId).get();
      if (directDoc && directDoc.exists) {
        return { id: directDoc.id, data: directDoc.data() || {}, ref: directDoc.ref };
      }
    } catch (err: any) {
      if (isAdminPermissionError(err)) {
        throw err;
      }
    }
  }

  return null;
}

async function scanCollectionWithNormalization(
  adminDb: any,
  collectionName: "serviceOrders" | "serviceSchedules" | "bookings",
  rawTerm: string,
  variants: string[],
  limitCount: number,
): Promise<{ id: string; data: Record<string, any>; ref: any } | null> {
  let orderedSnap: any = null;
  let ranUnorderedFallback = false;
  try {
    orderedSnap = await adminDb
      .collection(collectionName)
      .orderBy("createdAt", "desc")
      .limit(limitCount)
      .get();
  } catch (err: any) {
    if (isAdminPermissionError(err)) {
      throw err;
    }
    try {
      orderedSnap = await adminDb.collection(collectionName).limit(limitCount).get();
      ranUnorderedFallback = true;
    } catch (fallbackErr: any) {
      if (isAdminPermissionError(fallbackErr)) {
        throw fallbackErr;
      }
      return null;
    }
  }

  if (orderedSnap && !orderedSnap.empty) {
    for (const d of orderedSnap.docs) {
      const data = d.data() || {};
      if (matchesPortalRecord({ id: d.id, ...data }, rawTerm, variants)) {
        return { id: d.id, data, ref: d.ref };
      }
    }
  }

  // Fallback sem orderBy("createdAt") porque documentos sem createdAt são excluídos do índice ordenado no Firestore
  if (!ranUnorderedFallback) {
    try {
      const unorderedSnap = await adminDb.collection(collectionName).limit(limitCount).get();
      if (unorderedSnap && !unorderedSnap.empty) {
        for (const d of unorderedSnap.docs) {
          const data = d.data() || {};
          if (matchesPortalRecord({ id: d.id, ...data }, rawTerm, variants)) {
            return { id: d.id, data, ref: d.ref };
          }
        }
      }
    } catch (fallbackErr: any) {
      if (isAdminPermissionError(fallbackErr)) {
        throw fallbackErr;
      }
    }
  }

  return null;
}

async function resolveLinkedOrderIfConverted(
  adminDb: any,
  sched: { id: string; data: Record<string, any>; ref: any },
): Promise<PortalLookupResult> {
  const linkedOrderId = typeof sched.data?.serviceOrderId === "string" ? sched.data.serviceOrderId.trim() : "";
  if (linkedOrderId && !linkedOrderId.includes("/")) {
    try {
      const linkedSnap = await adminDb.collection("serviceOrders").doc(linkedOrderId).get();
      if (linkedSnap && linkedSnap.exists) {
        return {
          foundDoc: { id: linkedSnap.id, ...(linkedSnap.data() || {}) },
          docRef: linkedSnap.ref,
          docType: "order",
          collectionName: "serviceOrders",
        };
      }
    } catch (err: any) {
      if (isAdminPermissionError(err)) {
        throw err;
      }
    }
  }
  return {
    foundDoc: { id: sched.id, ...sched.data },
    docRef: sched.ref,
    docType: "schedule",
    collectionName: "serviceSchedules",
  };
}

/**
 * Pesquisa unificada no servidor por Ordem de Serviço, Agendamento ou Reserva Online
 * utilizando todas as variantes de formatação (ex.: OS-ATPS2026/0038, ATPS2026/0038, etc.).
 */
export async function lookupPortalRecordServer(
  adminDb: any,
  rawTerm: string,
): Promise<PortalLookupResult | null> {
  const cleanTerm = String(rawTerm || "").trim();
  if (!cleanTerm) return null;

  const variants = generatePortalSearchVariants(cleanTerm);

  // 1. Procurar em serviceOrders
  const osMatch = await queryCollectionByVariants(
    adminDb,
    "serviceOrders",
    ["osNumber", "scheduleNumber", "serviceOrderNumber", "accessCode", "secureToken"],
    variants,
  );
  if (osMatch) {
    return {
      foundDoc: { id: osMatch.id, ...osMatch.data },
      docRef: osMatch.ref,
      docType: "order",
      collectionName: "serviceOrders",
    };
  }

  // 2. Procurar em serviceSchedules
  const schedMatch = await queryCollectionByVariants(
    adminDb,
    "serviceSchedules",
    ["scheduleNumber", "osNumber", "serviceOrderNumber", "accessCode", "secureToken"],
    variants,
  );
  if (schedMatch) {
    return await resolveLinkedOrderIfConverted(adminDb, schedMatch);
  }

  // 3. Procurar em bookings
  const bookingMatch = await queryCollectionByVariants(
    adminDb,
    "bookings",
    ["bookingNumber", "osNumber", "accessCode"],
    variants,
  );
  if (bookingMatch) {
    return {
      foundDoc: normalizeBookingRecord(bookingMatch.id, bookingMatch.data),
      docRef: bookingMatch.ref,
      docType: "schedule",
      collectionName: "bookings",
    };
  }

  // 4. Fallback normalizado limitado para formatos com espaços/hífens atípicos
  const scanOs = await scanCollectionWithNormalization(
    adminDb,
    "serviceOrders",
    cleanTerm,
    variants,
    250,
  );
  if (scanOs) {
    return {
      foundDoc: { id: scanOs.id, ...scanOs.data },
      docRef: scanOs.ref,
      docType: "order",
      collectionName: "serviceOrders",
    };
  }

  const scanSched = await scanCollectionWithNormalization(
    adminDb,
    "serviceSchedules",
    cleanTerm,
    variants,
    150,
  );
  if (scanSched) {
    return await resolveLinkedOrderIfConverted(adminDb, scanSched);
  }

  const scanBook = await scanCollectionWithNormalization(
    adminDb,
    "bookings",
    cleanTerm,
    variants,
    150,
  );
  if (scanBook) {
    return {
      foundDoc: normalizeBookingRecord(scanBook.id, scanBook.data),
      docRef: scanBook.ref,
      docType: "schedule",
      collectionName: "bookings",
    };
  }

  return null;
}

/**
 * Resolve telefone, WhatsApp, PIN de acesso e nome do cliente a partir do documento
 * encontrado e, se disponível, da ficha associada em `clients/{clientId}`.
 */
export async function resolvePortalClientContact(
  adminDb: any,
  foundDoc: Record<string, any> | null | undefined,
): Promise<PortalContactInfo> {
  let clientId: string | null = foundDoc?.clientId || null;
  let clientPhone: string =
    foundDoc?.clientPhone || foundDoc?.phone || foundDoc?.contactPhone || foundDoc?.telefone || "";
  let clientWhatsapp: string = foundDoc?.clientWhatsapp || foundDoc?.whatsapp || "";
  let clientName: string = foundDoc?.clientName || foundDoc?.name || "";
  let clientAccessPin: string = foundDoc?.accessPin || "";

  if (clientId) {
    try {
      const clientSnap = await adminDb.collection("clients").doc(clientId).get();
      if (clientSnap && clientSnap.exists) {
        const cData = clientSnap.data() || {};
        clientPhone = cData.phone || clientPhone;
        clientWhatsapp = cData.whatsapp || clientWhatsapp;
        clientName = cData.name || clientName;
        clientAccessPin = cData.accessPin || clientAccessPin;
      }
    } catch (_) {
      // Ignorar falha opcional na leitura complementar do cliente
    }
  }

  return {
    clientId,
    clientPhone,
    clientWhatsapp,
    clientName,
    clientAccessPin,
  };
}
