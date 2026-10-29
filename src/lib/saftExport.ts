import { format } from "date-fns";
import { EFFECTIVE_SOFTWARE_CERT_NO, AGT_PRODUCT_ID, AGT_PRODUCT_VERSION } from "./agtConfig";

export function generateSAFT(invoices: any[], customers: any[], companySettings: any, startDate?: string, endDate?: string) {
  // 1. SEPARAÇÃO ESTRITA DE DOCUMENTOS (Exclusão do CI)
  // SalesInvoices: Documentos de Venda e Estornos
  const salesInvoices = invoices.filter(inv => ['FT', 'FR', 'NC', 'ND'].includes(inv.invoiceType));
  // WorkingDocuments: Documentos de Conferência (Pró-Formas e Orçamentos)
  const workingDocuments = invoices.filter(inv => ['PP'].includes(inv.invoiceType)); 
  // Payments: Recibos
  const payments = invoices.filter(inv => ['RC'].includes(inv.invoiceType));

  // 2. TOTAIS DE CONTROLO
  // [REQUER VALIDAÇÃO FISCAL/CONTABILÍSTICA]: Confirmação AGT se estado 'A' entra nos totais do nó pai
  const validSalesInvoices = salesInvoices.filter(inv => inv.status !== 'anulado');
  
  const totalCredit = validSalesInvoices
    .filter(inv => inv.invoiceType !== 'NC')
    .reduce((sum, inv) => sum + (Number(inv.netTotal) || 0), 0);
    
  const totalDebit = validSalesInvoices
    .filter(inv => inv.invoiceType === 'NC') // Notas de Crédito são contabilizadas a Débito na raiz
    .reduce((sum, inv) => sum + (Number(inv.netTotal) || 0), 0);

  const validWorkingDocs = workingDocuments.filter(inv => inv.status !== 'anulado');
  const totalWorkingCredit = validWorkingDocs.reduce((sum, inv) => sum + (Number(inv.netTotal) || 0), 0);

  const validPayments = payments.filter(inv => inv.status !== 'anulado');
  const totalPaymentsCredit = validPayments.reduce((sum, inv) => sum + (Number(inv.totalAmount || inv.netTotal) || 0), 0);

  const now = new Date();
  const taxRegistrationNumber = companySettings?.nif || '999999999';
  const companyName = companySettings?.companyName || 'Empresa Sem Nome';

  // 3. MASTERFILES - CUSTOMERS
  const customerMap = new Map(customers.map(c => [c.id, c]));
  const allExportedInvoices = [...salesInvoices, ...workingDocuments, ...payments];
  
  allExportedInvoices.forEach(inv => {
    if (!inv.clientId || !customerMap.has(inv.clientId)) {
      const fallbackId = inv.clientId || 'CF';
      customerMap.set(fallbackId, {
        id: fallbackId,
        name: inv.clientName || 'Consumidor Final',
        nif: inv.clientNif || '999999999',
        address: 'Desconhecido',
        city: 'Desconhecido',
        country: 'AO'
      });
    }
  });

  const customersXML = Array.from(customerMap.values()).map(c => `
    <Customer>
      <CustomerID>${c.id}</CustomerID>
      <AccountID>Desconhecido</AccountID>
      <CustomerTaxID>${c.nif || '999999999'}</CustomerTaxID>
      <CompanyName>${c.name || 'Consumidor Final'}</CompanyName>
      <BillingAddress>
        <AddressDetail>${c.address || 'Desconhecido'}</AddressDetail>
        <City>${c.city || 'Desconhecido'}</City>
        <Country>${c.country || 'AO'}</Country>
      </BillingAddress>
      <SelfBillingIndicator>0</SelfBillingIndicator>
    </Customer>`).join('');

  // 4. MASTERFILES - PRODUCTS
  const productsMap = new Map();
  allExportedInvoices.forEach(inv => {
    (inv.items || []).forEach((item: any) => {
      if (!productsMap.has(item.id)) {
        productsMap.set(item.id, {
          id: item.id,
          type: 'S', // Default Serviços (S), P para Produtos (requer tipologia real na BD)
          group: 'N/A',
          desc: item.name || 'Artigo sem nome'
        });
      }
    });
  });
  
  // Assegurar que há pelo menos um produto genérico se os recibos não tiverem items
  if (productsMap.size === 0) {
    productsMap.set('GENERIC', { id: 'GENERIC', type: 'S', group: 'N/A', desc: 'Artigo Genérico' });
  }

  const productsXML = Array.from(productsMap.values()).map(p => `
    <Product>
      <ProductType>${p.type}</ProductType>
      <ProductCode>${p.id}</ProductCode>
      <ProductGroup>${p.group}</ProductGroup>
      <ProductDescription>${p.desc}</ProductDescription>
      <ProductNumberCode>${p.id}</ProductNumberCode>
    </Product>`).join('');

  // 5. TAXTABLE
  const taxTableXML = `
    <TaxTable>
      <TaxTableEntry>
        <TaxType>IVA</TaxType>
        <TaxCountryRegion>AO</TaxCountryRegion>
        <TaxCode>NOR</TaxCode>
        <Description>Taxa Normal</Description>
        <TaxPercentage>14.00</TaxPercentage>
      </TaxTableEntry>
      <TaxTableEntry>
        <TaxType>IVA</TaxType>
        <TaxCountryRegion>AO</TaxCountryRegion>
        <TaxCode>ISE</TaxCode>
        <Description>Isento</Description>
        <TaxPercentage>0.00</TaxPercentage>
      </TaxTableEntry>
    </TaxTable>`;

  // FUNÇÃO AUXILIAR: Linhas do Documento
  const generateLines = (items: any[], invoiceType: string) => {
    if (!items || items.length === 0) return '';
    return items.map((item, index) => {
      const isCreditNote = invoiceType === 'NC';
      const isExempt = Number(item.taxRate) === 0;
      const lineTotal = (Number(item.quantity || 1) * Number(item.price || 0)).toFixed(2);
      
      return `
      <Line>
        <LineNumber>${index + 1}</LineNumber>
        <ProductCode>${item.id || 'GENERIC'}</ProductCode>
        <ProductDescription>${item.name || 'Artigo'}</ProductDescription>
        <Quantity>${item.quantity || 1}</Quantity>
        <UnitOfMeasure>Unidade</UnitOfMeasure>
        <UnitPrice>${Number(item.price || 0).toFixed(2)}</UnitPrice>
        <TaxPointDate>${format(now, 'yyyy-MM-dd')}</TaxPointDate>
        <Description>${item.name || 'Artigo'}</Description>
        ${isCreditNote 
          ? `<DebitAmount>${lineTotal}</DebitAmount>` 
          : `<CreditAmount>${lineTotal}</CreditAmount>`}
        <Tax>
          <TaxType>IVA</TaxType>
          <TaxCountryRegion>AO</TaxCountryRegion>
          <TaxCode>${isExempt ? 'ISE' : 'NOR'}</TaxCode>
          <TaxPercentage>${item.taxRate || 0}</TaxPercentage>
        </Tax>
        ${isExempt ? `
        <TaxExemptionReason>${item.exemptionReason || 'Isento nos termos da lei'}</TaxExemptionReason>
        <TaxExemptionCode>${item.exemptionCode || 'M00'}</TaxExemptionCode>` : ''}
        <SettlementAmount>0.00</SettlementAmount>
      </Line>`;
    }).join('');
  };

  // FUNÇÃO AUXILIAR: Estrutura Genérica do Documento (WorkDocument vs Invoice)
  const generateDocumentXML = (inv: any, tag: string) => {
    const invStatus = inv.status === 'anulado' ? 'A' : 'N';
    const docDateObj = inv.date ? new Date(inv.date.includes('T') ? inv.date : `${inv.date}T12:00:00Z`) : now;
    const docDate = format(docDateObj, 'yyyy-MM-dd');
    const docTime = format(docDateObj, "yyyy-MM-dd'T'HH:mm:ss");
    const period = docDateObj.getMonth() + 1;
    const docNumber = inv.invoiceNumber || inv.invoiceNo || `${inv.invoiceType} ${inv.id}`;
    
    return `
    <${tag}>
      <DocumentNumber>${docNumber}</DocumentNumber>
      <DocumentStatus>
        <${tag}Status>${invStatus}</${tag}Status>
        <${tag}StatusDate>${docTime}</${tag}StatusDate>
        <SourceID>${inv.createdByUid || 'admin'}</SourceID>
        <SourceBilling>P</SourceBilling>
      </DocumentStatus>
      <Hash>${inv.hash || '0'}</Hash>
      <HashControl>1</HashControl>
      <Period>${period}</Period>
      <${tag}Date>${docDate}</${tag}Date>
      <${tag}Type>${inv.invoiceType}</${tag}Type>
      <SpecialRecord>
        <SpecialRecordIndicator>0</SpecialRecordIndicator>
      </SpecialRecord>
      <SourceID>${inv.createdByUid || 'admin'}</SourceID>
      <SystemEntryDate>${docTime}</SystemEntryDate>
      <CustomerID>${inv.clientId || 'CF'}</CustomerID>
      ${generateLines(inv.items || [], inv.invoiceType)}
      <DocumentTotals>
        <TaxPayable>${Number(inv.taxAmount || 0).toFixed(2)}</TaxPayable>
        <NetTotal>${Number(inv.netTotal || 0).toFixed(2)}</NetTotal>
        <GrossTotal>${Number(inv.totalAmount || inv.netTotal || 0).toFixed(2)}</GrossTotal>
      </DocumentTotals>
    </${tag}>`;
  };

  const generatePaymentXML = (inv: any) => {
    const invStatus = inv.status === 'anulado' ? 'A' : 'N';
    const docDateObj = inv.date ? new Date(inv.date.includes('T') ? inv.date : `${inv.date}T12:00:00Z`) : now;
    const docDate = format(docDateObj, 'yyyy-MM-dd');
    const docTime = format(docDateObj, "yyyy-MM-dd'T'HH:mm:ss");
    const period = docDateObj.getMonth() + 1;
    const docNumber = inv.invoiceNumber || inv.invoiceNo || `RC ${inv.id}`;
    const grossTotal = Number(inv.totalAmount || inv.netTotal || 0).toFixed(2);
    
    return `
    <Payment>
      <PaymentRefNo>${docNumber}</PaymentRefNo>
      <Period>${period}</Period>
      <TransactionDate>${docDate}</TransactionDate>
      <PaymentType>RC</PaymentType>
      <Description>Recibo</Description>
      <SystemID>${inv.id}</SystemID>
      <DocumentStatus>
        <PaymentStatus>${invStatus}</PaymentStatus>
        <PaymentStatusDate>${docTime}</PaymentStatusDate>
        <SourceID>${inv.createdByUid || 'admin'}</SourceID>
        <SourcePayment>P</SourcePayment>
      </DocumentStatus>
      <PaymentMethod>
        <PaymentMechanism>${inv.paymentMethod === 'Transferência bancária' ? 'TB' : 'NU'}</PaymentMechanism>
        <PaymentAmount>${grossTotal}</PaymentAmount>
        <PaymentDate>${docDate}</PaymentDate>
      </PaymentMethod>
      <SourceID>${inv.createdByUid || 'admin'}</SourceID>
      <SystemEntryDate>${docTime}</SystemEntryDate>
      <CustomerID>${inv.clientId || 'CF'}</CustomerID>
      <Line>
        <LineNumber>1</LineNumber>
        <SourceDocumentID>
          <OriginatingON>${inv.proformaOriginNumber || inv.convertedInvoiceNumber || 'Desconhecido'}</OriginatingON>
          <InvoiceDate>${docDate}</InvoiceDate>
          <Description>Pagamento / Adiantamento</Description>
        </SourceDocumentID>
        <CreditAmount>${grossTotal}</CreditAmount>
      </Line>
      <DocumentTotals>
        <TaxPayable>${Number(inv.taxAmount || 0).toFixed(2)}</TaxPayable>
        <NetTotal>${Number(inv.netTotal || 0).toFixed(2)}</NetTotal>
        <GrossTotal>${grossTotal}</GrossTotal>
      </DocumentTotals>
    </Payment>`;
  };

  const salesInvoicesXML = salesInvoices.map(inv => generateDocumentXML(inv, 'Invoice')).join('');
  const workingDocumentsXML = workingDocuments.map(inv => generateDocumentXML(inv, 'WorkDocument')).join('');
  const paymentsXML = payments.map(inv => generatePaymentXML(inv)).join('');

  // 6. BUILD FINAL DO FICHEIRO XSD AO_1.01_01
  const xml = `<?xml version="1.0" encoding="Windows-1252"?>
<AuditFile xmlns="urn:OECD:StandardAuditFile-Tax:AO_1.01_01">
  <Header>
    <AuditFileVersion>1.01_01</AuditFileVersion>
    <CompanyID>${taxRegistrationNumber}</CompanyID>
    <TaxRegistrationNumber>${taxRegistrationNumber}</TaxRegistrationNumber>
    <TaxAccountingBasis>F</TaxAccountingBasis>
    <CompanyName>${companyName}</CompanyName>
    <CompanyAddress>
      <AddressDetail>${companySettings?.address || 'Angola'}</AddressDetail>
      <City>${companySettings?.city || 'Desconhecida'}</City>
      <Country>AO</Country>
    </CompanyAddress>
    <FiscalYear>${now.getFullYear()}</FiscalYear>
    <StartDate>${now.getFullYear()}-01-01</StartDate>
    <EndDate>${now.getFullYear()}-12-31</EndDate>
    <CurrencyCode>AOA</CurrencyCode>
    <DateCreated>${format(now, 'yyyy-MM-dd')}</DateCreated>
    <TaxEntity>Global</TaxEntity>
    <ProductCompanyTaxID>${taxRegistrationNumber}</ProductCompanyTaxID>
    <SoftwareCertificateNumber>${EFFECTIVE_SOFTWARE_CERT_NO}</SoftwareCertificateNumber>
    <ProductID>${AGT_PRODUCT_ID || "AMATEC_GESTAO_TEC_AO"}</ProductID>
    <ProductVersion>${AGT_PRODUCT_VERSION || "1.0.0"}</ProductVersion>
  </Header>
  <MasterFiles>
    ${customersXML}
    ${productsXML}
    ${taxTableXML}
  </MasterFiles>
  <SourceDocuments>
    <SalesInvoices>
      <NumberOfEntries>${salesInvoices.length}</NumberOfEntries>
      <TotalDebit>${totalDebit.toFixed(2)}</TotalDebit>
      <TotalCredit>${totalCredit.toFixed(2)}</TotalCredit>
      ${salesInvoicesXML}
    </SalesInvoices>
    ${workingDocuments.length > 0 ? `
    <WorkingDocuments>
      <NumberOfEntries>${workingDocuments.length}</NumberOfEntries>
      <TotalDebit>0.00</TotalDebit>
      <TotalCredit>${totalWorkingCredit.toFixed(2)}</TotalCredit>
      ${workingDocumentsXML}
    </WorkingDocuments>` : ''}
    ${payments.length > 0 ? `
    <Payments>
      <NumberOfEntries>${payments.length}</NumberOfEntries>
      <TotalDebit>0.00</TotalDebit>
      <TotalCredit>${totalPaymentsCredit.toFixed(2)}</TotalCredit>
      ${paymentsXML}
    </Payments>` : ''}
  </SourceDocuments>
</AuditFile>`;

  return xml.trim();
}

export function downloadSAFT(xmlContent: string, year: number, month: number) {
  const blob = new Blob([xmlContent], { type: 'application/xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `SAFT_AO_${year}_${month.toString().padStart(2, '0')}.xml`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
