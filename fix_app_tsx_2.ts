import fs from 'fs';
import path from 'path';

const appPath = path.join(process.cwd(), 'src/App.tsx');
let appCode = fs.readFileSync(appPath, 'utf8');

const hookFetch = `
  // Fetch Cutoff Settings globally
  useEffect(() => {
    if (!user?.uid) return;
    
    const docRef = doc(db, "settings", "treasury_settings");
    const unsubscribe = onSnapshot(docRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.cutOffDate && data.balances) {
          setCutoffSettings({
            cutOffDate: data.cutOffDate,
            balances: data.balances
          });
        } else {
          setCutoffSettings(undefined);
        }
      } else {
        setCutoffSettings(undefined);
      }
    }, (error) => {
      console.warn("Erro ao ler treasury_settings globalmente:", error);
    });
    
    return () => unsubscribe();
  }, [user?.uid]);
`;

if (!appCode.includes('// Fetch Cutoff Settings globally')) {
  appCode = appCode.replace(
    '// Reconciliação automática / auto-heal em background ao iniciar a sessão (Fase 4/5)',
    hookFetch + '\n  // Reconciliação automática / auto-heal em background ao iniciar a sessão (Fase 4/5)'
  );
}

fs.writeFileSync(appPath, appCode);
console.log("Added cutoffSettings fetch");
