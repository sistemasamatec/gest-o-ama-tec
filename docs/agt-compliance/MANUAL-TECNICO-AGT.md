# Manual Técnico de Integração e Conformidade AGT

Este manual descreve a especificação técnica detalhada das integrações, algoritmos, segurança de banco de dados e fluxos de dados do motor fiscal em conformidade com as regras da **Administração Geral Tributária (AGT)** de Angola, implementado no ERP da **AmaTec**.

---

## 💻 1. Arquitetura e Engenharia de Software

O ERP utiliza uma arquitetura baseada em microsserviços integrados a uma nuvem híbrida (GCP / Firebase) para garantir escalabilidade e disponibilidade contínua:

* **Frontend**: React 18, Vite, Tailwind CSS, IndexedDB (Armazenamento de Contingência local).
* **Backend**: Express, Node.js (Crypto module, XML generation, Axios).
* **Base de Dados Cloud**: Google Cloud Firestore (Persistência, sequências atómicas).
* **Controlo de Acesso**: Firebase Authentication (RBAC baseado em Custom Claims).

---

## 🗃️ 2. Especificação do Banco de Dados (Firestore Schema)

### Coleção: `invoices`
```typescript
interface InvoiceRecord {
  id: string;               // ID gerado no Firestore
  invoiceNo: string;        // Número sequencial ex: "FR AMAT2026/0001"
  invoiceDate: string;      // Data ex: "2026-07-19"
  invoiceType: "FR" | "FT"; // FR (Fatura-Recibo), FT (Fatura)
  customerId: string;
  customerName: string;
  customerNif: string;
  items: Array<{
    productId: string;
    description: string;
    quantity: number;
    unitPrice: number;
    taxPercentage: number;
    taxCode?: string;       // Código isenção ex: "M10"
    taxReason?: string;     // Razão isenção ex: "Regime de Exclusão"
  }>;
  netAmount: number;
  taxAmount: number;
  totalAmount: number;
  signature: string;        // Assinatura RSA-SHA1 (Base64)
  hash: string;             // SHA-256 do documento para a cadeia de encadeamento
  hashAnterior: string;     // Hash SHA-256 herdado do documento anterior
  hashControl: string;      // Código impresso ex: "X-X-X-X"
  status: "ONLINE" | "OFFLINE_SYNCED";
  createdAt: string;
}
```

### Coleção: `agtAuditLogs` (Imutável)
```typescript
interface AuditLogRecord {
  id: string;
  userId: string;
  userEmail: string;
  action: "INVOICE_CREATE" | "SAFT_GENERATE" | "SAFT_EXPORT" | "SECURITY_BREACH_ATTEMPT";
  timestamp: string;
  details: string;
}
```

---

## 🔏 3. Algoritmo Detalhado de Assinatura RSA-SHA1

O motor criptográfico executa as seguintes etapas para cada fatura criada:

1. **Cadeia de Caracteres Original (String a Assinar)**:
   É gerada através de campos específicos concatenados por ponto e vírgula:
   `DataFatura;DataHoraCriacao;NumeroFatura;ValorTotal;HashAnterior`
   *Exemplo*: `2026-07-19;2026-07-19T10:00:00;FR AMAT2026/0001;125000.00;4c8a...`

2. **Assinatura RSA-SHA1**:
   ```typescript
   import crypto from "crypto";
   
   function generateRsaSignature(data: string, privateKeyPem: string): string {
     const sign = crypto.createSign("RSA-SHA1");
     sign.update(data);
     return sign.sign(privateKeyPem, "base64");
   }
   ```

3. **Cálculo do Hash de Encadeamento (SHA-256)**:
   O `hash` do documento atual que será passado para a próxima fatura como `hashAnterior` é gerado aplicando a função hash SHA-256 sobre a assinatura gerada no passo anterior.
   ```typescript
   function calculateSha256(signature: string): string {
     return crypto.createHash("sha256").update(signature).digest("hex");
   }
   ```

4. **Código de Controlo (Estrutura `X-X-X-X`)**:
   É extraído da assinatura em Base64 obtendo os caracteres nos índices correspondentes:
   `posicao_1 + "-" + posicao_11 + "-" + posicao_21 + "-" + posicao_31`.

---

## 🌐 4. Especificação de Webhooks e Endpoints de API

Para integrar os sistemas locais, o ERP expõe as seguintes rotas locais (porta `3000`):

### 1. Requisitar Próximo Número Sequencial Atómico
* **Endpoint**: `POST /api/invoices/sequence`
* **Payload**:
  ```json
  {
    "tipoDoc": "FR",
    "serie": "AMAT2026"
  }
  ```
* **Resposta (200 OK)**:
  ```json
  {
    "success": true,
    "nextNumber": "FR AMAT2026/0042",
    "hashAnterior": "82bc3ef864016790b5c32186acc90be2d1eb32ad8438640348cae91a8afbe810"
  }
  ```

### 2. Assinar Fatura Eletrónica
* **Endpoint**: `POST /api/invoices/sign`
* **Payload**:
  ```json
  {
    "invoiceNo": "FR AMAT2026/0042",
    "invoiceDate": "2026-07-19",
    "totalAmount": 125000.00,
    "hashAnterior": "82bc3ef864016790b5c32186acc90be2d1eb32ad8438640348cae91a8afbe810"
  }
  ```
* **Resposta (200 OK)**:
  ```json
  {
    "success": true,
    "signature": "MIIEvgIBADANBgkqhki...",
    "hash": "4c8a2ef864016790b5c32186acc90be2d1eb32ad8438640348cae91a8afbe941",
    "hashControl": "A-T-9-H"
  }
  ```

---

## 🛡️ 5. Regras do Firestore de Segurança (Extrato)

O ficheiro `firestore.rules` contém as seguintes garantias contra adulteração:
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    
    // Regras rígidas para Invoices (Imutáveis após gravação)
    match /invoices/{invoiceId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null 
                    && request.resource.data.signature != null
                    && request.resource.data.hash != null;
      allow update: if false; // IMPEDE ADULTERAÇÃO DE FATURAS ASSINADAS
      allow delete: if false; // BLOQUEIA ELIMINAÇÃO LEGAL
    }
  }
}
```
Isso impossibilita fraudes fiscais de forma sistémica e transparente.
