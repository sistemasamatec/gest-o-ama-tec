# AGENTS.md — Ama Tec Gestão Tec

Este ficheiro define como qualquer agente de IA (Gemini/AI Studio, Claude, ou outro) deve trabalhar neste repositório. Aplica-se a todas as alterações de código, dados, regras de segurança e infraestrutura.

## 0. Contexto do projeto (não presumir o contrário)

- Sistema **single-tenant** — não usar `companyId` como isolamento multi-tenant. O campo `companyId`/`isTenantAllowed()` já existe no `firestore.rules` como preparação intencional para uma futura transição a SaaS — não é dívida técnica nem scope creep, **não remover nem "corrigir"**.
- Regime fiscal AmaTec: **0% Exclusão/Isenção de IVA**. Nunca assumir 14% ou 7% em cálculos, testes ou seeds.
- Faturação eletrónica conforme Decreto 312/18 + 71/25: séries de contingência FT/CO, hash RSA server-side, SAF-T (`AuditFile_AO_1.01_01.xsd`). Documentos fiscais emitidos são **imutáveis** — nunca `update` ou `delete` livre em `invoices`; correção só via Nota de Crédito/anulação vinculada.
- Deploy real e único critério de aceitação: **Vercel** (projeto `gest-o-ama-tec`, URL `https://gest-o-ama-tec.vercel.app`). URLs do próprio AI Studio (`ais-pre-`/`ais-dev-...run.app`) não são produção.
- Firestore usa uma **base de dados nomeada** (não `(default)`) — `firestoreDatabaseId` tem de estar presente em `firebase-applet-config.json`.
- RBAC via `usePermission()` + `rbac.ts`, regras com `hasRole()`. Já houve incidentes reais de `allow read, write: if true` expondo coleções inteiras — qualquer regra nova deve ser revista à procura deste padrão.

## 1. Regra principal — não quebrar o que já funciona

Antes de alterar qualquer código:
1. Auditar o ficheiro/módulo afetado e o que consome os dados que ele expõe.
2. Não remover funcionalidades existentes.
3. Não substituir uma implementação funcional por uma "mais moderna" sem necessidade.
4. Não misturar refactor abrangente com feature nova.
5. Preservar coleções, documentos, campos e estruturas do Firestore existentes.
6. Preservar permissões e regras de segurança existentes, exceto quando a alteração é exatamente corrigi-las (nesse caso, isolar essa alteração).
7. Preservar os fluxos de faturação, OS, clientes, portal, financeiro, stock, património e RH.

Problema encontrado fora do escopo da tarefa atual → registar separadamente, não corrigir "de passagem".

## 2. Fluxo de trabalho

Toda alteração relevante segue: **Issue → Branch → Implementação → Testes → PR → Validação → Merge → Deploy**.

Nomes de branch: `feature/123-descricao`, `fix/124-descricao`, `security/125-descricao`.

O PR deve indicar: o que mudou, por quê, ficheiros/módulos afetados, riscos, testes feitos e resultado, impacto no Firestore/permissões/faturação/portal quando aplicável.

**Nota sobre este projeto:** o código é gerado no Google AI Studio (Gemini) e exportado — atualmente o Export do AI Studio faz push direto para a `main`, sem passar por branch nem PR, e isso dispara auto-deploy no Vercel. Até isso mudar, qualquer alteração relevante deve ser revista **antes** do export (diff mostrado e aprovado explicitamente), já que não há gate de PR a proteger a `main`. Nenhum export/deploy sem o checkpoint explícito "aprovado, podes avançar".

## 3. Prioridade de decisão

1. Segurança
2. Integridade dos dados
3. Integridade financeira/fiscal
4. Funcionalidade existente
5. Correção
6. Testabilidade
7. Performance
8. UX
9. Animações/efeitos visuais

Uma animação nunca é priorizada acima da integridade dos dados.

## 4. Firebase/Firestore

Qualquer alteração a collections, documentos, índices, regras, autenticação, Cloud Functions ou Storage é tratada como potencialmente crítica: verificar dependências, código consumidor, regras e compatibilidade retroativa antes de mexer. Nunca apagar dados existentes sem autorização explícita.

## 5. Faturação e financeiro

Alterações a faturas, proformas, notas de crédito/débito, recibos, numeração, hash, impostos, NIF, pagamentos ou saldos exigem: análise de impacto, testes, validação e revisão explícita antes do export — nunca misturadas com refactor de UI ou features não relacionadas no mesmo commit.

## 6. Segurança

Nunca expor API keys, service account credentials, tokens, passwords ou secrets no código. Usar variáveis de ambiente. Rever `firestore.rules`/`storage.rules` antes de qualquer alteração que toque dados privados.

## 7. Mudança mínima

Descobrir onde está o problema → alterar só o necessário → preservar o resto → testar → mostrar o diff → informar impactos. Nenhuma tarefa pequena vira reescrita.

## 8. Faseamento de melhorias de engenharia (adotar nesta ordem)

1. Issues + AGENTS.md (este ficheiro) + lint básico (Biome)
2. Skeleton loading + lazy loading + estados de loading/erro/sucesso + feedback de operações assíncronas
3. Testes unitários e de integração para regras críticas (cálculos, permissões, numeração fiscal, validações de NIF)
4. Sentry (erros JS/React/API/Firestore, sem enviar dados sensíveis)
5. OpenTelemetry — só se houver benefício real e sem duplicar o Sentry
6. Codecov, Knip, Commitlint conforme necessidade

Datadog, New Relic, Stryker e ferramentas de arquitetura avançada: avaliar caso a caso, nunca instalar por padrão.

## 9. Regra para qualquer agente de IA

Analisar antes de modificar. Respeitar Issues e PRs existentes. Preservar funcionalidades. Não inventar estruturas do Firestore nem APIs. Não remover código sem justificar. Se houver conflito entre um pedido novo e uma funcionalidade existente, sinalizar o conflito antes de implementar.
