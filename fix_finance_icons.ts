import fs from 'fs';
import path from 'path';

const fvPath = path.join(process.cwd(), 'src/components/FinanceView.tsx');
let fvCode = fs.readFileSync(fvPath, 'utf8');

// Import Undo2
if (!fvCode.includes('Undo2')) {
  fvCode = fvCode.replace('Trash2,', 'Trash2, Undo2,');
}

// Replace in transaction row
fvCode = fvCode.replace(
  'title="Eliminar"\n                    >\n                      <Trash2 size={14} />',
  'title="Estornar Transação"\n                    >\n                      <Undo2 size={14} />'
);

fs.writeFileSync(fvPath, fvCode);

// App.tsx message update
const appPath = path.join(process.cwd(), 'src/App.tsx');
let appCode = fs.readFileSync(appPath, 'utf8');
appCode = appCode.replace(
  'Tem certeza de que deseja eliminar este registo? Esta acção não pode ser desfeita.',
  'Tem certeza de que deseja anular/estornar este registo? Será gerado um documento de estorno para manter a rastreabilidade.'
);
fs.writeFileSync(appPath, appCode);

console.log("Updated Finance Icons and Delete Confirm Message");
