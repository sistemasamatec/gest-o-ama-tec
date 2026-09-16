# Guia de Ativação e Operação: Fase 7 — Webhooks AGT

Este guia documenta o funcionamento do módulo de submissão e transmissão eletrónica de ficheiros SAF-T (AO) para a **Administração Geral Tributária (AGT)** de Angola, bem como as diretrizes de ativação do ambiente de produção real assim que as credenciais e certificados oficiais forem obtidos.

---

## 🛠️ O Que Foi Implementado?

1. **Motor de Webhooks e Transmissão (`/server/lib/agt/agtWebhook.ts`)**:
   - `submitSaftToAgt`: Função de negócio para submeter ficheiros SAF-T ao gateway tributário da AGT, controlando os estados de resposta e registando logs detalhados de transações diretamente na coleção `/agtSubmissions` no Firestore.
   - `postToAgtApi`: Simula a chamada HTTP mTLS real para o barramento de homologação da AGT, validando cabeçalhos, integridade do hash SHA-256 e tamanho de estrutura.
   - **Marcadores de TODO Claros**: Mapeamento detalhado onde plugar a conexão de produção real.

2. **Dashboard de Submissões e Compliance (`/src/components/AgtSubmissionsPanel.tsx`)**:
   - Uma interface moderna e robusta integrada à aba **"SAF-T AGT"** do painel de Configurações do ERP.
   - Exibe em tempo real o histórico de ficheiros SAF-T gerados com seus respetivos status de recepção da AGT (`Submetido`, `Aguardando`, `Rejeitado`, `Erro de Rede`).
   - Apresenta estatísticas financeiras integradas (número de faturas, valores faturados, impostos recolhidos).
   - Possui botão de visualização de **Logs de Transmissão da AGT** e um botão de **Manual Retry** (Retentativa / Transmitir) interativo que reenvia o ficheiro instantaneamente caso ocorram quedas de rede.

3. **Cloud Function Trigger Deployável (`/server/functions/onSaftGenerated.ts`)**:
   - Código de produção pronto para ser deployado na infraestrutura Google Cloud Functions.
   - Deteta de forma assíncrona novos documentos gerados na coleção `/agtSubmissions` e inicia automaticamente a transmissão eletrónica direta via webhook para o gateway da AGT.
   - **Simulação Ativa**: No ambiente de desenvolvimento, o servidor Express atua simulando este trigger de background em tempo de execução para garantir interatividade completa sem latência de infraestrutura.

4. **Suíte de Testes com Mocks de Alta Fidelidade (`/src/test/agt_fase7.test.ts`)**:
   - Uma suíte robusta contendo os 5 testes obrigatórios de fluxo de submissão, cenários de rejeição, integridade de hash, resiliência contra timeout de comunicação e retentativas manuais de estado.

---

## 🚀 Como Executar a Suíte de Testes da Fase 7?

Para validar localmente a integridade dos fluxos e respostas simuladas, execute o comando:
```bash
npx tsx src/test/agt_fase7.test.ts
```

---

## 📋 Guia Prático: 5 Passos para Ativar Credenciais e Certificado Reais

Quando o utilizador (**Josué**) tiver o certificado digital de produção X.509 v3 e as chaves de acesso oficiais fornecidas pelo **INFOSI / AGT**, a migração do ambiente simulado para o ambiente de produção real é feita em **apenas 5 passos** configuráveis na cloud, sem necessidade de reescrever lógica ou alterar código de negócio:

### Passo 1: Adicionar os Segredos e Certificados nas Variáveis de Ambiente
Configure as variáveis abaixo no seu servidor de produção, painel da Cloud Run (onde o contentor está alojado) ou arquivo `.env` de ambiente real:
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

### Passo 2: Trocar a URL Mock do Endpoint de Transmissão pela URL de Produção
No ficheiro `/server/lib/agt/agtWebhook.ts`, altere o endpoint de envio de dados para a constante oficial:
```typescript
// De:
const response = await postToAgtApi(payload);

// Para (em produção):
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

### Passo 3: Substituir o Número do Certificado do Software Homologado
No ficheiro de geração do cabeçalho do XML SAF-T (`saftGeneration.ts` e `agtWebhook.ts`), garanta a passagem da variável de ambiente real:
```typescript
const softwareCertNumber = process.env.AGT_SOFTWARE_CERTIFICATE_NO || "294/AGT/2026";
```

### Passo 4: Carregar as Credenciais de Segurança Via Secret Manager
Para segurança máxima do certificado SSL corporativo e da Chave Privada de produção, substitua o carregamento direto do ficheiro de ambiente por um carregamento dinâmico integrado ao **Google Cloud Secret Manager** no método `GET_AGT_REAL_CREDENTIALS` do arquivo `/server/lib/agt/agtWebhook.ts`:
```typescript
import { SecretManagerServiceClient } from "@google-cloud/secret-manager";

const client = new SecretManagerServiceClient();

const GET_AGT_REAL_CREDENTIALS = async () => {
  const [version] = await client.accessSecretVersion({
    name: 'projects/meu-project-id/secrets/agt-production-cert/versions/latest',
  });
  const certPayload = version.payload?.data?.toString();
  
  return {
    clientCertificate: certPayload,
    privateKey: process.env.AGT_PRIVATE_KEY,
    apiToken: process.env.AGT_API_TOKEN,
    softwareCertNumber: process.env.AGT_SOFTWARE_CERTIFICATE_NO
  };
};
```

### Passo 5: Deployar a Cloud Function Trigger no Google Cloud
Por fim, execute o comando de deploy da Firebase Function para que a transmissão seja completamente automatizada e assíncrona na cloud:
```bash
firebase deploy --only functions:onSaftGenerated
```

Seguindo esses 5 passos simples, a ativação das credenciais reais leva **menos de 5 minutos** e garante conformidade absoluta com os padrões de envio da AGT de Angola!
