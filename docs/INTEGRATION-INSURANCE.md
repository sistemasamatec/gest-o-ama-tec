# Integração com Seguradoras de Saúde & Automação de Sinistros (Health Insurance Claims Automation)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 12 — Partnership & Ecosystem Integrations  
**Módulo:** `insurance-claims-engine`  

---

## 📌 1. Visão Geral
A integração do **Ama Tec ERP v3.0.0** com companhias de seguros de saúde automatiza a validação de coberturas, o envio de pré-autorizações de exames/consultas ocupacionais e o processamento em tempo real de sinistros (*Claims Processing*). A solução reduz o tempo de adjudicação de sinistros de 15 dias para **menos de 2 minutos** através de algoritmos de validação regras e inteligência artificial.

---

## 🏗️ 2. Arquitetura de Comunicação com Seguradoras

```
+-----------------------------------------------------------------------------------+
| FLUXO DE PROCESSAMENTO AUTOMÁTICO DE SINISTROS & PRÉ-AUTORIZAÇÃO                   |
+-----------------------------------------------------------------------------------+
|  1. Médico/RH solicita ASO ou Exame Ocupacional no ERP                            |
|  2. ERP envia requisição FHIR 'CoverageEligibilityRequest' à Seguradora           |
|  3. Seguradora confirma cobertura e limites de apólice em < 1 segundo             |
|  4. Execução do serviço de saúde ocupacional                                      |
|  5. ERP gera e envia o pacote 'Claim' com laudos e ASO assinado digitalmente      |
|  6. Motor de IA da Seguradora/ERP valida e autoriza o reembolso (Adjudication)    |
+-----------------------------------------------------------------------------------+
```

---

## 🛠️ 3. Padrões Técnicos e Formato de Dados (FHIR R4 / REST API)

### 3.1 Padrões Suportados:
- **HL7 FHIR Release 4:** Recursos `Coverage`, `Claim`, `ClaimResponse`, `ExplanationOfBenefit`.
- **Autenticação:** OAuth 2.0 mTLS (Mutual TLS) com rotação automática de chaves.
- **Formato de Custeio:** Tabela K (Códigos de Atos Médicos), ICD-10/ICD-11 (Diagnósticos), CPT/SNOMED-CT.

---

## 💻 4. Exemplo de Código de Integração FHIR (Cloud Function TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import axios from "axios";

export const processInsuranceClaim = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Utilizador não autenticado.");
  }

  const { asoId, insuranceProviderId, policyNumber } = request.data;
  const db = getFirestore();

  // 1. Obter os dados do ASO e do Colaborador
  const asoDoc = await db.collection("healthASOs").doc(asoId).get();
  if (!asoDoc.exists) {
    throw new HttpsError("not-found", "Documento de ASO não encontrado.");
  }

  const asoData = asoDoc.data()!;

  // 2. Construir o Recurso FHIR Claim
  const fhirClaim = {
    resourceType: "Claim",
    status: "active",
    type: {
      coding: [{ system: "http://terminology.hl7.org/CodeSystem/claim-type", code: "professional" }]
    },
    use: "claim",
    patient: { reference: `Patient/${asoData.userId}` },
    created: new Date().toISOString(),
    provider: { reference: "Organization/amatec-health-services" },
    priority: { coding: [{ code: "normal" }] },
    insurance: [
      {
        sequence: 1,
        focal: true,
        coverage: { display: `Policy #${policyNumber}` }
      }
    ],
    item: [
      {
        sequence: 1,
        productOrService: {
          coding: [{ system: "http://amatec.co.ao/codes/medical-acts", code: "EXAM-ASO-PERIODIC", display: "Exame Médico Periódico de Aptidão" }]
        },
        net: { value: 25000, currency: "AOA" }
      }
    ]
  };

  // 3. Enviar para a API de Sinistros da Seguradora
  try {
    const insuranceConfig = await db.collection("insuranceIntegrations").doc(insuranceProviderId).get();
    const endpoint = insuranceConfig.data()?.claimsEndpoint;

    const response = await axios.post(endpoint, fhirClaim, {
      headers: {
        "Content-Type": "application/fhir+json",
        "Authorization": `Bearer ${insuranceConfig.data()?.apiKey}`
      }
    });

    const adjudicationResult = response.data; // FHIR ClaimResponse

    // 4. Guardar histórico de liquidação de sinistro
    await db.collection("insuranceClaims").add({
      asoId,
      userId: asoData.userId,
      insuranceProviderId,
      claimId: adjudicationResult.id,
      status: adjudicationResult.outcome === "complete" ? "APPROVED" : "PENDING_REVIEW",
      approvedAmount: adjudicationResult.total?.[0]?.amount?.value || 0,
      processedAt: new Date().toISOString()
    });

    return { status: "SUCCESS", claimResponse: adjudicationResult };
  } catch (error: any) {
    console.error("Erro no envio do sinistro para a seguradora:", error);
    throw new HttpsError("internal", "Falha na comunicação com a seguradora.");
  }
});
```

---

## 🔒 5. Segurança, Regras de Liquidação & Fraude

1. **Prevenção de Fraude com Visão Computacional:** Deteção automática de ASOs duplicados ou assinaturas inconsistentes.
2. **Audit Trail Completo:** Gravação do hash imutável de cada fatura e pedido de liquidação na coleção `audit_logs`.
