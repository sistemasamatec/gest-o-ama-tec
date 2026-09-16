# Plano de Preparação para Oferta Pública Inicial (IPO Readiness Framework)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 14 — Public Market Readiness & Listing  
**Bolsas Alvo:** NYSE / NASDAQ (Listagem Primária) & BODIVA (Listagem Secundária)  
**Valuation Target:** $2,800,000,000 USD  

---

## 📌 1. Visão Geral da Preparação para IPO

A transição de uma empresa privada para uma empresa cotada em bolsa exige conformidade estrita com a legislação bolsista internacional, controlos internos auditados e uma narrativa de crescimento sustentável e rentável.

---

## 🏛️ 2. Os 6 Pilares do IPO Readiness Framework

```
+-----------------------------------------------------------------------------------+
| PILARES DE PREPARAÇÃO PARA IPO (SOX, COMPLIANCE & GOVERNANÇA)                     |
+-----------------------------------------------------------------------------------+
|  1. Auditoria e Contabilidade Interna (SOX 404 & IFRS Compliance)                 |
|  2. Reestruturação do Conselho de Administração (Maioria de Diretores Independentes)|
|  3. Sistema de Relato Financeiro Trimestral Automatizado (Fast Close Engine)      |
|  4. Relações com Investidores (IR) e Cobertura de Analistas Sell-Side             |
|  5. Gestão de Risco Enterprise e Cibersegurança (SOC 2 Type II / ISO 27001)       |
|  6. Narrativa de Mercado e S-1 / Prospecto de Listagem                            |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Código do Motor de Automação de Fecho Contábil Trimestral (Fast Close Engine)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

interface IpoQuarterlyReportRequest {
  fiscalYear: number;
  fiscalQuarter: 1 | 2 | 3 | 4;
}

export const generateIpoQuarterlyFinancials = onCall(async (request) => {
  // Apenas membros do Comité de Auditoria e CFO podem executar o Fast Close
  if (!request.auth || !['cfo', 'board_audit'].includes(request.auth.token.role)) {
    throw new HttpsError("permission-denied", "Acesso restrito ao Comité de Auditoria e Direção Financeira.");
  }

  const { fiscalYear, fiscalQuarter } = request.data as IpoQuarterlyReportRequest;
  const db = getFirestore();

  // 1. Consolidação de Receita ARR/MRR e Reconhecimento IFRS 15
  const revenueSnapshot = await db.collection("financialLedger")
    .where("fiscalYear", "==", fiscalYear)
    .where("fiscalQuarter", "==", fiscalQuarter)
    .get();

  let arrTotal = 0;
  let grossMarginTotal = 0;
  let opexTotal = 0;

  revenueSnapshot.docs.forEach(doc => {
    const data = doc.data();
    arrTotal += data.arrContribution || 0;
    grossMarginTotal += data.grossMargin || 0;
    opexTotal += data.opex || 0;
  });

  const ebitda = grossMarginTotal - opexTotal;
  const ruleOf40Score = ((arrTotal / 25000000) - 1) * 100 + (ebitda / arrTotal) * 100;

  // 2. Registar o Snapshot no Log Imutável de Auditoria SOX
  const reportDoc = await db.collection("ipoFinancialSnapshots").add({
    fiscalYear,
    fiscalQuarter,
    arrTotal,
    ebitda,
    ruleOf40Score,
    status: "AUDITED_PRELIMINARY",
    generatedAt: new Date().toISOString()
  });

  return {
    status: "SUCCESS",
    snapshotId: reportDoc.id,
    financialSummary: { arrTotal, ebitda, ruleOf40Score }
  };
});
```

---

## 📋 4. Checklist do Processo de Listagem (S-1 Prospectus Milestones)

- [x] Seleção dos Bancos Investidores Subscritores (Lead Underwriters: Morgan Stanley, Goldman Sachs, J.P. Morgan).
- [ ] Submissão Confidencial do Formulário S-1 à SEC (Securities and Exchange Commission).
- [ ] Realização do *Roadshow* Global de Apresentação a Investidores Institucionais (EUA, Europa e Ásia).
- [ ] Definição do Intervalo de Preço por Acção (*Price Range*) e Abertura do Livro de Ordens (*Bookbuilding*).
- [ ] Primeiro Dia de Negociação (*Ring the Bell*) e Listagem das Acções na Bolsa.
