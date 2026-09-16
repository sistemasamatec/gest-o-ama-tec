import fs from 'fs';
import path from 'path';

const appPath = path.join(process.cwd(), 'src/App.tsx');
let appCode = fs.readFileSync(appPath, 'utf8');

// FinanceView is called in a few places in App.tsx
appCode = appCode.replace(/<FinanceView\n              transactions=\{transactions\}/g, '<FinanceView\n              cutoffSettings={cutoffSettings}\n              transactions={transactions}');

// Sometimes it's passed differently
appCode = appCode.replace(/bankBalance=\{bankBalance\}\n              transactions=\{transactions\}/g, 'bankBalance={bankBalance}\n              cutoffSettings={cutoffSettings}\n              transactions={transactions}');

fs.writeFileSync(appPath, appCode);
console.log("Updated FinanceView props in App.tsx");
