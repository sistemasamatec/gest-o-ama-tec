# Conformidade de Privacidade, Ética & Segurança em IA (AI Privacy & Regulatory Compliance Framework)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 13 — AI Privacy & Compliance  
**Módulo:** `ai-privacy-guardrails`  

---

## 📌 1. Visão Geral e Princípios Fundamentais

O processamento de dados médicos e de saúde ocupacional por Inteligência Artificial exige o cumprimento estrito das legislações de proteção de dados e diretrizes éticas mais rigorosas do mundo:
1. **Lei de Proteção de Dados Pessoais de Angola (LPDP - Lei n.º 22/11).**
2. **Regulamento Geral sobre a Proteção de Dados da UE (RGPD / GDPR).**
3. **Health Insurance Portability and Accountability Act dos EUA (HIPAA).**
4. **EU AI Act (Classificação de IA em Saúde Ocupacional como Sistema de Alto Risco).**

---

## 🛠️ 2. Arquitetura do Escudo de Privacidade de IA (AI Privacy Shield)

```
+-----------------------------------------------------------------------------------+
| ARQUITETURA DO ESCUDO DE PRIVACIDADE DE IA AMATEC                                 |
+-----------------------------------------------------------------------------------+
|  [ Pedido de Inferência / Pergunta do Utilizador ]                                 |
|                                     │                                             |
|                                     ▼                                             |
|                     [ Módulo De-Identification PII/PHI ]                          |
|                     - Remoção em tempo real de Nomes, BI, NIF, Endereços          |
|                                     │                                             |
|                                     ▼                                             |
|                     [ Zero Data Retention Guardrail ]                             |
|                     - NENHUM dado de utilizador é mantido para re-treino de APIs  |
|                                     │                                             |
|                                     ▼                                             |
|                     [ Inferência Encriptada em Isolamento (Enclave / vLLM) ]      |
|                                     │                                             |
|                                     ▼                                             |
|                     [ Auditoria de Saída & Hallucination Filter ]                 |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Implementação de Requisitos Obrigatórios do EU AI Act / LPDP

### 3.1 Direito à Explicação & Transparência (Explainable AI - XAI)
Todas as decisões ou recomendações geradas por qualquer um dos 4 Copilots devem incluir:
- **Factores Determinantes:** Lista dos parâmetros clínicos/biométricos que mais influenciaram a resposta da IA.
- **Grau de Confiança:** Percentagem de certeza do modelo com base nas diretrizes médicas de referência.
- **Botão "Solicitar Revisão Humana":** Permite ao colaborador ou médico exigir que uma decisão automatizada seja reavaliada exclusivamente por um ser humano.

---

## 🔒 4. Matriz de Controlo de Acesso e Segredo Médico (RBAC + ABAC)

| Módulo de IA | Acesso a Diagnósticos? | Acesso a Identidade? | Acesso a Dados Anonimizados? |
| :--- | :---: | :---: | :---: |
| **Doctor-Copilot** | ✅ Sim | ✅ Sim | ✅ Sim |
| **HR-Copilot** | ❌ **NÃO (Bloqueio Legal)** | ✅ Sim (Apenas estatuto ASO) | ✅ Sim (Agregado) |
| **Personal Health Copilot** | ✅ Sim (Próprio utilizador) | ✅ Sim (Próprio utilizador) | ✅ Sim |
| **Workplace Safety Copilot** | ❌ Não | ❌ Não (Fotos desfocadas) | ✅ Sim |
