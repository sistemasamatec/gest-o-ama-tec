import fs from 'fs';
import path from 'path';

const opPath = path.join(process.cwd(), 'src/components/OperationalAccountsView.tsx');
let opCode = fs.readFileSync(opPath, 'utf8');

opCode = opCode.replace(
  't.status === "estornado" ||\n        t.status === "anulado" ||',
  '(t.status as string) === "estornado" ||\n        (t.status as string) === "anulado" ||'
);

fs.writeFileSync(opPath, opCode);
console.log("Fixed status TS errors");
