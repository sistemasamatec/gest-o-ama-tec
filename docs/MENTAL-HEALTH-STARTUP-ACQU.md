# Plano de Aquisição: Startup de Saúde Mental Corporativa (Mental Health Tech Acquisition)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 15 — M&A Execution: Mental Health  
**Empresa Alvo Prioritária:** MindCare Digital (Tele-psicologia B2B & Prevenção de Burnout)  
**Valor de Aquisição Estimado:** $18,500,000 USD (80% Cash / 20% Ama Tec Equity)  

---

## 📌 1. Raciocínio Estratégico da Aquisição

O stress laboral, a ansiedade e a síndrome de *burnout* representam atualmente mais de 35% de todas as baixas médicas em ambientes corporativos e industriais. A aquisição da **MindCare Digital** permite integrar uma plataforma comprovada de cuidados de saúde mental e inteligência emocional diretamente no **Ama Tec ERP** e no **Personal Health Copilot**.

---

## 🛠️ 2. Sinergias de Produto & Integração Tecnológica

```
+-----------------------------------------------------------------------------------+
| INTEGRAÇÃO MINDCARE DIGITAL ➔ AMATEC ERP                                          |
+-----------------------------------------------------------------------------------+
|  1. Ingestão da Bateria de Testes Psicológicos (PHQ-9, GAD-7, Maslach Burnout)     |
|     └── Avaliação automática do índice de risco psicossocial do colaborador       |
|                                                                                   |
|  2. Consulta de Psicologia no Personal Health Copilot                             |
|     └── Agendamento instantâneo de sessões de terapia por vídeo ou chat anónimo  |
|                                                                                   |
|  3. Painel de Riscos Psicossociais Agregados para o RH                            |
|     └── Relatórios anónimos de stress por departamento para o HR-Copilot          |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Código do Motor de Triagem Psicológica Integrada (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

interface PsychologicalAssessmentPayload {
  userId: string;
  phq9Score: number; // Índice de Depressão (0-27)
  gad7Score: number; // Índice de Ansiedade (0-21)
  maslachExhaustionScore: number; // Burnout
}

export const processPsychologicalScreening = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Sessão expirada.");
  }

  const data = request.data as PsychologicalAssessmentPayload;
  const db = getFirestore();

  // 1. Algoritmo de Classificação do Nível de Risco Emocional
  let riskLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL' = 'LOW';
  let recommendedAction = "Manter hábitos de bem-estar recomendados pelo Personal Health Copilot.";

  if (data.phq9Score >= 20 || data.gad7Score >= 15) {
    riskLevel = 'CRITICAL';
    recommendedAction = "Encaminhamento prioritário imediato para consulta com Psicólogo Clínico da equipa MindCare.";
  } else if (data.phq9Score >= 10 || data.gad7Score >= 10) {
    riskLevel = 'HIGH';
    recommendedAction = "Agendamento sugerido de sessão de avaliação psicológica e suporte assíncrono.";
  } else if (data.phq9Score >= 5 || data.gad7Score >= 5) {
    riskLevel = 'MODERATE';
    recommendedAction = "Acesso a exercícios guiados de mindfulness e regulação do sono.";
  }

  // 2. Registar com Encriptação na Ficha de Saúde Mental Privada
  await db.collection("mentalHealthScreenings").add({
    userId: data.userId,
    riskLevel,
    recommendedAction,
    screenedAt: new Date().toISOString()
  });

  return { riskLevel, recommendedAction };
});
```

---

## 📊 4. Cronograma de Due Diligence e Integração (120 Dias)

- **Dia 1 a 30:** Execution of SPA (Share Purchase Agreement) e Due Diligence Legal/SaaS.
- **Dia 31 a 60:** Migração da infraestrutura AWS da MindCare para a Google Cloud Platform (GCP) da Ama Tec.
- **Dia 61 a 90:** Unificação da conta do utilizador via SSO/OAuth 2.0 e fusão do catálogo de psicólogos.
- **Dia 91 a 120:** Lançamento público do módulo **AmaTec MindCare** em toda a base de 200.000+ utilizadores.
