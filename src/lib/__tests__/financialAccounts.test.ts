import { describe, it, expect, vi } from 'vitest';
import {
  calculateAccountBalances,
  getTransactionReversalDetails,
  isValidTransaction,
  isTransactionReversal,
  isTransactionCancelledOrReversed,
  getReversedOriginalTransactionIds,
  filterValidTransactions,
  reassignTransactionAccount,
} from '../financialAccounts';
import { FinancialAccount, Transaction } from '../../types';

vi.mock('firebase/firestore', async () => {
  const actual = await vi.importActual<any>('firebase/firestore');
  return {
    ...actual,
    collection: (_db: any, name: string) => ({ __col: name }),
    doc: (refOrDb: any, colOrId?: string, maybeId?: string) => {
      if (refOrDb && refOrDb.__col) {
        return { __col: refOrDb.__col, id: colOrId || 'auto_id' };
      }
      return { __col: colOrId, id: maybeId || 'auto_id' };
    },
    getDoc: async (ref: any) => {
      const store = globalThis.__mockTxStore as Record<string, any> | undefined;
      const key = `${ref.__col}/${ref.id}`;
      const data = store?.[key];
      return { exists: () => Boolean(data), id: ref.id, data: () => data };
    },
    writeBatch: () => {
      const ops: any[] = [];
      return {
        update: (ref: any, data: any) => ops.push({ op: 'update', ref, data }),
        set: (ref: any, data: any, opts?: any) => ops.push({ op: 'set', ref, data, opts }),
        commit: async () => {
          const store = globalThis.__mockOpsLog as any[] | undefined;
          if (store) store.push(...ops);
        },
      };
    },
    increment: (n: number) => ({ __inc: n }),
    serverTimestamp: () => 'SERVER_TS',
  };
});

declare global {
  // eslint-disable-next-line no-var
  var __mockTxStore: Record<string, any> | undefined;
  // eslint-disable-next-line no-var
  var __mockOpsLog: any[] | undefined;
}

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

  it('5. Estorno de receita sem campo status (caso +150.000 / -150.000 / +15.000) não desconta duas vezes', () => {
    const accounts: FinancialAccount[] = [
      {
        id: 'acc_emp',
        name: 'Conta Empresarial',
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
        id: 'tx_wrong_150k',
        type: 'income',
        amount: 150000,
        date: '2026-12-15',
        category: 'Vendas de peça ocasião',
        description: 'Venda bomba maquina midea',
        status: 'estornado',
        accountId: 'acc_emp',
      },
      {
        id: 'tx_rev_150k',
        type: 'expense',
        amount: 150000,
        date: '2026-12-16',
        category: 'Estorno',
        description: '[ESTORNO] Venda bomba maquina midea',
        isReversal: true,
        originalTransactionId: 'tx_wrong_150k',
        accountId: 'acc_emp',
        // propositadamente sem campo status (documentos legados já gravados no Firestore)
      },
      {
        id: 'tx_valid_15k',
        type: 'income',
        amount: 15000,
        date: '2026-12-15',
        category: 'Venda peças ocasião',
        description: 'Venda bomba de drenagem maquina midea',
        accountId: 'acc_emp',
        // transação legada válida sem campo status
      },
    ];

    const balances = calculateAccountBalances(accounts, transactions);

    expect(balances['acc_emp'].totalIncome).toBe(15000);
    expect(balances['acc_emp'].totalExpense).toBe(0);
    expect(balances['acc_emp'].balance).toBe(15000);
  });

  it('6. Estorno de despesa (sem status e com status completed) é excluído do saldo', () => {
    const accounts: FinancialAccount[] = [
      {
        id: 'acc_emp',
        name: 'Conta Empresarial',
        type: 'empresarial',
        currency: 'AOA',
        status: 'active',
        openingBalance: 100000,
        currentBalance: 100000,
        isInternal: false,
      },
    ];

    const transactions: Transaction[] = [
      {
        id: 'tx_exp_orig_1',
        type: 'expense',
        amount: 40000,
        date: '2026-12-10',
        category: 'Material',
        description: 'Compra errada 1',
        status: 'estornado',
        reversed: true,
        accountId: 'acc_emp',
      },
      {
        id: 'tx_exp_rev_1',
        type: 'income',
        amount: 40000,
        date: '2026-12-11',
        category: 'Estorno',
        description: '[ESTORNO] Compra errada 1',
        isReversal: true,
        originalTransactionId: 'tx_exp_orig_1',
        accountId: 'acc_emp',
      },
      {
        id: 'tx_exp_orig_2',
        type: 'expense',
        amount: 25000,
        date: '2026-12-12',
        category: 'Material',
        description: 'Compra errada 2',
        reversalTransactionId: 'tx_exp_rev_2',
        status: 'estornado',
        accountId: 'acc_emp',
      },
      {
        id: 'tx_exp_rev_2',
        type: 'income',
        amount: 25000,
        date: '2026-12-12',
        category: 'Estorno',
        description: '[ESTORNO] Compra errada 2',
        isReversal: true,
        status: 'completed',
        isIvaDeductible: false,
        originalTransactionId: 'tx_exp_orig_2',
        accountId: 'acc_emp',
      },
      {
        id: 'tx_exp_valid',
        type: 'expense',
        amount: 28000,
        date: '2026-12-16',
        category: 'Outros',
        description: 'Compra cadeira para escritório',
        status: 'approved',
        accountId: 'acc_emp',
      },
    ];

    const balances = calculateAccountBalances(accounts, transactions);

    expect(balances['acc_emp'].totalIncome).toBe(0);
    expect(balances['acc_emp'].totalExpense).toBe(28000);
    expect(balances['acc_emp'].balance).toBe(72000);
  });
});

describe('isTransactionReversal / isTransactionCancelledOrReversed / isValidTransaction', () => {
  const base: Transaction = {
    id: 'tx_1',
    type: 'expense',
    amount: 10000,
    date: '2026-12-16',
    category: 'Outros',
    description: 'Movimento normal',
  };

  it('identifica contrapartidas de estorno pelos diferentes marcadores', () => {
    expect(isTransactionReversal({ ...base, isReversal: true })).toBe(true);
    expect(isTransactionReversal({ ...base, originalTransactionId: 'orig_1' })).toBe(true);
    expect(isTransactionReversal({ ...base, reversesTransactionId: 'orig_1' } as Transaction)).toBe(true);
    expect(
      isTransactionReversal({ ...base, category: 'Estorno', description: '[ESTORNO] Venda duplicada' }),
    ).toBe(true);

    // Não marca falsos positivos quando falta o prefixo [ESTORNO] ou o marcador
    expect(isTransactionReversal({ ...base, category: 'Estorno', description: 'Devolução manual cliente' })).toBe(false);
    expect(isTransactionReversal({ ...base, category: 'Vendas', description: 'Venda normal' })).toBe(false);
    expect(isTransactionReversal(null)).toBe(false);
    expect(isTransactionReversal(undefined)).toBe(false);
  });

  it('identifica originais estornadas, anuladas, canceladas ou rejeitadas', () => {
    expect(isTransactionCancelledOrReversed({ ...base, reversed: true })).toBe(true);
    expect(isTransactionCancelledOrReversed({ ...base, reversalTransactionId: 'rev_1' })).toBe(true);
    expect(isTransactionCancelledOrReversed({ ...base, status: 'estornado' })).toBe(true);
    expect(isTransactionCancelledOrReversed({ ...base, status: 'anulado' })).toBe(true);
    expect(isTransactionCancelledOrReversed({ ...base, status: 'cancelled' })).toBe(true);
    expect(isTransactionCancelledOrReversed({ ...base, status: 'cancelado' })).toBe(true);
    expect(isTransactionCancelledOrReversed({ ...base, status: 'rejected' })).toBe(true);

    expect(isTransactionCancelledOrReversed({ ...base, status: 'pending' })).toBe(false);
    expect(isTransactionCancelledOrReversed({ ...base, status: 'approved' })).toBe(false);
    expect(isTransactionCancelledOrReversed({ ...base, status: 'completed' })).toBe(false);
    expect(isTransactionCancelledOrReversed({ ...base })).toBe(false);
  });

  it('valida corretamente transações ativas, pendentes, legadas e estornos', () => {
    expect(isValidTransaction({ ...base })).toBe(true); // legada sem status
    expect(isValidTransaction({ ...base, status: 'completed' })).toBe(true);
    expect(isValidTransaction({ ...base, status: 'approved' })).toBe(true);

    expect(isValidTransaction({ ...base, status: 'pending' })).toBe(false);
    expect(isValidTransaction({ ...base, status: 'pendente' } as unknown as Transaction)).toBe(false);
    expect(isValidTransaction({ ...base, isReversal: true })).toBe(false);
    expect(isValidTransaction({ ...base, status: 'estornado' })).toBe(false);
    expect(isValidTransaction({ ...base, reversed: true })).toBe(false);
    expect(isValidTransaction({ ...base, reversalTransactionId: 'rev_1' })).toBe(false);
    expect(isValidTransaction(null)).toBe(false);
  });

  it('neutraliza original órfã com estorno ligado por originalTransactionId sem flags no original', () => {
    const accounts: FinancialAccount[] = [
      {
        id: 'conta_empresarial',
        name: 'Conta Empresarial',
        type: 'empresarial',
        currency: 'AOA',
        status: 'active',
        openingBalance: 0,
        currentBalance: 0,
        isInternal: false,
      },
    ];
    const txs: Transaction[] = [
      {
        id: 'orig_150k',
        type: 'income',
        amount: 150000,
        date: '2026-12-15',
        category: 'Vendas de Peça Ocasião',
        description: 'Venda bomba maquina midea',
        accountId: 'conta_empresarial',
      },
      {
        id: 'rev_150k',
        type: 'expense',
        amount: 150000,
        date: '2026-12-16',
        category: 'Estorno',
        description: '[ESTORNO] Venda bomba maquina midea',
        accountId: 'conta_empresarial',
        originalTransactionId: 'orig_150k',
      },
      {
        id: 'ok_15k',
        type: 'income',
        amount: 15000,
        date: '2026-12-15',
        category: 'Vendas de Peça Ocasião',
        description: 'Venda bomba de drenagem maquina midea',
        accountId: 'conta_empresarial',
      },
    ];

    const reversedIds = getReversedOriginalTransactionIds(txs);
    expect(reversedIds.has('orig_150k')).toBe(true);
    expect(isValidTransaction(txs[0], reversedIds)).toBe(false);
    expect(isValidTransaction(txs[1], reversedIds)).toBe(false);
    expect(isValidTransaction(txs[2], reversedIds)).toBe(true);

    const balances = calculateAccountBalances(accounts, txs);
    expect(balances['conta_empresarial'].totalIncome).toBe(15000);
    expect(balances['conta_empresarial'].totalExpense).toBe(0);
    expect(balances['conta_empresarial'].balance).toBe(15000);
  });

  it('emparelha estorno legado sem ID apenas 1-para-1 e preserva relançamento válido quando já existe original marcada', () => {
    const accounts: FinancialAccount[] = [
      {
        id: 'conta_empresarial',
        name: 'Conta Empresarial',
        type: 'empresarial',
        currency: 'AOA',
        status: 'active',
        openingBalance: 0,
        currentBalance: 0,
        isInternal: false,
      },
    ];
    // Caso 1: original sem flags + estorno legado sem originalTransactionId/isReversal
    const unlinkedTxs: Transaction[] = [
      {
        id: 'orig_1',
        type: 'income',
        amount: 150000,
        date: '2026-12-15',
        category: 'Vendas',
        description: 'Venda bomba maquina midea',
        paymentMethod: 'Transferência',
        accountId: 'conta_empresarial',
      },
      {
        id: 'rev_legacy',
        type: 'expense',
        amount: 150000,
        date: '2026-12-16',
        category: 'Estorno',
        description: '[ESTORNO] Venda bomba maquina midea',
        paymentMethod: 'Transferência',
        accountId: 'conta_empresarial',
      },
      {
        id: 'valid_reentry',
        type: 'income',
        amount: 150000,
        date: '2026-12-17',
        category: 'Vendas',
        description: 'Venda bomba maquina midea',
        paymentMethod: 'Transferência',
        accountId: 'conta_empresarial',
      },
    ];
    const ids1 = getReversedOriginalTransactionIds(unlinkedTxs);
    expect(ids1.has('orig_1')).toBe(true);
    expect(ids1.has('valid_reentry')).toBe(false);
    expect(calculateAccountBalances(accounts, unlinkedTxs)['conta_empresarial'].totalIncome).toBe(150000);

    // Caso 2: original já marcada como estornada + estorno legado + relançamento idêntico -> relançamento fica ativo
    const alreadyMarkedTxs: Transaction[] = [
      { ...unlinkedTxs[0], id: 'orig_marked', status: 'estornado' },
      { ...unlinkedTxs[1], id: 'rev_legacy_2' },
      { ...unlinkedTxs[2], id: 'reentry_keep', date: '2026-12-16' },
    ];
    const ids2 = getReversedOriginalTransactionIds(alreadyMarkedTxs);
    expect(isTransactionCancelledOrReversed(alreadyMarkedTxs[0], ids2)).toBe(true);
    expect(isValidTransaction(alreadyMarkedTxs[0], ids2)).toBe(false);
    expect(ids2.has('reentry_keep')).toBe(false);
    expect(isValidTransaction(alreadyMarkedTxs[2], ids2)).toBe(true);
    expect(calculateAccountBalances(accounts, alreadyMarkedTxs)['conta_empresarial'].totalIncome).toBe(150000);
  });

  it('classifica estornos de despesa com prefixo [ESTORNO] noutra categoria ou sourceType reversal e ignora-os nas receitas', () => {
    const accounts: FinancialAccount[] = [
      {
        id: 'conta_empresarial',
        name: 'Conta Empresarial',
        type: 'empresarial',
        currency: 'AOA',
        status: 'active',
        openingBalance: 0,
        currentBalance: 0,
        isInternal: false,
      },
    ];
    const expRevMaterial: Transaction = {
      ...base,
      id: 'rev_mat',
      type: 'income',
      amount: 50000,
      category: 'Material',
      description: '[ESTORNO] Compra cabo rede',
      accountId: 'conta_empresarial',
    };
    const expRevAdjust: Transaction = {
      ...base,
      id: 'rev_adj',
      type: 'income',
      amount: 30000,
      category: 'Ajuste / Estorno',
      description: '[ESTORNO] Compra ferramenta',
      accountId: 'conta_empresarial',
    };
    const expRevSource: Transaction = {
      ...base,
      id: 'rev_src',
      type: 'income',
      amount: 20000,
      category: 'Outros',
      description: 'Anulação de compra',
      sourceType: 'reversal',
      accountId: 'conta_empresarial',
    } as unknown as Transaction;

    expect(isTransactionReversal(expRevMaterial)).toBe(true);
    expect(isTransactionReversal(expRevAdjust)).toBe(true);
    expect(isTransactionReversal(expRevSource)).toBe(true);

    const balances = calculateAccountBalances(accounts, [expRevMaterial, expRevAdjust, expRevSource]);
    expect(balances['conta_empresarial'].totalIncome).toBe(0);
    expect(balances['conta_empresarial'].balance).toBe(0);
  });

  it('exclui original de dia anterior estornada no dia seguinte quando filterValidTransactions corre antes do filtro de data', () => {
    const allTxs: Transaction[] = [
      { ...base, id: 'd15_orig', type: 'income', amount: 150000, date: '2026-12-15', description: 'Venda bomba' },
      { ...base, id: 'd16_rev', type: 'expense', amount: 150000, date: '2026-12-16', category: 'Estorno', description: '[ESTORNO] Venda bomba', originalTransactionId: 'd15_orig' },
      { ...base, id: 'd15_ok', type: 'income', amount: 15000, date: '2026-12-15', description: 'Venda válida' },
    ];
    const dec15Valid = filterValidTransactions(allTxs).filter((t) => t.date === '2026-12-15');
    expect(dec15Valid.map((t) => t.id)).toEqual(['d15_ok']);
  });

  it('ignora estorno duplo [ESTORNO] [ESTORNO] sem cancelar receita ativa não relacionada', () => {
    const txs: Transaction[] = [
      { ...base, id: 'active_inc', type: 'income', amount: 40000, date: '2026-12-15', description: 'Serviço técnico' },
      { ...base, id: 'double_rev', type: 'expense', amount: 40000, date: '2026-12-16', category: 'Estorno', description: '[ESTORNO] [ESTORNO] Serviço técnico' },
    ];
    expect(isTransactionReversal(txs[1])).toBe(true);
    const valid = filterValidTransactions(txs);
    expect(valid.map((t) => t.id)).toEqual(['active_inc']);
  });
});



describe('transaction reversal accounting', () => {
  it('reverses expenses as positive income and restores the account balance', () => {
    expect(getTransactionReversalDetails({ type: 'expense', amount: -25000 })).toEqual({
      reversalType: 'income', amount: 25000, accountBalanceDelta: 25000,
    });
    expect(getTransactionReversalDetails({ type: 'despesa', amount: 25000 })).toEqual({
      reversalType: 'income', amount: 25000, accountBalanceDelta: 25000,
    });
  });

  it('reverses income as an expense and reduces the account balance', () => {
    expect(getTransactionReversalDetails({ type: 'income', amount: 50000 })).toEqual({
      reversalType: 'expense', amount: 50000, accountBalanceDelta: -50000,
    });
    expect(getTransactionReversalDetails({ type: 'receita', amount: 50000 })).toEqual({
      reversalType: 'expense', amount: 50000, accountBalanceDelta: -50000,
    });
  });

  it('refuses to reverse a single leg of an internal transfer', () => {
    expect(() => getTransactionReversalDetails({ type: 'transfer_out', amount: -10000 }))
      .toThrow(/Transferências internas/);
  });

  it('rejects zero-value transactions', () => {
    expect(() => getTransactionReversalDetails({ type: 'expense', amount: 0 }))
      .toThrow(/valor válido/);
  });

  it('does not count either the original or the reversal in the live balance', () => {
    const account: FinancialAccount = {
      id: 'acc_reversal', name: 'Caixa', type: 'gestao_operacional',
      currency: 'AOA', status: 'active', openingBalance: 100000,
      currentBalance: 100000, isInternal: true,
    };
    const original = {
      id: 'tx-exp', type: 'expense' as const, amount: -25000, date: '2026-12-15',
      category: 'Material', description: 'Compra', status: 'estornado' as const,
      reversed: true, reversalTransactionId: 'tx-rev', accountId: account.id,
    };
    const reversal = {
      id: 'tx-rev', type: 'income' as const, amount: 25000, date: '2026-12-16',
      category: 'Estorno', description: '[ESTORNO] Compra', status: 'completed' as const,
      isReversal: true, originalTransactionId: original.id, accountId: account.id,
    };
    const balances = calculateAccountBalances([account], [original, reversal]);
    expect(balances[account.id].balance).toBe(100000);
    expect(balances[account.id].totalIncome).toBe(0);
    expect(balances[account.id].totalExpense).toBe(0);
  });
});


describe('income cancellation balance regression', () => {
  it('removes only the exact original income amount instead of adding an estorno', () => {
    const account: FinancialAccount = {
      id: 'conta_gestao_operacional', name: 'Conta de Gestão Operacional',
      type: 'gestao_operacional', currency: 'AOA', status: 'active',
      openingBalance: 100000, currentBalance: 150000, isInternal: true,
    };
    const postedIncome = {
      id: 'income-errado', type: 'income' as const, amount: 50000,
      date: '2026-12-16', category: 'Recebimento', description: 'Receita lançada por engano',
      status: 'completed' as const, accountId: account.id,
    };
    const beforeCancellation = calculateAccountBalances([account], [postedIncome]);
    expect(beforeCancellation[account.id].balance).toBe(150000);

    const cancelledIncome = {
      ...postedIncome, status: 'anulado' as const, reversed: true,
      reversalReason: 'Valor lançado incorretamente',
    };
    const afterCancellation = calculateAccountBalances([account], [cancelledIncome]);
    expect(afterCancellation[account.id].balance).toBe(100000);
    expect(getTransactionReversalDetails(postedIncome).accountBalanceDelta).toBe(-50000);
  });
});

describe('point 1: internal transfer direction & missing type safety', () => {
  it('treats isInternalTransfer=true with type expense/despesa and positive amount (no direction) as OUT', () => {
    const account: FinancialAccount = {
      id: 'acc_trf',
      name: 'Conta Principal',
      type: 'empresarial',
      currency: 'AOA',
      status: 'active',
      openingBalance: 100000,
      currentBalance: 100000,
      isInternal: false,
    };
    const txs: Transaction[] = [
      {
        id: 'trf_exp_pos',
        type: 'expense',
        amount: 25000,
        date: '2026-12-20',
        category: 'Transferência Interna',
        description: 'Saída para caixa',
        status: 'completed',
        accountId: 'acc_trf',
        isInternalTransfer: true,
      },
      {
        id: 'trf_desp_pos',
        type: 'despesa' as any,
        amount: 10000,
        date: '2026-12-20',
        category: 'Transferência Interna',
        description: 'Saída para operacional',
        status: 'completed',
        accountId: 'acc_trf',
        isInternalTransfer: true,
      },
    ];
    const balances = calculateAccountBalances([account], txs);
    expect(balances['acc_trf'].balance).toBe(65000);
    expect(balances['acc_trf'].totalTransfersOut).toBe(35000);
    expect(balances['acc_trf'].totalTransfersIn).toBe(0);
    expect(balances['acc_trf'].totalIncome).toBe(0);
    expect(balances['acc_trf'].totalExpense).toBe(0);
  });

  it('rejects missing or unknown type in getTransactionReversalDetails', () => {
    expect(() => getTransactionReversalDetails({ type: '' as any, amount: 15000 }))
      .toThrow(/Tipo de transação inválido ou ausente/);
    expect(() => getTransactionReversalDetails({ type: undefined as any, amount: 15000 }))
      .toThrow(/Tipo de transação inválido ou ausente/);
    expect(() => getTransactionReversalDetails({ type: 'ajuste' as any, amount: 15000 }))
      .toThrow(/Tipo de transação inválido ou ausente/);
  });

  it('reassignTransactionAccount treats isInternalTransfer expense with amount > 0 (no direction) as OUT and rejects missing type', async () => {
    globalThis.__mockOpsLog = [];
    globalThis.__mockTxStore = {
      'transactions/tx_trf_out': {
        type: 'expense',
        amount: 25000,
        accountId: 'conta_empresarial',
        isInternalTransfer: true,
        description: 'Transferência enviada',
      },
      'transactions/tx_no_type': {
        type: '',
        amount: 10000,
        accountId: 'conta_empresarial',
        description: 'Movimento legado sem tipo',
      },
    };

    const res = await reassignTransactionAccount(
      {},
      'tx_trf_out',
      'conta_gestao_operacional',
      'Correção de conta',
      { uid: 'u-admin', displayName: 'Admin' },
    );
    expect(res).toEqual({
      success: true,
      oldAccountId: 'conta_empresarial',
      newAccountId: 'conta_gestao_operacional',
    });
    const oldAccOp = globalThis.__mockOpsLog.find((o) => o.ref.__col === 'financial_accounts' && o.ref.id === 'conta_empresarial');
    const newAccOp = globalThis.__mockOpsLog.find((o) => o.ref.__col === 'financial_accounts' && o.ref.id === 'conta_gestao_operacional');
    expect(oldAccOp.data.currentBalance).toEqual({ __inc: 25000 });
    expect(newAccOp.data.currentBalance).toEqual({ __inc: -25000 });

    await expect(
      reassignTransactionAccount({}, 'tx_no_type', 'conta_gestao_operacional', 'Teste', { uid: 'u-admin' }),
    ).rejects.toThrow(/Tipo de transação inválido ou ausente/);

    globalThis.__mockTxStore = undefined;
    globalThis.__mockOpsLog = undefined;
  });
});
