# Auditoria da Conta Operacional — Ama Tec ERP

**Data:** 13 de Dezembro de 2026  
**Repositório:** `sistemasamatec/gest-o-ama-tec`  
**Base analisada:** `main` — commit `5f5fa9fbc62e75fb9f035e3e42d23ee2fb0f06cb`  
**Branch desta auditoria:** `audit/conta-operacional-pgc-angola`  
**Âmbito:** Tesouraria, Conta Operacional, movimentos, transferências, fecho de caixa, centros de custo e integração com PGC.

## 1. Resumo executivo

O ERP já tem uma base financeira útil: movimentos numa coleção partilhada, contas financeiras, transferências internas, reconciliação de caixa, centros de custo, painel PGC e diário/razão. A melhoria correcta é consolidar esta base, não criar um segundo módulo financeiro.

A Conta Operacional deve ser tratada como **subledger de tesouraria**. O PGC/razão geral deve continuar a ser a fonte contabilística oficial. Um movimento de caixa não é automaticamente proveito, custo ou lucro: adiantamentos, transferências internas, empréstimos, suprimentos, aquisição de imobilizado e compra de stock exigem tratamento próprio.

**Não foram alterados documentos financeiros, regras Firebase, saldos ou código operacional nesta fase.** Esta branch contém o relatório de auditoria e o plano de intervenção.

## 2. Componentes examinados

- `src/components/OperationalAccountsView.tsx`
- `src/components/FinanceView.tsx`
- `src/lib/financialAccounts.ts`
- `src/components/finance/PgcAccountsPanel.tsx`
- `src/components/finance/JournalLedgerPanel.tsx`
- `src/lib/accountingFase3.ts`
- `src/lib/financeAnalytics.ts`
- `src/types.ts`
- `firestore.rules`
- `AUDITORIA_CONTAS_E_PATRIMONIO.md`

## 3. Constatações e riscos

### P0 — Integridade dos saldos e trilho de auditoria

1. **Duas fontes de saldo.** A aplicação calcula saldos a partir de movimentos e também actualiza `financial_accounts.currentBalance`. Estas duas representações podem divergir. Em movimentos manuais, a transacção é criada primeiro e a actualização do saldo ocorre depois, numa escrita separada. A função de actualização captura erros e não os propaga. Assim, uma falha secundária pode deixar o saldo materializado desactualizado sem falhar a operação principal.
2. **Transferência não totalmente atómica quanto ao saldo.** Os dois movimentos e o documento de transferência são gravados num batch; os saldos das contas são actualizados depois, em operações separadas. A própria função comenta que esta actualização é posterior ao commit. Deve existir uma única estratégia de saldo, com reconciliação detectável.
3. **Transferência sem chave de idempotência persistente previsível.** O identificador usa timestamp e aleatoriedade; um duplo clique ou repetição de pedido pode gerar nova transferência. Introduzir chave de idempotência por pedido/origem, com validação no servidor.
4. **Fecho de caixa e bloqueio.** A reconciliação bloqueia movimentos ligados à sessão, mas é necessário testar concorrência entre lançamento, fecho, correcção e transferência. O fecho deve ser uma operação controlada no servidor e não apenas uma alteração de interface.

### P1 — Consultas, âmbito e contas

5. **Histórico de transferências/reconciliações sem filtro explícito de empresa.** `fetchHistory` consulta `account_transfers` e `cash_reconciliations` por data e limite, mas não filtra por `companyId` nem por filial. As regras Firestore exigem validação de tenant; consultas sem âmbito podem falhar ou não ser seguras em cenários com vários âmbitos. Acrescentar filtros compatíveis com os dados e regras, sem abrir permissões nem excluir registos históricos.
6. **Contas exibidas baseadas em `DEFAULT_ACCOUNTS`.** A vista calcula saldos sobre duas contas fixas (`conta_empresarial` e `conta_gestao_operacional`). O ERP suporta documentos em `financial_accounts`, mas a vista operacional deve confirmar e apresentar todas as contas activas da empresa/filial, sem perder compatibilidade com os IDs antigos.
7. **Limite de movimentos.** A auditoria anterior guardada no repositório assinala uma subscrição de transacções limitada a 200 registos. Um saldo calculado apenas sobre uma janela limitada não pode ser tratado como saldo histórico integral. É necessário usar agregados/fechos por período e paginação para consulta, ou um ledger autoritativo com reconciliação.
8. **Identidade do utilizador privilegiado hardcoded no componente.** `OperationalAccountsView.tsx` contém um endereço de e-mail específico como bypass de administrador. Remover a regra especial da UI e depender de claims/roles verificadas nas regras e/ou backend. A UI nunca deve ser a fronteira de segurança.

### P1 — Classificação contabilística e económica

9. **Categorias de tesouraria não equivalem a contas PGC.** A lista de entradas inclui adiantamentos de serviços, aportes de capital e venda de imobilizado; a lista de saídas mistura peças, fornecedores, salários, ferramentas, impostos e fundo de maneio. Estas operações não podem ser todas lançadas directamente como proveitos/custos. Exigir natureza contabilística e conta PGC sugerida/validada.
10. **Adiantamentos e recebimentos antecipados.** O recebimento de um cliente antes da execução/conclusão do serviço aumenta caixa/banco, mas não deve automaticamente aumentar proveitos do período. Deve ser reconhecido como adiantamento/passivo até ocorrer o facto gerador, conforme enquadramento contabilístico e fiscal.
11. **Compras de peças/stock.** Peças destinadas a ordens de serviço ou revenda precisam de ligação a artigo, fornecedor, documento de compra e movimento de stock. A compra de existências não deve ser confundida com consumo/custo do serviço no mesmo momento.
12. **Imobilizado e ferramentas.** Ferramentas duradouras, computadores, máquinas e viaturas devem passar por fluxo de aquisição de activo, cadastro patrimonial e depreciação/amortização, quando aplicável; não devem ser sempre despesas correntes.
13. **Centros de custo demasiado genéricos para assistência técnica.** Acrescentar dimensões analíticas para OS, técnico/equipa, tipo de equipamento, contrato/cliente empresarial e unidade/oficina. Permitir apurar custo directo, margem por OS e rentabilidade por família de serviço.
14. **Projecção de tesouraria simplificada.** O cálculo observado soma saldo actual, facturas por receber e folhas salariais abertas. Não considera datas de vencimento, pagamentos parciais, fornecedores, compras aprovadas, impostos, rendas, compromissos, nem o horizonte seleccionado. Deve ser substituído por previsão diária/semanal por vencimento e cenário.
15. **Separação entre caixa, receita e resultado.** O painel deve apresentar em blocos separados: fluxo de caixa recebido/pago; proveitos/custos reconhecidos; contas a receber/pagar; margem bruta e resultado. Transferências internas não são receita nem despesa.

### P1 — Fiscalidade angolana

16. **Taxas fiscais hardcoded.** `accountingFase3.ts` define taxas fixas para Imposto Industrial por regime, incluindo 15% para simplificado. A taxa geral de 25% está confirmada no Portal do Contribuinte; a página oficial descreve o Regime Simplificado como regime próprio associado à não sujeição ao IVA, mas não confirma na mesma página uma taxa geral fixa de 15%. Não aplicar uma taxa simplificada sem validar a base tributável, a actividade, o regime cadastral e a legislação aplicável ao exercício.
17. **IVA não pode ser representado por um simples IVA=0.** O ERP deve distinguir não sujeição, isenção, exclusão, regime simplificado e taxa zero, com fundamento legal e menção documental apropriada. A Lei n.º 14/23 republicou o Código do IVA e prevê, entre outras disposições, taxa geral de 14% e taxa de 7% para o regime simplificado; isso não significa que um contribuinte não sujeito deva cobrar 7%. O regime cadastral concreto deve comandar a emissão.
18. **Retenções e obrigações.** Parametrizar retenções, Imposto de Selo, INSS, IRT e Imposto Industrial por natureza da operação, sujeito, documento e vigência legal. Não calcular impostos com percentagens universais sem contexto.
19. **Períodos fiscais e histórico legal.** Guardar versão/validade da regra fiscal usada no cálculo. Alterações legais futuras não podem reescrever documentos ou apuramentos históricos já fechados.

## 4. Modelo funcional recomendado

### 4.1 Tesouraria — subledger

- Contas: caixa físico, caixa de recepção/POS, contas bancárias por banco, Multicaixa Express/TPA quando representem saldos de liquidação, e outras contas autorizadas.
- Cada movimento deve ter: identificador imutável, empresa/filial, data efectiva, data/hora de registo, conta, moeda, valor, natureza, categoria, centro de custo, documento de suporte, origem, utilizador, estado, aprovação e referência cruzada.
- Estados controlados: rascunho, pendente de aprovação, contabilizado/liquidado, anulado por estorno. Não apagar movimentos contabilizados.
- Transferências internas devem produzir débito e crédito correspondentes e nunca afectar proveitos/custos.
- Reconciliação: saldo do sistema, saldo do extracto/contagem, diferença, justificação, aprovador e fecho bloqueado.

### 4.2 Contabilidade geral — PGC

- Diário, razão, balancete, balanço, demonstração de resultados e demonstração de fluxos de caixa.
- Partida dobrada obrigatória: total débito = total crédito antes de contabilizar.
- Períodos contabilísticos, numeração sequencial, documento de origem, conta de contrapartida e histórico de alterações.
- Lançamentos automáticos apenas por regras contabilísticas explícitas e testadas.
- Correcções por estorno e novo lançamento; sem edição destrutiva de lançamentos fechados.
- Mapeamento entre categorias operacionais e contas PGC configurável e versionado.

### 4.3 Analítica própria de assistência técnica

Por cada OS:
- Receita contratada, facturada e recebida, separadas.
- Diagnóstico, mão de obra, deslocação (quando cobrada), peças e consumíveis.
- Custo real das peças consumidas, custo/hora técnico, subcontratação e garantia/retrabalho.
- Margem de contribuição por OS e por família de equipamento.
- Adiantamentos e valores ainda por receber.
- Comparação orçamento aprovado vs custo real e margem final.

### 4.4 Ecrã executivo

1. Saldo disponível por caixa/banco.
2. Entradas e saídas do período (fluxo de caixa).
3. Recebimentos por canal: numerário, transferência, Express, TPA.
4. Contas a receber e a pagar, com vencimentos e atrasos.
5. Caixa previsto por 7/15/30/60/90 dias.
6. Margem bruta e resultado contabilístico, com indicação da origem.
7. OS mais rentáveis e OS com margem negativa.
8. Alertas: caixa negativo, divergência de reconciliação, movimento sem documento, despesa sem centro de custo, duplicação provável e período fechado.

## 5. Plano de implementação seguro

### Fase 0 — Preparação e linha de base
- Backup/exportação de dados e confirmação do projecto Firebase correcto.
- Inventário de colecções, índices, regras e documentos legados.
- Testes de regressão para saldos, transferências, pagamentos e fechos.
- Nenhuma migração automática ou alteração de saldos em produção.

### Fase 1 — Integridade da tesouraria
- Resolver fonte de verdade do saldo.
- Idempotência de transferências e operações manuais com origem externa.
- Escritas atómicas no backend/Cloud Functions para transferências, fechos e movimentos críticos.
- Consultas por empresa/filial e compatibilidade com dados legados.
- Reconciliação entre ledger e saldos materializados.

### Fase 2 — Classificação PGC
- Tabela de correspondência categoria → conta PGC → regra de débito/crédito.
- Diferenciar recebimento, proveito, adiantamento, empréstimo, capital, compra de stock, consumo e activo.
- Bloquear contabilização quando faltar conta, documento obrigatório ou contrapartida.

### Fase 3 — Custos e rentabilidade da OS
- Integrar consumo real de stock, mão de obra, deslocações, garantias e subcontratação.
- Relatórios de margem por OS, técnico, cliente e família de equipamento.

### Fase 4 — Relatórios e fiscalidade
- Balancete, diário, razão, balanço, demonstração de resultados e fluxo de caixa reconciliados.
- Regras fiscais parametrizadas por regime e período de vigência.
- Exportações e trilho documental para validação pelo contabilista certificado.

### Fase 5 — Interface profissional
- Painel executivo separado de movimentos detalhados.
- Filtros por conta, período, filial, centro de custo, OS e estado.
- Formulários com campos obrigatórios contextuais, comprovativos e aprovação.
- Linguagem contabilística clara, sem confundir saldo, receita e lucro.

## 6. Critérios de aceitação

- Nenhuma transacção contabilizada pode ser apagada.
- Repetir o mesmo pedido não pode duplicar pagamento ou transferência.
- Transferência entre contas mantém o total de disponibilidades inalterado.
- Saldo por conta = saldo inicial + recebimentos - pagamentos ± transferências, reconciliado com o ledger.
- Débitos = créditos em todos os lançamentos contabilísticos.
- Recebimentos de adiantamentos não entram como proveito antes do reconhecimento.
- Compras de stock/activo não são classificadas automaticamente como custo operacional.
- Caixa, bancos, contas a receber e contas a pagar têm reconciliação própria.
- Relatórios por período fecham e podem ser reproduzidos.
- Regras Firebase negam acessos não autorizados; não se afrouxam regras para contornar erros de consulta.

## 7. Referências normativas para validação

- Decreto n.º 82/01, de 16 de Novembro — aprova o Plano Geral de Contabilidade: https://cnnca.minfin.gov.ao/legislacao/sector-empresarial
- Portal do Contribuinte — Imposto Industrial: https://portaldocontribuinte.minfin.gov.ao/impostos-e-taxas/imposto-industrial
- Lei n.º 14/23, de 28 de Dezembro — alteração/republicação do Código do IVA: https://lex.ao/docs/assembleia-nacional/2023/lei-n-o-14-23-de-28-de-dezembro/
- Portal do Contribuinte — IVA: https://portaldocontribuinte.minfin.gov.ao/impostos-e-taxas/imposto-sobre-valor-acrescentado

**Nota de conformidade:** este documento é uma auditoria técnica e um desenho funcional. As taxas, enquadramento fiscal da AMA TEC e lançamentos de fecho devem ser confirmados com o contabilista responsável e com a legislação vigente antes de serem usados para declarações ou pagamentos fiscais.
