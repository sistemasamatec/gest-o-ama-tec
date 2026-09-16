import fs from 'fs';
import path from 'path';

const appPath = path.join(process.cwd(), 'src/App.tsx');
let appCode = fs.readFileSync(appPath, 'utf8');

appCode = appCode.replace(/<FinanceView\n            transactions=\{transactions\}/g, '<FinanceView\n            cutoffSettings={cutoffSettings}\n            transactions={transactions}');
appCode = appCode.replace(/<FinanceView\n              transactions=\{transactions\}/g, '<FinanceView\n              cutoffSettings={cutoffSettings}\n              transactions={transactions}');

fs.writeFileSync(appPath, appCode);
console.log("Updated FinanceView props again");
