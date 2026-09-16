# Relatório Pós-Incidente (Post-Mortem Template)

---

## 📌 Informações Gerais do Incidente

- **Título do Incidente:** `[ Ex: Indisponibilidade Temporária do Serviço de ASOs ]`
- **ID do Incidente:** `INC-2026-XXXX`
- **Data do Incidente:** `YYYY-MM-DD`
- **Horário de Início:** `HH:MM WAT` | **Horário de Resolução:** `HH:MM WAT`
- **Duração Total do Incidente:** `XX Minutos`
- **Nível de Severidade:** `[ SEV-1 (Crítico) / SEV-2 (Maior) / SEV-3 (Menor) ]`
- **Líder da Resolução (Incident Commander):** `[ Nome do Responsável ]`
- **Equipa Envolvida:** `[ Nomes dos Engenheiros e Médicos ]`

---

## 📊 Resumo Executivo & Impacto

### Resumo do Incidente:
`[ Descrição sumária do que aconteceu em linguagem clara e objetiva, acessível para a direção. ]`

### Impacto nos Utilizadores e no Negócio:
- **Número de Utilizadores Afetados:** `[ Ex: 15 Médicos Ocupacionais / 450 Colaboradores ]`
- **Funcionalidades Afetadas:** `[ Ex: Impossibilidade temporária de emissão de novos ASOs em PDF ]`
- **Perda ou Corrupção de Dados:** `[ SIM / NÃO (Caso sim, detalhar os dados recuperados via backup) ]`
- **Tempo de Downtime do Módulo:** `[ XX Minutos ]`

---

## ⏱️ Linha do Tempo do Incidente (Timeline)

- **`HH:MM WAT`** — **Deteção:** O alerta `HighErrorRate` disparou no Cloud Monitoring.
- **`HH:MM WAT`** — **Triagem:** A equipa de DevOps iniciou a análise dos logs no Cloud Logging.
- **`HH:MM WAT`** — **Diagnóstico:** Identificada a causa raiz (ex.: erro de permissão por índice ausente no Firestore).
- **`HH:MM WAT`** — **Mitigação:** Ativado o plano de contingência / implantado hotfix.
- **`HH:MM WAT`** — **Resolução:** Serviço 100% restabelecido e validado via Smoke Test.
- **`HH:MM WAT`** — **Comunicação:** Encerrado o incidente e notificados os utilizadores.

---

## 🔍 Análise da Causa Raiz (Root Cause Analysis - RCA)

### Causa Primária:
`[ Explicação técnica detalhada sobre a falha que originou o incidente. ]`

### Metodologia dos 5 Porquês (5 Whys):
1. **Por que o serviço falhou?** `[ Resposta ]`
2. **Por que isso aconteceu?** `[ Resposta ]`
3. **Por que não foi detetado nos testes?** `[ Resposta ]`
4. **Por que o mecanismo de salvaguarda não atuou?** `[ Resposta ]`
5. **Por que o processo permitiu esta condição?** `[ Causa raiz sistémica ]`

---

## 🛠️ O Que Funcionou Bem vs. O Que Pode Ser Melhorado

### O Que Funcionou Bem:
- ✅ O sistema de monitorização e alertas disparou a notificação no tempo previsto (< 2 minutos).
- ✅ O procedimento de Rollback documentado permitiu uma atuação rápida da equipa.
- ✅ A equipa de resposta esteve disponível e comunicou de forma eficiente.

### O Que Pode Ser Melhorado:
- ⚠️ Os testes de carga em ambiente de Staging devem incluir cenários de concorrência mais agressivos.
- ⚠️ A validação de índices do Firestore deve ser automatizada na pipeline de CI/CD.

---

## 📋 Lista de Ações Corretivas e Preventivas (Action Items)

| Ação Corretiva / Preventiva | Tipo | Responsável | Prazo Limite | Estado |
| :--- | :---: | :--- | :---: | :---: |
| Adicionar teste automatizado de validação de índices no CI/CD | Preventiva | Eng. Josué Jaime | 2026-07-30 | 🟡 PENDENTE |
| Atualizar documentação de permissões do Firestore | Correção | Eng. Carlos Rocha | 2026-07-28 | 🟡 PENDENTE |
| Ajustar limiar do alerta de latência de 1000ms para 800ms | Melhoria | Eng. Manuel Fernandes | 2026-07-26 | ✅ CONCLUÍDO |

---

## ✒️ Sign-Off e Homologação do Relatório

- **Engenheiro Responsável:** `______________________________` | Data: `____/____/2026`
- **Director de TI / CTO:** `______________________________` | Data: `____/____/2026`
