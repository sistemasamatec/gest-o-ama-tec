# Guia de Referência Rápida (Quick Reference Card)

---

## 👤 Cheat Sheet 1: Colaborador

### 🚀 Ações Rápidas em 1 Clique
* **Ver Ficha Médica:** `Saúde Ocupacional` > `Ficha Médica`
* **Consultar ASO:** `Saúde Ocupacional` > `Exames & ASOs` > `Transferir PDF`
* **Conferir EPIs:** `Saúde Ocupacional` > `Meus EPIs`
* **Ver Histórico Biométrico:** `Saúde Ocupacional` > `Histórico Biométrico`

### 📋 Checklist Semanal do Colaborador
- [ ] Verificar se os seus EPIs estão dentro do prazo de validade.
- [ ] Realizar triagem de rotina na Smart Health Station.
- [ ] Confirmar datas das próximas consultas ou exames ASO.

---

## 🩺 Cheat Sheet 2: Médico Ocupacional

### 🚀 Fluxo de Atendimento Clínico
1. **Abrir Ficha:** Pesquisar colaborador por ID ou Nome em `Fichas Médicas`.
2. **Revisar Biometria:** Verificar medições recentes (Pressão, SpO2, Glicemia).
3. **Emitir ASO:** `Exames & ASOs` > `Novo ASO` > Selecionar resultado (*Apto* / *Restrições* / *Inapto*) > Anexar PDF.
4. **Agendar Follow-up:** `Consultas` > `Agendar Acompanhamento`.

### 📋 Checklist Diário do Médico
- [ ] Rever a lista de **Alertas Médicos Vermelhos/Amarelos** do dia.
- [ ] Homologar os exames ASO pendentes.
- [ ] Dar parecer em casos de *Apto com Restrições*.

---

## 🏢 Cheat Sheet 3: RH / Segurança e Saúde no Trabalho (SST)

### 🚀 Ações Principais
* **Convocatória de ASO Periódico:** `Exames & ASOs` > `Próximos a Vencer` > `Convocar`
* **Registar Entrega de EPI:** `Gestão de EPI` > `Nova Entrega` > Anexar Ficha Assinada
* **Exportar Relatório Geral:** `Relatórios` > `Exportar Excel / PDF`

### 📋 Checklist Semanal do RH/SST
- [ ] Verificar a taxa de conformidade de ASOs (>95% recomendado).
- [ ] Identificar EPIs vencidos e emitir ordens de substituição.
- [ ] Notificar colaboradores com exames periódicos marcados para a semana.

---

## ⚙️ Cheat Sheet 4: Administrador de Sistema (SysAdmin)

### 🚀 Comandos Críticos & Tarefas de Manutenção

```bash
# 1. Verificar estado da compilação do projeto
npm run lint && npm run build

# 2. Executar teste de gravação nas 6 coleções de Saúde
npx tsx scripts/seed_health_data.ts

# 3. Implementar Regras de Segurança do Firestore
firebase deploy --only firestore:rules

# 4. Exportar Backup Manual do Firestore
gcloud firestore export gs://bukulo-geste-backups/$(date +%Y%m%d)
```

### 📋 Checklist Mensal do SysAdmin
- [ ] Audit dos utilizadores e permissões (`users` collection).
- [ ] Teste de restauração de backup do Firestore.
- [ ] Validação do espaço em disco e quotas no Firebase Console.

---

## 📞 Contactos Úteis de Suporte & Links Rápidos

* **Suporte Técnico Interno de IT:** `suporte@amatec.co.ao` | Extension: `1002`
* **Medicina do Trabalho / Posto Médico:** `saude.ocupacional@amatec.co.ao` | Extension: `2005`
* **Recursos Humanos / SST:** `rh.maptss@amatec.co.ao` | Extension: `3001`
* **Consola de Administração ERP:** `https://ais-dev-cssnx4axqcautmgd655akt-294034075595.europe-west2.run.app`
