# Apresentação: Formação para Médicos Ocupacionais — Prática Clínica Digital

---

## Bloco 1: Bem-vindo & Contexto (20 min)

### Slide 1: Capa
# 🩺 Prática Clínica & Medicina Ocupacional Digital
### Emissão de ASOs, Triagem Biométrica, Laudos e Gestão de Alertas
**Plataforma:** Ama Tec ERP v3.0.0
*Duração: 3 Horas (180 Minutos)*

---

### Slide 2: Agenda da Sessão
* ⏱️ **00:00 - 00:20:** Contexto & Confidencialidade Clínica
* ⏱️ **00:20 - 00:35:** Interface & Dashboard Médico
* ⏱️ **00:35 - 00:55:** Análise de Fichas Médicas & Anamnese
* ⏱️ **00:55 - 01:20:** Homologação e Emissão de ASOs
* ☕ **01:20 - 01:30:** PAUSA PARA CAFÉ (10 Min)
* ⏱️ **01:30 - 01:55:** Monitorização Biométricas & Smart Health Station
* ⏱️ **01:55 - 02:15:** Disparo de Alertas & Follow-Ups Clínicos
* ⏱️ **02:15 - 02:40:** Emissão de Laudos com Assinatura Digital
* ⏱️ **02:40 - 02:55:** Segurança, RGPD/LGPD & Auditoria
* ⏱️ **02:55 - 03:00:** Esclarecimento de Dúvidas (Q&A)

---

### Slide 4: Integração com a Prática Médica
* ⚡ Transição do suporte em papel para um ecossistema clínico digital integrado.
* 📈 Acesso a séries temporais de sinais vitais recolhidos nas estações biométricas.
* 📋 Homologação rápida de atestados de aptidão física e mental.

---

### Slide 6: Segurança e Confidencialidade
* 🔐 Garantia de segredo médico: diagnósticos e notas clínicas são visíveis apenas por pessoal médico.
* 📜 Conformidade com os códigos de ética da Ordem dos Médicos e legislação aplicável.

---

## Bloco 2: Acesso & Interface (15 min)

### Slide 8: Nível de Acesso da Role `medico`
* 🔑 Acesso irrestrito às coleções clínicas: `healthProfiles`, `healthReadings`, `healthAlerts`, `healthFollowUps`, `healthASOs`.
* 🖊️ Permissão exclusiva de escrita para laudos diagnósticos e pareceres de inaptidão.

---

### Slide 10: O Dashboard Médico
* 📊 Indicadores clínicos do dia: exames agendados, alertas em triagem e follow-ups.
* 🔴 Destaque para leituras com risco **Crítico** no topo da página.

---

## Bloco 3: Revisar Fichas Médicas (20 min)

### Slide 14: Estrutura da Ficha Clínica Unificada
* 🩸 **Dados Clínicos:** Grupo sanguíneo, antecedentes familiares e pessoais.
* ⚠️ **Alergias & Sensibilidades:** Medicamentosas e ambientais/industriais.
* 💊 **Condições Crónicas:** Hipertensão, Diabetes, Asma Ocupacional.
* ⚖️ **Evolução Antropométrica:** Histórico de peso, altura e cálculo do IMC.

---

### Slide 18: Análise do Histórico Clínico
```
+-----------------------------------------------------------------------+
| CONSULTA DE FICHA CLÍNICA: Carlos Silva (EMP_001)                     |
+-----------------------------------------------------------------------+
| Antecedentes: HTA Estágio 2 em tratamento com Enalapril 10mg.          |
| Último ASO: 2026-01-15 (Apto com Restrição de Altura).                 |
| Média PA (30 Dias): 132/85 mmHg (Estável).                             |
+-----------------------------------------------------------------------+
```

---

## Bloco 4: Registar Exames ASO (25 min)

### Slide 21: Modalidades e Classificação de Aptidão
* 📄 **Tipos de Exame:** Admissional, Periódico, Mudança de Função, Retorno ao Trabalho, Demissional.
* 🏷️ **Resultados Clínicos:**
  * ✅ **Apto:** Plena capacidade laboral.
  * ⚠️ **Apto com Restrições:** Capacidade condicionada a limitações específicas.
  * ❌ **Inapto:** Impedimento temporário ou definitivo para a função.

---

### Slide 23: Passo a Passo para Emissão de ASO
1. Aceda a **"Exames & ASOs"** > **"Novo ASO"**.
2. Selecione o colaborador e a modalidade do exame.
3. Defina a data de realização e a data limite de validade.
4. Selecione o parecer (*Apto*, *Restrições*, *Inapto*).
5. Se houver restrições, detalhe as limitações operacionais no campo de texto.
6. Carregue o ficheiro PDF do certificado assinado.
7. Insira a sua identificação da Ordem dos Médicos e guarde.

---

### Slide 26: Exemplos Práticos de Restrições
* 🏗️ *"Restrição para trabalhos em altura superior a 2 metros devido a episódios de labirintite."*
* 🎧 *"Obrigatório o uso de protetor auricular com atenuação mínima de 28 dB em zonas de máquinas."*

---

## Bloco 5: Monitorar Medições Biométricas (25 min)

### Slide 29: A Smart Health Station
* 🩺 Captura automática de Pressão Arterial, SpO2, Frequência Cardíaca, Temperatura e Glicemia.
* ⚡ Cálculo automático de limiares de risco na receção dos dados.

---

### Slide 31: Interpretação de Limiares Fisiológicos
* 🫀 **Pressão Arterial:**
  * Normal: < 120/80 mmHg
  * Atenção: 130-139 / 85-89 mmHg
  * Crítico: ≥ 140/90 mmHg (Disparo de Alerta)
* 🫁 **SpO2:** Normal ≥ 95% | Crítico < 95% (Risco de Hipoxia).

---

## Bloco 6: Disparar Alertas & Follow-Ups (20 min)

### Slide 37: Alertas Automáticos vs. Manuais
* 🤖 **Automáticos:** Gerados pelo algoritmo da estação biométrica.
* 👨‍⚕️ **Manuais:** Criados pelo médico durante consultas ou ao identificar tendências de risco no histórico.

---

### Slide 41: Criar um Acompanhamento (Follow-Up)
* 🗓️ Defina a data para reavaliação médica (ex.: controlo de pressão em 14 dias).
* 📝 Insira as orientações e exames complementares solicitados.

---

## Bloco 7: Gerar Laudos Médicos (25 min)

### Slide 45: Emissão de Laudos Oficiais
* 📑 **Tipos:** Parecer Técnico, Relatório de Aptidão Ocupacional, Laudo de Readaptação.
* 🖋️ **Assinatura Digital & Hashing:** Garantia de integridade do documento PDF emitido pelo ERP.

---

### Slide 51: Exportação e Arquivo
* 📁 O laudo PDF é armazenado no Firebase Storage com URL segura.
* 📥 Download direto e envio confidencial para o processo do colaborador.

---

## Bloco 8: Segurança & Compliance (15 min)

### Slide 55: Proteção de Dados & Retenção Legal
* 🔐 Encriptação em repouso e em trânsito (AES-256 / TLS 1.3).
* 📜 Conservação obrigatória dos registos clínicos por **20 anos**.
* 🔍 Registo de auditoria imutável (`audit_logs`) em cada consulta.

---

## Bloco 9: Q&A & Suporte (15 min)

### Slide 63: Esclarecimento de Dúvidas
* ❓ Espaço aberto para perguntas práticas sobre a utilização do portal.
* 📧 Contacto de suporte clínico e de TI: `suporte@amatec.co.ao`.

---

## 📝 Notas para o Apresentador
* **Tempo Total:** 3 Horas (180 Minutos com pausa de 10 min).
* **Metodologia:** Sessão clínica prática com resolução de casos simulados no ambiente Staging.
