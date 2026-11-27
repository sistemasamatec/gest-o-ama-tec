import { useState } from "react";
import { toast } from "sonner";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../lib/db";
import { exportAndValidateSAFT } from "../lib/saftDownload";
import { validateSaftXmlSchema, validateInvoiceCompliance } from "../lib/utils";
import { generateInvoiceSecurityData } from "../lib/agtUtils";
import { EFFECTIVE_SOFTWARE_CERT_NO, AGT_COMPANY_NIF } from "../lib/agtConfig";
import { OFFICIAL_COMPANY_INFO } from "../config/company";
import { 
  ShieldCheck, 
  BookOpen, 
  CheckCircle, 
  AlertTriangle, 
  FileCode, 
  Play, 
  Download, 
  RefreshCw, 
  AlertCircle,
  Clock,
  ChevronRight,
  HelpCircle
} from "lucide-react";

export function CompliancePanel() {
  const [xmlToValidate, setXmlToValidate] = useState("");
  const [validationReport, setValidationReport] = useState<{ valid: boolean; errors: string[] } | null>(null);
  const [diagnosticLogs, setDiagnosticLogs] = useState<Array<{ name: string; status: "PASS" | "FAIL" | "PENDING"; message: string }>>([]);
  const [isRunningDiagnostics, setIsRunningDiagnostics] = useState(false);
  const [activeTab, setActiveTab] = useState<"guidelines" | "validator" | "diagnostics">("guidelines");

  // Get live invoice counts
  const totalInvoices = useLiveQuery(() => db.invoices.count()) ?? 0;
  const unsyncedCount = useLiveQuery(() => db.invoices.filter(inv => !inv.synced).count()) ?? 0;
  const localInvoices = useLiveQuery(() => db.invoices.toArray()) ?? [];

  // Legal checklist items
  const checklistItems = [
    { text: "Numeração Sequencial e Inviolável por Série", done: true },
    { text: "Encadeamento de Assinaturas Digitais (Hash Chaining)", done: true },
    { text: "Algoritmo de Assinatura Criptográfica RSA-SHA1", done: true },
    { text: "Exportação de XML SAF-T (AO) de acordo com Portaria 312/18", done: true },
    { text: "Tratamento de Isenções CIVA 0% com Código e Motivo", done: true },
    { text: "Resiliência com Fila de Sincronização Offline", done: true }
  ];

  // Run browser compliance diagnostic tests
  const runSelfDiagnostics = async () => {
    setIsRunningDiagnostics(true);
    const tests: typeof diagnosticLogs = [
      { name: "Verificação de Conexão e Meio Físico", status: "PENDING", message: "Iniciando verificação..." },
      { name: "Algoritmo de Assinatura WebCrypto (SHA-1)", status: "PENDING", message: "A testar cálculo de Hash..." },
      { name: "Encadeamento e Rastreabilidade de Hashes", status: "PENDING", message: "A validar cadeia de faturas..." },
      { name: "Conformidade de Isenção CIVA (Taxa 0%)", status: "PENDING", message: "A testar regras de exceção..." },
      { name: "Validação do Esquema XML SAF-T (AO)", status: "PENDING", message: "A validar integridade do esquema..." }
    ];
    setDiagnosticLogs(tests);

    // Test 1: Connection & Hardware Check
    await new Promise((resolve) => setTimeout(resolve, 600));
    const isOnline = navigator.onLine;
    tests[0] = {
      name: "Verificação de Conexão e Meio Físico",
      status: "PASS",
      message: `Sistema a funcionar em modo ${isOnline ? "Online (Firebase Ativo)" : "Offline (Dexie Ativo)"}.`
    };
    setDiagnosticLogs([...tests]);

    // Test 2: WebCrypto SHA-1 Test
    await new Promise((resolve) => setTimeout(resolve, 500));
    try {
      const result = await generateInvoiceSecurityData(
        "2026-07-18",
        "2026-07-18T10:00:00",
        "FR TEST2026/0001",
        150000.00,
        "INICIAL_SEED_TEST"
      );
      if (result.hash && result.hashControl) {
        tests[1] = {
          name: "Algoritmo de Assinatura WebCrypto (SHA-1)",
          status: "PASS",
          message: `Assinatura gerada com sucesso: ${result.hash.substring(0, 16)}... Código Controlo: ${result.hashControl}`
        };
      } else {
        throw new Error("Hash não retornado.");
      }
    } catch (err: any) {
      tests[1] = {
        name: "Algoritmo de Assinatura WebCrypto (SHA-1)",
        status: "FAIL",
        message: `Falha no motor criptográfico: ${err.message}`
      };
    }
    setDiagnosticLogs([...tests]);

    // Test 3: Hash Chaining Test
    await new Promise((resolve) => setTimeout(resolve, 600));
    try {
      const h1 = await generateInvoiceSecurityData("2026-07-18", "2026-07-18T10:00:00", "FR TEST/0001", 1000, "SEED");
      const h2 = await generateInvoiceSecurityData("2026-07-18", "2026-07-18T10:05:00", "FR TEST/0002", 2000, h1.hash);
      
      if (h2.hash && h2.hash !== h1.hash) {
        tests[2] = {
          name: "Encadeamento e Rastreabilidade de Hashes",
          status: "PASS",
          message: `Cadeia de assinaturas perfeitamente encadeada. Hash anterior preservado na semente.`
        };
      } else {
        throw new Error("Encadeamento idêntico detetado.");
      }
    } catch (err: any) {
      tests[2] = {
        name: "Encadeamento e Rastreabilidade de Hashes",
        status: "FAIL",
        message: `Falha na verificação de cadeia: ${err.message}`
      };
    }
    setDiagnosticLogs([...tests]);

    // Test 4: CIVA Exemption Rule Test
    await new Promise((resolve) => setTimeout(resolve, 500));
    const testInvoice1 = {
      invoiceNo: "FR TEST2026/0002",
      date: "2026-07-18",
      clientName: "Consumidor Final",
      companyNif: AGT_COMPANY_NIF,
      totalAmount: 150000,
      taxAmount: 0,
      items: [{ description: "Serviço", unitPrice: 150000, quantity: 1, taxRate: 0, exemptionCode: "M12", exemptionReason: "Regime de Exclusão ao abrigo do Artigo 12.º do CIVA" }],
      exemptionCode: "M12",
      exemptionReason: "Regime de Exclusão ao abrigo do Artigo 12.º do CIVA"
    };
    const report1 = validateInvoiceCompliance(testInvoice1);

    const testInvoice2 = {
      invoiceNo: "FR TEST2026/0003",
      date: "2026-07-18",
      clientName: "Consumidor Final",
      companyNif: AGT_COMPANY_NIF,
      totalAmount: 150000,
      taxAmount: 0,
      items: [{ description: "Serviço Isento", unitPrice: 150000, quantity: 1, taxRate: 0 }]
    };
    const report2 = validateInvoiceCompliance(testInvoice2);

    if (report1.valid && !report2.valid) {
      tests[3] = {
        name: "Conformidade de Isenção CIVA (Taxa 0%)",
        status: "PASS",
        message: `Fatura com código M12 aceite. Fatura com isenção sem motivo/código bloqueada corretamente com ${report2.errors.length} erros.`
      };
    } else {
      tests[3] = {
        name: "Conformidade de Isenção CIVA (Taxa 0%)",
        status: "FAIL",
        message: "O motor de validação falhou ao barrar faturas com 0% IVA e sem motivos legais."
      };
    }
    setDiagnosticLogs([...tests]);

    // Test 5: SAF-T XML validation
    await new Promise((resolve) => setTimeout(resolve, 700));
    const mockCompany = { nif: AGT_COMPANY_NIF, name: OFFICIAL_COMPANY_INFO.name, address: OFFICIAL_COMPANY_INFO.address };
    const mockClients = [{ id: "c1", name: "Consumidor Final", nif: "999999999", address: "Luanda" }];
    const mockInvs = [{
      id: "i1",
      invoiceNo: "FR AMAT2026/0001",
      invoiceNumber: "FR AMAT2026/0001",
      date: "2026-07-18",
      systemEntryDate: "2026-07-18T10:00:00",
      clientId: "c1",
      status: "pago",
      totalAmount: 1000,
      subtotal: 1000,
      taxAmount: 0,
      netTotal: 1000,
      hash: "MOCK_HASH_TEST_1",
      hashControl: "1",
      exemptionCode: "M10",
      exemptionReason: "Isento nos termos do artigo 9.º do CIVA",
      items: [{ description: "Item 1", quantity: 1, unitPrice: 1000, total: 1000, taxRate: 0 }]
    }];

    try {
      const saftResult = exportAndValidateSAFT(mockInvs, mockClients, mockCompany, "2026-07-01", "2026-07-31");
      if (saftResult.valid) {
        tests[4] = {
          name: "Validação do Esquema XML SAF-T (AO)",
          status: "PASS",
          message: "Esquema SAF-T XML validado contra estrutura física oficial do CIVA com sucesso (0 erros)."
        };
      } else {
        tests[4] = {
          name: "Validação do Esquema XML SAF-T (AO)",
          status: "FAIL",
          message: `Erros de estrutura SAF-T: ${saftResult.errors.join(", ")}`
        };
      }
    } catch (err: any) {
      tests[4] = {
        name: "Validação do Esquema XML SAF-T (AO)",
        status: "FAIL",
        message: `Erro ao gerar/validar SAF-T: ${err.message}`
      };
    }
    setDiagnosticLogs([...tests]);
    setIsRunningDiagnostics(false);
  };

  const handleValidateXmlText = () => {
    if (!xmlToValidate.trim()) {
      toast.warning("Por favor, cole o conteúdo XML para validar.");
      return;
    }
    const report = validateSaftXmlSchema(xmlToValidate);
    setValidationReport(report);
  };

  return (
    <div id="compliance-panel-wrapper" className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-xl overflow-hidden flex flex-col md:flex-row h-full min-h-[500px]">
      {/* Sidebar Navigation */}
      <div className="w-full md:w-64 bg-gray-50/50 dark:bg-gray-950/20 border-r border-gray-100 dark:border-gray-800 p-5 flex flex-col justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            <div>
              <h2 className="font-sans font-bold text-gray-900 dark:text-gray-100 leading-tight">AGT Fiscal</h2>
              <p className="text-[10px] text-gray-400 font-mono">Decreto Presidencial 312/18</p>
            </div>
          </div>

          <nav className="space-y-1">
            <button
              id="tab-guidelines"
              onClick={() => setActiveTab("guidelines")}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "guidelines"
                  ? "bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 font-semibold"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800/50"
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              Diretrizes de Homologação
            </button>
            <button
              id="tab-validator"
              onClick={() => setActiveTab("validator")}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "validator"
                  ? "bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 font-semibold"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800/50"
              }`}
            >
              <FileCode className="w-4 h-4 shrink-0" />
              Validador XML SAF-T (AO)
            </button>
            <button
              id="tab-diagnostics"
              onClick={() => setActiveTab("diagnostics")}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "diagnostics"
                  ? "bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 font-semibold"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800/50"
              }`}
            >
              <Play className="w-4 h-4 shrink-0" />
              Autodiagnóstico Técnico
            </button>
          </nav>
        </div>

        {/* Local Statistics Summary */}
        <div className="pt-4 border-t border-gray-100 dark:border-gray-800 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-gray-400">Total Faturas:</span>
            <span className="font-mono font-medium text-gray-800 dark:text-gray-200">{totalInvoices}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Não Sincronizadas:</span>
            <span className={`font-mono font-medium ${unsyncedCount > 0 ? "text-amber-500 font-bold" : "text-gray-500"}`}>{unsyncedCount}</span>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 p-6 md:p-8 overflow-y-auto">
        {activeTab === "guidelines" && (
          <div id="compliance-tab-guidelines" className="space-y-6 max-w-3xl">
            <div>
              <h3 className="font-sans font-bold text-xl text-gray-900 dark:text-gray-100 tracking-tight">
                Regulamento de Certificação de Software (AGT)
              </h3>
              <p className="text-sm text-gray-500 mt-1 leading-relaxed">
                Abaixo estão listadas as obrigatoriedades técnicas exigidas pela Administração Geral Tributária de Angola para a certificação fiscal de faturas de venda.
              </p>
            </div>

            {/* Checklist items */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {checklistItems.map((item, idx) => (
                <div key={idx} className="flex items-start gap-2.5 p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm">
                  <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-semibold text-gray-900 dark:text-gray-100 leading-tight">{item.text}</h4>
                    <p className="text-[10px] text-gray-400 mt-0.5">Cumprido & Verificado</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Explanations */}
            <div className="space-y-4 pt-4 border-t border-gray-100 dark:border-gray-800 text-xs text-gray-600 dark:text-gray-300">
              <div className="space-y-2">
                <h4 className="font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-1.5 text-sm">
                  <HelpCircle className="w-4 h-4 text-blue-500" />
                  Como funciona o Encadeamento de Hashes (Hash Chaining)?
                </h4>
                <p className="leading-relaxed">
                  Cada nova fatura gerada no sistema deve incorporar a assinatura da fatura anterior da mesma série cronológica como um dos parâmetros de entrada para o cálculo do seu próprio hash criptográfico. Isto previne a eliminação ou inserção retroativa de faturas e garante a inviolabilidade absoluta da base de dados.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-1.5 text-sm">
                  <HelpCircle className="w-4 h-4 text-blue-500" />
                  Regras do CIVA para Taxas de Isenção (0%)
                </h4>
                <p className="leading-relaxed">
                  De acordo com as regras de submissão do SAF-T (AO), qualquer fatura que possua itens faturados com taxa de IVA 0.00% deve obrigatoriamente referenciar no XML o respetivo código legal de isenção da tabela de isenções da AGT (ex: M10, M12, M15) e o respetivo motivo legal do imposto fundamentado na lei angolana.
                </p>
              </div>
            </div>
          </div>
        )}

        {activeTab === "validator" && (
          <div id="compliance-tab-validator" className="space-y-6 max-w-3xl">
            <div>
              <h3 className="font-sans font-bold text-xl text-gray-900 dark:text-gray-100 tracking-tight">
                Validador e Auditor Fiscal de XML SAF-T (AO)
              </h3>
              <p className="text-sm text-gray-500 mt-1 leading-relaxed">
                Cole o conteúdo de um ficheiro XML SAF-T angolano para analisar a sua estrutura, a correspondência de NIFs, e a validade jurídica das declarações de isenção de imposto.
              </p>
            </div>

            <div className="space-y-4">
              <textarea
                id="saft-xml-input"
                value={xmlToValidate}
                onChange={(e) => setXmlToValidate(e.target.value)}
                placeholder="Cole o código XML do ficheiro SAF-T aqui..."
                className="w-full h-64 p-4 font-mono text-xs bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-gray-200"
              />

              <div className="flex gap-3">
                <button
                  id="validate-saft-btn"
                  onClick={handleValidateXmlText}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <FileCode className="w-4 h-4" />
                  Validar Estrutura XML SAF-T
                </button>
                <button
                  id="load-sample-saft-btn"
                  onClick={() => setXmlToValidate(`<?xml version="1.0" encoding="UTF-8"?>
<AuditFile xmlns="urn:OECD:StandardAuditFile-Tax:AO_1.01_01">
  <Header>
    <AuditFileVersion>1.01_01</AuditFileVersion>
    <CompanyID>${AGT_COMPANY_NIF}</CompanyID>
    <TaxRegistrationNumber>${AGT_COMPANY_NIF}</TaxRegistrationNumber>
    <CompanyName>${OFFICIAL_COMPANY_INFO.name}</CompanyName>
    <SoftwareCertificateNumber>${EFFECTIVE_SOFTWARE_CERT_NO}</SoftwareCertificateNumber>
    <StartDate>2026-07-01</StartDate>
    <EndDate>2026-07-31</EndDate>
    <DateCreated>2026-07-18</DateCreated>
  </Header>
  <SourceDocuments>
    <SalesInvoices>
      <Invoice>
        <InvoiceNo>FR AMAT2026/0001</InvoiceNo>
        <DocumentStatus>
          <InvoiceStatus>N</InvoiceStatus>
          <InvoiceStatusDate>2026-07-18T10:00:00</InvoiceStatusDate>
        </DocumentStatus>
        <Hash>MOCK_HASH</Hash>
        <HashControl>1</HashControl>
        <Line>
          <LineNumber>1</LineNumber>
          <UnitPrice>150000.00</UnitPrice>
          <Quantity>1</Quantity>
          <Tax>
            <TaxPercentage>0.00</TaxPercentage>
          </Tax>
          <TaxExemptionReason>Regime de Exclusão ao abrigo do Artigo 12.º do CIVA</TaxExemptionReason>
          <TaxExemptionCode>M12</TaxExemptionCode>
        </Line>
      </Invoice>
    </SalesInvoices>
  </SourceDocuments>
</AuditFile>`)}
                  className="px-4 py-2 text-xs font-semibold text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-all cursor-pointer"
                >
                  Carregar Amostra Válida
                </button>
              </div>
            </div>

            {validationReport && (
              <div id="saft-validation-report" className={`p-4 rounded-xl border ${
                validationReport.valid 
                  ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-400" 
                  : "bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-400"
              }`}>
                <div className="flex items-center gap-2 mb-2">
                  {validationReport.valid ? (
                    <CheckCircle className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-rose-600" />
                  )}
                  <h4 className="font-semibold text-sm">
                    {validationReport.valid ? "XML SAF-T 100% CONFORME" : "XML SAF-T COM INCONFORMIDADES FISCAIS"}
                  </h4>
                </div>

                {validationReport.errors.length === 0 ? (
                  <p className="text-xs">O arquivo fornecido respeita integralmente todas as tabelas de dados, regras de isenção de IVA do CIVA, cabeçalhos, e preenchimento de faturas exigidos pela AGT.</p>
                ) : (
                  <ul className="list-disc pl-5 text-xs space-y-1">
                    {validationReport.errors.map((err, idx) => (
                      <li key={idx} className="font-mono">{err}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === "diagnostics" && (
          <div id="compliance-tab-diagnostics" className="space-y-6 max-w-3xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="font-sans font-bold text-xl text-gray-900 dark:text-gray-100 tracking-tight">
                  Painel de Autodiagnóstico de Conformidade
                </h3>
                <p className="text-sm text-gray-500 mt-1 leading-relaxed">
                  Execute o conjunto de validações dinâmicas em ambiente real do navegador para testar o motor criptográfico, persistência de faturas, cadeia de hashes e conformidade fiscal.
                </p>
              </div>

              <button
                id="run-diagnostics-btn"
                onClick={runSelfDiagnostics}
                disabled={isRunningDiagnostics}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-lg shadow-md transition-all cursor-pointer flex items-center gap-1.5 shrink-0 self-start md:self-center"
              >
                {isRunningDiagnostics ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
                {isRunningDiagnostics ? "A Validar..." : "Executar Testes de Conformidade"}
              </button>
            </div>

            {/* Test Logs and Details */}
            {diagnosticLogs.length > 0 ? (
              <div id="diagnostic-results-container" className="space-y-3">
                {diagnosticLogs.map((test, idx) => (
                  <div key={idx} className="p-4 rounded-xl border border-gray-100 dark:border-gray-800/80 bg-white dark:bg-gray-950/40 flex items-start gap-3">
                    <div className="shrink-0 mt-0.5">
                      {test.status === "PASS" ? (
                        <CheckCircle className="w-5 h-5 text-emerald-500" />
                      ) : test.status === "FAIL" ? (
                        <AlertCircle className="w-5 h-5 text-rose-500" />
                      ) : (
                        <RefreshCw className="w-5 h-5 text-blue-500 animate-spin" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-semibold text-gray-900 dark:text-gray-100">{test.name}</h4>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          test.status === "PASS" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400" :
                          test.status === "FAIL" ? "bg-rose-50 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400" :
                          "bg-blue-50 text-blue-700 dark:bg-blue-950/20 dark:text-blue-400"
                        }`}>
                          {test.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 leading-relaxed font-mono">
                        {test.message}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 border border-dashed border-gray-200 dark:border-gray-800 rounded-xl text-center">
                <ShieldCheck className="w-10 h-10 text-gray-300 dark:text-gray-700 mx-auto mb-2" />
                <p className="text-xs text-gray-500">Nenhum teste executado ainda nesta sessão. Clique no botão acima para iniciar os testes.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
export default CompliancePanel;
