# Auditoria de dependências — 15/12/2026

## Resultado

A auditoria final de dependências npm reportou **0 vulnerabilidades**:

- Críticas: 0
- Altas: 0
- Moderadas: 0
- Baixas: 0

## Alterações principais

- Firebase JavaScript SDK: 13.5.1
- Firebase Admin SDK: 14.6.0, com migração para APIs modulares
- Firebase Rules Unit Testing: 6.0.0
- ExcelJS: 4.4.0, substituindo o pacote SheetJS xlsx
- vite-plugin-pwa: 2.0.0
- Node.js mínimo do projeto: 22

Foram aplicadas versões corrigidas de dependências transitivas (tar, glob, minimatch, qs, unzipper e uuid) através de overrides explícitos.

## Validações

O workflow de remediação executou com sucesso:

1. TypeScript/lint
2. Testes unitários
3. Testes de regras Firestore no Emulator
4. Build de produção
5. npm audit final sem advisories

A camada xlsxCompat foi validada com teste de escrita e leitura real de um ficheiro XLSX. O bundle executável da API (`api/_server.mjs`) foi regenerado a partir de `server.ts` nesta PR.

## Limites

Esta remediação não publicou regras Firebase, não alterou documentos Firestore de produção e não executou migrações de dados. A alteração do runtime mínimo para Node 22 precisa ser respeitada no ambiente de deploy.
