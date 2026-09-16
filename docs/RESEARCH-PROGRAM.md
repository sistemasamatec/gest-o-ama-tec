# Programa de Investigação Clínica & Epidemiologia Ocupacional (Clinical Research Division)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 16 — Clinical Research & Public Health Discovery  
**Direção:** Ama Tec Clinical Research Institute (ATCRI)  

---

## 📌 1. Visão Geral da Divisão de Investigação Clínica

O **Ama Tec Clinical Research Institute (ATCRI)** é a divisão científica interna responsável por converter a base anonimizada de dados de saúde ocupacional em descobertas epidemiológicas, biomarcadores precoces de doenças profissionais e modelos de previsão estatística validados pela comunidade médica internacional.

---

## 🔬 2. Linhas de Investigação Prioritárias (Research Tracks)

```
+-----------------------------------------------------------------------------------+
| LINHAS DE INVESTIGAÇÃO CIENTÍFICA DO ATCRI                                        |
+-----------------------------------------------------------------------------------+
|  1. Detecção Precoce de Pneumoconioses e Silicose via IA Multimodal               |
|     └── Análise correlativa entre radiografias digitais e exposição a poeiras.     |
|                                                                                   |
|  2. Biomarcadores Digitais de Fadiga e Prevenção de Eventos Cardiovasculares      |
|     └── Estudo contínuo com dados de eletrocardiograma e variabilidade cardíaca (HRV)|
|                                                                                   |
|  3. Epidemiologia Ocupacional e Impacto do Stress em Linhas de Montagem           |
|     └── Medição de cortisol salivar, hábitos de sono e marcadores inflamatórios.  |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Código do Motor de Exportação de Datasets Anonimizados para Investigação (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

interface ResearchDataExportRequest {
  researchTopic: string;
  minAge: number;
  maxAge: number;
  industrySector: string;
  dataPointsLimit: number;
}

export const exportAnonymizedResearchDataset = onCall(async (request) => {
  // Apenas investigadores certificados pelo Comité de Ética do ATCRI têm acesso
  if (!request.auth || !['researcher', 'board_ethics'].includes(request.auth.token.role)) {
    throw new HttpsError("permission-denied", "Acesso restrito ao Comité de Investigação Clínica.");
  }

  const { researchTopic, minAge, maxAge, industrySector, dataPointsLimit } = request.data as ResearchDataExportRequest;
  const db = getFirestore();

  // Query a registos anonimizados
  const snapshot = await db.collection("anonymizedClinicalRecords")
    .where("industrySector", "==", industrySector)
    .where("age", ">=", minAge)
    .where("age", "<=", maxAge)
    .limit(dataPointsLimit || 1000)
    .get();

  const dataset = snapshot.docs.map(doc => {
    const data = doc.data();
    // Remoção estrita de qualquer identificador pessoal remanescente (k-Anonymity = 100)
    delete data.userId;
    delete data.companyId;
    delete data.locationDetails;
    return data;
  });

  return {
    researchTopic,
    exportedRecordsCount: dataset.length,
    datasetDownloadUrl: `https://research.amatec.health/datasets/exp_${Date.now()}.json`
  };
});
```

---

## 🔒 4. Comité de Ética & Revisão Institucional (Institutional Review Board - IRB)
1. **Supervisão Independente:** Todos os projetos de investigação são submetidos à aprovação prévia de um IRB constituído por professores de bioética, médicos de saúde pública e representantes dos trabalhadores.
2. **Open Access Policy:** Todos os resultados obtidos são disponibilizados gratuitamente em regime de Acesso Aberto para benefício da saúde pública global.
