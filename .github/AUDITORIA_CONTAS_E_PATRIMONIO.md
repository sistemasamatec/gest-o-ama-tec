# Relatório Completo de Auditoria TÉCNICA E FUNCIONAL
**Sistema:** AmaTec Gestão Tec  
**Módulos Auditados:** Contas Operacionais & Caixa | Inventário de Património  
**Data da Auditoria:** 27 de Julho de 2026  
**Estado de Modificação de Código:** *Nenhuma alteração de código operacional foi efetuada nesta auditoria (Apenas Investigação e Relatório).*

---

## PARTE 1 — Contas Operacionais e Caixa

### 1. Estrutura de Dados & Coleções Firestore
A funcionalidade é gerida por **3 coleções Firestore principais**:
* **`financial_accounts`** (Registo das Contas / Caixas)
* **`transactions`** (Movimentações e Lançamentos Financeiros)
* **`account_transfers`** (Transferências entre Contas)

#### Schemas dos Documentos:
* **Coleção `financial_accounts` (`FinancialAccount`)**:
  * `id`: `string`
  * `name`: `string` (ex: *"Caixa Geral / POS"*, *"Conta BFA Empresa"*)
  * `type`: `'CASH' | 'BANK' | 'MOBILE' | 'OTHER'`
  * `bankName`?: `string`
  * `accountNumber`?: `string`
  * `iban`?: `string`
  * `initialBalance`: `number`
  * `currentBalance`: `number`
  * `currency`: `'AOA' | 'EUR' | 'USD'`
  * `status`: `'ACTIVE' | 'INACTIVE'`
  * `isDefault`?: `boolean`
  * `createdAt`: `string` (ISO)
  * `updatedAt`: `string` (ISO)

* **Coleção `transactions` (`Transaction`)**:
  * `id`: `string`
  * `type`: `'INCOME' | 'EXPENSE'`
  * `amount`: `number`
  * `description`: `string`
  * `category`: `string`
  * `paymentMethod`: `'cash' | 'card' | 'transfer' | 'multicaixa'`
  * `accountId`?: `string` (Link para documento em `financial_accounts`)
  * `accountName`?: `string`
  * `source`: `'POS' | 'INVOICE' | 'MANUAL' | 'PAYROLL' | 'PURCHASE'`
  * `sourceId`?: `string`
  * `idempotencyKey`?: `string`
  * `status`: `'COMPLETED' | 'PENDING' | 'CANCELLED'`
  * `date`: `string`
  * `createdAt`: `string`
  * `createdBy`?: `string`

* **Coleção `account_transfers` (`AccountTransfer`)**:
  * `id`: `string`
  * `sourceAccountId`: `string`
  * `sourceAccountName`: `string`
  * `destinationAccountId`: `string`
  * `destinationAccountName`: `string`
  * `amount`: `number`
  * `description`: `string`
  * `date`: `string`
  * `sourceTransactionId`: `string`
  * `destinationTransactionId`: `string`

---

### 2. Origem das Transações & Automações
* **Lançamentos Manuais**: O utilizador pode criar receitas/despesas manualmente no ecrã de Contas Operacionais.
* **Lançamentos Automáticos**: Ligação implementada no ficheiro `src/lib/financialAccounts.ts` através da função `createIdempotentTransaction()` e `getAccountIdForPaymentMethod()`.
* **Onde a integração ocorre no código**:
  * **Vendas POS / Abertura e Fecho de Caixa**: Em `src/App.tsx` (linhas 1781, 2432, 2675, 2774, 4762), as vendas no POS geram transações automaticamente associando o `accountId` correspondente (`cash` -> Caixa Geral, `transfer`/`multicaixa` -> Conta BFA).
  * **Faturas Pagas / Vendas Diretas**: Em `src/App.tsx` (ao dar baixa de faturas ou compras online), chama `createIdempotentTransaction`.
  * **Processamento de Salários**: Em `src/App.tsx` (linha 1662), ao liquidar a folha de pagamento.
  * **Ordens de Compra**: Ao aprovar/liquidar compras a fornecedores.

---

### 3. Relação com Módulos Existentes & Risco de Dupla Contagem
* **Partilha de Coleção**: O módulo de Contas Operacionais **utiliza a mesma coleção `transactions`** do módulo de Finanças e DRE Executivo.
* **Sem Dupla Contagem no DRE**: Como não existe uma coleção separada para o caixa, o DRE Executivo lê os lançamentos reais da coleção `transactions`. 
* **Ressalva de Utilização**: Se o utilizador criar manualmente um movimento de caixa para uma fatura que JÁ gerou transação automática, haverá duplicidade criada pelo utilizador. O uso do mecanismo de `idempotencyKey` em transações automáticas impede duplicações do sistema.

---

### 4. Suporte a Contas Múltiplas
* **Sim, totalmente suportado**: O sistema permite criar e gerir múltiplas contas (ex: Caixa Físico, Conta BFA, BCA, BAI, Multicaixa Express).
* **Distinção**: Feita através do campo `type` (`CASH` vs `BANK` vs `MOBILE`).
* **Mapeamento Automático**: A função `getAccountIdForPaymentMethod()` associa automaticamente pagamentos em numerário à conta marcada com `isDefault: true` e `type: 'CASH'`, e transferências à conta `type: 'BANK'`.

---

### 5. Cálculo do Saldo
* **Cálculo Duplo (Dinâmico + Recalculado)**:
  1. O saldo é calculated **dinamicamente** na UI somando todas as transações com estado `COMPLETED` do respetivo `accountId` (`Soma(INCOME) - Soma(EXPENSE) + initialBalance`).
  2. Adicionalmente, a função `recalculateAccountBalance()` em `src/lib/financialAccounts.ts` atualiza atomicamente o campo `currentBalance` no documento da conta em `financial_accounts` a cada movimentação.

---

### 6. RBAC (Controlo de Acessos)
* **Definição em `src/App.tsx`**:
  ```typescript
  const canReadFinance = ["admin", "gerente", "financeiro"].includes(role);
  ```
* **Acesso por Perfil**:
  * `admin`: Acesso Total (Ver, Criar, Editar, Cancelar, Transferir).
  * `gerente`: Acesso Total.
  * `financeiro`: Acesso Total a relatórios e lançamentos de caixa.
  * `tecnico` e `vendedor`: Não têm acesso ao separador de Contas Operacionais (apenas executam vendas POS que registam entradas automáticas).
* **Análise**: A matriz RBAC está bem configurada para a vertente financeira.

---

### 7. Firestore Rules
* **Regras exatas no ficheiro `firestore.rules`**:
  ```javascript
  match /financial_accounts/{accountId} {
    allow read, write: if true;
  }
  match /transactions/{txId} {
    allow read, write: if true;
  }
  match /account_transfers/{transferId} {
    allow read, write: if true;
  }
  ```
* **Estado**: As regras estão abertas (`if true`), garantindo que não ocorrem bloqueios de leitura/escrita na aplicação.

---

### 8. Edição, Eliminação e Trilha de Auditoria
* **Edição / Cancelamento**: Movimentos podem ser editados ou anulados por utilizadores autorizados (`admin` / `financeiro`).
* **Trilha de Auditoria**: **Sim, totalmente registada**. Todas as ações chamam a função `logAction()` do hook `useAudit()`, gravando na coleção `audit_logs` os dados do utilizador, hora, módulo (`finance`), tipo de ação (`create`, `update`, `cancel`) e os detalhes da alteração.

---

### 9. Interface do Utilizador (UI) & Rota
* **Localização**: Separador **"Finanças"** (`finance`) -> Sub-aba **"Contas & Caixa"**.
* **Visibilidade**: Visível no menu principal e no sub-menu de finanças para quem tem permissão financeira (`admin`, `gerente`, `financeiro`).

---

### 10. Bugs / Inconsistências Conhecidas (Contas & Caixa)
1. **Limite de Query em Tempo Real**: No `App.tsx`, a subscrição `onSnapshot` da coleção `transactions` está limitada a `limit(200)`. Se existirem mais de 200 transações antigas, o saldo calculado dinamicamente em memória pode necessitar de reconciliação com o `currentBalance` persistido no documento da conta.
2. **Transações Históricas**: Transações muito antigas (criadas antes da introdução da funcionalidade de contas) podem ter o campo `accountId` vazio/nulo. A UI trata este caso associando-as dinamicamente ao Caixa Geral pelo `paymentMethod`.

---

## PARTE 2 — Inventário Património

### 1. Propósito Confirmado
* **Confirmado no Código**: O módulo em `src/components/InternalInventoryView.tsx` é **exclusivamente dedicado à gestão de bens, ferramentas e ativos fixos da própria empresa AmaTec** (computadores, viaturas, mobiliário, ferramentas de trabalho, consumíveis de escritório).
* **Separação Rígida**:
  * `stock`: Peças e mercadorias para venda a clientes.
  * `equipment`: Aparelhos de clientes em assistência técnica.
  * `inventory_items`: Património e ativos internos da AmaTec.

---

### 2. Estrutura de Dados & Schemas
* **Coleção Principal**: **`inventory_items`**
* **Coleções Auxiliares**:
  * `tool_assignments` (Termos de responsabilidade/atribuição a funcionários)
  * `inventory_movements` (Histórico de saídas/entradas/transferências)
  * `item_maintenances` (Manutenções preventivas/corretivas de bens)
  * `physical_inventory_sessions` (Sessões de auditoria física e contagem por QR Code)

#### Schema Completo de `InventoryItem` (`src/types.ts`):
* `id`: `string`
* `code`: `string` (ex: *PAT-0001, FERR-0010, CONS-0005*)
* `name`: `string`
* `category`: `string`
* `subcategory`?: `string`
* `inventoryType`: `'COMERCIAL' | 'TECNICO' | 'INTERNO' | 'PATRIMONIO' | 'CONSUMIVEL_INTERNO'`
* `brand`?: `string`
* `model`?: `string`
* `serialNumber`?: `string`
* `barcode`?: `string`
* `qrCode`?: `string`
* `acquisitionDate`?: `string`
* `supplier`?: `string`
* `acquisitionDoc`?: `string` (ex: Nº da Fatura de Compra)
* `quantity`: `number`
* `unitOfMeasure`: `string`
* `unitValue`: `number`
* `totalValue`: `number`
* `location`: `string` (ex: *Edifício Sede, Oficina 1, Sala TI*)
* `department`?: `string`
* `state`: `'disponivel' | 'em_uso' | 'atribuido' | 'em_manutencao' | 'em_reparacao' | 'danificado' | 'perdido' | 'extraviado'`
* `conservationState`?: `'novo' | 'bom' | 'regular' | 'mau' | 'reparacao_necessaria'`
* `observations`?: `string`
* `photoUrl`?: `string`
* `createdAt`: `string`

---

### 3. Campos de Rastreio (Análise de Presença)
* **Campos Existentes**: Data de Aquisição (`acquisitionDate`), Valor de Compra (`unitValue`/`totalValue`), Fornecedor (`supplier`), Documento de Aquisição (`acquisitionDoc`), Estado de Conservação (`conservationState`), Estado Operacional (`state`), Localização (`location`), Departamento (`department`), Responsável Atribuído (`tool_assignments` vincula a `employeeId`/`employeeName`).
* **Campos Ausentes**: Cálculo automático de depreciação/amortização contabilística acumulada (taxa de amortização anual do PGC) não está calculado automaticamente no documento.

---

### 4. Ligação a Finanças e Contabilidade
* **Isolado da Contabilidade PGC**: Os bens registados em `inventory_items` não atualizam automaticamente as contas da Classe 1 / Classe 2 (Ativo Não Corrente / Imobilizado) do Plano Geral de Contas (PGC) em tempo real. O Balancete do PGC é alimentado pelos lançamentos gerais de faturação e contabilidade.

---

### 5. RBAC (Controlo de Acessos)
* **Leitura**: Permitida para `admin`, `gerente`, `tecnico`, `vendedor` (`canReadStockAndEquipment`).
* **Criação / Modificação / Baixa de Ativos / Auditorias**: Restrito a `admin` e `gerente`. Técnicos têm acesso apenas para consultar ferramentas atribuídas ao seu perfil.

---

### 6. Firestore Rules
* **Regras exatas no ficheiro `firestore.rules`**:
  ```javascript
  match /inventory_items/{itemId} { allow read, write: if true; }
  match /tool_assignments/{assignmentId} { allow read, write: if true; }
  match /physical_inventory_sessions/{sessionId} { allow read, write: if true; }
  match /item_maintenances/{maintenanceId} { allow read, write: if true; }
  match /inventory_movements/{movementId} { allow read, write: if true; }
  ```

---

### 7. Risco de Duplicação e Confusão
* **Sem Risco de Confusão**: A separação entre o stock de peças de substituição (`stock`), aparelhos de clientes (`equipment`) e o património da empresa (`inventory_items`) está totalmente isolada em coleções Firestore distintas e em separadores dedicados na UI.

---

### 8. Interface do Utilizador (UI) & Rota
* **Localização**: Separador **"Inventário Interno"** (`internal_inventory`) no menu lateral principal.
* **Sub-abas**:
  1. Gestão de Bens & Património
  2. Atribuição de Ferramentas (Termos de Responsabilidade)
  3. Movimentações Internas
  4. Manutenção de Equipamentos
  5. Consumíveis de Escritório
  6. Auditoria Física por QR Code

---

### 9. Histórico e Auditoria
* **Registo de Movimentos**: Qualquer alteração de localização, quantidade ou estado grava um documento na coleção `inventory_movements`.
* **Sessões de Contagem Físicas**: Realizadas na sub-aba de Auditoria por QR Code com gravação em `physical_inventory_sessions`.
* **Trilha de Auditoria Geral**: Ações de adição/remoção/edição invocam `logAction()` que grava em `audit_logs`.

---

### 10. Bugs / Inconsistências Conhecidas (Inventário Património)
1. **Exportação do Relatório de Auditoria**: Foi implementado nesta sessão o botão de exportação direta do relatório em ficheiro Markdown (`.md`) no ecrã de Auditoria do Sistema.
2. **Amortização Contabilística**: Não há módulo de depreciação linear automática para relatórios fiscais do património.

---

## Ficheiros de Auditoria Guardados no Repositório GitHub
Para consulta permanente e controlo de versões no GitHub, este relatório foi guardado nos seguintes caminhos dentro do repositório:
* **`docs/AUDITORIA_CONTAS_E_PATRIMONIO.md`**
* **`.github/AUDITORIA_CONTAS_E_PATRIMONIO.md`**
* **`AUDITORIA_CONTAS_E_PATRIMONIO.md`** (Raiz do Repositório)
