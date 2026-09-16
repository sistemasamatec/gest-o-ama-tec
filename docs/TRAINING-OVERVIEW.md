# Saúde Ocupacional v1.0 — Plano de Treinamento

## Objetivo Geral do Treinamento

O **Plano de Treinamento de Saúde Ocupacional v1.0** tem como objetivo capacitar e preparar todas as equipas da empresa para a utilização eficiente, segura e em conformidade do novo módulo integrado no **Ama Tec ERP v3.0.0**. A formação assegura que cada grupo de utilizadores compreenda o seu papel específico na plataforma — desde a consulta básica de dados de saúde pelo colaborador até à triagem médica avançada, gestão de EPIs/ASOs pelo RH e administração de segurança pelo SysAdmin.

---

## Público-Alvo & Estrutura dos Módulos (4 Grupos)

| Grupo de Utilizadores | Duração | Foco Principal | Formato |
| :--- | :--- | :--- | :--- |
| **Grupo 1: Colaboradores** | 30 min | Consulta de ficha médica, histórico biométrico, agendamentos e compreensão de alertas. | Presencial / Online (Vídeo) |
| **Grupo 2: RH / SST** | 2 horas | Gestão de EPIs, acompanhamento de validades de ASOs, emissão de convocações, KPIs e relatórios de conformidade. | Hands-on Workshop |
| **Grupo 3: Médicos Ocupacionais** | 3 horas | Emissão de ASOs, triagem de alertas críticos, homologação de laudos, consultas e acompanhamentos (follow-ups). | Sessão Clínica Prática |
| **Grupo 4: Administradores de IT** | 2 horas | Matriz de permissões (RBAC), monitorização, auditoria (`audit_logs`), backups Firestore e resolução de incidentes. | Treinamento Técnico Avançado |

---

## Timeline Completa de Implementação da Formação

```
+-----------------------------------------------------------------------------------+
|                         CRONOGRAMA DE FORMAÇÃO (SEMANA T)                         |
+-----------------------------------------------------------------------------------+
| Dia 1 (Segunda): Grupo 4 — Administradores de IT (09:00 - 11:00)                  |
| Dia 2 (Terça):   Grupo 3 — Médicos Ocupacionais (09:00 - 12:00)                  |
| Dia 3 (Quarta):  Grupo 2 — Recursos Humanos & SST (09:00 - 11:00)                  |
| Dia 4 (Quinta):  Grupo 1 — Colaboradores (Sessões de 30 min em turnos)           |
| Dia 5 (Sexta):   Avaliação Online (Quiz), Certificação & Sessão de Q&A              |
+-----------------------------------------------------------------------------------+
```

---

## Material Necessário por Sessão

* **Grupo 1 (Colaboradores):** Apresentação (`SLIDES-COLLABORATORS.md`), guia do utilizador em PDF, acesso ao portal via smartphone/PC.
* **Grupo 2 (RH / SST):** Apresentação (`SLIDES-HR.md`), computadores com acesso ao ambiente Staging, leitor de código de barras/EPI, formulários de teste.
* **Grupo 3 (Médicos):** Apresentação (`SLIDES-DOCTORS.md`), credenciais médicas no Staging, simulador da Smart Health Station, modelos de ASO em PDF.
* **Grupo 4 (Admins):** Apresentação (`SLIDES-ADMIN.md`), terminal com Firebase CLI, acesso ao Google Cloud Console e logs do sistema.

---

## Métricas de Sucesso (KPIs de Formação)

* 🎯 **Aderência:** ≥ 95% de presença dos colaboradores e 100% de presença nas equipas de RH, Médicos e Admins.
* 📝 **Aprovação nos Quizzes:** ≥ 80% de pontuação média no quiz de avaliação pós-treinamento (com nota de corte de 70%).
* ⚡ **Tempo Médio de Operação:** Redução do tempo de registo de ASO para menos de 3 minutos e registo de EPI para menos de 2 minutos.
* 🛡️ **Conformidade:** Zero incidentes de acesso indevido ou erro de permissão nos primeiros 30 dias de produção.

---

## Contactos de Suporte Pós-Treinamento

* 📧 **E-mail de Suporte de TI:** `suporte@amatec.co.ao`
* 📞 **Linha Direta Interna:** Extensão `1002` (Segunda a Sexta, 08h00 - 17h00)
* 💬 **Canal de Dúvidas Rápidas:** Chat do ERP em *"Suporte Ocupacional"*

---

## FAQ do Treinador (Perguntas Frequentes do Facilitador)

### Q1: O que fazer se um participante faltar à sessão síncrona?
**R:** O participante deve visualizar a gravação da sessão (disponível na biblioteca de vídeos) e concluir o lab prático (`HANDS-ON-LABS.md`) e o quiz correspondente no prazo de 48 horas.

### Q2: Como é emitido o certificado de capacitação?
**R:** O certificado é gerado automaticamente após a conclusão do lab prático e aprovação no quiz com pontuação igual ou superior a 70%.

### Q3: Os dados de teste usados durante os treinamentos afetam a produção?
**R:** Não. Todas as sessões práticas são realizadas no ambiente de Staging com dados fictícios.
