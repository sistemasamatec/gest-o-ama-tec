# Fase 4: Integração Frontend e Experiência do Utilizador

Este documento detalha o desenvolvimento do painel do utilizador, janelas interativas e ligações de integração do cliente com o motor fiscal em conformidade com a **Administração Geral Tributária (AGT)** de Angola.

---

## 🎨 1. Componentes Criados no Frontend

Para fornecer um controlo visual completo ao utilizador final sobre as operações fiscais sensíveis, foram desenhados e implementados os seguintes componentes baseados em Tailwind CSS e Lucide Icons:

### 1. `InvoiceSigningModal.tsx` — Painel de Assinatura Digital
* **Visualização de Processo**: Uma janela modal sobreposta moderna com animações de entrada elegantes que se abre ao finalizar uma venda.
* **Passos Criptográficos Visíveis**: Exibe um fluxo dinâmico em tempo real do processo de conformidade:
  1. *A preparar faturamento eletrónico...*
  2. *A requisitar numeração sequencial atómica...*
  3. *A aplicar encriptação assimétrica RSA-SHA1...*
  4. *A calcular assinatura digital e hash chain...*
* **Apresentação de Chaves**: No final do processo, mostra as chaves criptográficas geradas: a assinatura (Base64), o Hash de Integridade (SHA-256) e o Código de Controlo formatado `X-X-X-X` impresso no documento.

### 2. `AgtCompliancePanel.tsx` — Dashboard de Monitorização e Logs
* **Localização**: Adicionado ao menu de Configurações, aba **"Compliance AGT"**.
* **Métricas Gerais**: Apresenta contadores em tempo real do estado geral do sistema de faturação da empresa (Faturas assinadas, faturas de contingência emitidas, integridade da cadeia de dados e logs de auditoria guardados).
* **Terminal de Logs de Auditoria**: Uma área em formato terminal estilizado com fundo escuro que exibe em tempo real as faturas processadas e acessos sensíveis efetuados na aplicação.

### 3. `OfflineSyncStatus.tsx` — Widget de Estado de Conexão e Sync
* **Indicador Visual**: Barra flutuante ou badge no cabeçalho do ERP que muda de cor dinamicamente:
  * **Verde (Online)**: Indica que o ERP está ligado à nuvem e a gerar faturas diretamente no servidor da AGT.
  * **Amarelo (Offline)**: Sinaliza de imediato que a rede de internet caiu, mas que o ERP está 100% operacional no modo de contingência local.
  * **Azul (A Sincronizar)**: Sinaliza transferência segura de faturas emitidas offline quando a ligação de rede é restabelecida.

---

## 🚀 2. Mecanismo de Emissão de Faturas (`invoiceClient.ts`)

O módulo `/src/lib/agt/invoiceClient.ts` serve de ponte entre a ação de fecho de caixa do operador de faturamento e o servidor do motor fiscal:
1. Recorre a APIs seguras no servidor para obter assinaturas.
2. Formata e prepara o payload completo em conformidade com o formato SAF-T de Angola.
3. Se a internet estiver indisponível, armazena imediatamente a fatura na fila do IndexedDB, atribuindo-lhe no próprio instante uma numeração válida e sequencial na série de contingência `CO`.

---

## 🔬 3. Testes do Frontend (Fase 4)

A suite de testes `/src/test/agt_fase4_manual.test.ts` valida a integridade visual e reatividade das interfaces do cliente:
* **Teste 1**: Simula abertura e ciclo de vida do modal `InvoiceSigningModal`, verificando a exibição exata da chave pública, assinatura digital e do Código de Controlo `X-X-X-X`.
* **Teste 2**: Testa a transição dinâmica do widget `OfflineSyncStatus` quando a rede transita de `Online` para `Offline`, verificando o carregamento dos estados visuais.
* **Teste 3**: Valida a listagem cronológica de logs fiscais sensíveis no painel `AgtCompliancePanel`.
* **Teste 4**: Simula clique de utilizador em faturas assinadas e valida que o sistema bloqueia tentativas de alteração visual ou de re-edição de campos na UI.
* **Teste 5**: Testa as animações de sincronização e o feedback visual intuitivo do utilizador final durante o reestabelecimento seguro de dados de faturamento.
