# Declaração de Conformidade Tributária e Fiscal

**À**
**Administração Geral Tributária (AGT)**
**República de Angola**

**Assunto**: Declaração de Conformidade de Software de Faturação Eletrónica
**Software**: AmaTec Gestão Tec (ERP)
**Versão**: 1.0.0
**Fabricante**: AmaTec — Comércio Geral, Importação & Exportação LDA
**NIF**: 500123456
**Sede Social**: Kilamba Kiaxe, Golf 2, Luanda, Angola

---

A **AmaTec — Comércio Geral, Importação & Exportação LDA**, na qualidade de fabricante e desenvolvedora do sistema informático **AmaTec Gestão Tec**, declara sob compromisso de honra que a referida aplicação foi desenvolvida em estrita conformidade com os regulamentos e leis fiscais vigentes na República de Angola aplicáveis aos sistemas de faturação e contabilidade.

## ⚖️ 1. Enquadramento Legal Declarado

O sistema cumpre com precisão as normas técnicas descritas nos seguintes diplomas legais:
1. **Decreto Presidencial n.º 312/18, de 14 de Dezembro**: Regulamento da Faturação Eletrónica, especificamente nos critérios de integridade, inviolabilidade, controle sequencial e processamento de assinaturas assimétricas.
2. **Decreto n.º 71/25**: Diretrizes para exportação e auditoria eletrónica de faturamento através do ficheiro de auditoria padrão **SAF-T (AO)** versão `1.01_01`.
3. **Lei n.º 22/11, de 17 de Junho**: Lei de Proteção de Dados Pessoais de Angola, através da inclusão de logs de auditoria detalhados e imutáveis.

---

## 🛠️ 2. Resumo das Funcionalidades de Conformidade Implementadas

Confirmamos que os seguintes requisitos de segurança e regras fiscais estão ativados e validados no sistema:

* **Controlo de Numeração Sequencial**:
  - Geração atómica de faturas executada estritamente no servidor (server-side).
  - Impossibilidade técnica de ocorrência de gaps ou duplicados na sequência linear.
  - Imutabilidade absoluta das faturas: regras do Firestore bloqueiam atualizações e eliminações de faturas após emissão.

* **Assinatura Eletrónica das Faturas**:
  - Algoritmo criptográfico assimétrico **RSA-SHA1** de no mínimo 2048 bits para assinatura eletrónica das faturas.
  - Encadeamento sequencial de assinaturas (**Hash Chaining**), onde cada documento guarda o hash SHA-256 da assinatura precedente.
  - Impressão obrigatória do código de controlo estruturado `X-X-X-X` recolhido das posições 1, 11, 21 e 31 da assinatura.

* **Gestão de Contingência (Modo Offline)**:
  - Deteção automática de quebras de conectividade.
  - Ativação imediata da série especial de contingência **`FT CO`** (Fatura de Contingência) em caso de ausência de rede.
  - Sincronização retroativa segura com o servidor Cloud com manutenção de integridade sequencial assim que a internet é restabelecida.

* **Exportação SAF-T (AO)**:
  - Geração automática do ficheiro XML em conformidade estrutural com o schema oficial `AuditFile_AO_1.01_01.xsd`.
  - Validação estrita das regras do CIVA, aplicando códigos normatizados da AGT para isenção e exclusão de IVA (M10, M12 e M15).

* **Rastreabilidade e Proteção de Dados**:
  - Geração de logs imutáveis (`agtAuditLogs`) rastreando acessos, exportações e criações comerciais.

---

## 🔬 3. Certificação de Testes Técnicos Realizados

O motor fiscal e de segurança da aplicação foi sujeito a uma exaustiva suite de validação interna contendo **35 testes manuais e automatizados** divididos em 7 fases de avaliação, todos concluídos com **100% de aproveitamento (PASSED)**.

A suíte de testes de certificação validou:
1. Geração linear e atómica de numeração sem colisões sob cenários de alta simultaneidade.
2. Precisão criptográfica da assinatura digital RSA e integridade do Hash Chaining.
3. Resiliência de sincronização no IndexedDB local sob simulação de quebra e reposição de internet.
4. Conformidade estrutural do XML SAF-T gerado face ao validador de schemas XSD da AGT.
5. Transmissão e controlo de retentativas automáticas nos webhooks de submissão do gateway tributário.

Luanda, aos 19 de Julho de 2026.

_____________________________________________________
**Josué**
Founder, AmaTec Gestão Tec (ERP)
AmaTec — Comércio Geral, Importação & Exportação LDA
NIF: 500123456
Luanda, Angola
