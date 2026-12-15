import { describe, it, expect } from 'vitest';
import { auditFinancialAccountBalances, calculateAccountBalances, calculateCashReconciliationSnapshot, getLuandaDateString, matchesTransactionSearch } from '../financialAccounts';
import { FinancialAccount, Transaction } from '../../types';

describe('auditFinancialAccountBalances', () => {
  it('identifica contas cujo saldo materializado coincide com o livro de movimentos', () => {
    const accounts: FinancialAccount[] = [{
      id: 'acc_audit_ok',
      name: 'Conta auditada',
      type: 'banco',
      currency: 'AOA',
      status: 'active',
      openingBalance: 500,
      currentBalance: 1500,
      isInternal: false,
    }];
    const transactions: Transaction[] = [{
      id: 'tx_audit_ok',
      type: 'income',
      amount: 1000,
      date: '2026-12-15',
      category: 'Serviços',
      description: 'Recebimento',
      status: 'completed',
      accountId: 'acc_audit_ok',
    }];
    expect(auditFinancialAccountBalances(accounts, transactions)[0]).toMatchObject({
      storedBalance: 1500,
      ledgerBalance: 1500,
      difference: 0,
      status: 'balanced',
    });
  });

  it('assinala divergências e saldos materializados ausentes sem os corrigir', () => {
    const accounts: FinancialAccount[] = [
      {
        id: 'acc_audit_diff',
        name: 'Conta divergente',
        type: 'banco',
        currency: 'AOA',
        status: 'active',
        openingBalance: 0,
        currentBalance: 900,
        isInternal: false,
      },
      {
        id: 'acc_audit_missing',
        name: 'Conta sem cache',
        type: 'banco',
        currency: 'AOA',
        status: 'active',
        openingBalance: 0,
        currentBalance: undefined as any,
        isInternal: false,
      },
    ];
    const transactions: Transaction[] = [{
      id: 'tx_audit_diff',
      type: 'income',
      amount: 1000,
      date: '2026-12-15',
      category: 'Serviços',
      description: 'Recebimento',
      status: 'completed',
      accountId: 'acc_audit_diff',
    }];
    const audit = auditFinancialAccountBalances(accounts, transactions);
    expect(audit[0]).toMatchObject({ storedBalance: 900, ledgerBalance: 1000, difference: -100, status: 'divergent' });
    expect(audit[1]).toMatchObject({ storedBalance: null, difference: null, status: 'missing_cache' });
  });
});

describe('calculateAccountBalances', () => {
  it('1. Soma correta de transações INCOME menos EXPENSE', () => {
    const accounts: FinancialAccount[] = [
      {
        id: 'acc_teste_1',
        name: 'Conta Teste 1',
        type: 'empresarial',
        currency: 'AOA',
        status: 'active',
        openingBalance: 0,
        currentBalance: 0,
        isInternal: false,
      },
    ];

    const transactions: Transaction[] = [
      {
        id: 'tx_inc_1',
        type: 'income',
        amount: 50000,
        date: '2026-03-01',
        category: 'Vendas',
        description: 'Venda de peças',
        status: 'completed',
        accountId: 'acc_teste_1',
      },
      {
        id: 'tx_exp_1',
        type: 'expense',
        amount: 20000,
        date: '2026-03-02',
        category: 'Fornecedores',
        description: 'Compra de peças',
        status: 'completed',
        accountId: 'acc_teste_1',
      },
    ];

    const balances = calculateAccountBalances(accounts, transactions);

    expect(balances['acc_teste_1'].totalIncome).toBe(50000);
    expect(balances['acc_teste_1'].totalExpense).toBe(20000);
    expect(balances['acc_teste_1'].balance).toBe(30000);
  });

  it('2. initialBalance (openingBalance) da conta é incluído no saldo final', () => {
    const accounts: FinancialAccount[] = [
      {
        id: 'acc_com_saldo',
        name: 'Conta com Saldo Inicial',
        type: 'banco',
        currency: 'AOA',
        status: 'active',
        openingBalance: 100000,
        currentBalance: 100000,
        isInternal: false,
      },
    ];

    const transactions: Transaction[] = [
      {
        id: 'tx_inc_2',
        type: 'income',
        amount: 40000,
        date: '2026-03-01',
        category: 'Serviços',
        description: 'Honorários técnicos',
        status: 'completed',
        accountId: 'acc_com_saldo',
      },
      {
        id: 'tx_exp_2',
        type: 'expense',
        amount: 15000,
        date: '2026-03-02',
        category: 'Utilidades',
        description: 'Pagamento eletricidade',
        status: 'completed',
        accountId: 'acc_com_saldo',
      },
    ];

    const balances = calculateAccountBalances(accounts, transactions);

    // Saldo esperado: 100.000 (inicial) + 40.000 (income) - 15.000 (expense) = 125.000
    expect(balances['acc_com_saldo'].balance).toBe(125000);
    expect(balances['acc_com_saldo'].totalIncome).toBe(40000);
    expect(balances['acc_com_saldo'].totalExpense).toBe(15000);
  });

  it('3. Transações com status PENDING ou CANCELLED NÃO contam no cálculo (só COMPLETED conta)', () => {
    const accounts: FinancialAccount[] = [
      {
        id: 'acc_status',
        name: 'Conta Teste de Status',
        type: 'empresarial',
        currency: 'AOA',
        status: 'active',
        openingBalance: 0,
        currentBalance: 0,
        isInternal: false,
      },
    ];

    const transactions: Transaction[] = [
      {
        id: 'tx_valid_completed',
        type: 'income',
        amount: 35000,
        date: '2026-03-01',
        category: 'Serviços',
        description: 'Venda confirmada',
        status: 'completed',
        accountId: 'acc_status',
      },
      {
        id: 'tx_pending',
        type: 'income',
        amount: 80000,
        date: '2026-03-02',
        category: 'Serviços',
        description: 'Venda aguardando compensação',
        status: 'pending',
        accountId: 'acc_status',
      },
      {
        id: 'tx_cancelled',
        type: 'expense',
        amount: 25000,
        date: '2026-03-03',
        category: 'Material',
        description: 'Despesa rejeitada/cancelada',
        status: 'cancelled',
        accountId: 'acc_status',
      },
    ];

    const balances = calculateAccountBalances(accounts, transactions);

    // Apenas a transação completed (35.000) entra no cálculo
    expect(balances['acc_status'].totalIncome).toBe(35000);
    expect(balances['acc_status'].totalExpense).toBe(0);
    expect(balances['acc_status'].balance).toBe(35000);
  });

  it('4. Múltiplas contas são calculadas de forma independente — transações de uma conta não afetam o saldo de outra', () => {
    const accounts: FinancialAccount[] = [
      {
        id: 'acc_banco_bai',
        name: 'Conta Banco BAI',
        type: 'banco',
        currency: 'AOA',
        status: 'active',
        openingBalance: 50000,
        currentBalance: 50000,
        isInternal: false,
      },
      {
        id: 'acc_caixa_operacional',
        name: 'Caixa de Gestão Operacional',
        type: 'gestao_operacional',
        currency: 'AOA',
        status: 'active',
        openingBalance: 10000,
        currentBalance: 10000,
        isInternal: true,
      },
    ];

    const transactions: Transaction[] = [
      {
        id: 'tx_bai_1',
        type: 'income',
        amount: 30000,
        date: '2026-03-01',
        category: 'Faturação',
        description: 'Transferência de cliente recebida no BAI',
        status: 'completed',
        accountId: 'acc_banco_bai',
      },
      {
        id: 'tx_caixa_1',
        type: 'expense',
        amount: 4000,
        date: '2026-03-02',
        category: 'Transporte',
        description: 'Despesa de transporte paga em dinheiro',
        status: 'completed',
        accountId: 'acc_caixa_operacional',
      },
    ];

    const balances = calculateAccountBalances(accounts, transactions);

    // Conta BAI: saldo inicial (50.000) + income (30.000) = 80.000 (não afetada pelo caixa)
    expect(balances['acc_banco_bai'].balance).toBe(80000);
    expect(balances['acc_banco_bai'].totalIncome).toBe(30000);
    expect(balances['acc_banco_bai'].totalExpense).toBe(0);

    // Caixa Operacional: saldo inicial (10.000) - expense (4.000) = 6.000 (não afetado pelo BAI)
    expect(balances['acc_caixa_operacional'].balance).toBe(6000);
    expect(balances['acc_caixa_operacional'].totalIncome).toBe(0);
    expect(balances['acc_caixa_operacional'].totalExpense).toBe(4000);
  });
});

  it('5. Inclui movimentos do próprio dia quando o ponto de corte está em ISO completo', () => {
    const accounts: FinancialAccount[] = [
      {
        id: 'acc_cutoff',
        name: 'Conta com ponto de corte',
        type: 'empresarial',
        currency: 'AOA',
        status: 'active',
        openingBalance: 0,
        currentBalance: 0,
        isInternal: false,
      },
    ];

    const transactions: Transaction[] = [
      {
        id: 'tx_before_cutoff',
        type: 'income',
        amount: 90000,
        date: '2026-12-12',
        category: 'Serviços',
        description: 'Movimento anterior ao corte',
        status: 'completed',
        accountId: 'acc_cutoff',
      },
      {
        id: 'tx_on_cutoff_day',
        type: 'income',
        amount: 25000,
        date: '2026-12-13',
        category: 'Serviços',
        description: 'Movimento no dia do corte',
        status: 'completed',
        accountId: 'acc_cutoff',
      },
      {
        id: 'tx_after_cutoff',
        type: 'expense',
        amount: -5000,
        date: '2026-12-14',
        category: 'Material',
        description: 'Movimento posterior ao corte',
        status: 'completed',
        accountId: 'acc_cutoff',
      },
    ];

    const balances = calculateAccountBalances(accounts, transactions, {
      cutOffDate: '2026-12-13T10:30:00.000Z',
      balances: { acc_cutoff: 100000 },
    });

    expect(balances.acc_cutoff.balance).toBe(120000);
    expect(balances.acc_cutoff.totalIncome).toBe(25000);
    expect(balances.acc_cutoff.totalExpense).toBe(5000);
  });

  it('6. Mantém o comportamento para ponto de corte no formato YYYY-MM-DD', () => {
    const accounts: FinancialAccount[] = [
      {
        id: 'acc_cutoff_date',
        name: 'Conta com corte por data',
        type: 'empresarial',
        currency: 'AOA',
        status: 'active',
        openingBalance: 0,
        currentBalance: 0,
        isInternal: false,
      },
    ];

    const transactions: Transaction[] = [
      {
        id: 'tx_cutoff_date',
        type: 'income',
        amount: 12000,
        date: '2026-12-13',
        category: 'Serviços',
        description: 'Movimento no dia do corte',
        status: 'completed',
        accountId: 'acc_cutoff_date',
      },
    ];

    const balances = calculateAccountBalances(accounts, transactions, {
      cutOffDate: '2026-12-13',
      balances: { acc_cutoff_date: 30000 },
    });

    expect(balances.acc_cutoff_date.balance).toBe(42000);
  });


describe('getInternalTransferValidationError', () => {
  it('rejeita transferência entre a mesma conta', async () => {
    const { getInternalTransferValidationError } = await import('../financialAccounts');
    expect(getInternalTransferValidationError({
      sourceAccountId: 'acc_1',
      destinationAccountId: 'acc_1',
      amount: 1000,
      reason: 'Reforço de caixa',
    })).toContain('diferente');
  });

  it('rejeita valor zero, negativo ou não numérico', async () => {
    const { getInternalTransferValidationError } = await import('../financialAccounts');
    for (const amount of [0, -100, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(getInternalTransferValidationError({
        sourceAccountId: 'acc_1',
        destinationAccountId: 'acc_2',
        amount,
        reason: 'Transferência',
      })).toContain('superior a zero');
    }
  });

  it('rejeita motivo vazio e aceita transferência válida', async () => {
    const { getInternalTransferValidationError } = await import('../financialAccounts');
    const base = {
      sourceAccountId: 'acc_1',
      destinationAccountId: 'acc_2',
      amount: 1000,
      reason: '   ',
      idempotencyKey: 'req_test_1',
    };
    expect(getInternalTransferValidationError(base)).toContain('motivo');
    expect(getInternalTransferValidationError({ ...base, reason: 'Reforço de caixa', idempotencyKey: 'req_test_1' })).toBeNull();
  });

  it('rejeita uma transferência sem chave de idempotência', async () => {
    const { getInternalTransferValidationError } = await import('../financialAccounts');
    expect(getInternalTransferValidationError({
      sourceAccountId: 'acc_1',
      destinationAccountId: 'acc_2',
      amount: 1000,
      reason: 'Reforço de caixa',
    })).toContain('identificar esta tentativa');
  });
});


describe('calculateCashReconciliationSnapshot', () => {
  it('calcula totais apenas dos movimentos elegíveis do dia e deriva o saldo de abertura', () => {
    const snapshot = calculateCashReconciliationSnapshot(125000, [
      { type: 'income', amount: 50000, status: 'completed' },
      { type: 'expense', amount: -10000, status: 'completed' },
      { type: 'transfer_in', amount: 20000, status: 'completed', isInternalTransfer: true },
      { type: 'transfer_out', amount: -5000, status: 'completed', isInternalTransfer: true },
      { type: 'income', amount: 90000, status: 'pending' },
      { type: 'expense', amount: -7000, status: 'cancelled' },
      { type: 'income', amount: 3000, status: 'completed', isReversal: true },
    ]);

    expect(snapshot.totalCashIncome).toBe(50000);
    expect(snapshot.totalCashExpenses).toBe(10000);
    expect(snapshot.totalTransfersIn).toBe(20000);
    expect(snapshot.totalTransfersOut).toBe(5000);
    expect(snapshot.openingBalance).toBe(70000);
  });

  it('mantém saldo de abertura igual ao saldo esperado quando não há movimentos elegíveis', () => {
    const snapshot = calculateCashReconciliationSnapshot(45000, [
      { type: 'income', amount: 10000, status: 'pending' },
      { type: 'expense', amount: -5000, status: 'cancelled' },
    ]);

    expect(snapshot.openingBalance).toBe(45000);
    expect(snapshot.totalCashIncome).toBe(0);
    expect(snapshot.totalCashExpenses).toBe(0);
  });
});


describe('getLuandaDateString', () => {
  it('usa o dia civil de Luanda em vez do dia UTC', () => {
    expect(getLuandaDateString(new Date('2026-12-14T23:30:00.000Z'))).toBe('2026-12-15');
    expect(getLuandaDateString(new Date('2026-12-14T20:30:00.000Z'))).toBe('2026-12-14');
  });
});


describe('matchesTransactionSearch', () => {
  it('localiza movimentos antigos por descrição, cliente, referência, categoria e valor', () => {
    const movement: Transaction = {
      id: 'movimento-antigo-001',
      type: 'expense',
      amount: 12000,
      date: '2024-02-15',
      category: 'Peças e consumíveis',
      description: 'Compra de rolamentos',
      status: 'completed',
      clientName: 'Draimar',
      reference: 'REC-2024-015',
    };

    expect(matchesTransactionSearch(movement, 'rolamentos')).toBe(true);
    expect(matchesTransactionSearch(movement, 'Draimar')).toBe(true);
    expect(matchesTransactionSearch(movement, 'REC-2024-015')).toBe(true);
    expect(matchesTransactionSearch(movement, 'pecas')).toBe(true);
    expect(matchesTransactionSearch(movement, '12000')).toBe(true);
    expect(matchesTransactionSearch(movement, '2024-02')).toBe(true);
    expect(matchesTransactionSearch(movement, 'cliente inexistente')).toBe(false);
  });

  it('ignora acentos, maiúsculas e separadores de milhares', () => {
    const movement: Transaction = {
      id: 'movimento-002',
      type: 'income',
      amount: 12500,
      date: '2025-06-01',
      category: 'Manutenção',
      description: 'Serviço técnico',
      status: 'completed',
    };

    expect(matchesTransactionSearch(movement, 'MANUTENCAO')).toBe(true);
    expect(matchesTransactionSearch(movement, 'servico tecnico')).toBe(true);
    expect(matchesTransactionSearch(movement, '12.500')).toBe(true);
  });
});
