# Guia de Conformidade Fiscal e Novas Regras do ERP

**Para: Toda a Equipa**
**Assunto: Atualização Crítica do Sistema (Compliance AGT)**

O nosso ERP foi alvo de uma atualização estrutural profunda para garantir a total conformidade com as exigências da Autoridade Geral Tributária (AGT) e as melhores práticas de auditoria financeira. A partir de agora, o sistema opera sob regras estritas de imutabilidade.

Por favor, leiam com atenção as novas regras operacionais abaixo. **Estas regras são impostas pelo sistema e não podem ser contornadas por nenhum utilizador, incluindo Administradores.**

---

### 1. 🚫 Proibição Total de Eliminação de Faturas
* **O que muda:** O botão "Apagar" / "Eliminar" já não remove faturas da base de dados. Uma fatura emitida é considerada um documento fiscal selado.
* **Como proceder em caso de erro:** Se uma fatura for emitida com erro, ela deve ser **Anulada**. Ao anular, o sistema exigirá obrigatoriamente um **Motivo de Anulação**. Esse motivo será associado ao vosso utilizador e guardado permanentemente para efeitos de inspeção da AGT.
* **Alternativa:** Dependendo do fluxo contabilístico validado pela gerência, podem também emitir uma **Nota de Crédito** para abater o valor da fatura original.

### 2. 💸 Transações Financeiras (Pagamentos) Imutáveis
* **O que muda:** Já não é possível apagar ou editar os valores de um pagamento (receita ou despesa) que já foi concretizado.
* **Como proceder em caso de erro:** Se um pagamento foi registado indevidamente, a reversão gera um **Estorno Contabilístico**. O sistema criará automaticamente uma transação de sinal contrário (negativo) para anular o valor, garantindo que o rasto do dinheiro (entrada e saída) é visível para o auditor.

### 3. 📄 Conversão de Pró-Formas
* **O que muda:** As faturas Pró-Forma não são documentos contabilísticos válidos para efeitos de receita. 
* **Novo fluxo:** Quando o cliente aprova uma Pró-Forma, o sistema cria uma **nova Fatura Final**, preservando a Pró-Forma original como documento de trabalho (trancada para não sofrer alterações). O sistema trata disto automaticamente e regista a conversão.

### 4. 👁️ Rastreabilidade e Auditoria Administrativa
* **O que muda:** Todas as ações críticas estão a ser permanentemente monitorizadas numa coleção de logs de auditoria imutável (segura ao nível da base de dados Firestore).
* **Registo blindado:** O sistema capta quem fez (o vosso utilizador logado), a que horas, o que alterou (ex: mudar um utilizador de 'Técnico' para 'Admin') e impede qualquer falsificação da vossa identidade.

### 5. 🏢 Isolamento Multi-Empresa (Multi-Tenant)
* **O que muda:** Garantia absoluta de que um utilizador só tem acesso aos registos (clientes, faturas, ordens de serviço) da sua própria Empresa/Tenant.

---
**Resumo:** O sistema protege a empresa, as vossas ações e impede punições em caso de auditoria fiscal. Qualquer dúvida técnica sobre estas regras, consultem a chefia de equipa.
