# Fase 7: Webhooks AGT, Cloud Functions e Resiliência

Este documento descreve detalhadamente o desenvolvimento do motor de transmissão eletrónica assíncrona, controlo de estados de recepção e resiliência contra falhas de comunicação da **AmaTec** perante o gateway de validação da **Administração Geral Tributária (AGT)** de Angola.

---

## 🚀 1. Arquitetura de Transmissão Assíncrona

Para garantir uma resposta imediata e fluída no ponto de venda, a gravação da fatura e a sua transmissão para a AGT foram completamente desacopladas de forma assíncrona:

```
[Operador de Caixa]
       │ (Grava Fatura)
       ▼
Base de Dados (Firestore)
       │
       ├── Triggers (Cloud Functions)
       │      │ (Assíncrono em Background)
       │      ▼
       │  onSaftGenerated
       │      │ (Dispara Webhook)
       │      ▼
       │  submitSaftToAgt (agtWebhook.ts)
       │      │
       │      ├── Enviar Payload Seguro (mTLS HTTPS POST)
       │      └── Registar Recibo / Logs no Documento original
       │
       └── Dashboard de Compliance (Atualiza em tempo real via Listener)
```

---

## 🛠️ 2. Motor de Comunicação e Retry Inteligente

O motor `/server/lib/agt/agtWebhook.ts` encapsula a inteligência de processamento de rede:
* **Conectividade Segura**: Desenhado para ligar-se via mTLS seguro utilizando chaves criptográficas fornecidas pelo INFOSI e certificados corporativos X.509 de cliente.
* **Controlo de Estados no Firestore**:
  * `GENERATED`: Fatura criada e assinada, aguardando empacotamento SAF-T mensal ou individual.
  * `SUBMITTED`: Submissão aceite e validada pelo gateway da AGT com o respetivo `receiptId` e dados estatísticos fiscais guardados.
  * `REJECTED`: Ficheiro recusado por validação estrutural da AGT (ex: hash corrompido, NIF inválido). Exibe os erros e alertas na interface para correção.
  * `FAILED_COMMUNICATION`: Erro de rede ou indisponibilidade temporária de webservices da AGT. Ativa o motor de retentativas (Retry).

---

## 📋 3. 5 Passos Práticos para Ativar Credenciais e Certificados Reais

Quando o utilizador possuir o certificado digital oficial `.pfx` e as credenciais fornecidas pela AGT, a transição do ambiente simulado para o barramento real de produção exige **apenas 5 passos** configuráveis na Cloud Run ou ficheiro de segredos:

### Passo 1: Carregar Variáveis de Ambiente Seguras
Adicione os segredos e credenciais reais ao painel administrativo ou variáveis de ambiente do contentor de produção:
```env
# Chave Privada RSA fornecida pelo INFOSI para a assinatura digital do software (em formato PEM com quebras de linha normais \n)
AGT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQDh...\n-----END PRIVATE KEY-----"

# Licença de Software oficial atribuída à empresa após homologação junto à AGT
AGT_SOFTWARE_CERTIFICATE_NO="294/AGT/2026"

# Token de autenticação OAuth2 fornecido pela AGT para chamadas de webservices
AGT_API_TOKEN="api_token_producao_fornecido_pela_agt"

# Certificado SSL do Cliente em Base64 para autenticação mTLS segura na API da AGT
AGT_CLIENT_CERT_BASE64="Base64StringDoCertificadoClienteSSL"

# URL da API de produção oficial da AGT
AGT_API_GATEWAY_URL="https://api.minfin.gov.ao/v1/saft/submeter"
```

### Passo 2: Trocar a URL Mock do Endpoint de Transmissão
No ficheiro `/server/lib/agt/agtWebhook.ts`, mude a chamada de integração simulada para carregar a ligação HTTPS em produção:
```typescript
// No ficheiro agtWebhook.ts:
import axios from "axios";
import https from "https";

// Substitua a lógica de postToAgtApi pela chamada mTLS com HTTPS Agent:
const response = await axios.post(process.env.AGT_API_GATEWAY_URL, payload, {
  httpsAgent: new https.Agent({
    pfx: Buffer.from(process.env.AGT_CLIENT_CERT_BASE64, 'base64'),
    passphrase: 'sua-senha-do-certificado-se-houver'
  }),
  headers: {
    "Authorization": `Bearer ${process.env.AGT_API_TOKEN}`,
    "Content-Type": "application/json"
  }
});
```

### Passo 3: Passar o Número da Licença de Software Homologado
Garanta que o código recolhe a licença homologada em vez do valor provisório:
```typescript
const softwareCertNumber = process.env.AGT_SOFTWARE_CERTIFICATE_NO || "294/AGT/2026";
```

### Passo 4: Carregar os Segredos Via Secret Manager
Para proteção e isolamento contra fugas de dados, utilize o **Google Cloud Secret Manager** para ler as chaves e certificados em tempo de execução:
```typescript
import { SecretManagerServiceClient } from "@google-cloud/secret-manager";
const client = new SecretManagerServiceClient();

const GET_AGT_REAL_CREDENTIALS = async () => {
  const [version] = await client.accessSecretVersion({
    name: 'projects/meu-project-id/secrets/agt-production-cert/versions/latest',
  });
  return {
    clientCertificate: version.payload?.data?.toString(),
    privateKey: process.env.AGT_PRIVATE_KEY,
    apiToken: process.env.AGT_API_TOKEN,
    softwareCertNumber: process.env.AGT_SOFTWARE_CERTIFICATE_NO
  };
};
```

### Passo 5: Efetuar o Deploy da Cloud Function
Execute o deploy do trigger de monitorização no Firebase Functions para automatizar o envio assíncrono:
```bash
firebase deploy --only functions:onSaftGenerated
```

---

## 🔬 4. Testes de Unidade das APIs e Integrações (Fase 7)

A suite de testes `/src/test/agt_fase7.test.ts` valida toda a resiliência operacional da camada de comunicação do ERP:
* **Teste 1**: Simula a submissão de um ficheiro SAF-T XML válido, garantindo o retorno bem-sucedido com `SUBMITTED_SUCCESS` e gravação correta do `receiptId` no banco simulado.
* **Teste 2**: Testa a rejeição estrutural do ficheiro perante o envio de XML em branco, verificando a transição de estado para `REJECTED` e gravação de logs informativos.
* **Teste 3**: Valida a rejeição por quebra de integridade do Hash do SAF-T, garantindo o tratamento adequado.
* **Teste 4**: Simula falhas temporárias de rede e timeouts na comunicação da AGT, verificando a resiliência, transição de estado para `FAILED_COMMUNICATION` e registo de mensagens de erro claras de conectividade.
* **Teste 5**: Valida o fluxo de retransmissão e retentativa manual (Retry) a partir de uma fatura que falhou anteriormente por erro de rede, comprovando a recuperação completa do fluxo de negócios e gravação bem-sucedida do recibo emitido pela AGT.
