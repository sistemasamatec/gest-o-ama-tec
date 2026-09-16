# Release Notes — Saúde Ocupacional v1.0.0

**Plataforma:** Ama Tec ERP v3.0.0  
**Versão:** `v1.0.0-saude-ocupacional`  
**Data Oficial de Lançamento:** 24 de Julho de 2026  
**Status do Deploy:** 🚀 **PRODUÇÃO (GO-LIVE CONCLUÍDO)**

---

## 🌟 Visão Geral do Lançamento

Temos o prazer de anunciar o lançamento oficial do módulo de **Saúde Ocupacional v1.0** para o **Ama Tec ERP v3.0.0**. Esta versão traz uma solução completa, moderna, segura e em total conformidade com a legislação laboral e sanitária angolana (MAPTSS, Ordem dos Médicos), transformando a gestão de medicina do trabalho, segurança ocupacional e bem-estar dos colaboradores.

O módulo introduz capacidades de triagem clínica biométrica em tempo real com integração para a **Smart Health Station**, controlo automatizado de exames periódicos (ASOs), gestão rastreável de Equipamentos de Proteção Individual (EPIs), alertas de risco automatizados e painéis de indicadores (KPIs) para Recursos Humanos e Medicina Ocupacional.

---

## 🚀 Principais Funcionalidades Introduzidas

### 🏥 1. Portal do Colaborador (Auto-Serviço & Transparência)
- **Ficha Médica Pessoal:** Acesso aos dados fisiológicos gerais, tipo sanguíneo, alergias conhecidas, medicação contínua e contactos de emergência.
- **Histórico Biométrico Visual:** Gráficos interativos de tendência de Pressão Arterial, Frequência Cardíaca, Saturação de Oxigénio (SpO2), Temperatura e cálculo do IMC.
- **Agendamento de Consultas Preventivas:** Possibilidade de solicitar acompanhamento médico direto no portal com escolha de data e motivo.
- **Consulta de ASOs & EPIs:** Visualização do estado de aptidão dos exames médicos e lista de equipamentos de proteção atribuídos.

---

### 🛡️ 2. Módulo de Recursos Humanos & Segurança no Trabalho (RH & SST)
- **Dashboard de Compliance em Tempo Real:** Cartões de indicadores operacionais no topo da página:
  - Taxa de Aptidão Ocupacional (%)
  - Taxa de Conformidade de EPIs (%)
  - Total de Exames ASO a Caducar (30 Dias)
  - Alertas Médicos Pendentes
- **Gestão de Entrega de EPIs:** Registo completo de entregas com atribuição do número de Certificado de Aprovação (CA), validade, quantidade e anexo da ficha de entrega em PDF.
- **Acompanhamento de Validade de ASOs:** Alertas automáticos 30 dias antes do vencimento do exame com botão de convocatória direta por e-mail.
- **Relatórios & Exportação:** Exportação em 1 clique do Mapa de Conformidade e ASOs para os formatos **Excel (.xlsx)** e **PDF**.

---

### 🩺 3. Portal do Médico Ocupacional (Prática Clínica Digital)
- **Ficha Médica Clinica Integrada:** Anamnese, antecedentes pessoais/familiares, fatores de risco e histórico de leituras.
- **Emissão e Homologação de ASOs:** Registo de exames (Admissional, Periódico, Mudança de Função, Retorno ao Trabalho, Demissional) com pareceres (*Apto*, *Apto com Restrições*, *Inapto*), detalhe de limitações e upload do certificado digital.
- **Triagem da Smart Health Station:** Receção e monitorização em tempo real das medições biométricas capturadas na estação.
- **Emissão de Laudos em PDF com Hashing de Validação:** Geração de laudos médicos oficiais com marca d'água, carimbo de data/hora e identificação da Ordem dos Médicos.

---

### ⚙️ 4. Infraestrutura & Segurança (TI & SysAdmin)
- **Controlo de Acesso Baseado em Funções (RBAC):** Definição rigorosa de permissões nas Regras de Segurança do Firestore (`firestore.rules`) para os papéis: `medico`, `rh`, `admin`, `tecnico` e `colaborador`.
- **Registo de Auditoria Imutável (`audit_logs`):** Gravação de todas as leituras e edições de dados clínicos confidenciais com registo de utilizador, IP, carimbo de data/hora e ação realizada.
- **Backups Diários Automáticos:** Exportação programada de todas as 6 coleções do Firestore para o Google Cloud Storage com retenção de 365 dias.

---

## 📂 Coleções de Dados do Firestore Criadas
1. `healthProfiles`: Perfil de saúde e ficha clínica unificada dos colaboradores.
2. `healthReadings`: Histórico de leituras biométricas da Smart Health Station.
3. `healthAlerts`: Registo de alertas médicos de risco (Normal, Atenção, Crítico).
4. `healthFollowUps`: Agendamentos de consultas preventivas e acompanhamento clínico.
5. `healthASOs`: Atestados de Saúde Ocupacional e exames periódicos.
6. `healthEPIs`: Registo de entregas e controlo de validade de Equipamentos de Proteção Individual.

---

## 📚 Documentação Técnica e Formação Incluída
- 📖 **Documentação de Arquitetura e Engenharia:** 11 ficheiros técnicos disponíveis na diretoria `/docs/` (`ARCHITECTURE.md`, `DATABASE.md`, `API.md`, `SECURITY.md`, etc.).
- 🎓 **Pacote de Formação Completo:**
  - Guia de Slides para Colaboradores (`SLIDES-COLLABORATORS.md`)
  - Guia de Slides para RH & SST (`SLIDES-HR.md`)
  - Guia de Slides para Médicos (`SLIDES-DOCTORS.md`)
  - Guia de Slides para Administradores de TI (`SLIDES-ADMIN.md`)
  - Guia de Laboratórios Práticos (`HANDS-ON-LABS.md`)
  - Quizzes de Avaliação de Conhecimentos (`QUIZ-TRAINING.md`)
  - Modelos de Certificados em HTML/Print Ready (`CERTIFICATES.md`)
  - Guia do Facilitador / Formador (`FACILITATOR-GUIDE.md`)

---

## 🛠️ Correções e Melhorias de Desempenho (Fixes & Performance)
- **Zero Vulnerabilidades:** Atualização de todas as dependências do `package.json`.
- **Latência Otimizada:** Queries do Firestore com índices compostos respondendo em menos de 100ms.
- **Responsividade Total:** Interface adaptada para smartphones, tablets e monitores desktop com componentes Tailwind CSS e Lucide Icons.

---

## 🤝 Agradecimentos
Agradecemos a toda a equipa de Engenharia de Software, Medicina Ocupacional, Recursos Humanos e Infraestrutura de TI pelo empenho e dedicação no desenvolvimento e implantação do módulo de Saúde Ocupacional v1.0.

*Ama Tec ERP v3.0.0 — Inovação e Excelência na Gestão Empresarial.*
