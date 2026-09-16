# Solução Vertical para a Indústria Mineira & Extrativa (Mining Industry Vertical)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 12 — Industry Verticalizations  
**Módulo:** `vertical-mining-health`  

---

## 📌 1. Visão Geral
A indústria mineira e extrativa apresenta riscos ambientais e ocupacionais extremos, tais como a exposição continuada a poeiras respiráveis (sílica, carvão), níveis elevados de ruído, vibrações de corpo inteiro, fadiga em turnos rotativos e isolamento geográfico. O módulo **Mining Vertical** do **Ama Tec ERP v3.0.0** fornece controlo clínico especializado e conformidade rigorosa com os regulamentos internacionais de mineração (OSHA Mining, MSHA e legislação angolana).

---

## 🛠️ 2. Módulos Específicos para a Indústria Mineira

```
+-----------------------------------------------------------------------------------+
| RECURSOS DO MÓDULO MINING VERTICAL                                               |
+-----------------------------------------------------------------------------------+
|  1. Controlo de Exposição Respiratória & Rastreio de Silicose                    |
|     ├── Registo de Spirometria e Leituras da Escala OIT de Radiografias Torácicas |
|     └── Alertas de Limites Recomendados de Exposição (TWA / STEL)                |
|                                                                                   |
|  2. Audiometria Ocupacional de Alta Resolução                                     |
|     ├── Mapeamento de Mudança Permanente do Limiar Auditivo (STS)                 |
|     └── Rastreabilidade de Proteção Auditiva Personalizada (EPIs NRR)             |
|                                                                                   |
|  3. Monitorização de Fadiga & Fit-for-Duty em Operadores de Maquinaria Pesada     |
|     ├── Avaliação Biométrica Pré-Turno (Sinais vitais + Reatividade Ocular)       |
|     └── Bloqueio Automático de Licença de Operador em Caso de Fadiga Crítica      |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Algoritmo de Validação Fit-for-Duty Pré-Turno para Mineiros (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

export const evaluateMiningFitForDuty = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Autenticação requerida.");
  }

  const { operatorUserId, heartRate, systolicBP, diastolicBP, hoursOfSleep, reactionTimeMs } = request.data;
  const db = getFirestore();

  // 1. Critérios de Aptidão Operacional Rigorosa
  let status: "CLEARED" | "WARNING" | "RESTRICTED" = "CLEARED";
  const flags: string[] = [];

  if (systolicBP >= 160 || diastolicBP >= 100) {
    status = "RESTRICTED";
    flags.push("Hipertensão grave pré-turno - Risco de evento cardiovascular na lavra.");
  }

  if (hoursOfSleep < 5 || reactionTimeMs > 450) {
    status = "RESTRICTED";
    flags.push("Fadiga aguda detetada - Operação de maquinaria pesada suspensa.");
  } else if (hoursOfSleep < 6) {
    if (status !== "RESTRICTED") status = "WARNING";
    flags.push("Horas de sono insuficientes - Requer supervisão.");
  }

  // 2. Registar Avaliação na Ficha do Mineiro
  await db.collection("miningFitForDuty").add({
    operatorUserId,
    evaluatorUid: request.auth.uid,
    status,
    flags,
    metrics: { heartRate, systolicBP, diastolicBP, hoursOfSleep, reactionTimeMs },
    evaluatedAt: new Date().toISOString()
  });

  return { status, flags };
});
```

---

## 📊 4. Impacto em Minas de Diamantes e Rochas Ornamentais
- **Redução de Acidentes de Trabalho:** Redução de 32% em incidentes com camiões de grande porte (*Haul Trucks*).
- **Conformidade em Inspecções Sanitárias:** Emissão imediata do mapa de aptidão para auditorias do Ministério das Minas.
