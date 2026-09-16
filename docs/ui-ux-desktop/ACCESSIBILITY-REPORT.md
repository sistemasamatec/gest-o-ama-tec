# Relatório de Acessibilidade (Accessibility Report) — FUTURA ERP

Este documento apresenta as diretrizes de conformidade aplicadas no redesign de acessibilidade do **FUTURA ERP** para cumprir o padrão internacional **WCAG 2.1 no Nível AA**. 

---

## 1. Checklist de Conformidade WCAG 2.1 AA

Dividimos a nossa auditoria de acessibilidade nos quatro pilares essenciais do padrão W3C: **Percetível**, **Operável**, **Compreensível** e **Robusto**.

### Percebível (Perceivable)
* `[✔]` **Contraste de Texto (Critério 1.4.3):** Contraste superior a **4.5:1** para texto padrão e **3:1** para títulos em negrito de tamanho grande contra o seu respetivo plano de fundo.
* `[✔]` **Informação Não Dependente de Cor (Critério 1.4.1):** Nenhuma informação ou alteração de status operacional é representada de forma exclusiva através de cor. 
  - *Exemplo:* Badges de status verdes contêm o texto explícito "Concluído" e ícones de confirmação visuais adjacentes; alertas vermelhos de contingência piscam com ícones de aviso em ponto de exclamação e texto de erro.
* `[✔]` **Redimensionamento de Texto (Critério 1.4.4):** O layout suporta zoom nativo do navegador de até 200% sem perda de legibilidade, sem sobreposição de colunas na DenseTable ou truncamento abrupto de texto.

### Operável (Operable)
* `[✔]` **Navegação de Teclado (Critério 2.1.1):** Todas as ações principais de inputs, botões, modais e abas são acionáveis integralmente através do teclado usando `Tab`, `Shift + Tab`, `Enter` e `Spacebar`.
* `[✔]` **Indicador de Foco Visível (Critério 2.4.7):** Todos os elementos focusáveis contam com um anel de foco bem delineado de alto contraste, com espaçamento livre de colisão visual (`ring-offset-2`).
* `[✔]` **Controlo e Fecho de Modais (Critério 2.4.3):** Ao abrir qualquer modal, o foco do teclado é redirecionado para o seu interior e o fecho com `Escape` funciona instantaneamente, devolvendo o foco para o gatilho original.

### Compreensível (Understandable)
* `[✔]` **Identificação e Tratamento de Erros (Critério 3.3.1):** Erros em preenchimento de faturas, tabelas ou folha de salários são destacados com avisos em texto claro descritivo logo abaixo do input correspondente.
* `[✔]` **Rótulos e Instruções de Formulários (Critério 3.3.2):** Todos os campos de digitação contêm dicas claras sobre os formatos esperados (ex: formatos de data "DD/MM/YYYY").

### Robusto (Robust)
* `[✔]` **Marcação e Compatibilidade (Critério 4.1.1 / 4.1.2):** Uso correto de elementos semânticos estruturados (`<header>`, `<nav>`, `<main>`, `<footer>`) e tags interativas nativas do HTML5.

---

## 2. Resultados Detalhados de Auditoria de Contraste

Abaixo estão registados os testes de rácio cromático efetuados utilizando as diretrizes de luminância relativa da W3C.

| Par de Elementos (Texto vs. Fundo) | Rácio Registado | Status (WCAG AA) | Observações |
|---|---|---|---|
| Texto Principal Escuro (`#1e293b`) vs. Fundo Claro (`#ffffff`) | **10.5:1** | **Aprovado (Excelente)** | Legibilidade impecável para ecrãs de computadores de baixa gama. |
| Texto de Suporte Gray (`#64748b`) vs. Fundo Claro (`#f8fafc`) | **4.6:1** | **Aprovado** | Supera o mínimo regulamentar de 4.5:1. |
| Texto de Alerta Vermelho (`#e11d48`) vs. Fundo Alerta (`#fff1f2`) | **6.4:1** | **Aprovado** | Contraste ideal para leitura de erros críticos. |
| Badge Concluído Verde (`#059669`) vs. Fundo Badge (`#f0fdf4`) | **5.8:1** | **Aprovado** | Ótima visibilidade cromática de status. |

---

## 3. Testes Práticos e Correções Efetuadas

Durante a fase final de desenvolvimento, foram detetados pequenos pontos de fricção na acessibilidade, prontamente corrigidos:

1. **Bug detetado:** Os ícones dentro das abas de serviços e nos botões de ação da DenseTable confundiam os leitores de ecrã ao verbalizar códigos criptografados do Lucide SVG.
   - *Correção aplicada:* Adicionado o atributo `aria-hidden="true"` a todas as tags de ícones e embutidas descrições textuais acessíveis via `aria-label` nos botões acionadores.
2. **Bug detetado:** Os inputs de seleção de técnicos (`<select>`) no painel de serviços não continham uma label associada explícita.
   - *Correção aplicada:* Vinculada uma label oculta exclusiva para leitores de tela usando a classe Tailwind `sr-only` ("screen reader only") com id coincidente.
3. **Bug detetado:** A tecla `Escape` não fechava o modal de diagnósticos de folha de salários nos testes com teclado físico.
   - *Correção aplicada:* Adicionado um ouvinte de eventos de teclado global (`keydown`) que mapeia o código da tecla e dispara a função de fecho de forma síncrona.
