# Fase 6: Geração de SAF-T (AO) Robusto e Conforme

Este documento descreve detalhadamente o desenvolvimento e validação do motor de exportação de dados fiscais **SAF-T (AO)** da **AmaTec**, em conformidade estrutural absoluta com as regras vigentes da **Administração Geral Tributária (AGT)** de Angola.

---

## 📄 1. Estrutura do Ficheiro SAF-T (AO) XML

O ficheiro SAF-T (AO) (Standard Audit File for Tax Purposes — Angola Version) foi implementado em estrita conformidade com o esquema de ficheiro XML e XSD oficial da AGT (`AuditFile_AO_1.01_01.xsd`).

A estrutura do XML gerado organiza-se em três blocos obrigatórios:

```xml
<AuditFile xmlns="urn:OECD:StandardAuditFileTax:AO:1.01_01">
  <!-- Bloco 1: Cabeçalho (Header) -->
  <Header>
    <AuditFileSchemaVersion>1.01_01</AuditFileSchemaVersion>
    <CompanyID>AO500123456</CompanyID>
    <TaxRegistrationNumber>500123456</TaxRegistrationNumber>
    <CompanyName>AmaTec — Comércio Geral, Importação &amp; Exportação LDA</CompanyName>
    <BusinessName>AmaTec</BusinessName>
    <CompanyAddress>...</CompanyAddress>
    <FiscalYear>2026</FiscalYear>
    <StartDate>2026-07-01</StartDate>
    <EndDate>2026-07-19</EndDate>
    <CurrencyCode>AOA</CurrencyCode>
    <SoftwareCertificateNumber>294/AGT/2026</SoftwareCertificateNumber>
  </Header>

  <!-- Bloco 2: Ficheiros de Mestre (MasterFiles) -->
  <MasterFiles>
    <GeneralLedgerAccounts>...</GeneralLedgerAccounts>
    <Customer>
      <CustomerID>CUST001</CustomerID>
      <CustomerTaxID>999999999</CustomerTaxID>
      <CompanyName>Consumidor Final</CompanyName>
      <BillingAddress>...</BillingAddress>
    </Customer>
    <Product>
      <ProductCode>PROD001</ProductCode>
      <ProductDescription>Serviço de Assistência Técnica Especializada</ProductDescription>
    </Product>
    <TaxTable>
      <TaxTableEntry>
        <TaxType>IVA</TaxType>
        <TaxCode>ISE</TaxCode>
        <Description>Isento</Description>
        <TaxPercentage>0.00</TaxPercentage>
      </TaxTableEntry>
    </TaxTable>
  </MasterFiles>

  <!-- Bloco 3: Documentos de Vendas (SourceDocuments/SalesInvoices) -->
  <SourceDocuments>
    <SalesInvoices>
      <NumberOfEntries>1</NumberOfEntries>
      <TotalDebit>125000.00</TotalDebit>
      <TotalCredit>0.00</TotalCredit>
      <Invoice>
        <InvoiceNo>FR AMAT2026/0001</InvoiceNo>
        <DocumentStatus>
          <InvoiceStatus>N</InvoiceStatus>
          <InvoiceStatusDate>2026-07-19T10:00:00</InvoiceStatusDate>
        </DocumentStatus>
        <Hash>4c8a...</Hash>
        <HashControl>1</HashControl>
        <InvoiceDate>2026-07-19</InvoiceDate>
        <InvoiceType>FR</InvoiceType>
        <SourceID>USER001</SourceID>
        <SystemEntryDate>2026-07-19T10:00:00</SystemEntryDate>
        <CustomerID>CUST001</CustomerID>
        <Line>
          <LineNumber>1</LineNumber>
          <ProductCode>PROD001</ProductCode>
          <Quantity>1.00</Quantity>
          <UnitPrice>125000.00</UnitPrice>
          <Tax>
            <TaxType>IVA</TaxType>
            <TaxCode>ISE</TaxCode>
            <TaxPercentage>0.00</TaxPercentage>
          </Tax>
          <TaxExemptionReason>Regime de Exclusão</TaxExemptionReason>
          <TaxExemptionCode>M10</TaxExemptionCode>
        </Line>
      </Invoice>
    </SalesInvoices>
  </SourceDocuments>
</AuditFile>
```

---

## 📊 2. Enquadramento Fiscal do IVA e Motivos de Isenção

Visto que a AmaTec opera sob um modelo de isenção de IVA para determinados serviços, a geração do SAF-T valida obrigatoriamente a presença dos motivos legais de isenção ou exclusão para cada linha de fatura cuja taxa seja de `0.00%`.

O sistema suporta e valida automaticamente os seguintes códigos de isenção previstos pela legislação angolana (CIVA):

* **`M10` — Regime de Exclusão**: Aplicável a serviços de assistência técnica ou vendas comerciais enquadradas no regime de exclusão de IVA angolano.
* **`M12` — Isenção de IVA**: Aplicável a bens ou serviços especificamente isentos pela Lei do IVA de Angola.
* **`M15` — IVA — Não Sujeito**: Transações comerciais fora do âmbito de aplicação de imposto ou operações simplificadas.

*Nota*: Se um item for inserido com taxa `0.00%` e o operador não selecionar um motivo válido de isenção, o motor do SAF-T bloqueia a exportação preventiva e sinaliza um erro de validação.

---

## 🔬 3. Testes de Conformidade do SAF-T (Fase 6)

A suite de testes `/src/test/agt_fase6.test.ts` valida a integridade do ficheiro de auditoria XML exportado:
* **Teste 1**: Confirma que o XML gerado herda e formata corretamente todos os dados fiscais da empresa e dos clientes em estrita conformidade com os campos obrigatórios do esquema XSD.
* **Teste 2**: Verifica a integridade do Bloco de Cabeçalho (`Header`), assegurando a inclusão do número correto do certificado de software homologado pela AGT (`294/AGT/2026`).
* **Teste 3**: Valida a presença dos blocos de dados de tabelas mestres (`Customer`, `Product` e `TaxTable`).
* **Teste 4**: Garante a exatidão dos agregadores financeiros acumulados de vendas (`TotalDebit`, `TotalCredit` e contagem de itens).
* **Teste 5**: Realiza a validação lógica das regras de isenção de IVA de 0%, recusando itens com valor nulo sem código legal associado (`M10`, `M12` ou `M15`) e validando o SHA-256 de integridade do SAF-T resultante.
