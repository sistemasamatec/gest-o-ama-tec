import fs from 'fs';
import path from 'path';

const appPath = path.join(process.cwd(), 'src/App.tsx');
let appCode = fs.readFileSync(appPath, 'utf8');

// Dashboard is called in a few places in App.tsx
appCode = appCode.replace(/bankBalance=\{bankBalance\}/g, 'bankBalance={bankBalance}\n            cutoffSettings={cutoffSettings}');

fs.writeFileSync(appPath, appCode);
console.log("Updated Dashboard props in App.tsx");
