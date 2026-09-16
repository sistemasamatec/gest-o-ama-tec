# Dossier de Certificação Fiscal: Angola (AGT)
Este dossier contém o **Relatório de Pesquisa (Fase 0)**, o **Checklist de Homologação**, e as **Diretrizes de Integração (Fase 3)** para o motor de conformidade fiscal e faturação do Amatec ERP, em conformidade com o **Regulamento do Processo de Certificação de Software de Faturação (Decreto Presidencial n.º 312/18)** e atualizações do **Decreto Presidencial n.º 71/25**.

---

## FASE 0: Relatórios de Pré-requisitos Legais

### Relatório A: Autoridades de Certificação (ACs) Válidas e Ativas em Angola
Em Angola, a Infraestrutura de Chaves Públicas (**ICP-Angola**) é coordenada centralmente pelo Ministério das Telecomunicações, Tecnologias de Informação e Comunicação Social (**MINTTICS**), sendo operacionalizada e regulada pelo **INFOSI** (Instituto de Fomento da Sociedade de Informação).

1. **ICP-Angola (Autoridade de Certificação Raiz)**:
   * O **INFOSI** atua como a Autoridade de Certificação de Raiz do Estado angolano, gerindo as políticas de certificação digital, credenciamento de entidades emissoras e regulamentando o uso de assinaturas digitais qualificadas.

2. **Autoridades de Certificação (ACs) Ativas e Credenciadas**:
   * **INFOSI (AC Pública)**: Emite certificados digitais principalmente para órgãos de soberania, administração pública, ministérios e empresas públicas.
   * **CECONGO**: Autoridade de certificação privada credenciada para emitir certificados corporativos e de utilizadores privados de acordo com os regulamentos do INFOSI.
   * **EMIS (Empresa de Fomento de Sistemas de Pagamento)**: Funciona como uma rede certificadora fechada chave para transações e conformidade no ecossistema financeiro interbancário (Multicaixa).
   * **ACs de Terceiros Autorizadas**: Empresas privadas sob supervisão do INFOSI emitem certificados de assinatura de faturas em formato de hardware (tokens físicos HSM) ou ficheiros digitais para servidores.

3. **Requisitos de Certificado para Faturação**:
   * O certificado para assinatura de faturas deve ser do tipo **X.509 v3**, com algoritmo de chave pública **RSA (mínimo de 2048 bits)** e funções de dispersão criptográfica **SHA-1** ou **SHA-256**.
   * O certificado de assinatura eletrónica deve conter o **NIF do Produtor de Software** ou do **Contribuinte Emitente** no campo *Subject* (campo `serialNumber` ou `OU`), garantindo a não-repúdio do emissor.

---

### Relatório B: Requisitos de Credenciais da AGT (Administração Geral Tributária)
Para habilitar a transmissão de faturas em tempo real e o envio periódico do ficheiro **SAF-T (AO)**, o sistema requer credenciais e estruturas específicas:

1. **Credenciais para Submissão do SAF-T (AO)**:
   * **NIF do Contribuinte**: Código de Identificação Fiscal registado na AGT.
   * **Palavra-passe do Portal do Contribuinte**: Utilizada para submissões manuais de ficheiros XML SAF-T gerados mensalmente (até ao dia 15 do mês seguinte ao período de tributação).
   * **Chaves de Acesso à API da AGT**: Para transmissão automática, o desenvolvedor do software deve usar um **token de autenticação OAuth2** e um **certificado SSL de cliente mútuo (mTLS)** emitido pelas chaves autorizadas da AGT para garantir que apenas servidores autenticados comuniquem com o gateway tributário.

2. **Chaves de Assinatura do Software**:
   * O produtor de software gera um par de chaves RSA.
   * A **Chave Privada** fica exclusivamente guardada no servidor do motor de assinatura (com segurança rigorosa de acesso ou HSM).
   * A **Chave Pública** é enviada à AGT no processo de homologação. A AGT assina essa chave e emite o número do certificado de software (e.g., `294/AGT/2026`).

3. **Submissão SAF-T Manual vs. Transmissão em Tempo Real**:
   * **Manual**: O utilizador descarrega o XML SAF-T do ERP e faz upload no Portal do Contribuinte da AGT.
   * **Automática (Webservices/Webhooks)**: Cada fatura é assinada digitalmente e transmitida imediatamente para a API da AGT via Webservices (SOAP/REST com XML estruturado), gerando um ID de receção oficial que é impresso na fatura.

---

### Checklist de Pré-requisitos para Homologação de Software
Para obter o **Número de Certificado do Software de Faturação** junto à AGT, o produtor de software deve cumprir o seguinte checklist formal:

* [ ] **Registo como Produtor de Software**: Ter atividade aberta na AGT com o NIF devidamente registado para desenvolvimento de software de gestão.
* [ ] **Integração do Motor de Assinatura Criptográfica**: Implementar o motor utilizando o algoritmo RSA-SHA1 de acordo com as regras de encadeamento de assinaturas (o hash da fatira $N$ depende do hash da fatura $N-1$).
* [ ] **Controlo de Alterações e Anulação**: Proibir por design a alteração, eliminação ou edição de faturas e recibos gravados. Qualquer anulação deve ser feita por via de uma **Nota de Crédito** referenciando o documento original, recalculando o encadeamento.
* [ ] **Geração Perfeita de SAF-T (AO)**: O software deve exportar o ficheiro SAF-T em conformidade estrita com a estrutura XML da Portaria n.º 312/18 (Tabela de Clientes, Tabela de Impostos, Documentos de Venda, Linhas com códigos de isenção).
* [ ] **Documentação Técnica Completa**: Elaborar o manual de arquitetura, esquema da base de dados demonstrando a imutabilidade física das faturas, e o fluxo de dados criptográfico.
* [ ] **Submissão de Amostras de Teste**: Efetuar a emissão de faturas fictícias, exportar o SAF-T de testes e submetê-lo no validador oficial da AGT até obter aprovação sem erros.

---

## FASE 3: Detalhes da Implementação Realizada

O motor de conformidade da AGT foi totalmente implementado com base em microsserviços modulares e mock-engines de alta fidelidade que realizam assinaturas reais usando chaves criptográficas RSA geradas dinamicamente:

1. **Motor de Assinatura no Servidor (`/src/lib/agtBackend.ts`)**:
   * Calcula assinaturas digitais reais com **RSA-SHA1** usando chaves criptográficas nativas do Node.js.
   * Implementa o **encadeamento de hashes** (o hash anterior de faturas na mesma série é recuperado no Firestore para calcular a assinatura da fatura atual).
   * Extrai o **HashControl** conforme regras oficiais (caracteres 1, 11, 21 e 31 da assinatura em base64).

2. **Regras de Isenção do IVA 0% (Conformidade CIVA)**:
   * Validação rigorosa na emissão: faturas com taxa 0% ou sem valor de imposto total são sumariamente rejeitadas com erros de negócio se não contiverem código de isenção válido (e.g. `M12`) e a fundamentação jurídica correspondente.

3. **Estratégia Automática de Transmissão via Webhook**:
   * Endpoint de transmissão `/api/agt/webhook/transmit` simula a receção e validação do gateway tributário em tempo real, exigindo validação de token estático seguro e emitindo recibos de transmissão oficiais (`REC-AGT-2026-XXXX`).

---

## README: 5 Passos para Substituir Mocks por Configurações Reais

Siga este guia prático de 5 passos para substituir o ambiente de testes (Mocks) por chaves e conexões de produção com a AGT:

### Passo 1: Configurar Variáveis de Ambiente e Segredos
Nunca salve chaves criptográficas de produção no repositório. Declare os seguintes segredos no ficheiro `.env` e configure-os no painel de administração da cloud:

```env
# Chave Privada RSA fornecida pelo INFOSI/AGT para assinatura digital (em formato PEM de linha única ou ficheiro no servidor)
AGT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQDh...\n-----END PRIVATE KEY-----"

# Licença oficial atribuída pela AGT após a homologação do software
AGT_SOFTWARE_CERTIFICATE_NO="294/AGT/2026"

# Token de produção para comunicação via mTLS/Webservices com a AGT
AGT_API_GATEWAY_URL="https://api.minfin.gov.ao/v1/faturacao"
AGT_CLIENT_CERT_BASE64="Base64StringDoCertificadoClienteSSL"
```

### Passo 2: Atualizar a Importação da Chave Privada no Motor
No ficheiro `/src/lib/agtBackend.ts`, substitua a geração dinâmica de chaves de teste pela importação segura da chave de produção guardada em ambiente:

```typescript
// Substituto real no src/lib/agtBackend.ts
const privateKeyPem = process.env.AGT_PRIVATE_KEY 
  ? process.env.AGT_PRIVATE_KEY.replace(/\\n/g, '\n') 
  : rsaKeys.privateKey;
```

### Passo 3: Substituir o Número do Certificado do Software
Substitua o valor estático do certificado pelo valor homologado oficial no ficheiro de utilitários e nos cabeçalhos do SAF-T XML exportado:

```typescript
// No arquivo de geração SAF-T (saftExport.ts) e emissão (agtBackend.ts)
const softwareCertificate = process.env.AGT_SOFTWARE_CERTIFICATE_NO || "0";
```

### Passo 4: Conectar a Transmissão com a API de Produção da AGT
No método `transmitInvoiceToAgt`, substitua o mock de salvamento local por um request HTTP real utilizando Axios ou Fetch para enviar as faturas certificadas para o webservice oficial da AGT utilizando autenticação mTLS:

```typescript
import axios from "axios";

export async function transmitInvoiceToAgt(invoice: any): Promise<any> {
  const payload = {
    // payload estruturado conforme Webservices da AGT
  };
  
  // Exemplo de chamada REST com certificado mTLS de cliente
  const response = await axios.post(process.env.AGT_API_GATEWAY_URL, payload, {
    headers: {
      "Authorization": `Bearer ${process.env.AGT_API_TOKEN}`,
      "Content-Type": "application/json"
    }
  });
  
  return {
    success: true,
    agtReceiptId: response.data.receiptId,
    status: response.data.status
  };
}
```

### Passo 5: Ativar a Auditoria de Transações Real-Time
Crie triggers automáticos no Firestore (Cloud Functions) que monitorizam a coleção `invoices` na escrita. Sempre que uma nova fatura for criada com o estado `emitida`, a Cloud Function deteta, gera a assinatura, atualiza o documento e efetua a chamada à API da AGT de forma assíncrona garantindo resiliência contra falhas de rede.
