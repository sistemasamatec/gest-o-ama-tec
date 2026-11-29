# Avaliação de Técnicos — Portal do Cliente

Sistema de avaliação dos técnicos integrado no portal do cliente, nas ordens de serviço (OS), nos agendamentos e no registo de funcionários (`employees`). Não cria nenhuma aplicação separada, não altera coleções existentes e não duplica funcionários.

## Arquitetura

| Camada | Ficheiro | Função |
|---|---|---|
| Domínio (servidor) | `server/lib/reviews/technicianReviews.ts` | Elegibilidade, anti-duplicação, autoavaliação, agregação, moderação, resposta oficial, estados internos. Sem dependências de Firebase (testável). |
| Dados (servidor) | `server/lib/reviews/firestoreReviewStore.ts` | Implementação Firestore (Admin SDK). Lê `serviceOrders`, `serviceSchedules`, `clients`, `employees` sem os alterar. |
| HTTP | `server/lib/reviews/routes.ts` | Rotas registadas em `server.ts` (`registerTechnicianReviewRoutes`). |
| Regras | `firestore.rules` | Coleções novas: escrita só pelo servidor. |
| Portal | `src/components/reviews/*` + `ClientPortalView.tsx` | Formulário "Avaliar o técnico", cartão de reputação, página "Avaliações dos nossos técnicos". |
| Administração | `TechnicianReviewsAdmin.tsx` + `PortalManagementView.tsx` | Aba "Avaliações de Técnicos" (admin/gerente). |
| Testes | `src/lib/__tests__/technicianReviews.test.ts` | 19 testes que cobrem os 14 cenários obrigatórios. |

## Coleções Firestore (novas)

- `technicianReviews/{serviceOrderId}__{employeeId}`: uma avaliação por técnico e por OS. O ID determinístico e o `create()` atómico impedem duplicados, mesmo com pedidos simultâneos.
- `technicianReputation/{employeeId}`: agregado público (média, total, distribuição, médias por categoria, última avaliação, comentário em destaque). É recalculado numa transação após cada alteração, por isso o perfil do técnico abre sem varrer as avaliações.
- `technicianReviewAudit/{autoId}`: histórico imutável (criação, moderação, denúncias, respostas, estados internos), com autor, papel, motivo, antes e depois.
- `settings/technicianReviews`: `{ preModeration: boolean }`. Por omissão é `false` e as avaliações são publicadas de imediato.

Campos de cada avaliação: `clientId`, `technicianId` (ID real em `employees`), `technicianName`, `serviceOrderId`, `osNumber`, `scheduleId`, `participationRole`, `rating`, `categories` (competence, punctuality, professionalism, quality), `comment`, `serviceDate`, `createdAt`, `publicationStatus`, `validity`, `moderationReason`, `moderatedBy`, `moderatedAt`, `internalStatus`, `internalNotes[]`, `officialResponse`, `authorDisplayName` ("Cliente verificado"), `reportCount`.

## Regras de elegibilidade (aplicadas no servidor)

1. Token Firebase do portal com `isClientPortal === true`, `clientId` presente e `uid === clientId`. Contas de staff não conseguem avaliar.
2. A OS tem de pertencer ao cliente. "Não existe" e "não é sua" dão a mesma resposta 404, para evitar enumeração.
3. A OS tem de estar num dos estados `concluido`, `pronto`, `entrega` ou `entregue`.
4. O técnico tem de ter participado na intervenção. A participação é resolvida por `team[].id` e, em OS antigas, por `technician`/`secondaryTechnician` (nome → `employees`). Homónimos ambíguos não são adivinhados.
5. Só uma avaliação por técnico e por OS.
6. Autoavaliação bloqueada: se o telefone, o e-mail ou o NIF da conta do cliente coincidirem com os do técnico, o pedido é recusado e o técnico nem aparece no formulário.
7. Classificação geral de 1 a 5 obrigatória. Categorias e comentário são opcionais. O comentário é limitado a 1000 caracteres e os caracteres de controlo são removidos.

## Regra de cálculo (documentada)

Uma avaliação **conta para a média e para o total** quando `validity === "valid"` **e** `publicationStatus !== "pending"`.

| Situação | Estrelas contam? | Comentário visível? |
|---|---|---|
| Publicada | Sim | Sim |
| Pendente (moderação prévia ativa) | Não | Não |
| Comentário oculto (dados pessoais, insultos, ameaças, ilegal) | **Sim** | Não ("Comentário indisponível") |
| Em análise após denúncia | **Sim** | Não, até decisão |
| Invalidada (fraude comprovada; só admin/gerente, motivo obrigatório, auditada) | Não | Não |

Ocultar um comentário nunca remove as estrelas. Assim, a moderação não pode ser usada para limpar avaliações negativas, e uma avaliação de 1 estrela é tratada exatamente como uma de 5. A administração não consegue subir a média: não existe nenhuma operação que altere `rating`. As respostas oficiais e os estados internos (recebida, em análise, reclamação associada, tratada) ficam em campos separados.

Média = soma das classificações que contam ÷ número delas, arredondada a 1 casa decimal. Exemplo: (5+4+5+3+5)/5 = 4,4. Um técnico sem avaliações aparece como **"Novo técnico — ainda sem avaliações."**, nunca com 5 estrelas automáticas.

## API

Portal (cliente autenticado):
- `GET  /api/portal/reviews/eligibility/:serviceOrderId`
- `POST /api/portal/reviews` `{ serviceOrderId, technicianId, rating, categories?, comment? }`
- `GET  /api/portal/service-orders/:id/technicians`: reputação da equipa da OS do cliente.
- `GET  /api/portal/schedules/:id/technicians`: reputação do técnico atribuído ao agendamento do cliente.

Qualquer sessão válida:
- `GET  /api/portal/technicians/:employeeId/reputation`
- `GET  /api/portal/technicians/:employeeId/reviews?limit=&before=`: mais recentes primeiro, paginado.
- `POST /api/portal/reviews/:id/report` `{ reason }`

Administração (admin/gerente, via `requireStaffRole`):
- `GET  /api/admin/technician-reviews?technicianId=&osNumber=&status=`
- `POST /api/admin/technician-reviews/:id/moderate` `{ action: publish|hide|under_review|invalidate|revalidate, reason }`
- `POST /api/admin/technician-reviews/:id/response` `{ text }`
- `POST /api/admin/technician-reviews/:id/internal-status` `{ status, note }`

Limites de pedidos: 20 escritas e 120 leituras por minuto, por IP.

## Privacidade

A projeção pública (`toPublicReview`) nunca inclui `clientId`, contactos, notas internas, motivos de moderação nem autor das decisões. O avaliador aparece sempre como "Cliente verificado". As fotografias e especialidades dos técnicos vêm sempre do registo real em `employees` (`photoUrl`, `function`/`department`/`role`).

## Configuração necessária para produção

1. **Publicar `firestore.rules`** (Firebase Console ou `firebase deploy --only firestore:rules`) na base de dados nomeada do projeto.
2. As consultas usam apenas igualdade num campo (`technicianId`, `serviceOrderId`, `osNumber`, `publicationStatus`), por isso **não é preciso criar índices compostos**.
3. Opcional: ativar a moderação prévia na aba "Avaliações de Técnicos".
4. Garantir que os técnicos têm `photoUrl` em `employees` e que as OS novas guardam `team[].id`. As OS antigas, só com nome, continuam a funcionar quando o nome é único.
