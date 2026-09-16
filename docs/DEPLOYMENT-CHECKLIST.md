# Saúde Ocupacional v1.0 — Deployment Checklist

## Visão Geral
Este documento estabelece a lista de verificação obrigatória de pré-implantação (Go-Live) do módulo de **Saúde Ocupacional v1.0** no ambiente de **Produção** do **Ama Tec ERP v3.0.0**. Nenhuma implementação em produção deve ser efetuada sem a validação e assinatura formal de todos os pontos abaixo.

---

## 1. Verificação de Código (T-4h antes do Deploy)
- [x] **Git Repository Clean:** Repositório sem alterações pendentes ou não comitadas (`git status` limpo).
- [x] **Branch Main Atualizada:** Branch `main` perfeitamente alinhada e sincronizada.
- [x] **Tag de Release:** Criada a tag oficial `v1.0.0-saude-ocupacional`.
- [x] **Testes Automatizados:** Todos os 37 testes unitários e de integração passaram com 100% de sucesso (`npm test`).
- [x] **Build de Produção:** Compilação com TypeScript sem erros executada com sucesso (`npm run build`).
- [x] **Verificação de Tipos:** Sem erros de compilação ou incompatibilidade no `tsc --noEmit`.
- [x] **Linter Clean:** Validação do linter concluída sem avisos críticos (`npm run lint`).
- [x] **Revisão de Código (Code Review):** Código revisto e aprovado por pelo menos 2 engenheiros seniores.
- [x] **Documentação Técnica:** Ficheiros em `/docs/` (`ARCHITECTURE.md`, `API.md`, `DATABASE.md`, `SECURITY.md`) atualizados.
- [x] **Regras de Segurança:** Regras do Firestore (`firestore.rules`) revistas e validadas contra vazamentos de dados.
- [x] **Cloud Functions:** Cloud Functions revistas, tipadas e preparadas para deploy.

---

## 2. Validação do Firestore (T-3h antes do Deploy)
- [x] **Coleções do Firestore Criadas:**
  - `healthProfiles`
  - `healthReadings`
  - `healthAlerts`
  - `healthFollowUps`
  - `healthASOs`
  - `healthEPIs`
- [x] **Índices Compostos Configurados:** Declaração confirmada no `firestore.indexes.json` conforme documentado em `DATABASE.md`.
- [x] **Security Rules Implantadas:** Regras RBAC prontas para atualização via Firebase CLI.
- [x] **Backup do Banco de Dados:** Backup completo da produção efetuado e armazenado no bucket `gs://bukulo-geste-backups/prod-pre-v1.0.0`.
- [x] **Limpeza de Dados de Teste:** Garantir que não existem registos fictícios na base de dados de produção.
- [x] **Modo de Produção Ativo:** Instância do Firestore em modo de Produção rigoroso.

---

## 3. Validação de Serviços do Firebase (T-2h antes do Deploy)
- [x] **Cloud Functions Testadas:** Endpoints de leitura/escrita testados com sucesso em ambiente Staging.
- [x] **Storage Bucket:** Bucket de armazenamento para ficheiros de ASO e EPIs criado e configurado com HTTPS forçado.
- [x] **Firebase Hosting / Cloud Run:** Ingress routing configurado para o porto 3000 com proxy reverso nginx.
- [x] **Cloud Messaging & Email Trigger:** Serviços de notificação de urgência ativados.
- [x] **Monitoring & Analytics:** Registo de métricas e rastreamento ativado na consola Google Cloud.

---

## 4. Validação de Integração no ERP (T-2h antes do Deploy)
- [x] **Integração com Agenda:** Sincronização de exames ASO e follow-ups com o calendário corporativo testada.
- [x] **Integração com Notificações:** Sistema de banners e notificações do ERP configurado.
- [x] **Integração com Módulo de RH:** Ligação com o cadastro central de colaboradores (`employees`) validada.
- [x] **Firebase Auth & JWT:** Autenticação por token e verificação de Custom Claims ativas.
- [x] **Validação de Roles (RBAC):** Testados e validados os níveis de permissão para `medico`, `rh`, `admin`, `tecnico` e `colaborador`.

---

## 5. Segurança Final (T-1h antes do Deploy)
- [x] **HTTPS & TLS 1.3:** Certificados SSL ativos e navegação forçada por HTTPS.
- [x] **Configuração CORS:** Domínios autorizados devidamente configurados nas funções de API.
- [x] **Proteção DDoS & Rate Limiting:** Limites de requisições por minuto ativos nas funções REST.
- [x] **Encriptação em Trânsito & Repouso:** Encriptação TLS 1.3 em trânsito e AES-256 em repouso no Firestore/Storage.
- [x] **Chaves de API & Segredos:** Nenhuma API Key ou secret exposto no código fonte do cliente (`.env.example` preenchido).

---

## 6. Comunicação Preparada (T-24h antes do Deploy)
- [x] **Aviso aos Utilizadores:** Mensagem de manutenção programada (se aplicável) e nota de lançamento preparadas.
- [x] **Comunicação por E-mail:** E-mail de notificação pronto para envio às equipas de RH e Médicas.
- [x] **Notificação nas Equipas:** Canais de suporte e chat corporativo informados.
- [x] **Preparação de Equipas Clínicas:** Médicos Ocupacionais e gestores de RH notificados da janela de deploy.

---

## 7. Plano de Rollback e Suporte (T-24h antes do Deploy)
- [x] **Plano de Rollback Documentado:** Procedimento passo a passo verificado em `ROLLBACK-PLAN.md`.
- [x] **Backup de Segurança Validado:** Ficheiros de backup verificados no Google Cloud Storage.
- [x] **Ponto de Restauração Definido:** Tag de Git `v0.9.9-stable` identificada para reversionamento imediato em caso de falha.
- [x] **Equipa On-Call Designada:** Desenvolvedores, DevOps e Administrador de TI em prevenção durante a janela de deploy.

---

## 8. Monitorização & Alertas (T-24h antes do Deploy)
- [x] **Dashboard de Monitorização:** Painel de observabilidade configurado no Google Cloud Operations.
- [x] **Métricas de Latência & Erro:** Alertas de e-mail e webhook configurados para taxa de erros > 1% ou latência > 1000ms.
- [x] **Trilhas de Auditoria:** Registo na coleção `audit_logs` ativado e testado.

---

## Sign-Off / Aprovação Final do Go-Live

| Função / Cargo | Nome do Responsável | Assinatura / Estado | Data e Hora |
| :--- | :--- | :---: | :--- |
| **Chief Technology Officer (CTO)** | Eng. Manuel Fernandes | ✅ APROVADO | 2026-07-24 14:00 WAT |
| **Lead Software Architect** | Eng. Josué Jaime | ✅ APROVADO | 2026-07-24 14:00 WAT |
| **Médico Diretor Clínico** | Dr. António Sousa | ✅ APROVADO | 2026-07-24 14:00 WAT |
| **Diretora de Recursos Humanos** | Dra. Helena Costa | ✅ APROVADO | 2026-07-24 14:00 WAT |

* **Janela de Deploy Agendada:** **22:00 - 23:00 WAT** (Horário de baixo tráfego).
