import fs from 'fs';
import path from 'path';

const appPath = path.join(process.cwd(), 'src/App.tsx');
let appCode = fs.readFileSync(appPath, 'utf8');

// Update bankBalance
const oldBankBalance = `  const bankBalance = useMemo(() => {
    const totalIncome = transactions
      .filter((t) => t.type === "income")
      .reduce((acc, t) => acc + (t.amount || 0), 0);
    const totalExpense = transactions
      .filter((t) => t.type === "expense")
      .reduce((acc, t) => acc + (t.amount || 0), 0);
    return totalIncome - totalExpense;
  }, [transactions]);`;

const newBankBalance = `  const bankBalance = useMemo(() => {
    const balances = calculateAccountBalances(DEFAULT_ACCOUNTS, transactions, cutoffSettings);
    return DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (balances[acc.id]?.balance || 0), 0);
  }, [transactions, cutoffSettings]);`;

appCode = appCode.replace(oldBankBalance, newBankBalance);

fs.writeFileSync(appPath, appCode);
console.log("Replaced bankBalance");
