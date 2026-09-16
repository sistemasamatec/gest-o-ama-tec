# Fase 2: Plano Técnico e Arquitetura do Sistema

Este documento descreve as decisões arquiteturais, o modelo de dados e os fluxos de integração desenhados e implementados para alcançar a conformidade regulamentar com a **Administração Geral Tributária (AGT)** de Angola.

---

## 🏗️ 1. Arquitetura Geral do Motor Fiscal

O sistema adota uma arquitetura híbrida (Full-Stack) com persistência cloud robusta para garantir a conformidade legal do motor tributário.

```
+-------------------------------------------------------+
|                   Camada Cliente                      |
| (React / Vite, IndexedDB, Fila Offline, UI Dashboard) |
+---------------------------+---------------------------+
                            | (HTTPS REST / API local)
                            v
+-------------------------------------------------------+
|                   Camada Servidor                     |
|        (Express API, Motor de Assinatura RSA,         |
|         Geração SAF-T XML, Integração Webhooks)       |
+---------------------------+---------------------------+
                            | (SDK Admin / Rules)
                            v
+-------------------------------------------------------+
|                    Base de Dados                      |
|              (Google Cloud Firestore)                 |
+-------------------------------------------------------+
```

---

## 🗄️ 2. Modelo de Dados e Novas Coleções

Para apoiar as novas funcionalidades de conformidade fiscal, criámos e assegurámos as seguintes coleções estruturadas:

### 1. `invoiceSequences`
Armazena os contadores atuais para cada série ativa no sistema.
```typescript
interface InvoiceSequence {
  id: string;        // Ex: "FR_AMAT2026", "FT_CO_2026"
  serie: string;     // Ex: "AMAT2026", "CO_2026"
  tipoDoc: string;   // Ex: "FR" (Fatura-Recibo), "FT" (Fatura)
  lastNumber: number; // Último número sequencial gerado
  updatedAt: string;
}
```

### 2. `agtSubmissions`
Armazena o registo de todas as submissões periódicas ou automáticas de ficheiros SAF-T submetidas à AGT.
```typescript
interface AgtSubmission {
  id: string;
  period: string;       // Ano-Mês (Ex: "2026-07")
  hash: string;         // Hash de integridade SHA-256 do ficheiro SAF-T
  xml: string;          // Conteúdo integral do XML gerado
  status: "GENERATED" | "SUBMITTED" | "REJECTED" | "FAILED_COMMUNICATION";
  receiptId?: string;   // ID do recibo devolvido pelo gateway oficial da AGT
  submittedAt?: string;
  message?: string;     // Mensagem de retorno da API
  errors?: string[];    // Erros de XSD de validação, se houver
  statistics?: {
    totalInvoices: number;
    totalAmount: number;
    totalTax: number;
  };
}
```

### 3. `agtAuditLogs`
Logs imutáveis de rastreio de ações fiscais e acesso a dados confidenciais, em total sintonia com a Lei 22/11 (Proteção de Dados Pessoais).
```typescript
interface AgtAuditLog {
  id: string;
  userId: string;
  userEmail: string;
  action: string;       // "INVOICE_CREATE", "SAFT_GENERATE", "SAFT_EXPORT"
  timestamp: string;
  details: string;      // Detalhes textuais da operação
  ipAddress?: string;
}
```

---

## 🔗 3. Fluxo do Algoritmo de Assinatura (mTLS e RSA-SHA1)

Para gerar faturas legais, o sistema implementa rigorosamente o fluxo de hashing e assinatura em cadeia prescrito pela AGT:

1. **Seleção de Dados de Assinatura (String a Assinar)**:
   A assinatura baseia-se nos seguintes campos concatenados com ponto e vírgula:
   `DataFatura;DataHoraCriacao;NumeroFatura;ValorTotal;HashAnterior`
   *Exemplo*: `2026-07-19;2026-07-19T10:00:00;FR AMAT2026/0001;125000.00;4c8a...`

2. **Geração de Assinatura Digital RSA-SHA1**:
   Essa string é encriptada utilizando o algoritmo de criptografia simétrica **RSA-SHA1** através da chave privada oficial do software homologado pela AGT.

3. **Cálculo do Hash SHA-256 (Integridade)**:
   Gera-se adicionalmente o Hash SHA-256 da assinatura gerada para servir de `HashAnterior` para a próxima fatura da série.

4. **Código de Controlo (Estrutura `X-X-X-X`)**:
   Extraem-se os caracteres das posições 1, 11, 21 e 31 da assinatura em Base64, agrupando-os para facilidade de digitação e validação visual de integridade na impressão da fatura.

---

## 🛡️ 4. Regras de Segurança e Imutabilidade (Firestore Rules)

Para salvaguardar a imutabilidade absoluta exigida pelo Decreto 312/18, as regras de segurança do Firestore (`firestore.rules`) garantem:
* **Escrita Única**: Novas faturas podem ser criadas se contiverem a assinatura correta e hash calculado.
* **Proibição de Atualização**: O comando `update` de faturas assinadas é completamente rejeitado pelas regras de segurança.
* **Proibição de Eliminação**: O comando `delete` de faturas emitidas é estritamente bloqueado.
* **Auditoria de Transações**: Sequências de faturamento só podem ser atualizadas de forma incremental (incremento exato de 1 unidade).
* **Controlo de Perfis**: Permissões de acesso aos relatórios e ao SAF-T limitadas a utilizadores autenticados com cargos específicos (Admin, Gerente).
