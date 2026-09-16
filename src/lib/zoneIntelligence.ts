import { Zone, ZoneAnalytics, IneCommuneData, ServiceOrder, Client } from "../types";

/**
 * Pre-populated official INE Commune Data for Angola/Luanda
 */
export const DEFAULT_INE_COMMUNES: IneCommuneData[] = [
  {
    id: "talatona",
    communeName: "Talatona",
    municipalityName: "Talatona",
    provinceName: "Luanda",
    socioEconomicClass: "Alta",
    estimatedPopulation: 500000,
    avgMonthlyIncomeKz: 850000,
    housingTypePredominance: "Condomínios fechados, residências de alto padrão e edifícios empresariais",
    notes: "Zona com forte concentração de famílias de rendimento elevado e frotas de equipamentos premium.",
  },
  {
    id: "kilamba",
    communeName: "Centralidade do Kilamba",
    municipalityName: "Belas",
    provinceName: "Luanda",
    socioEconomicClass: "Média-Alta",
    estimatedPopulation: 300000,
    avgMonthlyIncomeKz: 450000,
    housingTypePredominance: "Centralidade urbana com apartamentos multifamiliares de média/alta densidade",
    notes: "Comunidade jovem, altamente digitalizada, com forte consumo de eletrónica e climatizadores.",
  },
  {
    id: "maianga",
    communeName: "Maianga",
    municipalityName: "Luanda",
    provinceName: "Luanda",
    socioEconomicClass: "Alta",
    estimatedPopulation: 220000,
    avgMonthlyIncomeKz: 750000,
    housingTypePredominance: "Edifícios residenciais consolidados e sedes corporativas",
    notes: "Área central de elevado poder de compra e procura por reparações rápidas corporativas.",
  },
  {
    id: "morro_bento",
    communeName: "Morro Bento",
    municipalityName: "Talatona",
    provinceName: "Luanda",
    socioEconomicClass: "Média-Alta",
    estimatedPopulation: 150000,
    avgMonthlyIncomeKz: 550000,
    housingTypePredominance: "Moradias unifamiliares e escritórios comerciais",
    notes: "Proximidade à zona costeira e polo comercial com forte incidência de climatização.",
  },
  {
    id: "camama",
    communeName: "Camama",
    municipalityName: "Belas",
    provinceName: "Luanda",
    socioEconomicClass: "Média",
    estimatedPopulation: 400000,
    avgMonthlyIncomeKz: 280000,
    housingTypePredominance: "Bairros residenciais urbanizados e edifícios habitacionais recentes",
    notes: "Classe média em expansão com utilização equilibrada de eletrodomésticos e informática.",
  },
  {
    id: "viana",
    communeName: "Viana Sede",
    municipalityName: "Viana",
    provinceName: "Luanda",
    socioEconomicClass: "Média-Baixa",
    estimatedPopulation: 1800000,
    avgMonthlyIncomeKz: 180000,
    housingTypePredominance: "Habitação unifamiliar popular e polos industriais/comerciais",
    notes: "Grande volume de ordens de serviço de equipamentos industriais e eletrodomésticos gerais.",
  },
  {
    id: "cazenga",
    communeName: "Cazenga",
    municipalityName: "Cazenga",
    provinceName: "Luanda",
    socioEconomicClass: "Baixa",
    estimatedPopulation: 1000000,
    avgMonthlyIncomeKz: 120000,
    housingTypePredominance: "Alta densidade habitacional popular com comércio informal dinâmico",
    notes: "Foco em reparações económicas e manutenção corretiva de equipamento essencial.",
  },
];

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

/**
 * Extracts lat/lng location for a Client (or OS)
 */
export function getClientCoordinates(client?: Client): { lat: number; lng: number } | null {
  if (client?.location?.lat && client?.location?.lng) {
    return { lat: client.location.lat, lng: client.location.lng };
  }
  return null;
}

/**
 * Determines which single zone an OS belongs to, applying the strict tie-breaking rule.
 * If an OS falls inside the radius of multiple zones, it is assigned ONLY to the zone
 * whose center is closest in absolute distance (km).
 */
export function findMatchingZoneForOS(
  os: ServiceOrder,
  clientMap: Map<string, Client>,
  allZones: Zone[]
): Zone | null {
  if (!allZones || allZones.length === 0) return null;
  const client = clientMap.get(os.clientId);
  const coords = getClientCoordinates(client);

  let candidateZones: { zone: Zone; dist: number }[] = [];

  if (coords) {
    for (const zone of allZones) {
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

  // If spatial matching found candidate zones, select the closest center (tie-breaking rule)
  if (candidateZones.length > 0) {
    candidateZones.sort((a, b) => a.dist - b.dist);
    return candidateZones[0].zone;
  }

  // Text-based fallback matching if no exact GPS coordinates exist
  const textToMatch = [
    client?.neighborhood,
    client?.address,
    client?.province,
    client?.city,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (!textToMatch) return null;

  for (const zone of allZones) {
    const zoneNameLower = zone.name.toLowerCase();
    if (textToMatch.includes(zoneNameLower)) {
      return zone;
    }
  }

  return null;
}

/**
 * Category k-Anonymity Filter (k = 3).
 * Any category count below k=3 is grouped under "Outros" in the output analytics report
 * to prevent individual user deductions.
 */
export function applyCategoryKAnonymity(
  rawCounts: Record<string, number>,
  kMin = 3
): Record<string, number> {
  const result: Record<string, number> = {};
  let outrosCount = 0;

  for (const [key, count] of Object.entries(rawCounts)) {
    if (!key || count <= 0) continue;
    if (count < kMin) {
      outrosCount += count;
    } else {
      result[key] = count;
    }
  }

  if (outrosCount > 0) {
    result["Outros"] = (result["Outros"] || 0) + outrosCount;
  }

  return result;
}

/**
 * Aggregates Zone Analytics safely adhering to:
 * - Zone-level Anonymization: isEligibleForReport = (totalServiceOrders >= 10 && totalUniqueClients >= 10)
 * - Category k-Anonymity (k=3) for equipment types, brands, and budget status
 * - Strict client privacy (no PII in output)
 * - Total isolation from geo_attendance
 */
export function computeZoneAnalytics(
  zone: Zone,
  allServiceOrders: ServiceOrder[],
  allClients: Client[],
  allZones: Zone[]
): ZoneAnalytics {
  const clientMap = new Map<string, Client>();
  allClients.forEach((c) => clientMap.set(c.id, c));

  // Filter OS that belong specifically to this zone (with tie-breaking rule applied)
  const matchedOrders = allServiceOrders.filter((os) => {
    const matchedZone = findMatchingZoneForOS(os, clientMap, allZones);
    return matchedZone?.id === zone.id;
  });

  const totalServiceOrders = matchedOrders.length;
  const uniqueClientIds = new Set(matchedOrders.map((os) => os.clientId));
  const totalUniqueClients = uniqueClientIds.size;

  const isEligibleForReport = totalServiceOrders >= 10 && totalUniqueClients >= 10;

  const rawEquipmentTypes: Record<string, number> = {};
  const rawBrands: Record<string, number> = {};
  const rawBudgetStatuses: Record<string, number> = {};
  let totalValueSum = 0;
  let valuedOrdersCount = 0;

  matchedOrders.forEach((os) => {
    // Equipment Type
    const eqType = os.equipmentType || os.equipmentName || "Não especificado";
    rawEquipmentTypes[eqType] = (rawEquipmentTypes[eqType] || 0) + 1;

    // Brand
    const brand = os.brand || "Generico / Sem Marca";
    rawBrands[brand] = (rawBrands[brand] || 0) + 1;

    // Budget Status
    const status = os.budgetStatus || os.paymentStatus || "Pendente";
    rawBudgetStatuses[status] = (rawBudgetStatuses[status] || 0) + 1;

    // Value
    const orderVal = os.total || os.suggestedBudget || os.finalApprovedAmount || 0;
    if (orderVal > 0) {
      totalValueSum += orderVal;
      valuedOrdersCount++;
    }
  });

  const averageServiceValue = valuedOrdersCount > 0 ? Math.round(totalValueSum / valuedOrdersCount) : 0;

  // Apply Category k-Anonymity (k=3)
  const equipmentTypeCounts = applyCategoryKAnonymity(rawEquipmentTypes, 3);
  const brandCounts = applyCategoryKAnonymity(rawBrands, 3);
  const budgetStatusCounts = applyCategoryKAnonymity(rawBudgetStatuses, 3);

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
  };
}

/**
 * Generates exportable Ad Campaign Briefing text for Meta Ads Manager & Google Ads
 */
export function generateCampaignBriefingText(
  zone: Zone,
  analytics: ZoneAnalytics,
  ineCommune?: IneCommuneData
): string {
  if (!analytics.isEligibleForReport) {
    return "RELATÓRIO BLOQUEADO: Dados insuficientes para anonimização (Mínimo de 10 OS e 10 clientes únicos exigido).";
  }

  const topBrands = Object.entries(analytics.brandCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([brand, count]) => `${brand} (${Math.round((count / analytics.totalServiceOrders) * 100)}%)`)
    .join(", ");

  const topEquipments = Object.entries(analytics.equipmentTypeCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([eq, count]) => `${eq} (${Math.round((count / analytics.totalServiceOrders) * 100)}%)`)
    .join(", ");

  const communeName = ineCommune?.communeName || "Zona Urbana Luanda";
  const communeClass = ineCommune?.socioEconomicClass || "Média-Alta";
  const incomeStr = ineCommune?.avgMonthlyIncomeKz
    ? `${ineCommune.avgMonthlyIncomeKz.toLocaleString("pt-AO")} Kz`
    : "Sob consulta INE";

  return `===============================================================
BRIEFING DE CAMPANHA DE MARKETING - GESTÃO TEC
MÓDULO: INTELIGÊNCIA DE MERCADO POR ZONA (ANONIMIZADO)
===============================================================

1. ALVO GEOGRÁFICO (META ADS MANAGER / GOOGLE ADS)
---------------------------------------------------------------
• Nome da Zona Interna: ${zone.name}
• Localização Central: Lat ${zone.center.lat.toFixed(4)}, Lng ${zone.center.lng.toFixed(4)}
• Raio de Segmentação Recomendado: ${zone.radiusKm} km
• Fonte das Coordenadas: ${zone.centerSource === 'manual_pin' ? 'Pin Geométrico Manual' : 'Endereço Público Geocodificado'}
• Comuna / Município INE: ${communeName} (${ineCommune?.municipalityName || "Luanda"})

2. ENQUADRAMENTO SOCIOECONÓMICO AGREGADO (DADOS PÚBLICOS INE)
---------------------------------------------------------------
• Classificação Socioeconómica: Classe ${communeClass}
• População Estimada da Comuna: ${ineCommune?.estimatedPopulation?.toLocaleString("pt-AO") || "N/A"} habitantes
• Rendimento Mensal Médio Estimado: ${incomeStr}
• Perfil de Habitação Predominante: ${ineCommune?.housingTypePredominance || "Residencial urbano"}

3. INSIGHTS DE MERCADO INTERNOS (DADOS PRÓPRIOS AGREGADOS)
---------------------------------------------------------------
• Volume Analisado: ${analytics.totalServiceOrders} Ordens de Serviço (${analytics.totalUniqueClients} clientes únicos)
• Ticket Médio de Serviço na Zona: ${analytics.averageServiceValue.toLocaleString("pt-AO")} Kz
• Marcas Predominantes: ${topBrands || "Diversos"}
• Equipamentos Mais Frequentes: ${topEquipments || "Diversos"}

4. SUGESTÕES DE CONFIGURAÇÃO DE CAMPANHA (COPIAR PARA META/GOOGLE)
---------------------------------------------------------------
[META ADS MANAGER]
• Localização: Pino na coordenada (${zone.center.lat.toFixed(4)}, ${zone.center.lng.toFixed(4)}) com Raio de ${zone.radiusKm}km
• Idades Sugeridas: 25 - 60 anos
• Interesses Recomendados: ${topBrands}, Eletrónica de Consumo, Eletrodomésticos, Manutenção Residencial
• Dispositivos Alvo: Smartphones & Desktops
• Texto de Anúncio Sugerido: "Serviço técnico especializado de reparação em ${zone.name}. Atendimento rápido com garantia e peças originais!"

[GOOGLE ADS - PESQUISA & DISPLAY]
• Palavras-Chave Alvo: "reparacao de equipamentos ${zone.name}", "tecnico de ${topEquipments.split('(')[0].toLowerCase()} em ${communeName}", "assistencia tecnica ${topBrands.split('(')[0]}"
• Extensões de Local de Anúncio: Ativar raio de ${zone.radiusKm}km em torno de ${zone.name}

5. DECLARAÇÃO DE PRIVACIDADE E ANONIMIZAÇÃO
---------------------------------------------------------------
✔ Cumprimento estrito de k-anonimidade (mínimo de 10 OS e 10 clientes únicos por zona; k=3 por categoria).
✔ NENHUM DADO PESSOAL (nome, telefone, morada exata ou ID) de clientes individuais está incluído neste relatório.
✔ Dados de rastreio de ponto de técnicos (geo_attendance) estão 100% isolados e não foram utilizados.
===============================================================`;
}
