import fs from 'fs';
import path from 'path';

const appPath = path.join(process.cwd(), 'src/App.tsx');
let appCode = fs.readFileSync(appPath, 'utf8');

// 1. Add state for cutoffSettings
if (!appCode.includes('const [cutoffSettings, setCutoffSettings] = useState')) {
  appCode = appCode.replace(
    'const [isDesktop, setIsDesktop] = useState(',
    'const [cutoffSettings, setCutoffSettings] = useState<{ cutOffDate: string, balances: Record<string, number> } | undefined>(undefined);\n  const [isDesktop, setIsDesktop] = useState('
  );
}

fs.writeFileSync(appPath, appCode);
console.log("Added cutoffSettings state");
