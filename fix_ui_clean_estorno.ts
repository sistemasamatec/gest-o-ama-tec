import fs from 'fs';
import path from 'path';

// Clean in FinanceView
const fvPath = path.join(process.cwd(), 'src/components/FinanceView.tsx');
let fvCode = fs.readFileSync(fvPath, 'utf8');
fvCode = fvCode.replace(
  /\{t\.description\}/g,
  "{t.description?.replace(/^(?:\\[ESTORNO\\]\\s*)+/gi, '[ESTORNO] ')}"
);
fs.writeFileSync(fvPath, fvCode);

// Clean in OperationalAccountsView
const ovPath = path.join(process.cwd(), 'src/components/OperationalAccountsView.tsx');
let ovCode = fs.readFileSync(ovPath, 'utf8');
ovCode = ovCode.replace(
  /\{tx\.description\}/g,
  "{tx.description?.replace(/^(?:\\[ESTORNO\\]\\s*)+/gi, '[ESTORNO] ')}"
);
// And for the modal in OperationalAccountsView:
ovCode = ovCode.replace(
  /\{correctingTx\.description\}/g,
  "{correctingTx.description?.replace(/^(?:\\[ESTORNO\\]\\s*)+/gi, '[ESTORNO] ')}"
);
fs.writeFileSync(ovPath, ovCode);

console.log("Cleaned ESTORNO UI");
