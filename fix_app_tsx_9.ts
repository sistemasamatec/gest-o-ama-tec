import fs from 'fs';
import path from 'path';

const appPath = path.join(process.cwd(), 'src/App.tsx');
let appCode = fs.readFileSync(appPath, 'utf8');

appCode = appCode.replace(
  'bankBalance={bankBalance}\n            cutoffSettings={cutoffSettings}',
  'bankBalance={bankBalance}'
);

fs.writeFileSync(appPath, appCode);
console.log("Fixed double cutoffSettings props");
