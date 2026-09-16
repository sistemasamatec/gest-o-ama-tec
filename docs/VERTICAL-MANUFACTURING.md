# Solução Vertical para a Indústria Transformadora & Manufatura (Manufacturing Vertical)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 12 — Industry Verticalizations  
**Módulo:** `vertical-manufacturing-health`  

---

## 📌 1. Visão Geral
A Indústria Transformadora (linhas de montagem, metalomecânica, indústria alimentar, têxtil e química) caracteriza-se pela interação direta entre operadores, maquinaria pesada e substâncias químicas perigosas. O módulo **Manufacturing Vertical** do **Ama Tec ERP v3.0.0** foca-se na prevenção de lesões musculoesqueléticas, controlo de toxicologia industrial e verificação rigorosa da utilização de Equipamentos de Proteção Individual (EPIs).

---

## 🛠️ 2. Módulos Específicos para Manufatura & Linhas de Produção

```
+-----------------------------------------------------------------------------------+
| RECURSOS DO MÓDULO MANUFACTURING VERTICAL                                         |
+-----------------------------------------------------------------------------------+
|  1. Gestão de Fichas de Segurança Química (MSDS / FISPQ) & Biomonitorização        |
|     ├── Controlo de Dosagem de Solventes e Metais Pesados em Amostras de Sangue     |
|     └── Exames de Função Hepática/Renal para Operadores de Tintas e Resinas       |
|                                                                                   |
|  2. Auditoria da Conformidade e Validade de EPIs com Leitura Barcode/NFC          |
|     ├── Registo de Entrega e Substituição Automática de Capacetes, Botas e Luvas   |
|     └── Assinatura Digital do Colaborador no Termo de Receção de EPI                |
|                                                                                   |
|  3. Matriz de Riscos Ergonómicos por Posto de Trabalho (Método RULA / REBA)       |
|     ├── Avaliação de Repetitividade e Cargas Físicas em Linhas de Montagem          |
|     └── Rotação Automática de Tarefas para Prevenção de DORT                      |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Registo de Biomonitorização Toxicológica para Operadores Químicos (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

export const logChemicalBiomonitoring = onCall(async (request) => {
  if (!request.auth || request.auth.token.role !== "medico") {
    throw new HttpsError("permission-denied", "Acesso restrito ao corpo médico.");
  }

  const { operatorUserId, chemicalAgent, biomarkerValue, unit, limitValue } = request.data;
  const db = getFirestore();

  const isAboveLimit = biomarkerValue > limitValue;

  await db.collection("chemicalBiomonitoring").add({
    operatorUserId,
    chemicalAgent, // Ex: 'Tolueno', 'Chumbo', 'Benzeno'
    biomarkerValue,
    unit,
    limitValue,
    isAboveLimit,
    recordedAt: new Date().toISOString()
  });

  if (isAboveLimit) {
    // Afastar temporariamente o operador da área de risco químico
    await db.collection("healthAlerts").add({
      userId: operatorUserId,
      type: "CHEMICAL_EXPOSURE_HIGH",
      message: `Nível do biomarcador para ${chemicalAgent} (${biomarkerValue} ${unit}) acima do Limite de Tolerância (${limitValue} ${unit}). Recomenda-se afastamento imediato do posto.`,
      status: "Pendente",
      createdAt: new Date().toISOString()
    });
  }

  return { status: "SUCCESS", isAboveLimit };
});
```
