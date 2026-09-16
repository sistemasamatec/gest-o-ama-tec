import fs from 'fs';
import path from 'path';

const dbPath = path.join(process.cwd(), 'src/components/Dashboard.tsx');
let dbCode = fs.readFileSync(dbPath, 'utf8');

if (!dbCode.includes('import { calculateAccountBalances, DEFAULT_ACCOUNTS } from "../lib/financialAccounts";')) {
  dbCode = dbCode.replace(
    'import React, { useState, useMemo } from "react";',
    'import React, { useState, useMemo } from "react";\nimport { calculateAccountBalances, DEFAULT_ACCOUNTS } from "../lib/financialAccounts";'
  );
}

if (!dbCode.includes('cutoffSettings?:')) {
  dbCode = dbCode.replace(
    'bankBalance: number;',
    'bankBalance: number;\n  cutoffSettings?: { cutOffDate: string, balances: Record<string, number> };'
  );
  dbCode = dbCode.replace(
    '  bankBalance,',
    '  bankBalance,\n  cutoffSettings,'
  );
}

const oldWeekly = `    const weekly = realTransactions
      .filter(
        (t) =>
          t.type === "income" &&
          new Date(t.date) >= startOfWeek &&
          new Date(t.date) <= endOfWeek,
      )
      .reduce((sum, t) => sum + (t.amount || 0), 0);

    const yearly = realTransactions
      .filter(
        (t) =>
          t.type === "income" &&
          new Date(t.date) >= startOfYear &&
          new Date(t.date) <= endOfYear,
      )
      .reduce((sum, t) => sum + (t.amount || 0), 0);`;

const newWeekly = `    const weeklyTxs = realTransactions.filter(t => new Date(t.date) >= startOfWeek && new Date(t.date) <= endOfWeek);
    const weeklyBals = calculateAccountBalances(DEFAULT_ACCOUNTS, weeklyTxs, cutoffSettings);
    const weekly = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (weeklyBals[acc.id]?.totalIncome || 0), 0);

    const yearlyTxs = realTransactions.filter(t => new Date(t.date) >= startOfYear && new Date(t.date) <= endOfYear);
    const yearlyBals = calculateAccountBalances(DEFAULT_ACCOUNTS, yearlyTxs, cutoffSettings);
    const yearly = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (yearlyBals[acc.id]?.totalIncome || 0), 0);`;

dbCode = dbCode.replace(oldWeekly, newWeekly);

const oldChart = `    return last7Days.map((date) => {
      const dayRevenue = transactions
        .filter((t) => t.date === date && t.type === "income")
        .reduce((sum, t) => sum + (t.amount || 0), 0);

      // Date 7 days ago for comparison
      const prevD = new Date(date);
      prevD.setDate(prevD.getDate() - 7);
      const prevDateStr = prevD.toISOString().split("T")[0];

      const prevDayRevenue = transactions
        .filter((t) => t.date === prevDateStr && t.type === "income")
        .reduce((sum, t) => sum + (t.amount || 0), 0);`;

const newChart = `    return last7Days.map((date) => {
      const dayTxs = transactions.filter(t => t.date === date);
      const dayBals = calculateAccountBalances(DEFAULT_ACCOUNTS, dayTxs, cutoffSettings);
      const dayRevenue = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (dayBals[acc.id]?.totalIncome || 0), 0);

      // Date 7 days ago for comparison
      const prevD = new Date(date);
      prevD.setDate(prevD.getDate() - 7);
      const prevDateStr = prevD.toISOString().split("T")[0];

      const prevDayTxs = transactions.filter(t => t.date === prevDateStr);
      const prevDayBals = calculateAccountBalances(DEFAULT_ACCOUNTS, prevDayTxs, cutoffSettings);
      const prevDayRevenue = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (prevDayBals[acc.id]?.totalIncome || 0), 0);`;

dbCode = dbCode.replace(oldChart, newChart);

// Also need to add cutoffSettings to dependency arrays of useMemo
dbCode = dbCode.replace(
  '  }, [realTransactions]);',
  '  }, [realTransactions, cutoffSettings]);'
);
dbCode = dbCode.replace(
  '  }, [transactions]);',
  '  }, [transactions, cutoffSettings]);'
);

fs.writeFileSync(dbPath, dbCode);
console.log("Updated Dashboard.tsx");
