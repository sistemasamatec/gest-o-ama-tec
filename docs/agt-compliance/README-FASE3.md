# Fase 3: Implementação de Backend e Criptografia RSA

Este documento detalha o desenvolvimento do motor de backend do sistema de faturamento eletrónico, responsável por calcular e assinar digitalmente faturas em conformidade regulamentar com a **Administração Geral Tributária (AGT)** de Angola.

---

## 💻 1. Módulos e Ficheiros Criados

O motor fiscal centralizou-se na pasta `/server/lib/agt/` com a seguinte estrutura:

### 1. `invoiceSeries.ts` — Numeração Sequencial Atómica
Implementa a função `getNextInvoiceNumber` responsável por requisitar de forma transacional o próximo ID sequencial do Firestore, prevenindo duplicações e "gaps" mesmo sob condições de alta simultaneidade.
* **Mecanismo**: Utiliza transações síncronas do Firestore (`runTransaction`) para ler o número atual, incrementá-lo em exatamente `+1`, salvar a sequência atualizada e devolver o número gerado no formato `FR AMAT2026/{number}`.

### 2. `cryptoSigning.ts` — Motor de Assinatura RSA-SHA1
Assegura a geração segura de assinaturas digitais legalmente aceites.
* **Geração de Chaves RSA**: Cria de forma dinâmica chaves públicas/privadas RSA de 2048 bits para emulação local segura de testes em ambiente Sandbox.
* **Assinatura RSA-SHA1**: Utiliza o módulo nativo `crypto` do Node.js para assinar a string estruturada (`Data;Hora;NumeroFatura;Total;HashAnterior`) utilizando a chave privada RSA.
* **Cálculo de Hash SHA-256**: Fornece hashes de integridade criptográfica para permitir o encadeamento de faturas sucessivas (Hash Chaining).
* **Fórmula do Código de Controlo (`X-X-X-X`)**: Algoritmo que recolhe os caracteres das posições indexadas 1, 11, 21 e 31 da assinatura resultante (Base64) e gera o código formatado impresso nos documentos fiscais.

---

## 🛠️ 2. Lógica do Encadeamento (Hash Chaining)

O encadeamento garante que nenhuma fatura emitida no histórico possa ser adulterada ou eliminada de forma retroativa sem quebrar a integridade criptográfica da cadeia subsequente.

```
Fatura 1 (FR AMAT2026/0001)
  ├── Assinatura 1 = RSA-SHA1(Dados + HashAnterior="0")
  └── Hash1 = SHA-256(Assinatura 1)
         │
         ▼
Fatura 2 (FR AMAT2026/0002)
  ├── Assinatura 2 = RSA-SHA1(Dados + HashAnterior=Hash1)
  └── Hash2 = SHA-256(Assinatura 2)
```

---

## 🔬 3. Testes de Unidade do Backend (Fase 3)

A suite de testes `/src/test/agt_fase3.test.ts` valida a robustez absoluta de todos os algoritmos criptográficos através de 5 testes rigorosos:

* **Teste 1**: Simula concorrência em tempo real injetando 10 requisições simultâneas de numeração no motor transacional, certificando que a sequência gerada de `FR AMAT2026/0001` a `FR AMAT2026/0010` é sequencial, ininterrupta e sem duplicações.
* **Teste 2**: Garante o encadeamento contínuo das assinaturas de 5 faturas geradas, onde cada fatura guarda rigorosamente o hash SHA-256 encriptado da fatura anterior.
* **Teste 3**: Valida a precisão criptográfica da assinatura digital RSA-SHA1, decifrando o hash com a chave pública correspondente e certificando a correspondência exata.
* **Teste 4**: Verifica o cálculo do código de controlo impresso de quatro caracteres no formato string estruturada `X-X-X-X`.
* **Teste 5**: Certifica que o sistema bloqueia tentativas de adulteração de campos cruciais (como valor, NIF, ou morada) após o cálculo e assinatura final da fatura.
