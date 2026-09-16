import fs from 'fs';
import path from 'path';

const opPath = path.join(process.cwd(), 'src/components/OperationalAccountsView.tsx');
let opCode = fs.readFileSync(opPath, 'utf8');

// Put avgDailyIncome and avgDailyExpense back just as local stats so it compiles, or replace the UI cards.
// Replacing the UI cards makes more sense if the user doesn't want moving averages.
const oldReturn = `      pendingPayables,
      projectedBalance,
      avgDailyIncome,
      avgDailyExpense,
    };`;
const newReturn = `      pendingPayables,
      projectedBalance,
    };`;
opCode = opCode.replace(oldReturn, newReturn);

const oldUIStats = `<div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <span className="text-slate-400 text-xs block">Recebimentos Médios Diários:</span>
              <span className="text-lg font-bold font-mono text-emerald-600">{formatCurrency(metrics.avgDailyIncome)} / dia</span>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <span className="text-slate-400 text-xs block">Despesas Médias Diárias:</span>
              <span className="text-lg font-bold font-mono text-rose-600">{formatCurrency(metrics.avgDailyExpense)} / dia</span>
            </div>
            <div className="p-4 rounded-xl bg-slate-900 text-white border border-slate-800">
              <span className="text-slate-400 text-xs block">Saldo Estimado ({projectionDays} dias):</span>
              <span className={\`text-lg font-bold font-mono \${metrics.projectedBalance >= 0 ? "text-emerald-400" : "text-rose-400"}\`}>
                {formatCurrency(metrics.projectedBalance)}
              </span>
            </div>`;
const newUIStats = `<div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <span className="text-slate-400 text-xs block">Recebimentos Pendentes:</span>
              <span className="text-lg font-bold font-mono text-emerald-600">{formatCurrency(metrics.pendingReceivables)}</span>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <span className="text-slate-400 text-xs block">Salários a Pagar:</span>
              <span className="text-lg font-bold font-mono text-rose-600">{formatCurrency(metrics.pendingPayables)}</span>
            </div>
            <div className="p-4 rounded-xl bg-slate-900 text-white border border-slate-800">
              <span className="text-slate-400 text-xs block">Saldo Estimado (Projetado):</span>
              <span className={\`text-lg font-bold font-mono \${metrics.projectedBalance >= 0 ? "text-emerald-400" : "text-rose-400"}\`}>
                {formatCurrency(metrics.projectedBalance)}
              </span>
            </div>`;
opCode = opCode.replace(oldUIStats, newUIStats);

fs.writeFileSync(opPath, opCode);
console.log("Fixed op view metrics");
