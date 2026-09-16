import React, { useState, useMemo } from "react";
import { Transaction, Invoice, Payroll } from "../types";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
  AreaChart,
  Area,
  Line,
  LineChart,
  ReferenceLine,
} from "recharts";
import html2canvas from "html2canvas";
import {
  TrendingUp,
  Percent,
  FileText,
  ArrowUpRight,
  ArrowDownRight,
  Download,
  Printer,
  Calendar,
  Filter,
  RefreshCw,
  FileSpreadsheet,
} from "lucide-react";
import { Card } from "../ui/Card";
import { safeStringDate } from "../lib/utils";
import { DenseTable } from "../ui/DenseTable";
import { Badge } from "../ui/Badge";
import * as XLSX from "xlsx";
import { safeFmt } from "../lib/utils";

const COLORS = ["#34C759", "#007AFF", "#FF9500", "#FF3B30", "#AF52DE", "#5856D6", "#30B0C7", "#FFCC00"];

export function DREExecutivoView({
  transactions,
  invoices,
  payrolls,
}: {
  transactions: Transaction[];
  invoices: Invoice[];
  payrolls: Payroll[];
}) {
  // 1. FILTER STATES
  const [startDate, setStartDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-01-01`;
  });
  const [endDate, setEndDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-12-31`;
  });
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  // Series toggle states for charts (Subtask 1)
  const [hiddenSeries, setHiddenSeries] = useState<Record<string, boolean>>({});

  const handleLegendClick = (o: any) => {
    const { dataKey } = o;
    setHiddenSeries((prev) => ({
      ...prev,
      [dataKey]: !prev[dataKey],
    }));
  };

  // Chart export helper (Subtask 1)
  const handleExportChartPNG = async (elementId: string, title: string) => {
    const el = document.getElementById(elementId);
    if (!el) return;
    try {
      const canvas = await html2canvas(el, {
        backgroundColor: "#ffffff",
        useCORS: true,
        scale: 2, // higher resolution
      });
      const dataUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `${title.toLowerCase().replace(/\s+/g, "_")}.png`;
      a.click();
    } catch (error) {
      console.error("Erro ao exportar gráfico para PNG:", error);
    }
  };

  // Dynamic Categories from all transactions
  const categories = useMemo(() => {
    const cats = new Set<string>();
    transactions.forEach((t) => {
      if (t.category) cats.add(t.category);
    });
    return Array.from(cats).sort();
  }, [transactions]);

  // Reset Filters
  const handleResetFilters = () => {
    const currentYear = new Date().getFullYear();
    setStartDate(`${currentYear}-01-01`);
    setEndDate(`${currentYear}-12-31`);
    setSelectedCategory("all");
  };

  // 2. DRE CALCULATIONS & COMPASS (Current filtered vs Previous Period)
  const dre = useMemo(() => {
    const filterFn = (val: any) => {
      const dateStr = safeStringDate(val);
      if (!dateStr) return false;
      const d = dateStr.split("T")[0];
      return d >= startDate && d <= endDate;
    };

    // Filtered lists (excluding internal account transfers & test data)
    const filteredT = transactions.filter((t) => {
      if (t.isTestData || t.isSimulated || t.isInternalTransfer || t.type === "transfer_in" || t.type === "transfer_out") {
        return false;
      }
      const matchDate = filterFn(t.date);
      const matchCat = selectedCategory === "all" || t.category === selectedCategory;
      return matchDate && matchCat;
    });

    const filteredPayroll = payrolls.filter((p) => {
      const matchDate = filterFn(p.createdAt || p.month); // fallback to month
      const matchCat = selectedCategory === "all" || selectedCategory === "Salários";
      return matchDate && matchCat;
    });

    // Gross Revenue (income)
    const grossRevenue = filteredT
      .filter((t) => t.type === "income")
      .reduce((sum, t) => sum + t.amount, 0);

    // CMV (Cost of Goods Sold / Suppliers / Stock)
    const cmv = filteredT
      .filter((t) => {
        const cat = (t.category || "").toLowerCase();
        return t.type === "expense" && (cat.includes("estoque") || cat.includes("fornecedor") || cat.includes("cmv"));
      })
      .reduce((sum, t) => sum + t.amount, 0);

    // Operational Expenses (excluding Taxes & CMV)
    const opExpensesList = filteredT.filter((t) => {
      const cat = (t.category || "").toLowerCase();
      return (
        t.type === "expense" &&
        !cat.includes("imposto") &&
        !cat.includes("estoque") &&
        !cat.includes("fornecedor") &&
        !cat.includes("cmv")
      );
    });
    const opExpenses = opExpensesList.reduce((sum, t) => sum + t.amount, 0);

    // Taxes
    const taxes = filteredT
      .filter((t) => {
        const cat = (t.category || "").toLowerCase();
        return t.type === "expense" && cat.includes("imposto");
      })
      .reduce((sum, t) => sum + t.amount, 0);

    // Payroll expenses
    const payrollExpenses = filteredPayroll.reduce((sum, p) => sum + (p.netSalary || 0), 0);

    // Multi-step calculations
    const netRevenue = grossRevenue - taxes;
    const grossProfit = netRevenue - cmv;
    const totalExpenses = cmv + opExpenses + payrollExpenses + taxes;
    const ebitda = grossProfit - (opExpenses + payrollExpenses);
    const ebitdaMargin = grossRevenue > 0 ? (ebitda / grossRevenue) * 100 : 0;

    // Charts Maps
    const incomeByCategoryMap: Record<string, number> = {};
    filteredT
      .filter((t) => t.type === "income")
      .forEach((t) => {
        const cat = t.category || "Outros";
        incomeByCategoryMap[cat] = (incomeByCategoryMap[cat] || 0) + t.amount;
      });

    const expenseByCategoryMap: Record<string, number> = {};
    filteredT
      .filter((t) => t.type === "expense")
      .forEach((t) => {
        const cat = t.category || "Outros";
        expenseByCategoryMap[cat] = (expenseByCategoryMap[cat] || 0) + t.amount;
      });

    const incomeByCategory = Object.entries(incomeByCategoryMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const expenseByCategory = Object.entries(expenseByCategoryMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    // 12 Months Timeline (for dual chart)
    const months = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
    const flowMap = months.map((m, idx) => ({
      month: m,
      monthIdx: idx,
      Receitas: 0,
      Despesas: 0,
      EBITDA: 0,
    }));

    const currentYear = new Date(startDate).getFullYear() || new Date().getFullYear();
    transactions
      .filter((t) => {
        if (!t.date) return false;
        const d = new Date(t.date);
        return d.getFullYear() === currentYear;
      })
      .forEach((t) => {
        const mIdx = new Date(t.date).getMonth();
        if (mIdx >= 0 && mIdx < 12) {
          if (t.type === "income") {
            flowMap[mIdx].Receitas += t.amount;
          } else if (t.type === "expense") {
            flowMap[mIdx].Despesas += t.amount;
          }
        }
      });

    payrolls
      .filter((p) => {
        const dateStr = p.createdAt || p.month;
        if (!dateStr) return false;
        return new Date(dateStr).getFullYear() === currentYear;
      })
      .forEach((p) => {
        const mIdx = new Date(p.createdAt || p.month).getMonth();
        if (mIdx >= 0 && mIdx < 12) {
          flowMap[mIdx].Despesas += p.netSalary || 0;
        }
      });

    flowMap.forEach((m) => {
      m.EBITDA = m.Receitas - m.Despesas;
    });

    return {
      grossRevenue,
      netRevenue,
      cmv,
      grossProfit,
      totalExpenses,
      opExpenses: opExpenses + payrollExpenses,
      taxes,
      ebitda,
      ebitdaMargin,
      incomeByCategory,
      expenseByCategory,
      flowMap,
      filteredT,
    };
  }, [transactions, payrolls, startDate, endDate, selectedCategory]);

  // Subtask 1 Calculations
  const topExpenses = useMemo(() => {
    const sorted = [...dre.expenseByCategory].sort((a, b) => b.value - a.value);
    if (sorted.length <= 5) return sorted;
    const top5 = sorted.slice(0, 5);
    const othersValue = sorted.slice(5).reduce((sum, item) => sum + item.value, 0);
    return [...top5, { name: "Outros", value: othersValue }];
  }, [dre.expenseByCategory]);

  const accumulatedProfitData = useMemo(() => {
    let runningTotal = 0;
    return dre.flowMap.map((m) => {
      runningTotal += m.EBITDA;
      return {
        ...m,
        "Lucro Acumulado": runningTotal,
      };
    });
  }, [dre.flowMap]);

  // 3. COMPARATIVE TO PREVIOUS YEAR (YoY)
  const yoy = useMemo(() => {
    const currentStartYear = new Date(startDate).getFullYear();
    const currentEndYear = new Date(endDate).getFullYear();
    const prevYearStart = `${currentStartYear - 1}-01-01`;
    const prevYearEnd = `${currentEndYear - 1}-12-31`;

    const prevT = transactions.filter((t) => {
      const dateStr = safeStringDate(t.date);
      if (!dateStr) return false;
      const d = dateStr.split("T")[0];
      return d >= prevYearStart && d <= prevYearEnd;
    });

    const prevPayrolls = payrolls.filter((p) => {
      const dateStr = safeStringDate(p.createdAt || p.month);
      if (!dateStr) return false;
      const d = dateStr.split("T")[0];
      return d >= prevYearStart && d <= prevYearEnd;
    });

    const grossRevenuePrev = prevT
      .filter((t) => t.type === "income")
      .reduce((sum, t) => sum + t.amount, 0);

    const cmvPrev = prevT
      .filter((t) => {
        const cat = (t.category || "").toLowerCase();
        return t.type === "expense" && (cat.includes("estoque") || cat.includes("fornecedor") || cat.includes("cmv"));
      })
      .reduce((sum, t) => sum + t.amount, 0);

    const opExpensesPrev = prevT
      .filter((t) => {
        const cat = (t.category || "").toLowerCase();
        return (
          t.type === "expense" &&
          !cat.includes("imposto") &&
          !cat.includes("estoque") &&
          !cat.includes("fornecedor") &&
          !cat.includes("cmv")
        );
      })
      .reduce((sum, t) => sum + t.amount, 0);

    const taxesPrev = prevT
      .filter((t) => {
        const cat = (t.category || "").toLowerCase();
        return t.type === "expense" && cat.includes("imposto");
      })
      .reduce((sum, t) => sum + t.amount, 0);

    const payrollExpensesPrev = prevPayrolls.reduce((sum, p) => sum + (p.netSalary || 0), 0);

    const totalExpensesPrev = cmvPrev + opExpensesPrev + payrollExpensesPrev + taxesPrev;
    const ebitdaPrev = grossRevenuePrev - taxesPrev - cmvPrev - (opExpensesPrev + payrollExpensesPrev);

    const calcDelta = (cur: number, prev: number) => {
      if (prev === 0) return cur > 0 ? 100 : 0;
      return ((cur - prev) / prev) * 100;
    };

    return {
      grossRevenuePrev,
      totalExpensesPrev,
      ebitdaPrev,
      deltaRevenue: calcDelta(dre.grossRevenue, grossRevenuePrev),
      deltaExpenses: calcDelta(dre.totalExpenses, totalExpensesPrev),
      deltaEbitda: calcDelta(dre.ebitda, ebitdaPrev),
    };
  }, [transactions, payrolls, startDate, endDate, dre]);

  // 4. CATEGORY AVERAGE VARIANCE FOR TABLE (1.4)
  const categoryAverages = useMemo(() => {
    const sumMap: Record<string, number> = {};
    const countMap: Record<string, number> = {};

    transactions.forEach((t) => {
      const cat = t.category || "Geral";
      sumMap[cat] = (sumMap[cat] || 0) + t.amount;
      countMap[cat] = (countMap[cat] || 0) + 1;
    });

    const avgMap: Record<string, number> = {};
    Object.keys(sumMap).forEach((cat) => {
      avgMap[cat] = sumMap[cat] / countMap[cat];
    });

    return avgMap;
  }, [transactions]);

  // Last 20 Transactions with Variance Indicator
  const lastTransactions = useMemo(() => {
    return [...dre.filteredT]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 20);
  }, [dre.filteredT]);

  // 5. EXPORT FUNCTIONALITIES
  const handleExportCSV = () => {
    const csvData = dre.filteredT.map((t) => ({
      Data: new Date(t.date).toLocaleDateString("pt-PT"),
      Descrição: t.description,
      Categoria: t.category || "Geral",
      Valor: t.amount,
      Tipo: t.type === "income" ? "Receita" : "Despesa",
    }));
    const worksheet = XLSX.utils.json_to_sheet(csvData);
    const csv = XLSX.utils.sheet_to_csv(worksheet);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `dre_transacoes_${startDate}_a_${endDate}.csv`;
    link.click();
  };

  const handleExportExcel = () => {
    const workbook = XLSX.utils.book_new();

    // Sheet 1: Summary DRE
    const summaryRows = [
      { Métrica: "DRE Executivo", Valor: `Período: ${startDate} a ${endDate}` },
      { Métrica: "" },
      { Métrica: "1. Receita Bruta (Faturamento)", Valor: dre.grossRevenue },
      { Métrica: "2. (-) Impostos s/ Faturação", Valor: dre.taxes },
      { Métrica: "3. (=) Receita Líquida", Valor: dre.netRevenue },
      { Métrica: "4. (-) CMV (Custo Mercadoria)", Valor: dre.cmv },
      { Métrica: "5. (=) Lucro Bruto", Valor: dre.grossProfit },
      { Métrica: "6. (-) Despesas Op. e Salários", Valor: dre.opExpenses },
      { Métrica: "7. (=) EBITDA", Valor: dre.ebitda },
      { Métrica: "8. Margem EBITDA (%)", Valor: `${dre.ebitdaMargin.toFixed(2)}%` },
    ];
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(workbook, wsSummary, "Sumário DRE");

    // Sheet 2: Category distribution
    const catRows = [
      { Tipo: "RECEITAS POR CATEGORIA" },
      ...dre.incomeByCategory.map((c) => ({ Categoria: c.name, Valor: c.value })),
      { Tipo: "" },
      { Tipo: "DESPESAS POR CATEGORIA" },
      ...dre.expenseByCategory.map((c) => ({ Categoria: c.name, Valor: c.value })),
    ];
    const wsCategories = XLSX.utils.json_to_sheet(catRows);
    XLSX.utils.book_append_sheet(workbook, wsCategories, "Categorias");

    // Sheet 3: Raw Transactions
    const wsTransactions = XLSX.utils.json_to_sheet(
      dre.filteredT.map((t) => ({
        Data: t.date,
        Descrição: t.description,
        Categoria: t.category || "Geral",
        Valor: t.amount,
        Tipo: t.type === "income" ? "Receita" : "Despesa",
        Status: t.status,
      }))
    );
    XLSX.utils.book_append_sheet(workbook, wsTransactions, "Transações Detalhadas");

    XLSX.writeFile(workbook, `DRE_Executivo_${startDate}_a_${endDate}.xlsx`);
  };

  const handlePrint = () => {
    window.print();
  };

  const columns = [
    {
      header: "Data",
      accessor: (row: Transaction) => (
        <span className="text-slate-500 font-medium">
          {new Date(row.date).toLocaleDateString("pt-PT")}
        </span>
      ),
      sortKey: "date",
    },
    {
      header: "Descrição",
      accessor: (row: Transaction) => (
        <span className="font-bold text-slate-800 dark:text-slate-100">{row.description}</span>
      ),
      sortKey: "description",
    },
    {
      header: "Categoria",
      accessor: (row: Transaction) => <Badge variant="neutral">{row.category || "Geral"}</Badge>,
      sortKey: "category",
    },
    {
      header: "Valor",
      accessor: (row: Transaction) => (
        <span className={`font-black ${row.type === "income" ? "text-[#34C759]" : "text-[#FF3B30]"}`}>
          {row.type === "income" ? "+ " : "- "}Kz {safeFmt(row.amount)}
        </span>
      ),
      sortKey: "amount",
    },
    {
      header: "Variância Méd.",
      accessor: (row: Transaction) => {
        const cat = row.category || "Geral";
        const avg = categoryAverages[cat] || 0;
        const diffPercent = avg > 0 ? ((row.amount - avg) / avg) * 100 : 0;
        const isHigher = row.amount > avg;
        return (
          <div className="flex items-center gap-1 text-[10px] font-bold">
            <span className={isHigher ? "text-amber-500" : "text-slate-500"}>
              {isHigher ? "▲" : "▼"} {Math.abs(diffPercent).toFixed(0)}%
            </span>
          </div>
        );
      },
      sortKey: "amount",
    },
    {
      header: "Status",
      accessor: (row: Transaction) => (
        <Badge variant={row.status === "approved" ? "success" : row.status === "rejected" ? "error" : "warning"}>
          {row.status === "approved" ? "Confirmado" : row.status === "rejected" ? "Rejeitado" : "Pendente"}
        </Badge>
      ),
      sortKey: "status",
    },
  ];

  const actualRatio = dre.grossRevenue > 0 ? (dre.totalExpenses / dre.grossRevenue) * 100 : 0;
  const idealRatio = 65;

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto print:p-0 print:space-y-4 print:bg-white">
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4 print:border-none">
        <div>
          <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight uppercase flex items-center gap-2">
            <FileText className="text-brand-500" size={20} />
            DRE Executivo — {new Date(startDate).getFullYear()}
          </h2>
          <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
            Demonstrativo de Resultados do Exercício, Custos Operacionais e Margens
          </p>
        </div>

        {/* Action Buttons for Export */}
        <div className="flex items-center gap-2 flex-wrap print:hidden">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
            title="Exportar como CSV"
          >
            <Download size={14} /> CSV
          </button>
          <button
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-md shadow-emerald-500/10"
            title="Exportar como Excel de Múltiplas Abas"
          >
            <FileSpreadsheet size={14} /> EXCEL
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-md"
            title="Imprimir Relatório"
          >
            <Printer size={14} /> IMPRIMIR PDF
          </button>
        </div>
      </div>

      {/* ADVANCED STICKY FILTER BAR (1.2) */}
      <div className="sticky top-0 z-40 bg-white/90 backdrop-blur dark:bg-slate-900/90 border border-slate-150 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all print:hidden">
        <div className="flex items-center gap-2">
          <Filter size={14} className="text-brand-500" />
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            Filtros Avançados:
          </span>
        </div>

        <div className="flex items-center gap-4 flex-wrap flex-1 justify-end">
          {/* Start Date */}
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/50 px-2 py-1 rounded-xl border border-slate-200/50 dark:border-slate-700/50">
            <Calendar size={12} className="text-slate-400" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-transparent text-xs font-bold text-slate-700 dark:text-slate-300 outline-none w-[110px]"
            />
          </div>

          {/* End Date */}
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/50 px-2 py-1 rounded-xl border border-slate-200/50 dark:border-slate-700/50">
            <Calendar size={12} className="text-slate-400" />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-transparent text-xs font-bold text-slate-700 dark:text-slate-300 outline-none w-[110px]"
            />
          </div>

          {/* Category Dropdown */}
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/50 px-2 py-1 rounded-xl border border-slate-200/50 dark:border-slate-700/50">
            <Filter size={12} className="text-slate-400" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-transparent text-xs font-bold text-slate-700 dark:text-slate-300 outline-none cursor-pointer max-w-[140px]"
            >
              <option value="all">Todas Categorias</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              <option value="Salários">Salários (Folha)</option>
            </select>
          </div>

          {/* Reset button */}
          <button
            onClick={handleResetFilters}
            className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all"
            title="Repor Filtros"
          >
            <RefreshCw size={14} />
          </button>
        </div>
        <div className="text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400 sm:w-full text-right print:hidden">
          Resultado: {dre.filteredT.length} registos filtrados
        </div>
      </div>

      {/* KPI ROW (YoY Comparisons) (1.4) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="relative overflow-hidden" title="Receita Bruta" subtitle="Faturamento total acumulado">
          <div className="flex flex-col mt-2">
            <div className="flex items-center justify-between">
              <span className="text-2xl font-black text-slate-900 dark:text-white">
                Kz {safeFmt(dre.grossRevenue)}
              </span>
              <span className="p-1.5 bg-emerald-500/10 text-[#34C759] rounded-lg">
                <ArrowUpRight size={18} />
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-1">
              <span className={`text-[10px] font-black ${yoy.deltaRevenue >= 0 ? "text-[#34C759]" : "text-[#FF3B30]"}`}>
                {yoy.deltaRevenue >= 0 ? "+" : ""}
                {yoy.deltaRevenue.toFixed(1)}%
              </span>
              <span className="text-[10px] font-bold text-slate-400 uppercase">vs ano anterior</span>
            </div>
          </div>
        </Card>

        <Card className="relative overflow-hidden" title="Total Despesas" subtitle="CMV, salários e impostos">
          <div className="flex flex-col mt-2">
            <div className="flex items-center justify-between">
              <span className="text-2xl font-black text-slate-900 dark:text-white">
                Kz {safeFmt(dre.totalExpenses)}
              </span>
              <span className="p-1.5 bg-red-500/10 text-[#FF3B30] rounded-lg">
                <ArrowDownRight size={18} />
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-1">
              <span className={`text-[10px] font-black ${yoy.deltaExpenses <= 0 ? "text-[#34C759]" : "text-[#FF3B30]"}`}>
                {yoy.deltaExpenses >= 0 ? "+" : ""}
                {yoy.deltaExpenses.toFixed(1)}%
              </span>
              <span className="text-[10px] font-bold text-slate-400 uppercase">vs ano anterior</span>
            </div>
          </div>
        </Card>

        <Card className="relative overflow-hidden" title="Margem de Lucro (EBITDA)" subtitle="Resultado operacional e margem de lucro">
          <div className="flex flex-col mt-2">
            <div className="flex items-center justify-between">
              <span className={`text-2xl font-black ${dre.ebitda >= 0 ? "text-[#34C759]" : "text-[#FF3B30]"}`}>
                Kz {safeFmt(dre.ebitda)}
              </span>
              <Badge variant={dre.ebitda >= 0 ? "success" : "error"}>{dre.ebitdaMargin.toFixed(1)}% Margem</Badge>
            </div>
            <div className="flex items-center gap-1.5 mt-1">
              <span className={`text-[10px] font-black ${yoy.deltaEbitda >= 0 ? "text-[#34C759]" : "text-[#FF3B30]"}`}>
                {yoy.deltaEbitda >= 0 ? "+" : ""}
                {yoy.deltaEbitda.toFixed(1)}%
              </span>
              <span className="text-[10px] font-bold text-slate-400 uppercase">vs período anterior</span>
            </div>
          </div>
        </Card>

        <Card className="relative overflow-hidden" title="Benchmark de Custos" subtitle="Benchmark ideal vs actual">
          <div className="flex flex-col mt-2">
            <div className="flex items-center justify-between">
              <span className={`text-2xl font-black ${actualRatio <= idealRatio ? "text-[#34C759]" : "text-[#FF3B30]"}`}>
                {actualRatio.toFixed(1)}%
              </span>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                Ideal: {idealRatio}%
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className="text-[10px] font-bold text-slate-500">
                {actualRatio <= idealRatio ? "✅ Dentro do limite de despesas" : "⚠️ Cuidado: Gastos acima do benchmark"}
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* CHARTS SECTION (Subtask 1) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pie Chart: Distribuição despesas por categoria (top 5 + outros) */}
        <Card 
          title="Despesas por Categoria (Top 5 + Outros)" 
          subtitle="Participação das maiores categorias de gastos"
          id="card-expenses-pie"
        >
          <div className="flex justify-end mb-2">
            <button
              onClick={() => handleExportChartPNG("card-expenses-pie", "Despesas por Categoria")}
              className="flex items-center gap-1.5 px-3 py-1 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all border border-slate-200/50 dark:border-slate-700 cursor-pointer"
            >
              <Download size={12} /> Exportar PNG
            </button>
          </div>
          <div className="h-64 w-full flex items-center justify-center">
            {topExpenses.length === 0 ? (
              <p className="text-xs text-slate-400 font-bold uppercase">Sem despesas no período</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={topExpenses}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {topExpenses.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => `Kz ${safeFmt(value)}`} />
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    iconType="circle"
                    wrapperStyle={{ fontSize: 9, fontWeight: 700 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        {/* Pie Chart: Receitas por Categoria */}
        <Card 
          title="Receitas por Categoria" 
          subtitle="Participação de cada categoria no faturamento"
          id="card-revenues-pie"
        >
          <div className="flex justify-end mb-2">
            <button
              onClick={() => handleExportChartPNG("card-revenues-pie", "Receitas por Categoria")}
              className="flex items-center gap-1.5 px-3 py-1 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all border border-slate-200/50 dark:border-slate-700 cursor-pointer"
            >
              <Download size={12} /> Exportar PNG
            </button>
          </div>
          <div className="h-64 w-full flex items-center justify-center">
            {dre.incomeByCategory.length === 0 ? (
              <p className="text-xs text-slate-400 font-bold uppercase">Sem receitas no período</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={dre.incomeByCategory}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {dre.incomeByCategory.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[(index + 2) % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => `Kz ${safeFmt(value)}`} />
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    iconType="circle"
                    wrapperStyle={{ fontSize: 9, fontWeight: 700 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* vertical DRE structure */}
        <Card className="xl:col-span-1" title="Estrutura Vertical do DRE" subtitle="Demonstrativo sob diretrizes PGC Angola">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <tbody>
                <tr className="border-b border-slate-100 dark:border-slate-800/60 h-10">
                  <td className="py-2 font-bold text-slate-700 dark:text-slate-300">Receita Bruta (Faturação)</td>
                  <td className="py-2 text-right font-black text-slate-900 dark:text-white">
                    Kz {safeFmt(dre.grossRevenue)}
                  </td>
                </tr>
                <tr className="border-b border-slate-100 dark:border-slate-800/60 h-10">
                  <td className="py-2 text-slate-500 pl-2">(-) Impostos s/ Vendas (IVA/Selo)</td>
                  <td className="py-2 text-right font-medium text-red-500">- Kz {safeFmt(dre.taxes)}</td>
                </tr>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 h-10 font-black">
                  <td className="py-2 pl-2">= Receita Líquida</td>
                  <td className="py-2 text-right">Kz {safeFmt(dre.netRevenue)}</td>
                </tr>
                <tr className="border-b border-slate-100 dark:border-slate-800/60 h-10">
                  <td className="py-2 text-slate-500 pl-2">(-) CMV (Custos Operacionais directos)</td>
                  <td className="py-2 text-right font-medium text-red-500">- Kz {safeFmt(dre.cmv)}</td>
                </tr>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-indigo-500/5 text-indigo-600 dark:text-indigo-400 h-10 font-bold">
                  <td className="py-2 pl-2">= Lucro Bruto</td>
                  <td className="py-2 text-right">Kz {safeFmt(dre.grossProfit)}</td>
                </tr>
                <tr className="border-b border-slate-100 dark:border-slate-800/60 h-10">
                  <td className="py-2 text-slate-500 pl-2">(-) Despesas Administrativas e Pessoal</td>
                  <td className="py-2 text-right font-medium text-red-500">- Kz {safeFmt(dre.opExpenses)}</td>
                </tr>
                <tr className="bg-emerald-500/5 text-[#34C759] h-10 font-black">
                  <td className="py-2 pl-2">= EBITDA</td>
                  <td className="py-2 text-right">Kz {safeFmt(dre.ebitda)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>

        {/* EBITDA & Receitas vs Despesas 12 Meses Dual Axis Line Chart */}
        <Card
          className="xl:col-span-2"
          title="Evolução de Receita vs Despesa (Dual Axis)"
          subtitle="Visualização dual axis de faturamento e custos (Clique na legenda para ocultar)"
          id="card-rev-exp-line"
        >
          <div className="flex justify-end mb-2">
            <button
              onClick={() => handleExportChartPNG("card-rev-exp-line", "Evolucao_Receita_Despesa")}
              className="flex items-center gap-1.5 px-3 py-1 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all border border-slate-200/50 dark:border-slate-700 cursor-pointer"
            >
              <Download size={12} /> Exportar PNG
            </button>
          </div>
          <div className="h-72 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dre.flowMap}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700 }} />
                <YAxis yAxisId="left" stroke="#34C759" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700 }} tickFormatter={(value) => `Kz ${(value/1000).toFixed(0)}k`} />
                <YAxis yAxisId="right" orientation="right" stroke="#FF3B30" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700 }} tickFormatter={(value) => `Kz ${(value/1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ borderRadius: "16px", border: "none", boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)" }}
                  formatter={(value) => `Kz ${Number(value).toLocaleString()}`}
                />
                <Legend onClick={handleLegendClick} wrapperStyle={{ cursor: "pointer", fontSize: 10, fontWeight: 700 }} />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="Receitas"
                  stroke="#34C759"
                  strokeWidth={3}
                  activeDot={{ r: 6 }}
                  hide={hiddenSeries["Receitas"]}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="Despesas"
                  stroke="#FF3B30"
                  strokeWidth={2.5}
                  hide={hiddenSeries["Despesas"]}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Area Chart: Lucro acumulado ao longo período */}
      <div className="grid grid-cols-1 gap-6">
        <Card
          title="Lucro Acumulado ao Longo do Período"
          subtitle="Progressão acumulada do EBITDA (Saldo de Lucro Líquido Operacional)"
          id="card-accumulated-profit"
        >
          <div className="flex justify-end mb-2">
            <button
              onClick={() => handleExportChartPNG("card-accumulated-profit", "Lucro_Acumulado")}
              className="flex items-center gap-1.5 px-3 py-1 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all border border-slate-200/50 dark:border-slate-700 cursor-pointer"
            >
              <Download size={12} /> Exportar PNG
            </button>
          </div>
          <div className="h-64 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={accumulatedProfitData}>
                <defs>
                  <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#007AFF" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#007AFF" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700 }} tickFormatter={(value) => `Kz ${(value/1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ borderRadius: "16px", border: "none", boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)" }}
                  formatter={(value) => `Kz ${Number(value).toLocaleString()}`}
                />
                <ReferenceLine y={0} stroke="#EF4444" strokeWidth={1} strokeDasharray="3 3" />
                <Area
                  type="monotone"
                  dataKey="Lucro Acumulado"
                  stroke="#007AFF"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorProfit)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* DENSE TABLE WITH COMPARATIVE VARIANCE */}
      <Card title="Registo de Transações Recentes" subtitle="Exibição de variância de custo vs média da categoria">
        <DenseTable data={lastTransactions} columns={columns} />
      </Card>
    </div>
  );
}
