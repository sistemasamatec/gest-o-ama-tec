# Solução Vertical para Empresas de Tecnologia (Tech Companies Vertical)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 12 — Industry Verticalizations  
**Módulo:** `vertical-tech-companies`  

---

## 📌 1. Visão Geral
Empresas de tecnologia e conhecimento exigem um foco renovado em lesões por esforços repetitivos (LER/DORT), fadiga ocular (Digital Eye Strain), perturbações do sono causadas por ecrãs e, sobretudo, **Saúde Mental e Bem-Estar no Trabalho Remoto/Híbrido**. O módulo **Tech Vertical** disponibiliza avaliações ergonómicas por IA através da câmara web e programas assíncronos de acompanhamento psicológico.

---

## 🛠️ 2. Módulos Específicos para Tech & Software Houses

```
+-----------------------------------------------------------------------------------+
| RECURSOS DO MÓDULO TECH VERTICAL                                                 |
+-----------------------------------------------------------------------------------+
|  1. Avaliação Ergonómica Postural por Visão Computacional (AI Ergonomics)         |
|     ├── Análise de Postura de Cabeça, Ombros e Punhos via WebCam (TensorFlow.js)  |
|     └── Recomendações Automáticas de Ajuste de Cadeira/Ecrã                       |
|                                                                                   |
|  2. Portal de Saúde Mental & Tele-Psicologia Assíncrona                           |
|     ├── Agendamento Confidencial de Sessões de Terapia                            |
|     └── Check-in Diário de Mood (Humor) e Carga Cognitiva                         |
|                                                                                   |
|  3. Prevenção de Fadiga Digital & Micro-Pausas Guiadas                            |
|     ├── Notificações de Micro-Intervalos (Regra 20-20-20 para os Olhos)          |
|     └── Desafios de Alongamento Ativo para Desenvolvedores e Designers             |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Registo de Check-in Psicológico e Mood Tracker (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

export const logTechMentalHealthCheckin = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Autenticação requerida.");
  }

  const { moodScore, stressLevel, cognitiveLoad, comments } = request.data;
  const userId = request.auth.uid;
  const db = getFirestore();

  // Guardar check-in com sigilo absoluto
  await db.collection("techMentalHealthCheckins").add({
    userId,
    moodScore, // 1 a 5
    stressLevel, // 1 a 5
    cognitiveLoad, // 1 a 5
    comments: comments || "",
    timestamp: new Date().toISOString()
  });

  // Se o nível de stress for grave persistentemente, recomendar apoio confidencial
  if (stressLevel >= 4 && moodScore <= 2) {
    return {
      recommendation: "Recomendamos o agendamento de uma consulta de apoio emocional confidencial com a equipa de Psicologia da Ama Tec.",
      offerAppointment: true
    };
  }

  return { recommendation: "Obrigado pelo seu check-in diário!", offerAppointment: false };
});
```
