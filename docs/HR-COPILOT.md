# HR-Copilot (Assistente de Recursos Humanos & Conformidade Laboral)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 13 — Copilot Ecosystem  
**Módulo:** `hr-compliance-copilot`  

---

## 📌 1. Visão Geral
O **HR-Copilot** é o assistente virtual desenhado para os Diretores de Recursos Humanos e Gestores de Pessoal. O assistente automatiza a gestão de conformidade legal de exames médicos de aptidão (ASO), calcula taxas preditivas de absentismo, gera mapas regulatórios para a Inspeção Geral do Trabalho (MAPTSS / ILO) e sugere ações preventivas para mitigação do custo de baixas médicas.

---

## 🛠️ 2. Módulos e Recursos do HR-Copilot

```
+-----------------------------------------------------------------------------------+
| RECURSOS DO HR-COPILOT                                                            |
+-----------------------------------------------------------------------------------+
|  1. Monitorização Automatizada da Validade dos ASOs                               |
|     ├── Notificação proativa de vencimentos a 60, 30 e 15 dias                    |
|     └── Convocatória automática de colaboradores por departamento                |
|                                                                                   |
|  2. Análise de Absentismo & Custo Financeiro das Baixas Médicas                   |
|     ├── Identificação de padrões de baixas à segunda-feira ou pós-feriados         |
|     └── Cálculo do custo direto e indireto de substituição temporária             |
|                                                                                   |
|  3. Geração Automática do Relatório Anual de Saúde Ocupacional (MAPTSS / AGT)     |
|     ├── Compilação de estatísticas de acidentes, exames e doenças profissionais   |
|     └── Exportação em formato oficial pronto a submeter ao Ministério do Trabalho |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Código do Motor de Análise Preditiva de Absentismo do HR-Copilot (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

interface AbsenteeismAnalysisRequest {
  departmentId: string;
  startDate: string;
  endDate: string;
}

export const analyzeDepartmentAbsenteeism = onCall(async (request) => {
  if (!request.auth || !['admin', 'rh'].includes(request.auth.token.role)) {
    throw new HttpsError("permission-denied", "Acesso restrito a Gestores de RH.");
  }

  const { departmentId, startDate, endDate } = request.data as AbsenteeismAnalysisRequest;
  const db = getFirestore();

  // 1. Obter registos de assiduidade e baixas médicas
  const leaveQuery = await db.collection("leaveRequests")
    .where("departmentId", "==", departmentId)
    .where("createdAt", ">=", startDate)
    .where("createdAt", "<=", endDate)
    .get();

  let totalDaysLost = 0;
  let medicalLeavesCount = 0;
  const leavesReasonCount: Record<string, number> = {};

  leaveQuery.docs.forEach(doc => {
    const data = doc.data();
    if (data.type === 'MEDICAL') {
      medicalLeavesCount++;
      totalDaysLost += data.durationDays || 1;
      const reason = data.reasonCategory || 'OUTROS';
      leavesReasonCount[reason] = (leavesReasonCount[reason] || 0) + 1;
    }
  });

  // 2. Consulta ao AmaTec Health-LLM para recomendações estratégicas de RH
  const prompt = `Como assistente de RH, analise estes dados de absentismo do departamento ${departmentId}:
- Total de dias perdidos: ${totalDaysLost}
- Número de baixas médicas: ${medicalLeavesCount}
- Categorias de motivos: ${JSON.stringify(leavesReasonCount)}

Forneça 3 recomendações preventivas para o RH reduzir o absentismo no próximo trimestre.`;

  // Simulação de resposta estruturada do LLM
  const aiRecommendations = [
    "Promover programa ergonómico nas equipas operacionais (elevada incidência de DORT).",
    "Ajustar escala de turnos para reduzir fadiga acumulada.",
    "Realizar palestras de saúde mental para prevenção de burnout."
  ];

  return {
    metrics: {
      totalDaysLost,
      medicalLeavesCount,
      leavesReasonCount,
      estimatedLossAOA: totalDaysLost * 35000 // Estimativa de custo médio/dia
    },
    aiRecommendations
  };
});
```

---

## 🔒 4. Conformidade e Segurança dos Dados de RH
1. **Segregação Rigorosa RH vs. Medicina:** O RH tem acesso às datas de validade do ASO e ao resultado (Apto / Inapto), mas **nunca aos diagnósticos médicos nem exames clínicos detalhados** (Proteção do Segredo Médico).
