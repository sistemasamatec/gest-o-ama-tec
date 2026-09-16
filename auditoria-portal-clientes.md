# Auditoria Técnica: Portal de Clientes (Amatec ERP)

Este documento apresenta o diagnóstico detalhado do estado do **Portal de Clientes** do sistema Amatec ERP, cobrindo mapeamento de ficheiros, fluxos funcionais, verificação de segurança por 4 dígitos e a arquitetura das negociações de orçamento.

---

## 1. Mapa Geral de Funcionalidades

| Funcionalidade | Estado | Ficheiro(s) Responsável(eis) | Detalhes e Observações |
| :--- | :---: | :--- | :--- |
| **Pesquisa por Código (OS / Agendamento)** | ✅ Funcional | `src/components/ClientPortalView.tsx` (linhas 201-292) | Consulta com sucesso as coleções `serviceOrders` e `serviceSchedules`. Se encontrar, descarrega dinamicamente os detalhes do cliente, técnico atribuído, histórico de logs e definições da empresa. |
| **Linha Temporal (Stage Tracker)** | ✅ Funcional | `src/components/ClientPortalView.tsx` (linhas 580-610, 729-757) | Calcula cronologicamente o progresso em 8 etapas (`agendado` até `entrega`) dinamicamente indexadas com base no estado da OS ou agendamento. |
| **Termos de Serviço (TOS)** | ✅ Funcional | `src/components/ClientPortalView.tsx` (linhas 44-50, 684-712)<br>`src/components/TermsOfServiceModal.tsx` | Bloqueia interações se os termos não estiverem aceites ou se a versão local for desatualizada. A gravação do aceite em `terms_acceptances` é permitida pelas regras públicas do Firestore. |
| **Confirmação de Agendamento** | ⚠️ Parcial | `src/components/ClientPortalView.tsx` (linhas 294-345, 493-504, 759-801) | Permite atualizar dados de contacto no cliente e confirmar agendamento. Contudo, possui um **bug crítico no bypass de autenticação** que causa falha de permissão no Firestore (ver Secção 2). |
| **Aprovação/Rejeição de Orçamento** | ⚠️ Parcial | `src/components/ClientPortalView.tsx` (linhas 347-392, 506-517, 803-900) | Permite aprovar ou rejeitar diagnósticos. Apresenta o mesmo **bug crítico de bypass** que resulta em erro `permission-denied` (ver Secção 2). |
| **Negociação de Orçamento** | ✅ Funcional | `src/components/ClientPortalView.tsx` (linhas 394-491, 519-554, 826-882) | Implementa lógica avançada de contraproposta com validações contra limites máximos de desconto, aprovações automáticas nível 1 e histórico auditável (`negotiationHistory`). Visível se ativado nas configurações gerais. |

---

## 2. Investigação: Verificação por 4 Dígitos & Estado de Autenticação

### Suspeita do utilizador:
*A chamada `signInAnonymously()` está a interferir com a deteção do estado de autenticação, quebrando a validação dos 4 dígitos?*

### Diagnóstico Técnico Detalhado:
1. **Inexistência de `signInAnonymously`**:
   O método `signInAnonymously` **não está implementado** no código do ERP Amatec. Desta forma, não existe login anónimo automático a criar conflito ativo de autenticação direta no portal.

2. **A Verdadeira Causa da Falha (O Bug do Bypass)**:
   Em `ClientPortalView.tsx`, os botões de ação (`onConfirmScheduleClick`, `onApproveBudgetClick`, `onNegotiateClick`) verificam a existência de **qualquer** utilizador autenticado no Firebase utilizando a seguinte lógica:
   ```typescript
   if (!auth.currentUser) {
     // Mostra o modal pedindo os últimos 4 dígitos do telefone
     setPhoneConfirmationAction({ ... });
   } else {
     // IGNORA o modal de verificação e chama o método diretamente!
     handleConfirmSchedule(); 
   }
   ```

3. **O Impacto nas Regras de Segurança do Firestore (Security Rules)**:
   * Se um utilizador administrativo (gerente/técnico) estiver logado no ERP na mesma sessão do navegador (ou se houver uma sessão expirada/ativa sem permissões administrativas no contexto do portal), `auth.currentUser` **não é nulo**.
   * O portal salta a verificação e executa a operação **sem passar o argumento `last4Phone`** (que fica `undefined`).
   * No entanto, as regras de segurança do Firestore (`firestore.rules`) exigem estritamente a validação dos 4 dígitos para utilizadores não-administrativos:
     ```javascript
     allow update: if hasRole(['admin', 'gerente', 'tecnico', 'vendedor']) || (
       resource.data.clientPhone.size() >= 4 &&
       request.resource.data.phoneLast4 == 
         resource.data.clientPhone[resource.data.clientPhone.size()-4:resource.data.clientPhone.size()] && ...
     )
     ```
   * Como o modal foi ignorado, a propriedade `phoneLast4` enviada na escrita é `null` ou `undefined`. Como o utilizador ativo no navegador não possui o documento de perfil correspondente nas permissões (`hasRole`), o Firestore rejeita sumariamente a atualização com o erro **`permission-denied`**.

---

## 3. Investigação: Aba de Negociação Ausente

### Análise de Design e Rotas:
*A ausência de uma "Aba de Negociação" no painel geral do ERP é intencional ou um bug?*

1. **Intencional por Arquitetura**:
   Não existe um ecrã isolado na barra lateral (`src/App.tsx`) para listar negociações globais. Em vez disso, a negociação de propostas foi concebida para ser **gerida de forma contextual** dentro da própria ficha de detalhe da Ordem de Serviço (`src/components/OSDetail.tsx`, linhas 466-580).

2. **Fluxo de Gestão de Negociações (ERP Side)**:
   Quando uma OS entra em `budgetStatus === 'negotiating'`, o ERP exibe uma caixa informativa proeminente no topo do detalhe da OS para os administradores:
   * **Métricas em Tempo Real**: Mostra o valor sugerido pelo cliente, a margem de lucro projetada, o custo base das peças e a percentagem exata de desconto pedida.
   * **Níveis de Alçada**: Calcula automaticamente se o desconto excede o limite estipulado nas configurações da empresa. Se exceder o Nível 2 (`requireManagerLevel2`), bloqueia a aprovação para gestores normais e exige credenciais de Direção (`admin`).
   * **Ações Diretas**: Botões para **Aceitar Proposta**, **Fazer Nova Contraproposta** (que devolve a OS ao portal do cliente com status pendente) ou **Rejeitar**.

3. **Configurações Gerais**:
   O painel de controlo de negociações existe na aba **Configurações -> Negociação** (`SettingsView.tsx`, linhas 800-931), permitindo ativar/desativar o sistema, definir o desconto máximo permitido, o teto para aprovação automática de nível 1 e o limiar de alçada do gestor.

### Oportunidade de Melhoria:
Embora o fluxo contextual seja extremamente robusto, os gestores não têm visibilidade imediata de quais as OS em fase de negociação sem acederem a cada uma individualmente. Uma adição valiosa seria criar um **filtro rápido** no painel de Ordens de Serviço (`OSList.tsx`) para exibir apenas as ordens em estado "Em Negociação".

---

## Conclusão e Próximos Passos (Para decisão de correção)

Recomendamos priorizar as seguintes correções no próximo ciclo:
1. **Alta Prioridade**: Ajustar a verificação em `ClientPortalView.tsx` para que a validação de 4 dígitos seja **sempre obrigatória**, a menos que o utilizador autenticado tenha um papel explícito de gestão verificado através do contexto do ERP (`currentUserData?.role` em vez do genérico `auth.currentUser`).
2. **Média Prioridade**: Adicionar um filtro de estado de negociação ("Em Negociação") na lista geral de OS para facilitar a monitorização e acompanhamento pelos gestores.
