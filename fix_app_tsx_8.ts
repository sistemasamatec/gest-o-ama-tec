import fs from 'fs';
import path from 'path';

const appPath = path.join(process.cwd(), 'src/App.tsx');
let appCode = fs.readFileSync(appPath, 'utf8');

appCode = appCode.replace(
  '<AiManagerModal\n          bankBalance={bankBalance}\n            cutoffSettings={cutoffSettings}\n          stats={stats}',
  '<AiManagerModal\n          bankBalance={bankBalance}\n          stats={stats}'
);

fs.writeFileSync(appPath, appCode);
console.log("Fixed AiManagerModal props");
