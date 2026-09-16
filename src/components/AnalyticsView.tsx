import React, { useMemo } from "react";
import {
  Transaction,
  ServiceOrder,
  StockItem,
  Employee,
  Invoice,
  PurchaseOrder,
  Payroll,
} from "../types";
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  PieChart as PieChartIcon,
  BarChart3,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Users,
  Briefcase,
  Printer,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import { motion } from "motion/react";

export function AnalyticsView({
  transactions,
  orders,
  stock,
  employees,
  invoices = [],
  purchaseOrders = [],
  payrolls = [],
  onDownloadDRE,
}: {
  transactions: Transaction[];
  orders: ServiceOrder[];
  stock: StockItem[];
  employees: Employee[];
  invoices?: Invoice[];
  purchaseOrders?: PurchaseOrder[];
  payrolls?: Payroll[];
  onDownloadDRE?: (
    dre: any,
    cashFlow: any[],
    technicianProductivity: any[],
  ) => void;
}) {
  const cleanTransactions = useMemo(
    () => transactions.filter((t) => !t.isTestData && !t.isSimulated),
    [transactions],
  );
  const cleanOrders = useMemo(
    () => orders.filter((o) => !o.isTestData && !o.isSimulated),
    [orders],
  );

  // DRE Calculation (Demonstração de Resultados)
  const dre = useMemo(() => {
    const income = cleanTransactions
      .filter((t) => t.type === "income")
      .reduce((sum, t) => sum + t.amount, 0);
    const expenses = cleanTransactions
      .filter((t) => t.type === "expense")
      .reduce((sum, t) => sum + t.amount, 0);

    // Add payroll expenses if not already in transactions
    const payrollTotal = payrolls.reduce((sum, p) => sum + p.netSalary, 0);

    const grossProfit = income - expenses;

    // Categorized Expenses
    const expenseCategories = cleanTransactions
      .filter((t) => t.type === "expense")
      .reduce(
        (acc, t) => {
          const cat = t.category || "Outros";
          acc[cat] = (acc[cat] || 0) + t.amount;
          return acc;
        },
        {} as Record<string, number>,
      );

    // Market Type Expenses (Formal, Informal, Online)
    const marketTypeExpenses = cleanTransactions
      .filter((t) => t.type === "expense")
      .reduce(
        (acc, t) => {
          const type = t.marketType || "formal";
          acc[type] = (acc[type] || 0) + t.amount;
          return acc;
        },
        {} as Record<string, number>,
      );

    return {
      income,
      expenses,
      grossProfit,
      margin: income > 0 ? (grossProfit / income) * 100 : 0,
      expenseCategories: Object.entries(expenseCategories).map(
        ([name, value]) => ({ name, value }),
      ),
      marketTypeExpenses: Object.entries(marketTypeExpenses).map(
        ([name, value]) => ({ name, value }),
      ),
    };
  }, [transactions, payrolls]);

  // Productivity by Technician
  const technicianProductivity = useMemo(() => {
    const stats = cleanOrders.reduce(
      (acc, order) => {
        const tech = order.technician || "Não Atribuído";
        if (!acc[tech]) acc[tech] = { name: tech, count: 0, revenue: 0 };
        acc[tech].count += 1;
        acc[tech].revenue += order.priceCharged;
        return acc;
      },
      {} as Record<string, { name: string; count: number; revenue: number }>,
    );

    return Object.values(stats).sort((a, b) => b.revenue - a.revenue);
  }, [cleanOrders]);

  // Cash Flow Projection (Historical + Projected)
  const cashFlow = useMemo(() => {
    // Group transactions by month
    const monthlyData = cleanTransactions.reduce(
      (acc, t) => {
        const month = t.date.substring(0, 7); // YYYY-MM
        if (!acc[month])
          acc[month] = {
            month,
            income: 0,
            expense: 0,
            projectedIncome: 0,
            projectedExpense: 0,
          };
        if (t.type === "income") acc[month].income += t.amount;
        else acc[month].expense += t.amount;
        return acc;
      },
      {} as Record<
        string,
        {
          month: string;
          income: number;
          expense: number;
          projectedIncome: number;
          projectedExpense: number;
        }
      >,
    );

    // Add projections from unpaid invoices
    invoices
      .filter((inv) => inv.status === "pendente")
      .forEach((inv) => {
        const month = inv.dueDate.substring(0, 7);
        if (!monthlyData[month])
          monthlyData[month] = {
            month,
            income: 0,
            expense: 0,
            projectedIncome: 0,
            projectedExpense: 0,
          };
        monthlyData[month].projectedIncome +=
          inv.totalAmount || inv.netTotal || 0;
      });

    // Add projections from pending purchase orders
    purchaseOrders
      .filter((po) => po.status === "pending")
      .forEach((po) => {
        const month = po.date.substring(0, 7);
        if (!monthlyData[month])
          monthlyData[month] = {
            month,
            income: 0,
            expense: 0,
            projectedIncome: 0,
            projectedExpense: 0,
          };
        monthlyData[month].projectedExpense += po.totalAmount;
      });

    // Add projected salaries for next month
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    const nextMonthStr = nextMonth.toISOString().substring(0, 7);
    const estimatedSalaries = employees
      .filter((e) => e.status === "active")
      .reduce((sum, e) => sum + (e.baseSalary || 0), 0);

    if (!monthlyData[nextMonthStr])
      monthlyData[nextMonthStr] = {
        month: nextMonthStr,
        income: 0,
        expense: 0,
        projectedIncome: 0,
        projectedExpense: 0,
      };
    monthlyData[nextMonthStr].projectedExpense += estimatedSalaries;

    return Object.values(monthlyData).sort((a, b) =>
      a.month.localeCompare(b.month),
    );
  }, [transactions, invoices, purchaseOrders, employees]);

  const COLORS = [
    "#6366f1",
    "#10b981",
    "#f59e0b",
    "#ef4444",
    "#8b5cf6",
    "#ec4899",
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase">
            Análise Avançada
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
            Desempenho financeiro e operacional detalhado
          </p>
        </div>
        <button
          onClick={() => onDownloadDRE?.(dre, cashFlow, technicianProductivity)}
          className="flex items-center gap-2 px-6 py-3 bg-brand-primary text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:brightness-110 active:scale-95 transition-all shadow-lg shadow-brand-primary/20"
        >
          <Printer size={16} />
          Exportar DRE PDF
        </button>
      </div>

      {/* DRE Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-center min-h-[110px]">
          <p className="text-3xl font-display font-bold text-brand-success dark:text-emerald-400 tracking-tight">
            Kz {dre.income.toLocaleString()}
          </p>
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Receita Total
            </p>
            <div className="flex items-center gap-1 text-brand-success dark:text-emerald-400">
              <ArrowUpRight size={12} />
              <span className="text-[10px] font-bold">12% vs mês anterior</span>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-center min-h-[110px]">
          <p className="text-3xl font-display font-bold text-brand-danger dark:text-red-400 tracking-tight">
            Kz {dre.expenses.toLocaleString()}
          </p>
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Despesa Total
            </p>
            <div className="flex items-center gap-1 text-brand-danger dark:text-red-400">
              <ArrowDownRight size={12} />
              <span className="text-[10px] font-bold">5% vs mês anterior</span>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-center min-h-[110px]">
          <p className="text-3xl font-display font-bold text-brand-primary dark:text-blue-400 tracking-tight">
            Kz {dre.grossProfit.toLocaleString()}
          </p>
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Lucro Bruto
            </p>
            <div className="flex items-center gap-1 text-brand-primary dark:text-blue-400">
              <Activity size={12} />
              <span className="text-[10px] font-bold">
                Margem: {dre.margin.toFixed(1)}%
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-center min-h-[110px]">
          <p className="text-3xl font-display font-bold text-slate-900 dark:text-white tracking-tight">
            {employees.length}
          </p>
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Colaboradores
            </p>
            <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <Briefcase size={12} />
              <span className="text-[10px] font-bold">
                {employees.filter((e) => e.status === "active").length} Ativos
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Cash Flow Chart */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest flex items-center gap-2">
              <BarChart3 size={18} className="text-brand-primary" />
              Fluxo de Caixa Mensal
            </h3>
          </div>
          <div className="h-80">
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={1}
              minHeight={1}
            >
              <AreaChart data={cashFlow}>
                <defs>
                  <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.1} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.1} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#f1f5f9"
                />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fontWeight: 700 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fontWeight: 700 }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "16px",
                    border: "none",
                    boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="income"
                  name="Receita Real"
                  stroke="#10b981"
                  fillOpacity={1}
                  fill="url(#colorIncome)"
                  strokeWidth={3}
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  name="Despesa Real"
                  stroke="#ef4444"
                  fillOpacity={1}
                  fill="url(#colorExpense)"
                  strokeWidth={3}
                />
                <Area
                  type="monotone"
                  dataKey="projectedIncome"
                  name="Receita Projetada"
                  stroke="#10b981"
                  strokeDasharray="5 5"
                  fillOpacity={0}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="projectedExpense"
                  name="Despesa Projetada"
                  stroke="#ef4444"
                  strokeDasharray="5 5"
                  fillOpacity={0}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6">
          {/* Expense Breakdown */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest flex items-center gap-2">
                <PieChartIcon size={18} className="text-brand-primary" />
                Distribuição de Despesas
              </h3>
            </div>
            <div className="h-40">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={1}
                minHeight={1}
              >
                <PieChart>
                  <Pie
                    data={dre.expenseCategories}
                    cx="50%"
                    cy="50%"
                    innerRadius={30}
                    outerRadius={60}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {dre.expenseCategories.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: "16px",
                      border: "none",
                      boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)",
                    }}
                  />
                  <Legend
                    verticalAlign="middle"
                    align="right"
                    layout="vertical"
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Market Type Expenses */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest flex items-center gap-2">
                <PieChartIcon size={18} className="text-brand-primary" />
                Despesas por Tipo de Mercado
              </h3>
            </div>
            <div className="h-40">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={1}
                minHeight={1}
              >
                <PieChart>
                  <Pie
                    data={dre.marketTypeExpenses}
                    cx="50%"
                    cy="50%"
                    innerRadius={30}
                    outerRadius={60}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {dre.marketTypeExpenses.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={COLORS[(index + 2) % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: "16px",
                      border: "none",
                      boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)",
                    }}
                  />
                  <Legend
                    verticalAlign="middle"
                    align="right"
                    layout="vertical"
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Technician Productivity */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest flex items-center gap-2">
            <Activity size={18} className="text-brand-primary" />
            Produtividade por Técnico
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {technicianProductivity.map((tech, index) => (
            <div
              key={tech.name}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded-full bg-brand-primary/10 flex items-center justify-center text-brand-primary font-black text-[10px]">
                  {(tech.name || "?").charAt(0).toUpperCase()}
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">
                    {tech.name || "Desconhecido"}
                  </h4>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    {tech.count} Serviços
                  </p>
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                  <span>Receita Gerada</span>
                  <span className="text-slate-900 dark:text-white">
                    Kz {tech.revenue.toLocaleString()}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-brand-primary"
                    style={{ width: `${(tech.revenue / dre.income) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
