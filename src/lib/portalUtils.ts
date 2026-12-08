export interface LocationLike {
  search?: string;
  pathname?: string;
  hash?: string;
}

/**
 * Extrai o número da Ordem de Serviço, código de acesso ou identificador
 * a partir da URL do portal (?os=..., /portal-cliente/OS-ATPS2026/0030, #/portal-cliente/OS-2026/0030, etc.).
 * Preserva barras "/" internas que fazem parte do código da OS (ex.: OS-ATPS2026/0030).
 */
export function extractOSFromUrl(loc?: LocationLike): string {
  try {
    const search =
      loc?.search ?? (typeof window !== "undefined" ? window.location.search : "");
    const pathname =
      loc?.pathname ?? (typeof window !== "undefined" ? window.location.pathname : "");
    const hash =
      loc?.hash ?? (typeof window !== "undefined" ? window.location.hash : "");

    // 1. Search params (?os=... or ?id=... or ?codigo=... or ?code=... or ?agendamento=...)
    if (search) {
      const params = new URLSearchParams(search);
      const osParam =
        params.get("os") ||
        params.get("id") ||
        params.get("codigo") ||
        params.get("code") ||
        params.get("agendamento");
      if (osParam && osParam.trim()) {
        return decodeURIComponent(osParam.trim());
      }
    }

    const extractAfterPrefix = (rawValue: string, prefix: string): string => {
      if (!rawValue.startsWith(prefix)) return "";
      const withoutQuery = rawValue.slice(prefix.length).split("?")[0].split("#")[0];
      const trimmed = withoutQuery.replace(/^\/+|\/+$/g, "").trim();
      if (!trimmed) return "";
      try {
        return decodeURIComponent(trimmed);
      } catch {
        return trimmed;
      }
    };

    // 2. Hash routing: #/portal-cliente/OS-ATPS2026/0030 or #/portal/OS-ATPS2026/0030 or #/portal?os=...
    if (hash) {
      if (hash.includes("?")) {
        const hashParams = new URLSearchParams(hash.substring(hash.indexOf("?")));
        const hParam =
          hashParams.get("os") ||
          hashParams.get("id") ||
          hashParams.get("codigo") ||
          hashParams.get("code") ||
          hashParams.get("agendamento");
        if (hParam && hParam.trim()) {
          return decodeURIComponent(hParam.trim());
        }
      }

      const fromHashCliente = extractAfterPrefix(hash, "#/portal-cliente/");
      if (fromHashCliente) return fromHashCliente;

      const fromHashPortal = extractAfterPrefix(hash, "#/portal/");
      if (fromHashPortal) return fromHashPortal;
    }

    // 3. Pathname: /portal-cliente/OS-ATPS2026/0030 or /portal/OS-ATPS2026/0030
    if (pathname) {
      const fromPathCliente = extractAfterPrefix(pathname, "/portal-cliente/");
      if (fromPathCliente) return fromPathCliente;

      const fromPathPortal = extractAfterPrefix(pathname, "/portal/");
      if (fromPathPortal) return fromPathPortal;
    }
  } catch (e) {
    console.warn("Error parsing OS parameter from URL:", e);
  }
  return "";
}

/**
 * Gera variantes normalizadas de pesquisa para números de Ordem de Serviço e agendamentos
 * (suporta formatos com barra, hífen, com/sem prefixo ATPS, com/sem zeros à esquerda).
 */
export function generatePortalSearchVariants(term: string): string[] {
  const raw = (term || "").trim();
  if (!raw) return [];

  const stripped = raw.replace(/^(?:#|N[º°]\.?)\s*/i, "").trim() || raw;
  const variants = new Set<string>();
  variants.add(raw);
  variants.add(stripped);
  variants.add(raw.toUpperCase());
  variants.add(stripped.toUpperCase());
  variants.add(raw.toLowerCase());
  variants.add(stripped.toLowerCase());

  const cleanNoSlash = stripped.replace(/\//g, "-");
  const cleanSlash = stripped.replace(/-/g, "/");
  const cleanNoSpace = stripped.replace(/\s+/g, "");
  const cleanAlphanumeric = stripped.replace(/[^a-zA-Z0-9]/g, "");

  variants.add(cleanNoSlash);
  variants.add(cleanSlash);
  variants.add(cleanNoSpace);
  variants.add(cleanAlphanumeric);
  variants.add(cleanNoSlash.toUpperCase());
  variants.add(cleanSlash.toUpperCase());
  variants.add(cleanNoSpace.toUpperCase());
  variants.add(cleanAlphanumeric.toUpperCase());

  // Extract trailing sequence number (only when the term has a valid suffix, e.g. OS-ATPS2026/0030, 0030)
  const numMatch = stripped.match(/(\d+)$/);
  if (numMatch) {
    const rawNum = parseInt(numMatch[1], 10);
    if (!isNaN(rawNum)) {
      const padded4 = rawNum.toString().padStart(4, "0");
      const padded5 = rawNum.toString().padStart(5, "0");
      const unpadded = rawNum.toString();
      const yearMatch = stripped.match(/(20\d\d)/);
      const currentYear = yearMatch ? yearMatch[1] : new Date().getFullYear().toString();

      const prefixes = ["", "ATPS", "ATPS-", "ATPS/", "ATPS "];
      for (const p of prefixes) {
        variants.add(`OS-${p}${currentYear}/${padded4}`);
        variants.add(`OS-${p}${currentYear}/${unpadded}`);
        variants.add(`OS-${p}${currentYear}-${padded4}`);
        variants.add(`OS-${p}${currentYear}-${unpadded}`);
        variants.add(`OS-${p}/${currentYear}/${padded4}`);
        variants.add(`OS-${p}/${currentYear}/${unpadded}`);
        variants.add(`OS-${p}-${currentYear}-${padded4}`);
        variants.add(`OS-${p}-${currentYear}-${unpadded}`);
        variants.add(`${p}${currentYear}/${padded4}`);
        variants.add(`${p}${currentYear}/${unpadded}`);
        variants.add(`${p}${currentYear}-${padded4}`);
        variants.add(`${p}${currentYear}-${unpadded}`);
      }

      for (const extraPrefix of ["AT", "AT-", "AMAT", "AMA", "ATPC"]) {
        variants.add(`OS-${extraPrefix}${currentYear}/${padded4}`);
        variants.add(`OS-${extraPrefix}${currentYear}-${padded4}`);
        variants.add(`${extraPrefix}${currentYear}/${padded4}`);
        variants.add(`${extraPrefix}-${currentYear}/${padded4}`);
      }

      variants.add(`OS-${currentYear}/${padded4}`);
      variants.add(`OS-${currentYear}/${unpadded}`);
      variants.add(`OS-${currentYear}-${padded4}`);
      variants.add(`OS-${currentYear}-${unpadded}`);
      variants.add(`OS-ATPS${currentYear}/${padded4}`);
      variants.add(`OS-ATPS${currentYear}/${unpadded}`);
      variants.add(`OS-ATPS-${currentYear}/${padded4}`);
      variants.add(`OS-ATPS-${currentYear}/${unpadded}`);
      variants.add(`OS-ATPS-${currentYear}-${padded4}`);
      variants.add(`OS-ATPS-${currentYear}-${unpadded}`);
      variants.add(`OS-ATPS/${currentYear}/${padded4}`);
      variants.add(`OS-ATPS/${currentYear}/${unpadded}`);
      variants.add(`ATPS-${currentYear}/${padded4}`);
      variants.add(`ATPS-${currentYear}/${unpadded}`);
      variants.add(`ATPS/${currentYear}/${padded4}`);
      variants.add(`ATPS/${currentYear}/${unpadded}`);
      variants.add(`AG-${currentYear}/${padded4}`);
      variants.add(`AG-${currentYear}/${unpadded}`);
      variants.add(`AG-${currentYear}-${padded4}`);
      variants.add(`AG-${padded4}`);
      variants.add(`${currentYear}/${padded4}`);
      variants.add(`${currentYear}/${unpadded}`);
      variants.add(`${currentYear}-${padded4}`);
      variants.add(`${currentYear}-${unpadded}`);
      variants.add(padded4);
      variants.add(padded5);
      variants.add(unpadded);
    }
  }

  return Array.from(variants).filter(Boolean);
}

/**
 * Normaliza um identificador removendo caracteres não alfanuméricos e convertendo para maiúsculas.
 */
export function normalizePortalCode(value: string): string {
  return String(value || "")
    .trim()
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
}

/**
 * Verifica se um registo (OS, Agendamento ou Booking) corresponde ao termo pesquisado,
 * considerando variantes exatas, prefixos opcionais e normalização alfanumérica sem falsos positivos entre anos.
 */
export function matchesPortalRecord(
  record: Record<string, any> | null | undefined,
  queryTerm: string,
  precomputedVariants?: string[],
): boolean {
  if (!record || !queryTerm || !queryTerm.trim()) return false;

  const variants = precomputedVariants || generatePortalSearchVariants(queryTerm);
  const variantSet = new Set(variants.map((v) => v.trim().toUpperCase()));

  // Variantes estruturais normalizadas (ex.: excluindo dígitos isolados como "0038" quando o termo inclui ano/prefixo)
  const rawUpper = queryTerm.trim().toUpperCase();
  const rawNormalized = normalizePortalCode(rawUpper);
  const isPureNumericQuery = /^\d+$/.test(queryTerm.trim());

  const structuredNormalizedSet = new Set<string>();
  if (rawNormalized) structuredNormalizedSet.add(rawNormalized);
  for (const v of variants) {
    const norm = normalizePortalCode(v);
    if (!norm) continue;
    if (!isPureNumericQuery && /^\d{1,6}$/.test(norm)) {
      continue;
    }
    structuredNormalizedSet.add(norm);
  }

  const candidateFields = [
    record.osNumber,
    record.scheduleNumber,
    record.serviceOrderNumber,
    record.bookingNumber,
    record.accessCode,
    record.secureToken,
    record.id,
  ];

  for (const field of candidateFields) {
    if (typeof field !== "string" && typeof field !== "number") continue;
    const rawCandidate = String(field).trim();
    if (!rawCandidate) continue;
    const upperCandidate = rawCandidate.toUpperCase();
    if (variantSet.has(upperCandidate)) return true;

    const normCandidate = normalizePortalCode(rawCandidate);
    if (normCandidate && structuredNormalizedSet.has(normCandidate)) return true;
  }

  return false;
}

