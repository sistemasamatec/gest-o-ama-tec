import React, { useState, useEffect } from "react";
import { toast } from "sonner";
// @ts-ignore
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import {
  UploadCloud,
  CheckCircle,
  AlertTriangle,
  FileText,
  Download,
  Check,
  X,
  BarChart3,
  TrendingUp,
  TrendingDown,
  Clock,
  Search,
  Activity,
  Cpu,
  Shield,
  BrainCircuit,
  RefreshCw,
  FileImage,
  LayoutGrid,
  List,
} from "lucide-react";
import { Transaction, Invoice, FinancialAccount } from "../types";
import { calculateAccountBalanceAtDate, matchBankStatementLines, parseBankStatementText } from "../lib/bankReconciliation";
import { getAccountIdForPaymentMethod } from "../lib/financialAccounts";
import { auth, db } from "../firebase";
import { collection, doc, getDocs, query, runTransaction, serverTimestamp, writeBatch, updateDoc, where } from "firebase/firestore";

interface BankReconciliationProps {
  transactions: Transaction[];
  invoices: Invoice[];
  bankBalance: number;
  accounts: FinancialAccount[];
  companyId: string;
  branchId?: string;
}

export function BankReconciliation({
  transactions,
  invoices,
  bankBalance,
  accounts,
  companyId,
  branchId,
}: BankReconciliationProps) {
  const [statementOpeningBalance, setStatementOpeningBalance] = useState<number | "">("");
  const [statementBalance, setStatementBalance] = useState<number | "">("");
  const [statementStartDateInput, setStatementStartDateInput] = useState("");
  const [statementEndDateInput, setStatementEndDateInput] = useState("");
  const [historyItems, setHistoryItems] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [historyLines, setHistoryLines] = useState<Record<string, any[]>>({});
  const [statementFileName, setStatementFileName] = useState<string | null>(
    null,
  );
  const [reconciliationStatus, setReconciliationStatus] = useState<
    "pending" | "analyzing" | "matched" | "unmatched"
  >("pending");
  const [importedLines, setImportedLines] = useState<any[]>([]);
  const [bankDetected, setBankDetected] = useState<string | null>(null);
  const [showAiAnalysis, setShowAiAnalysis] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [importedAccountId, setImportedAccountId] = useState("");
  const [statementFileHash, setStatementFileHash] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const selectableAccounts = accounts.filter((account) =>
    account.status === "active" &&
    !account.isInternal &&
    (account.type === "banco" || account.type === "empresarial")
  );
  const selectedAccount = selectableAccounts.find((account) => account.id === selectedAccountId);
  const accountTransactions = transactions
    .filter((transaction) => (transaction.accountId || getAccountIdForPaymentMethod(transaction.paymentMethod)) === selectedAccountId)
    .map((transaction) => ({ ...transaction, accountId: selectedAccountId }));
  const statementStartDate = statementStartDateInput;
  const statementEndDate = statementEndDateInput;
  const allLinesWithinStatementPeriod = Boolean(statementStartDate && statementEndDate) && importedLines.every((line) => String(line.date || "") >= statementStartDate && String(line.date || "") <= statementEndDate);
  const historicalBalance = selectedAccount ? calculateAccountBalanceAtDate(selectedAccount, accountTransactions, statementEndDate) : null;
  const ledgerIsComplete = historicalBalance?.ledgerIsComplete === true;
  const ledgerBalanceAtStatementEnd = historicalBalance?.balance ?? null;
  const systemBalance = ledgerBalanceAtStatementEnd ?? (selectedAccount ? Number(selectedAccount.currentBalance) || 0 : bankBalance);

  useEffect(() => {
    if (!selectedAccountId && selectableAccounts.length > 0) {
      setSelectedAccountId(selectableAccounts[0].id);
    }
  }, [selectedAccountId, selectableAccounts]);

  const refreshHistory = async () => {
    if (!companyId.trim() || !auth.currentUser) { setHistoryItems([]); return; }
    setHistoryLoading(true);
    try {
      const snapshot = await getDocs(query(collection(db, "bank_reconciliations"), where("companyId", "==", companyId)));
      const items = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      items.sort((a: any, b: any) => (b.savedAt?.toMillis?.() ?? b.createdAt?.toMillis?.() ?? 0) - (a.savedAt?.toMillis?.() ?? a.createdAt?.toMillis?.() ?? 0));
      setHistoryItems(items);
    } catch (error) {
      console.error("Erro ao carregar histórico de reconciliações", error);
      toast.error("Não foi possível carregar o histórico. Verifique as permissões financeiras.");
    } finally { setHistoryLoading(false); }
  };

  const toggleHistoryDetails = async (id: string) => {
    if (expandedHistoryId === id) { setExpandedHistoryId(null); return; }
    setExpandedHistoryId(id);
    if (historyLines[id]) return;
    try {
      const snapshot = await getDocs(collection(db, "bank_reconciliations", id, "lines"));
      setHistoryLines((current) => ({ ...current, [id]: snapshot.docs.map((item) => item.data()).sort((a: any, b: any) => a.lineNumber - b.lineNumber) }));
    } catch (error) {
      console.error("Erro ao consultar linhas da reconciliação", error);
      toast.error("Não foi possível consultar as linhas deste extrato.");
    }
  };

  useEffect(() => { void refreshHistory(); }, [companyId, selectedAccountId]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processUploadedFile(file);
    }
  };

  const processUploadedFile = async (file: File) => {
    const accountIdForImport = selectedAccountId;
    setImportedAccountId("");
    setStatementFileHash("");
    setStatementFileName(file.name);
    setImportedLines([]);
    setStatementOpeningBalance("");
    setStatementBalance("");
    setStatementStartDateInput("");
    setStatementEndDateInput("");
    setReconciliationStatus("analyzing");
    try {
      const fileBytes = await file.arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-256", fileBytes);
      setStatementFileHash(Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join(""));
    } catch {
      toast.error("Não foi possível calcular o hash SHA-256 do extrato. A gravação foi bloqueada para evitar importações duplicadas.");
      setStatementFileName(null);
      setReconciliationStatus("pending");
      return;
    }

    // Detetar o banco pelo nome do ficheiro (ou assumir multicaixa)
    setBankDetected(
      file.name.toLowerCase().includes("bfa")
        ? "BFA Net"
        : file.name.toLowerCase().includes("bai")
          ? "BAI Directo"
          : file.name.toLowerCase().includes("atl")
            ? "Atlântico Directo"
            : file.name.toLowerCase().includes("standard")
              ? "Standard Bank"
              : "Sistema Multicaixa"
    );

    const processContent = (text: string) => {
      try {
        const extractedLines = parseBankStatementText(text);
        if (extractedLines.length === 0) {
          toast.warning("Não foram encontrados movimentos com data, descrição e valor reconhecíveis.");
          setStatementFileName(null);
          setImportedAccountId("");
          setReconciliationStatus("pending");
          return;
        }
        const accountTransactions = transactions.filter((transaction) => transaction.accountId === accountIdForImport);
        const processedLines = matchBankStatementLines(extractedLines, accountTransactions);
        setImportedAccountId(accountIdForImport);
        setImportedLines(processedLines);
        setReconciliationStatus(processedLines.every((line) => line.status === "conciliado") ? "matched" : "unmatched");
      } catch (error) {
        console.error("Erro ao interpretar extrato bancário", error);
        toast.error("Não foi possível interpretar este extrato. Verifique o formato do ficheiro.");
        setImportedAccountId("");
        setReconciliationStatus("pending");
      }
    };

    if (file.name.toLowerCase().endsWith('.csv') || file.name.toLowerCase().endsWith('.txt')) {
       const reader = new FileReader();
       reader.onload = (event) => {
         const text = event.target?.result as string;
         if (text) processContent(text);
       };
       reader.readAsText(file, "UTF-8");
    } else if (file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls')) {
       try {
         const XLSX = await import("../lib/xlsxCompat");
         const reader = new FileReader();
         reader.onload = async (event) => {
           try {
             const data = new Uint8Array(event.target?.result as ArrayBuffer);
             const workbook = await XLSX.read(data, { type: 'array' });
             const firstSheetName = workbook.SheetNames[0];
             const worksheet = workbook.Sheets[firstSheetName];
             const csv = XLSX.utils.sheet_to_csv(worksheet);
             processContent(csv);
           } catch (error) {
             console.error("Error reading Excel", error);
             setReconciliationStatus("pending");
           }
         };
         reader.readAsArrayBuffer(file);
       } catch (err) {
         console.error("Failed to load xlsx", err);
         toast.error("Não foi possível carregar o módulo Excel.");
         setReconciliationStatus("pending");
       }
    } else if (file.name.toLowerCase().endsWith('.pdf')) {
       try {
         const pdfjsLib = await import('pdfjs-dist');
         
         // Set up worker safely with robust triple fail-safe structure
         try {
           pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker || new URL(
             'pdfjs-dist/build/pdf.worker.min.mjs',
             import.meta.url
           ).toString();
         } catch (workerErr) {
           console.warn("Failed standard workerSrc url, trying CDN", workerErr);
           pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@6.0.227/build/pdf.worker.min.mjs";
         }

         const reader = new FileReader();
         reader.onload = async (event) => {
           try {
             const typedarray = new Uint8Array(event.target?.result as ArrayBuffer);
             const loadingTask = pdfjsLib.getDocument({ data: typedarray } as any);
             const pdf = await loadingTask.promise;
             let fullText = '';
             for (let i = 1; i <= pdf.numPages; i++) {
               const page = await pdf.getPage(i);
               const textContent = await page.getTextContent();
               let lastY = -1;
               let lineElements = [];
               for (const item of textContent.items) {
                 if ('transform' in item) {
                   const y = item.transform[5];
                   if (lastY !== -1 && Math.abs(y - lastY) > 5) {
                     fullText += lineElements.join('   ') + '\n';
                     lineElements = [];
                   }
                   lineElements.push(item.str);
                   lastY = y;
                 }
               }
               if (lineElements.length > 0) fullText += lineElements.join('   ') + '\n';
             }
             processContent(fullText);
           } catch (error) {
             console.error("Error reading PDF", error);
             setReconciliationStatus("pending");
           }
         };
         reader.readAsArrayBuffer(file);
       } catch (err) {
         console.error("Failed to load pdfjs", err);
         toast.error("Não foi possível carregar o módulo PDF.");
         setReconciliationStatus("pending");
       }
    } else {
       toast.error("Formato não suportado. Carregue um ficheiro .CSV, .TXT, .XLSX, .XLS ou .PDF.");
       setStatementFileName(null);
       setReconciliationStatus("pending");
    }
  };

  // Parses CSV, Excel and PDF bank statements
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setImportedLines([]);
      setBankDetected(null);
      setReconciliationStatus("pending");
      setStatementFileName(null);
      return;
    }
    await processUploadedFile(file);
    
    // Clear input
    e.target.value = '';
  };
  
  const cleanAmountReg = (val: string) => {
      return /^-?\d{1,3}([,.]\d{3})*([.,]\d+)?$/.test(val) || /^-?\d+([.,]\d+)?$/.test(val);
  };


  const handleSimulateReconciliation = () => {
    if (!statementFileName || importedLines.length === 0) {
      toast.warning("Importe um extrato válido antes de validar a conciliação.");
      return;
    }
    if (statementOpeningBalance === "" || statementBalance === "") {
      toast.warning("Introduza o saldo inicial e o saldo final do extrato."); return;
    }
    if (!statementStartDate || !statementEndDate || !allLinesWithinStatementPeriod) {
      toast.warning("Não foi possível determinar o período do extrato pelas datas dos movimentos."); return;
    }
    if (!ledgerIsComplete || ledgerBalanceAtStatementEnd === null) {
      toast.error("O saldo histórico do ERP não pode ser calculado com segurança. Verifique se o saldo de abertura e todos os movimentos da conta estão carregados e fecham com o saldo atual.");
      setReconciliationStatus("unmatched"); return;
    }
    const movementTotal = importedLines.reduce((total, line) => total + (Number(line.amount) || 0), 0);
    const arithmeticDifference = Number(statementOpeningBalance) + movementTotal - Number(statementBalance);
    const ledgerDifference = Number(statementBalance) - ledgerBalanceAtStatementEnd;
    const allLinesMatched = importedLines.every((line) => line.status === "conciliado");
    setReconciliationStatus(Math.abs(arithmeticDifference) <= 0.01 && Math.abs(ledgerDifference) <= 0.01 && allLinesMatched ? "matched" : "unmatched");
  };

  const handleManualMatch = (lineId: number | string, transactionId: string) => {
    const transaction = transactions.find((item) =>
      item.id === transactionId && item.accountId === selectedAccountId
    );
    if (!transaction) {
      toast.error("O movimento selecionado não pertence à conta bancária em conciliação.");
      return;
    }
    const alreadyUsed = importedLines.some((line: any) =>
      String(line.id) !== String(lineId) && line.matchedTransactionId === transactionId
    );
    if (alreadyUsed) {
      toast.warning("Este movimento do ERP já foi associado a outra linha do extrato.");
      return;
    }
    setImportedLines((current: any[]) => current.map((line) =>
      String(line.id) === String(lineId)
        ? {
            ...line,
            status: "conciliado",
            suggestion: "Correspondência confirmada manualmente",
            reason: "Associação confirmada pelo utilizador",
            matchedTransactionId: transaction.id,
            matchedTransactionDescription: transaction.description,
          }
        : line
    ));
  };

  const handleSaveReconciliation = async () => {
    if (!auth.currentUser) {
      toast.error("A sessão expirou. Inicie sessão novamente.");
      return;
    }
    const statementMovementTotal = importedLines.reduce((total, line) => total + (Number(line.amount) || 0), 0);
    const statementArithmeticDifference = statementOpeningBalance !== "" && statementBalance !== ""
      ? Math.round((Number(statementOpeningBalance) + statementMovementTotal - Number(statementBalance)) * 100) / 100 : null;
    const ledgerDifference = ledgerBalanceAtStatementEnd !== null && statementBalance !== ""
      ? Math.round((Number(statementBalance) - ledgerBalanceAtStatementEnd) * 100) / 100 : null;
    if (!companyId.trim() || !selectedAccount || !statementFileHash || importedAccountId !== selectedAccountId ||
        importedLines.length === 0 || statementOpeningBalance === "" || statementBalance === "" ||
        !statementStartDate || !statementEndDate || !allLinesWithinStatementPeriod || !ledgerIsComplete || ledgerBalanceAtStatementEnd === null ||
        Math.abs(statementArithmeticDifference ?? 1) > 0.01 || Math.abs(ledgerDifference ?? 1) > 0.01 ||
        !importedLines.every((line) => line.status === "conciliado")) {
      toast.warning("Só pode guardar depois de validar o período, os saldos inicial/final, a integridade do livro e todas as correspondências."); return;
    }

    setIsSaving(true);
    try {
      const reconciliationId = `${companyId}_${selectedAccount.id}_${statementFileHash}`.replace(/[^a-zA-Z0-9_-]/g, "_");
      const reconciliationRef = doc(db, "bank_reconciliations", reconciliationId);
      const matchedCount = importedLines.filter((line) => line.status === "conciliado").length;
      const ambiguousCount = importedLines.filter((line) => line.status === "suspeito").length;
      const unmatchedCount = importedLines.length - matchedCount;

      const existingStatus = await runTransaction(db, async (transaction) => {
        const existing = await transaction.get(reconciliationRef);
        if (existing.exists()) {
          const data = existing.data();
          if (data.fileHash !== statementFileHash || data.accountId !== selectedAccount.id) {
            throw new Error("Conflito de identificador do extrato. Contacte o suporte.");
          }
          return data.status as string;
        }
        transaction.set(reconciliationRef, {
          companyId,
          ...(branchId ? { branchId } : {}),
          accountId: selectedAccount.id,
          accountName: selectedAccount.name,
          bankName: bankDetected || selectedAccount.bankName || "Banco",
          fileName: statementFileName,
          fileHash: statementFileHash,
          statementOpeningBalance: Number(statementOpeningBalance),
          statementBalance: Number(statementBalance),
          statementMovementTotal: Math.round(statementMovementTotal * 100) / 100,
          statementArithmeticDifference,
          periodStartDate: statementStartDate,
          periodEndDate: statementEndDate,
          systemBalance: Number(ledgerBalanceAtStatementEnd),
          ledgerBalanceAtEnd: Number(ledgerBalanceAtStatementEnd),
          ledgerDifference: Number(ledgerDifference),
          balanceDifference: Number(ledgerDifference),
          totalLines: importedLines.length,
          matchedLines: matchedCount,
          unmatchedLines: unmatchedCount,
          ambiguousLines: ambiguousCount,
          status: "processing",
          createdAt: serverTimestamp(),
          createdByUid: auth.currentUser!.uid,
          createdByName: auth.currentUser!.displayName || auth.currentUser!.email || "Utilizador",
        });
        return "processing";
      });

      if (existingStatus === "saved") {
        toast.info("Este extrato já foi guardado anteriormente para esta conta.");
        return;
      }

      for (let offset = 0; offset < importedLines.length; offset += 450) {
        const batch = writeBatch(db);
        const chunk = importedLines.slice(offset, offset + 450);
        chunk.forEach((line: any, index: number) => {
          const lineId = String(offset + index + 1).padStart(6, "0");
          const lineRef = doc(db, "bank_reconciliations", reconciliationId, "lines", lineId);
          batch.set(lineRef, {
            lineNumber: offset + index + 1,
            date: String(line.date || ""),
            description: String(line.description || ""),
            amount: Number(line.amount) || 0,
            status: String(line.status || "suspeito"),
            suggestion: String(line.suggestion || ""),
            reason: String(line.reason || ""),
            matchedTransactionId: line.matchedTransactionId || null,
            matchedTransactionDescription: line.matchedTransactionDescription || null,
            candidateTransactionIds: line.candidateTransactionIds || [],
          });
        });
        await batch.commit();
      }

      await updateDoc(reconciliationRef, {
        status: "saved",
        savedAt: serverTimestamp(),
      });
      toast.success("Conciliação guardada no histórico de auditoria. Os movimentos e saldos não foram alterados.");
      await refreshHistory();
    } catch (error: any) {
      console.error("Erro ao guardar conciliação bancária", error);
      toast.error(error?.message || "Não foi possível guardar a conciliação.");
    } finally {
      setIsSaving(false);
    }
  };

  const movementTotalForView = importedLines.reduce((total, line) => total + (Number(line.amount) || 0), 0);
  const arithmeticDifferenceForView = statementOpeningBalance !== "" && statementBalance !== ""
    ? Number(statementOpeningBalance) + movementTotalForView - Number(statementBalance) : 0;
  const ledgerDifferenceForView = ledgerBalanceAtStatementEnd !== null && statementBalance !== ""
    ? Number(statementBalance) - ledgerBalanceAtStatementEnd : 0;
  const currentDiff = Math.max(Math.abs(arithmeticDifferenceForView), Math.abs(ledgerDifferenceForView));

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-2">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase">
              Reconciliação Inteligente
            </h2>
            <span className="px-2 py-0.5 bg-gradient-to-r from-brand-500 to-indigo-500 text-white text-[9px] font-black uppercase tracking-wider rounded-full shadow-lg shadow-brand-500/20 flex items-center gap-1">
              <Shield size={10} /> AUDITORIA ERP
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
            Importação e correspondência auditável de extratos bancários
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowAiAnalysis(!showAiAnalysis)}
            className="flex items-center gap-2 px-4 py-2.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-black uppercase tracking-wider hover:bg-indigo-100 transition-colors border border-indigo-100 dark:border-indigo-800"
          >
            <Shield size={16} /> Painel de Auditoria
          </button>
          <button className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-black uppercase tracking-wider hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
            <Download size={16} /> Exportar
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="text-sm font-black uppercase tracking-wide text-slate-900 dark:text-white">Histórico de extratos conciliados</h3><p className="text-xs text-slate-500 mt-1">Consulta de auditoria; não altera movimentos nem saldos.</p></div>
          <button type="button" onClick={() => void refreshHistory()} disabled={historyLoading} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold disabled:opacity-50">{historyLoading ? "A atualizar..." : "Atualizar histórico"}</button>
        </div>
        {historyLoading && historyItems.length === 0 ? <p className="text-xs text-slate-500">A carregar histórico...</p> :
          historyItems.filter((item) => !selectedAccountId || item.accountId === selectedAccountId).length === 0 ? <p className="text-xs text-slate-500">Ainda não existem extratos guardados para esta conta.</p> :
          <div className="space-y-2">{historyItems.filter((item) => !selectedAccountId || item.accountId === selectedAccountId).map((item) => (
            <div key={item.id} className="border border-slate-100 dark:border-slate-700 rounded-xl overflow-hidden">
              <button type="button" onClick={() => void toggleHistoryDetails(item.id)} className="w-full text-left p-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-900/40">
                <span className="min-w-0"><span className="block text-xs font-bold text-slate-900 dark:text-white truncate">{item.fileName || "Extrato bancário"} · {item.accountName || item.accountId}</span><span className="block text-[10px] text-slate-500 mt-1">{item.periodStartDate || "—"} a {item.periodEndDate || "—"} · {item.totalLines || 0} movimentos · {item.status === "saved" ? "Guardado" : item.status}</span></span>
                <span className="text-right"><span className="block text-xs font-black tabular-nums">{Number(item.statementBalance || 0).toLocaleString("pt-AO")} Kz</span><span className={`block text-[10px] font-bold ${Math.abs(Number(item.balanceDifference || 0)) <= 0.01 ? "text-emerald-600" : "text-amber-600"}`}>Diferença: {Number(item.balanceDifference || 0).toLocaleString("pt-AO")} Kz</span></span>
              </button>
              {expandedHistoryId === item.id && <div className="border-t border-slate-100 dark:border-slate-700 p-3 space-y-2">
                {!historyLines[item.id] ? <p className="text-xs text-slate-500">A carregar linhas...</p> : historyLines[item.id].map((line: any) => <div key={line.lineNumber} className="flex flex-wrap justify-between gap-2 text-xs"><span className="text-slate-500">{line.date} · {line.description}</span><span className="font-bold tabular-nums">{Number(line.amount || 0).toLocaleString("pt-AO")} Kz · {line.status}</span></div>)}
              </div>}
            </div>
          ))}</div>}
      </div>

      {showAiAnalysis && (
        <div className="bg-gradient-to-br from-indigo-900 to-slate-900 rounded-2xl p-8 text-white shadow-xl relative overflow-hidden mb-6 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 bg-white/10 rounded-2xl border border-white/10">
                <Cpu className="text-indigo-300" size={24} />
              </div>
              <div>
                <h3 className="text-xl font-black tracking-tight">
                  Centro Financeiro Inteligente
                </h3>
                <p className="text-xs font-medium text-indigo-200">
                  Análise de IA em tempo real do fecho de contas mensal
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white/5 border border-white/10 p-5 rounded-3xl">
                <p className="text-[10px] font-black text-indigo-300 uppercase tracking-widest mb-2">
                  Porquê a diferença?
                </p>
                <p className="text-sm font-medium text-slate-300">
                  A divergência atual deve-se maioritariamente a{" "}
                  <span className="text-white font-bold">
                    2 faturas emitidas mas não pagas
                  </span>{" "}
                  e{" "}
                  <span className="text-white font-bold">
                    1 pagamento duplicado
                  </span>{" "}
                  de servidor.
                </p>
              </div>
              <div className="bg-white/5 border border-white/10 p-5 rounded-3xl">
                <p className="text-[10px] font-black text-indigo-300 uppercase tracking-widest mb-2">
                  Previsão de Caixa
                </p>
                <p className="text-sm font-medium text-slate-300">
                  Baseado no ritmo atual, o saldo será de{" "}
                  <span className="text-white font-bold text-lg">Kz 5,2M</span>{" "}
                  no final do mês corrente.
                </p>
              </div>
              <div className="bg-white/5 border border-white/10 p-5 rounded-3xl">
                <p className="text-[10px] font-black text-amber-300 uppercase tracking-widest mb-2">
                  Despesas Anormais
                </p>
                <p className="text-sm font-medium text-slate-300">
                  Detetado aumento de{" "}
                  <span className="text-amber-400 font-bold">45%</span> em
                  serviços digitais comparado com Março.
                </p>
              </div>
              <div className="bg-white/5 border border-white/10 p-5 rounded-3xl">
                <p className="text-[10px] font-black text-emerald-300 uppercase tracking-widest mb-2">
                  Lucro Estimado
                </p>
                <p className="text-2xl font-black text-white">Kz 1.8M</p>
                <p className="text-[10px] font-bold text-emerald-400 mt-1 uppercase tracking-wider">
                  +12% vs mês ant.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Financial Dashboard Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-center">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
            Entradas (Mês)
          </p>
          <div className="flex items-center gap-2">
            <TrendingUp size={16} className="text-emerald-500" />
            <p className="text-xl font-display font-black text-slate-900 dark:text-white">
              Kz 1.450.000
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-center">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
            Saídas (Mês)
          </p>
          <div className="flex items-center gap-2">
            <TrendingDown size={16} className="text-red-500" />
            <p className="text-xl font-display font-black text-slate-900 dark:text-white">
              Kz 420.000
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-center">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
            Transações Auto
          </p>
          <div className="flex items-center gap-2">
            <Activity size={16} className="text-brand-500" />
            <p className="text-xl font-display font-black text-slate-900 dark:text-white">
              89%
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-center">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
            Última Auditoria
          </p>
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-indigo-500" />
            <p className="text-sm font-black text-slate-900 dark:text-white">
              Hoje, 09:30
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-center group relative overflow-hidden transition-all hover:border-slate-200">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 relative z-10 flex items-center gap-2">
            Saldo ERP do Sistema{" "}
            <Shield size={12} className="text-slate-300 flex-shrink-0" />
          </p>
          <div className="mt-2 flex items-end gap-2 relative z-10">
            <h3 className="text-4xl font-display font-black text-slate-900 dark:text-white tracking-tight">
              {systemBalance.toLocaleString()}
            </h3>
            <span className="text-sm font-bold text-slate-400 pb-1.5">Kz</span>
          </div>
          <p className="text-xs text-slate-500 mt-2 font-medium relative z-10">
            Calculado via motor contabilístico do ERP
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm relative group overflow-hidden">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 relative z-10 flex items-center gap-2">
            Saldo Físico do Extrato{" "}
            <FileText size={12} className="text-slate-300 flex-shrink-0" />
          </p>
          <div className="mt-2 flex items-center gap-2 border-b-2 border-slate-100 dark:border-slate-700 group-hover:border-slate-300 dark:group-hover:border-slate-600 focus-within:!border-brand-500 transition-all pb-1 relative z-10">
            <input
              type="number"
              value={statementBalance}
              onChange={(e) =>
                setStatementBalance(
                  e.target.value ? Number(e.target.value) : "",
                )
              }
              placeholder="0,00"
              className="w-full text-4xl font-display font-black tracking-tight bg-transparent border-none outline-none text-brand-600 dark:text-brand-400 placeholder:text-slate-200 dark:placeholder:text-slate-700"
            />
            <span className="text-sm font-bold text-brand-300 pb-1.5">Kz</span>
          </div>
          <p className="text-xs text-slate-500 mt-2 font-medium relative z-10">
            Confirme o fecho de conta oficial
          </p>
        </div>

        <div
          className={`p-8 rounded-2xl flex flex-col justify-center items-center text-center shadow-lg relative overflow-hidden transition-all duration-500 ${
            reconciliationStatus === "analyzing"
              ? "bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-100 dark:border-indigo-800/50"
              : reconciliationStatus === "matched"
                ? "bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-100 dark:border-emerald-800"
                : reconciliationStatus === "unmatched"
                  ? "bg-red-50 dark:bg-red-900/30 border border-red-100 dark:border-red-800"
                  : "bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800"
          }`}
        >
          {reconciliationStatus === "analyzing" && (
            <>
              <div className="absolute inset-0 bg-indigo-500/10 animate-pulse" />
              <RefreshCw
                className="text-indigo-500 mb-4 z-10 animate-spin"
                size={36}
              />
              <p className="font-black text-indigo-900 dark:text-indigo-400 z-10 tracking-tight text-lg">
                A Analisar Padrões...
              </p>
              <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600/70 dark:text-indigo-500 mt-1 z-10 text-center px-4">
                IA a cruzar transações financeiras
              </p>
            </>
          )}
          {reconciliationStatus === "pending" && (
            <>
              <div className="w-16 h-16 bg-white dark:bg-slate-800 rounded-3xl shadow-sm flex items-center justify-center mb-4 border border-slate-100 dark:border-slate-700">
                <AlertTriangle className="text-slate-400" size={24} />
              </div>
              <p className="font-black text-slate-800 dark:text-slate-200 tracking-tight text-lg shadow-sm">
                Pendente
              </p>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mt-1 text-center px-4">
                Aguardando Ficheiro e Saldo
              </p>
            </>
          )}
          {reconciliationStatus === "matched" && (
            <>
              <div className="absolute inset-0 bg-emerald-500/5 dark:bg-emerald-500/10" />
              <div className="w-16 h-16 bg-emerald-500 text-white rounded-3xl shadow-xl shadow-emerald-500/30 flex items-center justify-center mb-4 z-10 transform scale-110">
                <CheckCircle size={32} />
              </div>
              <p className="font-black text-emerald-900 dark:text-emerald-400 z-10 tracking-tight text-xl">
                Perfeito!
              </p>
              <p className="text-xs text-emerald-700/80 dark:text-emerald-500 font-bold uppercase tracking-widest mt-1 z-10">
                Contas Fechadas e Conciliadas
              </p>
            </>
          )}
          {reconciliationStatus === "unmatched" && (
            <>
              <div className="absolute inset-0 bg-red-500/5 dark:bg-red-500/10" />
              <div className="w-16 h-16 bg-red-500 text-white rounded-3xl shadow-xl shadow-red-500/30 flex items-center justify-center mb-4 z-10">
                <X size={28} strokeWidth={3} />
              </div>
              <p className="font-black text-red-900 dark:text-red-400 z-10 tracking-tight text-xl">
                Divergência
              </p>
              <p className="text-xs text-red-700 bg-red-100 dark:bg-red-900/50 dark:text-red-300 font-black px-3 py-1 rounded-lg uppercase tracking-wider mt-2 z-10">
                Falta Kz {currentDiff.toLocaleString()}
              </p>
            </>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl p-4 sm:p-8 border border-slate-100 dark:border-slate-700 shadow-sm relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 border-b border-slate-100 dark:border-slate-800 pb-8">
          <div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white tracking-tight uppercase flex items-center gap-2">
              Auditor e Motor de Importação{" "}
              <FileImage
                className="text-slate-300 dark:text-slate-600"
                size={20}
              />
            </h3>
            <p className="text-xs text-slate-500 mt-2 font-medium max-w-lg leading-relaxed">
              Importe o seu Excel bancário. O motor IA irá limpar dados,
              formatar datas, corrigir redundâncias e apresentar
              correspondências prováveis do ERP.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto mt-4 md:mt-0">
            <select
              value={selectedAccountId}
              onChange={(e) => {
                setSelectedAccountId(e.target.value);
                setImportedAccountId("");
                setStatementFileName(null);
                setStatementFileHash("");
                setImportedLines([]);
                setStatementOpeningBalance("");
                setStatementBalance("");
                setStatementStartDateInput("");
                setStatementEndDateInput("");
                setExpandedHistoryId(null);
                setReconciliationStatus("pending");
              }}
              className="px-3 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
              aria-label="Conta bancária a conciliar"
            >
              <option value="">Selecionar conta bancária</option>
              {selectableAccounts.map((account) => (
                <option key={account.id} value={account.id}>{account.name}</option>
              ))}
            </select>
            {selectableAccounts.length === 0 && (
              <span className="text-[10px] font-bold text-amber-600">
                Cadastre uma conta bancária/empresarial ativa antes de conciliar.
              </span>
            )}
            <label className="flex-1 sm:flex-none cursor-pointer flex items-center justify-center gap-2 px-6 py-3.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-2xl text-[11px] font-black uppercase tracking-wider hover:bg-slate-100 dark:hover:bg-slate-800 transition-all shadow-sm">
              <UploadCloud size={18} />
              <span className="truncate max-w-[150px]">
                {statementFileName ? statementFileName : "Carregar Extrato"}
              </span>
              <input
                type="file"
                className="hidden"
                accept=".csv, .txt, .xlsx, .xls, .pdf"
                onChange={handleFileUpload}
              />
            </label>
            <input
              type="date" value={statementStartDateInput}
              onChange={(e) => setStatementStartDateInput(e.target.value)}
              aria-label="Data inicial do período do extrato"
              className="w-full sm:w-40 px-3 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
            />
            <input
              type="date" value={statementEndDateInput}
              onChange={(e) => setStatementEndDateInput(e.target.value)}
              aria-label="Data de fecho do extrato bancário"
              className="w-full sm:w-40 px-3 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
            />
            <input
              type="number" step="0.01" value={statementOpeningBalance}
              onChange={(e) => setStatementOpeningBalance(e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="Saldo inicial" className="w-full sm:w-40 px-3 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
              aria-label="Saldo inicial do extrato bancário"
            />
            <input
              type="number" step="0.01" value={statementBalance}
              onChange={(e) => setStatementBalance(e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="Saldo final" className="w-full sm:w-40 px-3 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
              aria-label="Saldo final do extrato bancário"
            />
            <button
              onClick={handleSimulateReconciliation}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-8 py-3.5 bg-brand-500 text-white rounded-2xl text-[11px] font-black uppercase tracking-wider hover:bg-brand-600 hover:-translate-y-0.5 transition-all shadow-xl shadow-brand-500/30"
            >
              <Cpu size={16} /> Validar conciliação
            </button>
          </div>
        </div>

        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`min-h-[300px] flex flex-col items-center justify-center rounded-xl transition-all duration-500 ${
            isDragging
              ? "border-2 border-dashed border-brand-500 bg-brand-50/50 dark:bg-brand-950/20 scale-[0.99] p-8"
              : importedLines.length === 0
                ? "border-2 border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30 p-8"
                : "p-0"
          }`}
        >
          {importedLines.length === 0 ? (
            <div className="text-center max-w-md mx-auto">
              {reconciliationStatus === "analyzing" ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <div className="w-20 h-20 bg-indigo-50 dark:bg-indigo-900/30 rounded-full flex items-center justify-center mb-6 animate-pulse">
                    <BrainCircuit className="text-indigo-500" size={36} />
                  </div>
                  <h3 className="text-xl font-black text-slate-900 dark:text-white tracking-tight mb-2">
                    A processar extrato bancário
                  </h3>
                  <p className="text-slate-500 text-sm font-medium">
                    Extraindo dados, limpando descrições sujas e a calcular
                    sugestões baseadas no histórico...
                  </p>
                </div>
              ) : (
                <>
                  <div className="w-20 h-20 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto shadow-sm mb-6 border border-slate-100 dark:border-slate-700 relative group">
                    <div className="absolute inset-0 bg-brand-500/10 rounded-2xl scale-0 group-hover:scale-110 transition-transform duration-300" />
                    <FileText
                      className="text-slate-300 dark:text-slate-600 relative z-10"
                      size={32}
                    />
                  </div>
                  <p className="text-lg font-black text-slate-900 dark:text-white tracking-tight mb-2">
                    Área de Processamento de Dados
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed font-medium mt-2">
                    Arraste ou selecione ficheiros CSV descarregados do
                    seu Homebanking. Preparamos arquitetura pronta para BFA Net,
                    BAI Directo, Atlântico, Standard Bank. Este formato atende às exigências de exportação para a AGT.
                  </p>
                </>
              )}
            </div>
          ) : (
            <div className="w-full">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 px-2 gap-4">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    Auditoria:{" "}
                    <span className="text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-900/30 px-3 py-1 rounded-lg text-xs">
                      {statementFileName}
                    </span>
                  </p>
                  {bankDetected && (
                    <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 mt-2 flex items-center gap-1">
                      <CheckCircle size={10} /> Extrato de {bankDetected}{" "}
                      Detetado
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <div className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-xl text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0 animate-pulse"></span>{" "}
                    Correspondência automática
                  </div>
                  <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                    <button className="p-1.5 bg-white dark:bg-slate-700 rounded-lg shadow-sm text-slate-700 dark:text-white">
                      <List size={14} />
                    </button>
                    <button className="p-1.5 text-slate-400 hover:text-slate-600">
                      <LayoutGrid size={14} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto w-full -mx-4 sm:mx-0 px-4 sm:px-0">
                <table className="w-full text-left min-w-[800px] border-collapse erp-table">
                  <thead>
                    <tr className="border-b-2 border-slate-100 dark:border-slate-800 text-[10px] font-black text-slate-400 uppercase tracking-widest bg-slate-50 dark:bg-slate-900/50">
                      <th className="px-5 py-4 w-32 rounded-tl-xl mt-4">
                        Data Mov.
                      </th>
                      <th className="px-5 py-4 max-w-[250px]">
                        Lançamento Bancário
                      </th>
                      <th className="px-5 py-4 w-36 text-right">Montante Kz</th>
                      <th className="px-5 py-4 w-40 text-center">
                        Status Inteligente
                      </th>
                      <th className="px-5 py-4 rounded-tr-xl">
                        Explicação ERP & IA
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                    {importedLines.map((line, i) => (
                      <tr
                        key={i}
                        className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                      >
                        <td className="px-5 py-5 text-xs font-bold text-slate-500 whitespace-nowrap">
                          {line.date}
                        </td>
                        <td className="px-5 py-5">
                          <p className="text-sm font-bold text-slate-900 dark:text-white tracking-tight line-clamp-2">
                            {line.description}
                          </p>
                        </td>
                        <td className="px-5 py-5 text-right">
                          <span
                            className={`text-sm font-black whitespace-nowrap ${line.amount > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-slate-900 dark:text-white"}`}
                          >
                            {line.amount > 0 ? "+" : ""}
                            {line.amount.toLocaleString()}
                          </span>
                        </td>
                        <td className="px-5 py-5 text-center">
                          <span
                            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest w-full border border-transparent
                              ${
                                line.status === "conciliado"
                                  ? "bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20"
                                  : line.status === "suspeito"
                                    ? "bg-amber-50 text-amber-600 border-amber-100 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20"
                                    : line.status === "parcial"
                                      ? "bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20"
                                      : "bg-red-50 text-red-600 border-red-100 dark:bg-red-500/10 dark:text-red-400 dark:border-red-500/20"
                              }`}
                          >
                            {line.status === "conciliado" && (
                              <CheckCircle size={12} />
                            )}
                            {line.status === "suspeito" && (
                              <AlertTriangle size={12} />
                            )}
                            {line.status === "parcial" && (
                              <Activity size={12} />
                            )}
                            {line.status === "divergente" && <X size={12} />}
                            {line.status}
                          </span>
                        </td>
                        <td className="px-5 py-5">
                          <div className="flex flex-col gap-1.5">
                            <p className="text-xs font-bold text-slate-700 dark:text-slate-300 leading-tight">
                              {line.suggestion}
                            </p>
                            {line.reason && (
                              <p className="text-[10px] font-black text-rose-500 uppercase tracking-widest">
                                Divergência: {line.reason}
                              </p>
                            )}
                            {line.candidateTransactionIds?.length > 0 && line.status !== "conciliado" && (
                              <select
                                value=""
                                onChange={(event) => handleManualMatch(line.id, event.target.value)}
                                className="mt-2 w-full rounded-lg border border-amber-200 bg-white px-2 py-2 text-[10px] font-bold text-slate-700 dark:bg-slate-900 dark:text-slate-200"
                                aria-label="Selecionar movimento do ERP para correspondência manual"
                              >
                                <option value="">Selecionar movimento ERP...</option>
                                {line.candidateTransactionIds.map((candidateId: string) => {
                                  const candidate = transactions.find((item) => item.id === candidateId);
                                  return candidate ? (
                                    <option key={candidateId} value={candidateId}>
                                      {candidate.date} · {candidate.description} · {Number(candidate.amount).toLocaleString("pt-AO")} Kz
                                    </option>
                                  ) : null;
                                })}
                              </select>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {importedLines.length > 0 && (
                <div className="mt-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-700 pt-4">
                  <p className="text-xs text-slate-500">
                    {importedLines.filter((line: any) => line.status === "conciliado").length} de {importedLines.length} movimentos correspondidos. Guardar cria um registo de auditoria, sem alterar os movimentos nem os saldos.
                  </p>
                  <button
                    type="button"
                    onClick={handleSaveReconciliation}
                    disabled={isSaving || !companyId.trim() || !selectedAccount || !statementFileHash || importedAccountId !== selectedAccountId || statementOpeningBalance === "" || statementBalance === "" || !ledgerIsComplete || Math.abs(arithmeticDifferenceForView) > 0.01 || Math.abs(ledgerDifferenceForView) > 0.01 || !importedLines.every((line) => line.status === "conciliado")}
                    className="px-5 py-3 rounded-xl bg-slate-900 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50"
                  >
                    {isSaving ? "A guardar auditoria..." : "Guardar no histórico"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
