# Programa de Impacto Social & Inclusão em Países em Desenvolvimento (Social Impact & Developing Nations)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 16 — Global Health Democratization  
**Alcance Beneficiado:** 10.000+ PMEs e Organizações Comunitárias em Economias Emergentes  

---

## 📌 1. Visão Geral do Programa Ama Tec Social Health Tier

Pequenas e médias empresas (PMEs), cooperativas agrícolas e oficinas artesanais em economias emergentes raramente possuem orçamento para contratar softwares de medicina do trabalho ou realizar exames ocupacionais sistemáticos. O **Ama Tec Social Health Tier** elimina esta barreira ao oferecer uma versão completa e gratuita da plataforma para organizações elegíveis em países em desenvolvimento.

---

## 🌍 2. Estrutura do Licenciamento Gratuito (Free Tier for Social Good)

```
+-----------------------------------------------------------------------------------+
| MODELO DE LICENCIAMENTO SOCIAL AMATEC (1-FOR-1 HEALTHCARE INITIATIVE)             |
+-----------------------------------------------------------------------------------+
|  [ EMPRESAS ENTERPRISE (Pagantes em Países Desenvolvidos) ]                      |
|                         │                                                         |
|                         ▼ Subvenção Cruzada                                       |
|  [ FINANCIAMENTO TOTAL DO AMATEC SOCIAL HEALTH TIER ]                              |
|                         │                                                         |
|                         ▼                                                         |
|  [ PMEs, Escolas, ONGs e Cooperativas Agrícolas em Países Emergentes ]             |
|  - Acesso 100% Gratuito ao ERP Ocupacional                                        |
|  - Consultas Gratuitas de Telemedicina via Personal Health Copilot               |
|  - Emissão sem Custos de ASOs e Rastreios de Higiene Ocupacional                  |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Código de Validação da Elegibilidade Social (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

interface SocialTierApplication {
  companyName: string;
  countryCode: string;
  employeeCount: number;
  organizationType: 'SME' | 'COOPERATIVE' | 'NGO' | 'COMMUNITY_HEALTH';
}

export const applyForSocialHealthTier = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Utilizador deve estar autenticado.");
  }

  const data = request.data as SocialTierApplication;
  const db = getFirestore();

  // Lista de Países Elegíveis no Sul Global (Classificação Banco Mundial Low/Middle Income)
  const eligibleCountries = ['AO', 'MZ', 'CV', 'GW', 'ST', 'BR', 'CO', 'PE', 'ZA', 'NG', 'KE', 'IN'];

  const isEligibleCountry = eligibleCountries.includes(data.countryCode);
  const isEligibleSize = data.employeeCount <= 100;

  if (isEligibleCountry && isEligibleSize) {
    await db.collection("socialHealthGrants").add({
      companyName: data.companyName,
      countryCode: data.countryCode,
      employeeCount: data.employeeCount,
      organizationType: data.organizationType,
      status: "APPROVED_FREE_TIER",
      grantedAt: new Date().toISOString()
    });

    return {
      status: "APPROVED",
      licenseType: "AMATEC_SOCIAL_100_PERCENT_FREE",
      message: "Licença social concedida com sucesso. Acesso ilimitado ao ERP e Telemedicina."
    };
  }

  return {
    status: "UNDER_REVIEW",
    message: "A candidatura necessita de avaliação manual pelo Comité da Fundação Ama Tec."
  };
});
```

---

## 📊 4. Parcerias com Ministérios da Saúde e Organização Mundial da Saúde (OMS)
1. **Integração com Dados de Saúde Pública:** Reporte automático e anónimo de surtos de doenças de notificação obrigatória aos Ministérios da Saúde locais.
2. **Combate ao Trabalho Infantil e Condições Análogas à Escravidão:** Algoritmos de verificação ética no Workplace Safety Copilot para sinalização automática de irregularidades graves.
