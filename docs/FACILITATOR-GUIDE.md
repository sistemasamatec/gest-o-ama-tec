# Guia do Facilitador — Formação de Saúde Ocupacional v1.0

## Visão Geral do Papel do Formador / Facilitador

Como **Facilitador do Treinamento**, a sua missão é conduzir sessões dinâmicas, claras e transformadoras sobre o módulo de **Saúde Ocupacional v1.0** do **Ama Tec ERP v3.0.0**. Este guia fornece todas as orientações pedagógicas, operacionais e técnicas para garantir o sucesso das formações com os 4 grupos de utilizadores.

---

## 📋 Checklist Pré-Treinamento (24 Horas Antes)

- [ ] **Ambiente de Staging:** Validar se a instância de Staging está ativa e operacional.
- [ ] **Massa de Dados de Teste:** Executar o script `seed_health_data.ts` para garantir que existem 30+ documentos povoados nas 6 coleções.
- [ ] **Credenciais de Teste:** Testar o login das contas de demonstração:
  * `colaborador.teste@amatec.co.ao` / `Senha123!`
  * `rh.teste@amatec.co.ao` / `Senha123!`
  * `medico.teste@amatec.co.ao` / `Senha123!`
  * `admin.teste@amatec.co.ao` / `Senha123!`
- [ ] **Projetor & Equipamento:** Confirmar a resolução do ecrã de projeção (recomendado: 1920x1080) e ligação de áudio para os vídeos.
- [ ] **Material de Apoio Impresso/Digital:** Garantir que os ficheiros Markdown (`SLIDES-*.md`, `HANDS-ON-LABS.md`) e os links dos quizzes estão prontos para envio aos formandos.

---

## 🎯 Dicas de Apresentação e Condução de Sessões

1. ⏱️ **Pontualidade Rígida:** Inicie e termine a sessão estritamente nos horários agendados.
2. 💡 **Demonstração em Tempo Real (Live Demo):** Alternar constantemente entre os slides conceptuais e a navegação real na plataforma ERP.
3. 🤝 **Incentivo à Participação:** Utilize o método de perguntas abertas (ex.: *"Como é que o RH faz atualmente o controlo da entrega de capacetes?"*).
4. 🔒 **Reforço de Segurança:** Lembre sistematicamente o grupo de que o ambiente Staging é seguro para errar e experimentar sem afetar dados reais.

---

## ⏱️ Cronograma Detalhado Minuto a Minuto

### Exemplo: Sessão do Grupo 2 (RH & SST — 120 Minutos)

* **00:00 - 00:05:** Boas-vindas, apresentação dos objetivos e regras da sala.
* **00:05 - 00:20:** Bloco 1 — Visão geral e impacto da SST no ERP (Slides 1 a 8).
* **00:20 - 00:35:** Bloco 2 — Leitura prática dos KPIs do Dashboard (Slides 9 a 13).
* **00:35 - 00:55:** Bloco 3 — Demonstração ao vivo do registo de EPIs e acompanhamento de caducidades (Slides 14 a 20).
* **00:55 - 01:05:** ☕ **PAUSA PARA CAFÉ (10 Minutos)**.
* **01:05 - 01:25:** Bloco 4 — Gestão de ASOs e convocatórias periódicas (Slides 21 a 25).
* **01:25 - 01:40:** Bloco 5 — Relatórios e exportação para Excel (Slides 26 a 35).
* **01:40 - 02:00:** Execução do **LAB 2 (Hands-on)** e preenchimento do **Quiz 2**.

---

## 🛠️ Resolução de Incidentes Durante o Treinamento

| Problema na Sala | Causa Provável | Solução Rápida do Facilitador |
| :--- | :--- | :--- |
| **Utilizador esqueceu a senha no Staging** | Erro de digitação | Utilizar a conta genérica de reserva ou atualizar o documento do utilizador. |
| **Página lenta a carregar na sala** | Sobrecarga do Wi-Fi local | Solicitar aos formandos que desativem downloads em segundo plano. |
| **Erro "Permission Denied" no ecrã do aluno** | Role errada atribuída no teste | Entrar como Admin e atualizar o campo `role` na coleção `users`. |

---

## 📊 Avaliação de Compreensão & Formas de Feedback

* **Forma de Avaliação:** A compreensão é medida através do preenchimento do **Quiz Online** no final da sessão.
* **Critério de Aprovação:** O aluno obtém a certificação se atingir uma pontuação ≥ 70%.
* **Recuperação:** Os formandos que não atingirem a nota de corte devem rever o guia em PDF e repetir o quiz em 24 horas.

---

## 📝 Formulário de Feedback do Formando (Para Preenchimento no Final)

Favor classificar de **1 (Fraco)** a **5 (Excelente)**:

1. O conteúdo do treinamento foi claro e compreensível? `[ 1 ] [ 2 ] [ 3 ] [ 4 ] [ 5 ]`
2. O facilitador domina o sistema e respondeu às dúvidas? `[ 1 ] [ 2 ] [ 3 ] [ 4 ] [ 5 ]`
3. Os exercícios práticos (Labs) ajudaram na aprendizagem? `[ 1 ] [ 2 ] [ 3 ] [ 4 ] [ 5 ]`
4. Sente-se preparado para utilizar o módulo na sua rotina? `[ 1 ] [ 2 ] [ 3 ] [ 4 ] [ 5 ]`

**Comentários / Sugestões de Melhoria:**
`____________________________________________________________________________________`

---

## 📞 Contactos do Suporte Técnico do Treinador

* 🛠️ **Suporte de Infraestrutura de TI:** `suporte.treinamento@amatec.co.ao`
* 📞 **Linha Direta de Emergência em Sala:** Extensão `1002`
