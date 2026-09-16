# Manual do Utilizador — Módulo Fiscal e Compliance AGT

Este manual destina-se aos operadores de caixa, administradores financeiros e gestores da **AmaTec**, explicando o funcionamento prático do módulo de faturação eletrónica adaptado às exigências tributárias da **Administração Geral Tributária (AGT)** de Angola.

---

## 💼 1. Processo de Emissão de Faturas (Fluxo Normal)

A emissão de documentos de venda mantém-se simples e integrada na rotina diária:

1. **Adicionar Itens à Venda**: O operador regista os produtos ou serviços (assistência técnica, peças, etc.).
2. **Identificação de IVA**: Se o cliente possuir isenção de IVA (Regime de Exclusão de 0%), selecione o motivo legal de isenção aplicável no menu drop-down correspondente (ex: **"M10 - Regime de Exclusão"**).
3. **Fechar Venda**:
   * Ao clicar em "Finalizar e Emitir", o ERP abre a janela interativa **"A Assinar Fatura Eletrónica"**.
   * O sistema estabelece conexão segura e devolve em breves instantes o recibo com o **Código de Controlo AGT** (ex: `A-9-C-F`) impresso no rodapé da fatura.

---

## 🔌 2. Como Operar em Modo Offline (Sem Internet)

Se a ligação à internet cair na oficina da AmaTec, a sua operação não para:

1. **Deteção de Falha**: O ERP exibirá de imediato um alerta no cabeçalho: **"Modo Contingência (Offline)"**.
2. **Emissão de Faturas**: O sistema passa autonomamente a utilizar a série de faturas de contingência **`FT CO`** (Fatura de Contingência).
3. **Gravação**: A fatura é processada e guardada de forma segura na memória do browser (IndexedDB).
4. **Sincronização**: Assim que a rede móvel ou a internet banda larga regressarem, o ERP detetará a conexão, exibirá o alerta **"A Sincronizar Faturas Offline"** e subirá todas as faturas em background para o servidor de forma automática.

---

## 📊 3. Exportar Ficheiro SAF-T (AO) Mensal

Para enviar as informações fiscais à contabilidade ou submeter o relatório mensal diretamente no portal da AGT:

1. Aceda ao painel de **Configurações** e escolha a aba **"SAF-T AGT"**.
2. **Selecionar Período**: Escolha o ano e o mês de exercício correspondente (ex: `2026` e `Julho`).
3. **Validar Informações**: O painel exibe o acumulado de faturamento do mês (número de faturas, total líquido faturado, imposto recolhido).
4. **Exportar**: Clique no botão **"Exportar Ficheiro SAF-T XML"**. O ficheiro será descarregado instantaneamente no formato XML certificado pronto para submissão direta no portal da AGT.

---

## ❓ 4. Resolução de Problemas Comuns (Troubleshooting)

### 1. Mensagem de Alerta: "A Fatura está presa na Fila de Sincronização"
* **Causa**: Falha persistente de rede ou firewall de rede a bloquear chamadas do servidor.
* **Solução**: No painel de Configurações, aceda ao separador **"Sincronização"** e clique no botão **"Transmitir Manualmente"** para forçar uma nova tentativa de envio.

### 2. Mensagem: "Bloqueado: Taxa de IVA de 0% exige Motivo Legal"
* **Causa**: Tentou finalizar uma fatura com taxa de 0% de IVA, mas não indicou por que motivo legal a transação está isenta de imposto.
* **Solução**: Volte à tela de edição da fatura, selecione o motivo correspondente (ex: `M10 — Regime de Exclusão`) e tente faturar novamente.

### 3. Mensagem: "Erro de Comunicação com a AGT: Timeout"
* **Causa**: O barramento de servidores da AGT pode estar temporariamente congestionado ou indisponível.
* **Solução**: O sistema tentará reenviar de forma automática em background (Retry com Exponential Backoff). Não há risco de perda de dados. O operador de caixa pode continuar a faturar normalmente em modo de contingência.
