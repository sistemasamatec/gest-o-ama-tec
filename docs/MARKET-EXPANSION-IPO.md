# Plano de Expansão Global de Mercado pré-IPO (Global Market Expansion Strategy)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 14 — Global Footprint & Regional Scaling  
**Presença Atual:** 25 Países  
**Meta para IPO:** 60+ Países  

---

## 📌 1. Visão Geral da Expansão Global

A estratégia de expansão geográfica pré-IPO visa consolidar a liderança da Ama Tec nos mercados emergentes com forte atividade extrativa e industrial, enquanto estabelece operações de alto valor nos centros corporativos da Europa, América do Norte e Médio Oriente.

---

## 🌍 2. Roteiro Geográfico de Expansão por Região

```
+-----------------------------------------------------------------------------------+
| EXPANSÃO GLOBAL DA AMA TEC (25 ➔ 60+ PAÍSES)                                      |
+-----------------------------------------------------------------------------------+
|  1. Região África Subsaariana & SADC (Consolidação de Liderança)                  |
|     ├── Angola, Moçambique, África do Sul, Zâmbia, RDC, Gana, Nigéria               |
|                                                                                   |
|  2. Região Médio Oriente & Norte de África (GCC & MENA Region)                    |
|     ├── Emirados Árabes Unidos, Arábia Saudita, Qatar, Omã, Egito                 |
|                                                                                   |
|  3. Região América Latina (LatAm Resource & Mining Belt)                          |
|     ├── Brasil, Chile, Peru, Colômbia, México                                     |
|                                                                                   |
|  4. Região Europa & América do Norte (Enterprise Headquarters)                    |
|     ├── Reino Unido, Portugal, Espanha, Alemanha, EUA, Canadá                     |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Código do Motor de Localização Fiscal, Idioma e Legislação Ocupacional (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

interface CountryLocalizationConfig {
  countryCode: string; // Ex: 'SA' (Saudi Arabia), 'BR' (Brasil)
  language: 'pt' | 'en' | 'es' | 'ar' | 'fr';
  occupationalLawFramework: string;
  currency: string;
}

export const getCountryLocalizationSettings = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Sessão expirada.");
  }

  const { countryCode } = request.data as { countryCode: string };
  const db = getFirestore();

  // Consulta às configurações de localização e compliance do país
  const configDoc = await db.collection("countryLocalizations").doc(countryCode.toUpperCase()).get();

  if (!configDoc.exists) {
    // Configuração Fallback Standard Global (OIT / ILO Standard)
    return {
      countryCode: countryCode.toUpperCase(),
      language: 'en',
      occupationalLawFramework: 'ILO_INTERNATIONAL_SAFETY_STANDARD',
      currency: 'USD'
    };
  }

  return configDoc.data();
});
```

---

## 🎯 4. Estratégia de Adaptação de Ingressos por Mercado (GTM Strategy)

| Região Target | Setores Prioritários | Modelo de Go-To-Market |
| :--- | :--- | :--- |
| **Médio Oriente (GCC):** | Petróleo, Gás e Construção de Infraestruturas. | Parcerias Joint-Venture com Grupos Locais e Governo. |
| **América Latina (LatAm):** | Mineração de Cobre, Lítio e Agronegócio. | Vendas Diretas Enterprise e Parceiros de Canais Integrados. |
| **Europa / EUA:** | Sedes de Multinacionais & Seguradoras Mundiais. | Modelo SaaS Self-Serve + Direct Enterprise Field Sales. |
