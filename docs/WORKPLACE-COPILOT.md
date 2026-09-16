# Workplace Safety Copilot (Assistente de Segurança e Saúde no Trabalho via Visão Computacional)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 13 — Copilot Ecosystem  
**Módulo:** `workplace-vision-copilot`  

---

## 📌 1. Visão Geral
O **Workplace Safety Copilot** utiliza Inteligência Artificial de Visão Computacional (Computer Vision & Multimodal LLMs) para transformar as câmaras de telemóveis, tablets e sistemas de CCTV das instalações industriais em guardiões ativos de Segurança e Saúde no Trabalho (SST). O assistente verifica em tempo real o uso correto de Equipamentos de Proteção Individual (EPIs), avalia posturas ergonómicas em postos de trabalho e identifica condições perigosas em fábrica e obras.

---

## 🛠️ 2. Módulos de Visão Computacional Ocupacional

```
+-----------------------------------------------------------------------------------+
| FUNCIONALIDADES DO WORKPLACE SAFETY COPILOT                                       |
+-----------------------------------------------------------------------------------+
|  1. Inspeção Automatizada de EPIs (Helmet, Glasses, Boots Detection)               |
|     ├── Análise instantânea de fotografia tirada pelo Técnico de Segurança        |
|     └── Registo imediato de não-conformidade na Ficha de Segurança do Trabalhador  |
|                                                                                   |
|  2. Avaliação Ergonómica Postural em Tempo Real (RULA / REBA Scoring)             |
|     ├── Mapeamento de pontos articulares (Pose Estimation via MediaPipe/TensorFlow) |
|     └── Cálculo do ângulo de curvatura dorsal e flexão de ombros                  |
|                                                                                   |
|  3. Auditoria de Sinalização de Segurança & Risco Ambientais                      |
|     ├── Deteção de extintores bloqueados, derramamentos de óleo e saídas obstruídas|
|     └── Emissão automática de Ordem de Serviço de Correção e Manutenção          |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Código do Processador de Visão Computacional para Inspeção de EPIs (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import { GoogleGenAI } from "@google/genai";

interface ppeInspectionRequest {
  imageBase64: string;
  facilityLocation: string;
  inspectorUid: string;
}

export const inspectWorkplacePpe = onCall(async (request) => {
  if (!request.auth || !['admin', 'medico', 'seguranca_trabalho'].includes(request.auth.token.role)) {
    throw new HttpsError("permission-denied", "Acesso restrito a inspetores de Segurança do Trabalho.");
  }

  const { imageBase64, facilityLocation } = request.data as ppeInspectionRequest;
  const db = getFirestore();

  // 1. Inicializar Gemini Multimodal API para Visão Computacional
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  const prompt = `Analise esta imagem de um ambiente de trabalho industrial e verifique a conformidade de Segurança e Saúde no Trabalho (SST):
1. Identifique se os trabalhadores estão a usar Capacete, Colete Refletor, Botas de Proteção e Óculos.
2. Indique se existe alguma infração ou risco iminente de acidente.
3. Responda estritamente em formato JSON com a seguinte estrutura:
{
  "workersCount": number,
  "ppeComplianceRate": number (0-100),
  "missingItems": ["item1", "item2"],
  "hazardDetected": boolean,
  "summaryDescription": "texto explicativo"
}`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            { inlineData: { mimeType: "image/jpeg", data: imageBase64 } }
          ]
        }
      ]
    });

    const resultText = response.text || "{}";
    const parsedResult = JSON.parse(resultText.replace(/```json|```/g, "").trim());

    // 2. Guardar auditoria de SST no Firestore
    const inspectionDoc = await db.collection("ppeInspections").add({
      inspectorUid: request.auth.uid,
      facilityLocation,
      analysis: parsedResult,
      inspectedAt: new Date().toISOString()
    });

    return { status: "SUCCESS", inspectionId: inspectionDoc.id, analysis: parsedResult };
  } catch (error: any) {
    console.error("Erro na inspeção de EPI por visão computacional:", error);
    throw new HttpsError("internal", "Falha no processamento da imagem.");
  }
});
```

---

## 🔒 4. Privacidade e Ética na Vigilância de Imagem
1. **Preservação de Anonimato:** As fotografias processadas para análise postural ou de EPIs passam por um filtro de desfocagem automática facial (*Blur Face Filter*) antes de armazenamento permanente.
2. **Sem Monitorização Punitiva:** As auditorias de visão computacional destinam-se exclusivamente à melhoria das condições de ergonomia e prevenção de acidentes, não a sanções disciplinares automáticas.
