import fs from 'fs';
import path from 'path';

const appPath = path.join(process.cwd(), 'src/App.tsx');
let appCode = fs.readFileSync(appPath, 'utf8');

appCode = appCode.replace(
  '<FinanceView\n            cutoffSettings={cutoffSettings}\n            transactions={transactions}\n            invoices={invoices}\n            stats={stats}\n            clients={clients}\n            bankBalance={bankBalance}\n            cutoffSettings={cutoffSettings}',
  '<FinanceView\n            cutoffSettings={cutoffSettings}\n            transactions={transactions}\n            invoices={invoices}\n            stats={stats}\n            clients={clients}\n            bankBalance={bankBalance}'
);

fs.writeFileSync(appPath, appCode);
console.log("Fixed double cutoffSettings props again");
