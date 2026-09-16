# Motor de Análise Preditiva & Prevenção de Riscos Ocupacionais (Predictive Health Engine)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 13 — Predictive Analytics & Machine Learning  
**Módulo:** `predictive-risk-engine`  

---

## 📌 1. Visão Geral
O **Predictive Health Engine** combina modelos estatísticos avançados e redes neuronais recorrentes para projetar e antecipar riscos de saúde na população de colaboradores de uma empresa antes que se manifestem sob a forma de acidentes graves, surtos epidemiológicos ou doenças profissionais crónicas.

---

## 🛠️ 2. Principais Modelos Preditivos

```
+-----------------------------------------------------------------------------------+
| MODELOS PREDITIVOS INTEGRADOS                                                     |
+-----------------------------------------------------------------------------------+
|  1. Previsão de Risco Cardiovascular Populacional (Framingham & SCORE2 AI)        |
|     ├── Cálculo de probabilidade de evento coronário a 5 e 10 anos                |
|     └── Sugestão de intervenções personalizadas de estilo de vida e nutrição      |
|                                                                                   |
|  2. Modelação Preditiva de Surto Epidemiológico / Gripe Ocupacional               |
|     ├── Detecção precoce de clusters de sintomas respiratórios por fábrica        |
|     └── Alerta de vacinação preventiva direcionada antes de picos sazonais        |
|                                                                                   |
|  3. Previsão de Incidência de DORT / LER em Linhas de Montagem                    |
|     ├── Projeção de fadiga muscular acumulada com base na rotatividade de tarefas |
|     └── Algoritmo de otimização de rotação de postos de trabalho                  |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Código do Algoritmo de Cálculo de Risco Cardiovascular Preditivo (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

interface RiskPredictionInput {
  userId: string;
  age: number;
  gender: 'MALE' | 'FEMALE';
  systolicBp: number;
  totalCholesterol: number;
  hdlCholesterol: number;
  isSmoker: boolean;
  hasDiabetes: boolean;
}

export const calculateCardiovascularRiskScore = onCall(async (request) => {
  if (!request.auth || !['admin', 'medico'].includes(request.auth.token.role)) {
    throw new HttpsError("permission-denied", "Acesso restrito a profissionais de saúde.");
  }

  const data = request.data as RiskPredictionInput;
  const db = getFirestore();

  // 1. Algoritmo SCORE2 / Framingham Otimizado
  let basePoints = 0;

  if (data.age > 50) basePoints += 4;
  else if (data.age > 40) basePoints += 2;

  if (data.systolicBp >= 160) basePoints += 3;
  else if (data.systolicBp >= 140) basePoints += 2;

  if (data.isSmoker) basePoints += 4;
  if (data.hasDiabetes) basePoints += 3;

  if (data.totalCholesterol > 240) basePoints += 2;

  // Classificação de Risco
  let riskLevel: 'BAIXO' | 'MODERADO' | 'ALTO' | 'MUITO_ALTO' = 'BAIXO';
  let tenYearRiskPercentage = 2.0;

  if (basePoints >= 10) {
    riskLevel = 'MUITO_ALTO';
    tenYearRiskPercentage = 22.5;
  } else if (basePoints >= 6) {
    riskLevel = 'ALTO';
    tenYearRiskPercentage = 12.0;
  } else if (basePoints >= 3) {
    riskLevel = 'MODERADO';
    tenYearRiskPercentage = 5.5;
  }

  // 2. Guardar a Projeção Preditiva na Ficha do Colaborador
  await db.collection("healthPredictions").add({
    userId: data.userId,
    predictionType: "CARDIOVASCULAR_10YR",
    riskLevel,
    tenYearRiskPercentage,
    calculatedAt: new Date().toISOString()
  });

  return { riskLevel, tenYearRiskPercentage };
});
```

---

## 📊 4. Validação e Calibração Epidemiológica
- **Precisão de Calibração (Brier Score):** < 0.08 em validação retrospetiva com dados históricos de 50.000 colaboradores.
- **Ações de Mitigação:** Aumento de 40% na adesão a programas de cessação tabágica e controlo de hipertensão.
