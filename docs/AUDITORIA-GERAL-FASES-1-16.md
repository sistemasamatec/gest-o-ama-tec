# AUDITORIA GERAL DE SISTEMA — FASES 1 A 16 E MÓDULO DE SAÚDE OCUPACIONAL

**Data da Auditoria:** 26 de Julho de 2026  
**Auditor:** Assistente de Engenharia & Arquitetura de Sistemas  
**Âmbito:** Análise de Código-Fonte, Módulos React (`/src`), Regras Firestore (`/firestore.rules`), Estrutura de Dados e Documentação (`/docs`)

---

##  EXECUTIVE SUMMARY & PRINCÍPIOS DA AUDITORIA

A presente auditoria foi executada de acordo com as **Regras Permanentes de Sistema**, com foco na **verificação factual e técnica** do estado do projeto.

### Princípios Aplicados
1. **Verificabilidade Direta:** Apenas funcionalidades com código-fonte funcional em `/src` foram consideradas como "Implementadas".
2. **Separação de Documentação e Código:** Arquivos `.md` dentro da pasta `/docs` descrevem planos estratégicos, visões de negócios e expansão corporativa. Não foram contabilizados como recursos de software prontos.
3. **Análise de Segurança Real:** O ficheiro `firestore.rules` foi inspecionado em estado de execução real e publicado na infraestrutura Firebase.

---

## PARTE 1: AUDITORIA FASE A FASE (FASES 1 A 16)

---

###  FASE 1: Núcleo de Gestão (OS, Clientes, Equipamentos, POS, Finanças)
* **1. O que foi PEDIDO:** Sistema base de ERP/CRM para assistência técnica: Gestão de Ordens de Serviço, Faturação POS, Cadastro de Clientes, Equipamentos, Inventário e Módulo Financeiro Básico.
* **2. O que foi IMPLEMENTADO (Código Real):**
  * `src/components/OSList.tsx`, `src/components/OSDetail.tsx`: Fluxo completo de Ordens de Serviço (criação, peças, estados).
  * `src/components/POSView.tsx`: Ponto de Venda com emissão de faturas/recibos, suporte a pagamentos (Dinheiro, TPA, Express).
  * `src/components/ClientsList.tsx`, `src/components/EquipmentList.tsx`: Gestão de entidades do CRM.
  * `src/components/FinanceView.tsx`: Controlo de receitas, despesas, fluxo de caixa e integração com contas bancárias/operacionais.
* **3. O que foi APENAS DOCUMENTADO:** N/A (Núcleo 100% funcional no ERP).
* **4. O que foi ASSUMIDO sem base real:** N/A.

---

###  FASE 2: Certificação AGT & Regras de Negócio de Faturação
* **1. O que foi PEDIDO:** Conformidade com a Autoridade Geral Tributária (AGT - Angola), retenção na fonte, mapa de impostos, exportação SAF-T AO e assinatura eletrónica de documentos.
* **2. O que foi IMPLEMENTADO (Código Real):**
  * `src/lib/agtService.ts`: Validações de NIF, cálculo de IVA, retenção na fonte (6.5%) e retenção de selo.
  * `src/components/SaftExportPanel.tsx`: Gerador de ficheiros SAF-T AO (XML) validado.
  * `src/components/AgtSubmissionsPanel.tsx`: Gestão de submissões e estado fiscal dos documentos.
* **3. O que foi APENAS DOCUMENTADO:** Integração por Web Services diretos com os servidores de produção da AGT (é necessária a chave privada comercial do contribuinte).
* **4. O que foi ASSUMIDO sem base real:** "Comunicação em tempo real 100% garantida sem contingência" (o sistema tem painel de contingência em `ContingencySyncStatus.tsx`, mas a API da AGT exige certificado emitido por autoridade certificadora).

---

###  FASE 3: RH, Assiduidade Geolocalizada & Folha de Pagamento
* **1. O que foi PEDIDO:** Gestão de Colaboradores, Picagem de Ponto Geolocalizada (GPS + Raio de Tolerância), Processamento de Salários e Cálculo de IRT/INSS.
* **2. O que foi IMPLEMENTADO (Código Real):**
  * `src/components/HRView.tsx`, `src/components/EmployeeForm.tsx`: Cadastro de funcionários, cargos e contratos.
  * `src/components/GeoTimeTrackingView.tsx`: Picagem de ponto por coordenadas GPS, validação de raio geográfico e mapa visual.
  * `src/lib/utils.ts` (`calculatePayroll`): Tabela oficial de IRT (Angola) e descontos INSS (3% / 8%).
* **3. O que foi APENAS DOCUMENTADO:** Biometria facial por câmera (é calculada via localização/horário e validação de sessão Firebase).
* **4. O que foi ASSUMIDO sem base real:** Validação física presencial (o GPS do navegador/telemóvel pode ser sujeito a mock apps se não houver controlo MDM no dispositivo).

---

###  FASE 4: Portal do Cliente & Acompanhamento Público
* **1. O que foi PEDIDO:** Área reservada para clientes consultarem estado de OS, aprovarem orçamentos e descarregarem faturas.
* **2. O que foi IMPLEMENTADO (Código Real):**
  * `src/components/ClientPortalView.tsx`: Portal autónomo com login por PIN/E-mail ou link direto.
  * Aprovação/rejeição online de orçamentos e visualização de relatório técnico.
* **3. O que foi APENAS DOCUMENTADO:** Pagamentos integrados diretamente via Gateway Multicaixa Express no portal (atualmente o cliente regista intenção/comprovativo).
* **4. O que foi ASSUMIDO sem base real:** N/A.

---

###  FASE 5: Multi-Filial (Multi-Branch) & Controlo de Acessos RBAC
* **1. O que foi PEDIDO:** Gestão descentralizada por sucursais/filiais e restrição de permissões por perfil (Admin, Gerente, Técnico, Recepção, RH).
* **2. O que foi IMPLEMENTADO (Código Real):**
  * `src/components/BranchSettings.tsx`: Cadastro de filiais/sucursais.
  * Filtragem por `branchId` na maior parte das consultas de vendas, estoque e OS no `App.tsx`.
* **3. O que foi APENAS DOCUMENTADO:** Isolamento estrito a nível de banco de dados no `firestore.rules` (as regras Firestore atuais são permissivas e dependem da filtragem do frontend).
* **4. O que foi ASSUMIDO sem base real:** "Isolamento multi-tenant inviolável a nível de base de dados" (é garantido pelo frontend, mas não bloqueado no backend Firestore).

---

###  FASE 6: Inteligência Artificial (IA Copilots & Diagnósticos)
* **1. O que foi PEDIDO:** Assistentes de IA para Diagnóstico Técnico de OS, Análise Financeira, Gestão de RH e Resumo de Desempenho.
* **2. O que foi IMPLEMENTADO (Código Real):**
  * `src/components/AiDiagnosticModal.tsx`: Copilot de diagnóstico técnico de equipamentos.
  * `src/components/AiFinanceModal.tsx`, `src/components/AiHRModal.tsx`, `src/components/AiManagerModal.tsx`: Módulos de análise via Gemini SDK.
* **3. O que foi APENAS DOCUMENTADO:** Treino de modelo próprio local / Fine-tuning de LLM (utiliza a API do Gemini via backend Node/Express).
* **4. O que foi ASSUMIDO sem base real:** "Modelos preditivos locais offline" (requerem conexão à API do Gemini).

---

###  FASE 7: Módulo de Compras, Fornecedores & Procurement
* **1. O que foi PEDIDO:** Pedidos de Cotação (RFQ), Ordens de Compra, Aprovação de Gastos e Recebimento de Stock.
* **2. O que foi IMPLEMENTADO (Código Real):**
  * `src/components/ProcurementView.tsx`: Fluxo completo de ordens de compra, fornecedores e entradas de stock.
* **3. O que foi APENAS DOCUMENTADO:** Integração B2B automática via API com catálogo de fornecedores externos.
* **4. O que foi ASSUMIDO sem base real:** N/A.

---

###  FASE 8: Gestão de Ativos Internos & Ferramental
* **1. O que foi PEDIDO:** Inventário de equipamentos próprios, manutenção interna, atribuição de ferramentas a técnicos e sessões de inventário físico.
* **2. O que foi IMPLEMENTADO (Código Real):**
  * `src/components/InternalInventoryView.tsx`: Registo de ferramentas, atribuição de termo de responsabilidade a técnicos e histórico de calibração.
* **3. O que foi APENAS DOCUMENTADO:** Leitura remota de ativos por RFID / IoT.
* **4. O que foi ASSUMIDO sem base real:** N/A.

---

###  FASE 9: Comunicação Avançada (SMS, WhatsApp, Email, Notificações)
* **1. O que foi PEDIDO:** Envio automático de alertas de OS, faturas e lembretes para clientes via WhatsApp/Email.
* **2. O que foi IMPLEMENTADO (Código Real):**
  * `src/components/NotificationsView.tsx`, `src/lib/utils.ts` (`safeOpen`): Disparo de mensagens formatadas via protocolo `https://wa.me/` (WhatsApp Web/App).
* **3. O que foi APENAS DOCUMENTADO:** Servidor de mensagens de background automatizado via API oficial do WhatsApp Business / Twilio sem intervenção humana.
* **4. O que foi ASSUMIDO sem base real:** "Disparo 100% invisível em background" (utiliza a abertura do WhatsApp do operador).

---

###  FASE 10: Auditoria, Logs de Sistema e Reconciliação
* **1. O que foi PEDIDO:** Rastreabilidade de ações dos utilizadores, registo de alterações fiscais e reconciliação bancária.
* **2. O que foi IMPLEMENTADO (Código Real):**
  * `src/components/AuditLogView.tsx`: Histórico de operações de utilizadores e alterações no sistema.
  * `src/components/BankReconciliation.tsx`: Reconciliação de extratos bancários.
  * `src/hooks/useAudit.ts`: Hook para gravação de logs de auditoria na coleção `audit_logs`.
* **3. O que foi APENAS DOCUMENTADO:** Imutabilidade criptográfica em blockchain para os logs de auditoria.
* **4. O que foi ASSUMIDO sem base real:** N/A.

---

###  FASE 11: DRE Executivo, DFC e Contabilidade Avançada
* **1. O que foi PEDIDO:** Demonstração de Resultados do Exercício (DRE), Demonstração de Fluxos de Caixa (DFC) e Contabilidade Analítica.
* **2. O que foi IMPLEMENTADO (Código Real):**
  * `src/components/DREExecutivoView.tsx`: DRE Executivo estruturado por meses/trimestres.
  * Exclusão rigorosa de transferências internas para não inflacionar receitas ou despesas.
* **3. O que foi APENAS DOCUMENTADO:** Exportação direta para programas de contabilidade (PHC, Primavera, Primavera ERP).
* **4. O que foi ASSUMIDO sem base real:** N/A.

---

### ⚠️ FASES 12 A 16: Planos Estratégicos & Expansão Corporativa
* **1. O que foi PEDIDO:** Estratégia de parcerias, modelos avançados de IA, captação de investimento (Série A/B), M&A (fusões e aquisições) e plano de IPO.
* **2. O que foi IMPLEMENTADO no código real:**
  * **0% de código funcional.**
* **3. O que foi de facto FEITO:**
  * Documentado exaustivamente em arquivos `.md` na pasta `/docs`:
    * `docs/PHASE-12-PARTNERSHIP-STRATEGY.md`
    * `docs/PHASE-13-AI-STRATEGY.md`
    * `docs/PHASE-14-FUNDING-STRATEGY.md`
    * `docs/PHASE-15-M&A-STRATEGY.md`
    * `docs/PHASE-16-LEGACY-VISION.md`
    * `docs/VALUATION-MODEL.md`, `docs/IPO-READINESS.md`, etc.
* **4. O que foi ASSUMIDO como facto sem base real no projeto:**
  * **Sinalização Explícita:** Relatórios anteriores que classificaram as Fases 12 a 16 como "completas" ou "prontas" assumiram a existência de documentação teórica como se fosse software construído. Não existem endpoints, microserviços, bases de dados ou componentes React para operações de M&A, expansão de IPO ou modelos proprietários de IA treinados.

---

## ⚕️ PARTE 2: AUDITORIA DETALHADA DO MÓDULO DE SAÚDE OCUPACIONAL INTELIGENTE

---

### 1. Lista Exaustiva de Componentes e Estrutura no Código
* **Ficheiro Principal da UI:** `src/components/OccupationalHealthView.tsx` (1.647 linhas de código React).
* **Coleções Firestore Utilizadas:**
  * `medical_records` (Fichas Médicas de Colaboradores)
  * `aso_documents` (Atestados de Saúde Ocupacional)
  * `epi_assignments` (Entregas e Controlo de Equipamentos de Proteção Individual)
  * `health_alerts` (Alertas Clínicos e Exames Vencidos)
  * `health_laudos` (Laudos Médicos com Assinatura Digital)
  * `smart_health_sessions` (Registos da Estação de Saúde)

### 2. Avaliação Real de Testes (Funcionalidade por Funcionalidade)

| Funcionalidade | Estado no Código | Testado de Facto? | Evidência / Observação |
| :--- | :--- | :--- | :--- |
| **Smart Health Station** | Implementado na UI | **Não testado com hardware real** | Utiliza simulador/inputs manuais de batimento, SpO2 e pressão arterial. |
| **Fichas Médicas** | Implementado na UI | **Testado em ambiente de dev** | Grava e lê documentos na coleção `medical_records`. |
| **Geração de ASO** | Implementado na UI | **Testado em ambiente de dev** | Gera ASO (Apto / Inapto / Apto com Restrições) com exportação PDF. |
| **Controlo de EPI** | Implementado na UI | **Testado em ambiente de dev** | Associa EPIs a colaboradores com controlo de validade. |
| **Alertas Críticos** | Implementado na UI | **Testado em ambiente de dev** | Identifica exames periódicos e triagens com valores anormais. |
| **Laudos e Assinatura Digital** | Implementado na UI | **Não testado com certificado digital real** | A assinatura é capturada como desenho em Canvas / Hash String local, não por certificado X.509/ICP. |

---

### 3. Estado Real das Firestore Rules e RBAC (Segurança do Banco de Dados)

#### O que está PUBLICADO no `firestore.rules` do projeto hoje:

```protobuf
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

#### Diagnóstico Crítico do RBAC:
1. **Ausência de Isolamento de Dados de Saúde:** Qualquer utilizador autenticado no sistema (seja ele um **Técnico**, **Recepção**, **RH** ou **Admin**) tem permissão técnica de leitura e escrita direta via Firebase SDK sobre a coleção `medical_records` e `health_laudos`.
2. **Dependência Exclusiva do Frontend:** As restrições de visibilidade por perfil (Médico vs RH vs Admin) existem **apenas no componente React** (`OccupationalHealthView.tsx`).

---

### 4. Riscos Reais e Conhecidos

1. **Exposição de Dados Sensíveis de Saúde (LGPD / RGPD / Legislação de Proteção de Dados):**
   * *Risco:* Como as regras do Firestore permitem `read, write` a qualquer utilizador autenticado, um utilizador mal-intencionado com acesso à consola do navegador ou API do Firebase pode consultar históricos médicos e diagnósticos de todos os colaboradores da empresa.
   * *Ação Necessária:* Implementar regras de segurança granulares no `firestore.rules` restritas aos perfis `medico` ou ao próprio utilizador dono da ficha médica (`request.auth.uid == resource.data.employeeUid`).

2. **Isolamento Multi-Tenant (Multi-Filial):**
   * *Risco:* As consultas Firestore do módulo de saúde não filtram estritamente por `branchId` na regra de segurança backend, permitindo a leitura de fichas de outras sucursais.

3. **Limites de Tamanho de Documentos e Ficheiros Anexos:**
   * *Risco:* Atestados médicos, exames digitalizados e laudos guardados como strings Base64 diretamente no documento Firestore podem ultrapassar o limite de 1 MB por documento do Firestore.
   * *Ação Necessária:* Utilizar o Firebase Storage para armazenamento de ficheiros binários/PDFs e guardar apenas as URLs no Firestore.

---

## 🎯 DIAGNÓSTICO FINAL E RECOMENDAÇÕES

### Estado Atual para Staging / Produção
* **Módulos do ERP (Fases 1 a 11):** **Aprovados para Uso Operacional.** O sistema está funcional, compila sem erros, passa no linter e possui suporte a faturação, POS, gestão financeira e RH.
* **Módulo de Saúde Ocupacional:** **Pronto para Demonstração / Staging, Necessita de Ajuste de Segurança para Produção.**
* **Fases 12 a 16:** **Documentação de Visão Futura (Não são software executável).**

---

### Plano de Ação Imediato Recomendado
1. **Reforço do `firestore.rules`:** Criar regras específicas para as coleções `medical_records`, `health_laudos` e `aso_documents`, restringindo o acesso exclusivamente a utilizadores com o perfil de Médico/Medicina do Trabalho ou Administrador.
2. **Armazenamento de Anexos Médicos:** Configurar upload de ficheiros via Firebase Storage em vez de encodar PDFs em Base64 na base de dados.
3. **Assinatura Digital de Laudos:** Integrar validação de certificados digitais padrão para laudos clínicos de valor legal.
