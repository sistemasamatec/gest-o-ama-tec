# Fase 0: Pré-requisitos para Homologação e Certificação AGT

Este documento descreve detalhadamente todos os pré-requisitos administrativos, jurídicos e técnicos necessários para que a **AmaTec — Comércio Geral, Importação & Exportação LDA** possa obter a certificação e homologação oficial do seu software ("AmaTec Gestão Tec") junto da **Administração Geral Tributária (AGT)** de Angola, em conformidade com o Decreto Presidencial n.º 312/18 e Decreto n.º 71/25.

---

## 📋 1. Requisitos Jurídicos e Administrativos

Para submeter o software para homologação, a empresa deve cumprir as seguintes obrigações:

1. **NIF Ativo e Regularizado**:
   * A AmaTec deve possuir o seu Número de Identificação Fiscal (NIF) completamente ativo, com os dados cadastrais (morada, atividade económica - CAE) atualizados.
   * Não deve possuir quaisquer dívidas tributárias ativas perante a AGT.

2. **Morada Fiscal em Angola**:
   * Sede física comprovável, localizada no município de Kilamba Kiaxe, Golf 2, Luanda, Angola.

3. **Inscrição no Regime de IVA Aplicável**:
   * Estar registado no regime geral ou de exclusão/isenção de IVA de acordo com o volume de negócios da empresa.

---

## 🔑 2. Credenciais de Acesso ao Portal AGT

A transmissão automática de faturas e de ficheiros SAF-T exige credenciais de autenticação exclusivas obtidas junto ao portal oficial da AGT:

* **Chave de API (API Token)**: Código alfanumérico único para autenticar os pedidos HTTPS no barramento de webservices.
* **Client ID & Client Secret**: Chaves de par público/privado de OAuth2 para renovação do token bearer de comunicação segura.
* **Código do Software**: Número de licença do software atribuído provisoriamente durante o processo de candidatura de testes.
* **Endpoints Oficiais**:
  * **Homologação / Sandbox**: `https://api-homologacao.minfin.gov.ao/v1/saft/submeter` (Usado para os testes de aceitação da Fase 7)
  * **Produção**: `https://api.minfin.gov.ao/v1/saft/submeter`

---

## 🔏 3. Autoridades Certificadoras (AC) em Angola

De acordo com o Regulamento da Faturação Eletrónica, as assinaturas digitais RSA-SHA1 das faturas devem ser geradas através de uma chave privada correspondente a um certificado digital de validação de código X.509 v3. Este certificado deve ser emitido por uma autoridade credenciada ou reconhecida em Angola:

1. **INFOSI (Instituto Nacional de Fomento da Sociedade da Informação)**:
   * É o organismo público regulador da infraestrutura de chaves públicas em Angola (ICP-Angola).
   * Emite certificados raiz para validação e fomento de segurança digital de software comercializado no território angolano.

2. **Provedores de Certificação Licenciados**:
   * As entidades privadas autorizadas a comercializar certificados digitais corporativos para sistemas de faturação de acordo com as normas do INFOSI.

### Características do Certificado Exigido:
* **Tipo**: Certificado de Assinatura de Código (Code Signing) ou Certificado de Selo Eletrónico Corporativo.
* **Formato**: PKCS#12 (`.pfx` ou `.p12`), contendo a chave privada correspondente e a cadeia de confiança pública.
* **Algoritmo**: RSA-SHA1 de no mínimo 2048 bits para criptografia simétrica de hash.

---

## ⏳ 4. Prazos e Fluxo do Processo de Certificação

| Fase do Processo | Atividade | Responsável | Prazo Estimado |
| :--- | :--- | :--- | :--- |
| **Ponto de Partida** | Desenvolvimento interno do motor fiscal (Mocks RSA/Webhooks) | Equipa Técnica (Josué) | Concluído ✅ |
| **Passo 1** | Compra do Certificado Digital X.509 junto da AC autorizada | Administrativo (AmaTec) | 3 a 5 dias úteis |
| **Passo 2** | Solicitação do Acesso de Sandbox/Homologação no portal da AGT | Administrativo (AmaTec) | 2 a 4 dias úteis |
| **Passo 3** | Configuração técnica e upload das chaves de sandbox no ERP (5 min) | Equipa Técnica (Josué) | 1 dia |
| **Passo 4** | Testes integrados com faturas reais de teste no gateway da AGT | Equipa Técnica (Josué) | 2 dias |
| **Passo 5** | Submissão de documentação de homologação para auditoria da AGT | Equipa Técnica + AGT | 5 a 10 dias úteis |
| **Sucesso** | Emissão do Número Oficial de Homologação (ex: `294/AGT/2026`) | AGT | Conclusão |

Este cronograma assegura que a AmaTec estará pronta para operar legalmente em menos de 4 semanas após a aquisição física do certificado.
