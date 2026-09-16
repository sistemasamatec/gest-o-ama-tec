import fs from 'fs';
import path from 'path';

const appPath = path.join(process.cwd(), 'src/App.tsx');
let appCode = fs.readFileSync(appPath, 'utf8');

const oldStatsStart = '  const stats = useMemo(() => {';
const oldStatsEnd = '    const lowStock = stock.filter((s) => s.quantity <= s.minQuantity).length;';

const newStats = `  const stats = useMemo(() => {
    const inProgress = orders.filter((o) => o.status !== "entrega").length;
    const completed = orders.filter((o) => o.status === "entrega").length;
    const now = new Date();
    const monthStr = \`\${now.getFullYear()}-\${String(now.getMonth() + 1).padStart(2, "0")}\`;

    // Last month calculation
    const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthStr = \`\${lastMonthDate.getFullYear()}-\${String(lastMonthDate.getMonth() + 1).padStart(2, "0")}\`;

    const currentMonthTxs = transactions.filter(t => t.date && typeof t.date === "string" && t.date.startsWith(monthStr));
    const currentMonthBalances = calculateAccountBalances(DEFAULT_ACCOUNTS, currentMonthTxs, cutoffSettings);
    const monthlyRevenue = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (currentMonthBalances[acc.id]?.totalIncome || 0), 0);
    const monthlyExpenses = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (currentMonthBalances[acc.id]?.totalExpense || 0), 0);

    const lastMonthTxs = transactions.filter(t => t.date && typeof t.date === "string" && t.date.startsWith(lastMonthStr));
    const lastMonthBalances = calculateAccountBalances(DEFAULT_ACCOUNTS, lastMonthTxs, cutoffSettings);
    const lastMonthRevenue = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (lastMonthBalances[acc.id]?.totalIncome || 0), 0);
    const lastMonthExpenses = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (lastMonthBalances[acc.id]?.totalExpense || 0), 0);

    const fullBalances = calculateAccountBalances(DEFAULT_ACCOUNTS, transactions, cutoffSettings);
    const totalRevenue = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (fullBalances[acc.id]?.totalIncome || 0), 0);
    const totalExpenses = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (fullBalances[acc.id]?.totalExpense || 0), 0);

    const lowStock = stock.filter((s) => s.quantity <= s.minQuantity).length;`;

// we need to be careful with totalRevenue and totalExpenses replacements because they are further down.

appCode = appCode.replace(
  appCode.substring(
    appCode.indexOf('  const stats = useMemo(() => {'),
    appCode.indexOf('    const lowStock = stock.filter((s) => s.quantity <= s.minQuantity).length;') + '    const lowStock = stock.filter((s) => s.quantity <= s.minQuantity).length;'.length
  ),
  newStats
);

appCode = appCode.replace(
`    const totalRevenue = transactions
      .filter((t) => t.type === "income")
      .reduce((acc, curr) => acc + (curr.amount || 0), 0);
    const totalExpenses = transactions
      .filter((t) => t.type === "expense")
      .reduce((acc, curr) => acc + (curr.amount || 0), 0);`,
''
); // remove the old ones further down

// And update the dependency array of the useMemo
appCode = appCode.replace(
  /  \}, \[orders, transactions, stock, clients\]\);/g,
  '  }, [orders, transactions, stock, clients, cutoffSettings]);'
);

fs.writeFileSync(appPath, appCode);
console.log("Replaced stats");
