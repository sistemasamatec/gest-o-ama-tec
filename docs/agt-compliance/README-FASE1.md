# Fase 1: Diagnóstico e Mapeamento Legal

Este documento apresenta o diagnóstico técnico inicial do sistema de faturação e o seu mapeamento perante a legislação angolana, identificando as lacunas que foram sanadas para obter conformidade fiscal absoluta de acordo com os regulamentos da **Administração Geral Tributária (AGT)**.

---

## 🏛️ 1. Legislação de Enquadramento

A conformidade do software assenta em três pilares legais fundamentais de Angola:

1. **Decreto Presidencial n.º 312/18 (Regulamento da Faturação Eletrónica)**:
   * Estabelece a obrigatoriedade da utilização de sistemas de faturação previamente validados e certificados pela AGT para empresas com faturação superior a determinados limiares.
   * Exige a numeração sequencial ininterrupta, assinatura eletrónica de faturas com chaves assimétricas e a geração da cadeia de integridade (Hash Chaining).
   * Define regras de contingência (emissão offline com séries específicas).

2. **Decreto n.º 71/25 (Regulamento Geral da AGT)**:
   * Determina os requisitos de auditoria eletrónica de dados fiscais (SAF-T AO).
   * Obriga a transmissão automatizada periódica (mensal) do ficheiro SAF-T ou transmissão em tempo real através de webservices de faturamento eletrónico.

3. **Lei n.º 22/11 (Lei da Proteção de Dados Pessoais de Angola)**:
   * Regulamenta a segurança da informação, exigindo logs de auditoria imutáveis que rastreiem quem, quando e o que alterou em dados sensíveis de clientes e transações comerciais.

---

## 🔍 2. Diagnóstico Técnico Inicial (Gap Analysis)

Antes da implementação do pacote de conformidade AGT, o ERP da AmaTec possuía as seguintes vulnerabilidades técnicas que inviabilizariam qualquer candidatura a homologação fiscal:

| Área Técnica | Estado Anterior | Requisito Fiscal da AGT | Nível de Risco |
| :--- | :--- | :--- | :--- |
| **Geração de Número** | Gerado no browser (client-side) | Deve ser gerado de forma atómica e inviolável pelo servidor (server-side). | **Crítico** (Permite fendas/gaps e faturas duplicadas) |
| **Imutabilidade** | Invoices podiam ser editadas/eliminadas | Uma fatura emitida e assinada nunca mais pode ser alterada ou apagada da base de dados. | **Crítico** (Não conformidade direta com Decreto 312/18) |
| **Assinatura Digital** | Inexistente | Assinatura RSA-SHA1 de dados específicos concatenados: `Data;DataEnvio;NumeroFatura;TotalAcumulado`. | **Crítico** (Documentos sem validade legal) |
| **Cadeia de Integridade** | Sem encadeamento | O hash da fatura atual deve depender e herdar diretamente o hash da fatura imediatamente anterior. | **Alto** (Impossibilita deteção de alteração histórica) |
| **Séries de Contingência** | Série única online | Emissão offline deve acionar a série `FT CO` (Fatura de Contingência) automaticamente. | **Alto** (Paragem operacional em caso de quebra de rede) |
| **Exportação SAF-T** | Inexistente | Exportação de XML de Auditoria conforme Schema XSD `AuditFile_AO_1.01_01.xsd`. | **Crítico** (Incapacidade de auditoria fiscal) |
| **Logs de Auditoria** | Logs temporários em ficheiro comum | Rastreabilidade total de ações fiscais sensíveis em base de dados segura e imutável (conforme Lei 22/11). | **Médio** (Não conformidade de proteção de dados) |

---

## 🛠️ 3. Decisões Arquiteturais Tomadas

Para mitigar todas as vulnerabilidades detetadas, o plano técnico estabeleceu:
* **Geração Atómica e Bloqueio de Escritas**: Lógica centralizada em transações atómicas no backend com regras de segurança apertadas no Firestore, bloqueando modificações e deleções.
* **Modelo Off-line Primeiro**: Utilização de IndexedDB local no cliente para guardar faturas emitidas temporariamente, gerando de imediato a numeração especial de contingência (`CO`) para evitar faturamento ilegal em modo offline.
* **Segurança Baseada em Perfis (RBAC)**: Controlo rigoroso de ações por cargo (Admin, Gerente, Técnico, etc.), mapeado e testado.
