import fs from 'fs';
import path from 'path';

const fnPath = path.join(process.cwd(), 'src/components/FinanceView.tsx');
let fnCode = fs.readFileSync(fnPath, 'utf8');

if (!fnCode.includes('cutoffSettings?:')) {
  fnCode = fnCode.replace(
    'bankBalance: number;',
    'bankBalance: number;\n  cutoffSettings?: { cutOffDate: string, balances: Record<string, number> };'
  );
  fnCode = fnCode.replace(
    '  bankBalance,',
    '  bankBalance,\n  cutoffSettings,'
  );
}

// Ensure the chart filters by cutoffDate
const chartTxFilterOld = `    transactions.forEach(t => {
      if (t.isInternalTransfer || t.type === "transfer_in" || t.type === "transfer_out") return;`;

const chartTxFilterNew = `    transactions.forEach(t => {
      if (t.isInternalTransfer || t.type === "transfer_in" || t.type === "transfer_out") return;
      if (cutoffSettings?.cutOffDate && t.date < cutoffSettings.cutOffDate) return; // Respect cutoff`;

fnCode = fnCode.replace(chartTxFilterOld, chartTxFilterNew);

const chartPayrollFilterOld = `    payrolls.forEach(p => {
      const pCreatedAt = safeStringDate(p.createdAt);
      if (!pCreatedAt || !pCreatedAt.startsWith(selectedFluxoPeriod)) return;`;

const chartPayrollFilterNew = `    payrolls.forEach(p => {
      const pCreatedAt = safeStringDate(p.createdAt);
      if (!pCreatedAt || !pCreatedAt.startsWith(selectedFluxoPeriod)) return;
      if (cutoffSettings?.cutOffDate && pCreatedAt < cutoffSettings.cutOffDate) return;`;

fnCode = fnCode.replace(chartPayrollFilterOld, chartPayrollFilterNew);

// What about the starting balance of the chart? 
// let runningBalance = bankBalance - fluxoData.reduce((sum, d) => sum + d.saldo, 0); 
// This is exactly correct now, because bankBalance is current, and fluxoData only contains changes since cutoff. 
// Wait, if cutoff was last month, then bankBalance - fluxoData gives start of THIS month.
// What if cutoff was mid-month? Then start of THIS month according to the chart would be bankBalance - (changes since cutoff). So it starts at the cutoff balance. Perfect!

// And update the useMemo deps
fnCode = fnCode.replace(
  '  }, [transactions, payrolls, selectedFluxoPeriod, fluxoTechnicianFilter]);',
  '  }, [transactions, payrolls, selectedFluxoPeriod, fluxoTechnicianFilter, cutoffSettings]);'
);

fs.writeFileSync(fnPath, fnCode);
console.log("Updated FinanceView.tsx");
