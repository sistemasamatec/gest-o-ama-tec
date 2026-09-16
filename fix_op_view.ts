import fs from 'fs';
import path from 'path';

const opPath = path.join(process.cwd(), 'src/components/OperationalAccountsView.tsx');
let opCode = fs.readFileSync(opPath, 'utf8');

const oldProjMath = `    // 6. Projected Balance
    const daysInMonthElapsed = Math.max(1, new Date().getDate());
    const avgDailyIncome = monthIncome / daysInMonthElapsed;
    const avgDailyExpense = monthExpense / daysInMonthElapsed;
    const projectedCashDelta = (avgDailyIncome - avgDailyExpense) * projectionDays;
    const projectedBalance = totalBalance + projectedCashDelta + pendingReceivables - pendingPayables;`;

const newProjMath = `    // 6. Projected Balance (Simplified: Current Balance + Receivables - Payables)
    const projectedBalance = totalBalance + pendingReceivables - pendingPayables;`;

opCode = opCode.replace(oldProjMath, newProjMath);

// Now update the UI text
const oldProjUI = `<div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Saldo Projetado
            </span>
            <select
              value={projectionDays}
              onChange={(e) => setProjectionDays(Number(e.target.value) as any)}
              className="bg-slate-800 text-[10px] text-cyan-400 border border-slate-700 rounded px-1.5 py-0.5 font-bold outline-none cursor-pointer"
            >
              <option value={7}>7 dias</option>
              <option value={15}>15 dias</option>
              <option value={30}>30 dias</option>
              <option value={60}>60 dias</option>
              <option value={90}>90 dias</option>
            </select>
          </div>
          <div className={\`text-2xl font-black font-mono \${metrics.projectedBalance >= 0 ? "text-emerald-400" : "text-rose-400"}\`}>
            {formatCurrency(metrics.projectedBalance)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Média móvel + recebimentos pendentes − despesas programadas
          </p>`;

const newProjUI = `<div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Saldo Projetado
            </span>
          </div>
          <div className={\`text-2xl font-black font-mono \${metrics.projectedBalance >= 0 ? "text-emerald-400" : "text-rose-400"}\`}>
            {formatCurrency(metrics.projectedBalance)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Saldo Atual + Faturas a Receber − Salários a Pagar
          </p>`;

opCode = opCode.replace(oldProjUI, newProjUI);

fs.writeFileSync(opPath, opCode);
console.log("Replaced Saldo Projetado in OperationalAccountsView");
