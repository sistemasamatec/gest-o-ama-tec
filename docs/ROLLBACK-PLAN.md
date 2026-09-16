# Saúde Ocupacional v1.0 — Plano de Rollback e Contingência

## Visão Geral
Este documento define o protocolo de contingência e reversão rápida (Rollback) para o módulo de **Saúde Ocupacional v1.0** no **Ama Tec ERP v3.0.0**. O objetivo deste procedimento é garantir que, em caso de falha crítica irrecuperável durante a janela de implantação ou nas primeiras 24 horas pós Go-Live, o ambiente de Produção possa ser restaurado ao estado estável anterior (`v0.9.9-stable`) em menos de 15 minutos.

---

## Gatilhos de Ativação do Rollback (Triggers)

O Rollback deve ser obrigatoriamente iniciado se qualquer uma das seguintes condições for verificada durante ou após a janela de deploy:

1. 🚨 **Falha de Integridade de Dados:** Erro grave de corrupção ou perda de registos na base de dados durante as migrações.
2. 🔒 **Bloqueio Total de Acesso (Authentication Failure):** Falha generalizada nas Regras de Segurança que resulte no erro `PERMISSION_DENIED` para todos os utilizadores legítimos sem resolução em 10 minutos.
3. 📉 **Indisponibilidade da Aplicação (Downtime > 15 min):** O servidor web/Cloud Run falha continuamente na inicialização (Crash Loop).
4. 🩺 **Risco para Dados Clínicos Confidenciais:** Vazamento não autorizado de dados de saúde ou quebra nas regras de privacidade.

---

## Procedimento de Rollback Passo a Passo

```
+-------------------------------------------------------------------------------+
| PASSO 1: Decisão Formal de Rollback (CTO + Lead Architect)                    |
+-------------------------------------------------------------------------------+
                                       │
                                       ▼
+-------------------------------------------------------------------------------+
| PASSO 2: Bloqueio do Tráfego de Entrada / Modo de Manutenção                   |
+-------------------------------------------------------------------------------+
                                       │
                                       ▼
+-------------------------------------------------------------------------------+
| PASSO 3: Reversão do Código da Aplicação (Git Rollback + Cloud Run Deploy)     |
+-------------------------------------------------------------------------------+
                                       │
                                       ▼
+-------------------------------------------------------------------------------+
| PASSO 4: Restauração das Regras do Firestore (firestore.rules v0.9.9)         |
+-------------------------------------------------------------------------------+
                                       │
                                       ▼
+-------------------------------------------------------------------------------+
| PASSO 5: Restauração da Base de Dados Firestore (se necessário)               |
+-------------------------------------------------------------------------------+
                                       │
                                       ▼
+-------------------------------------------------------------------------------+
| PASSO 6: Validação de Estabilidade & Notificação aos Utilizadores              |
+-------------------------------------------------------------------------------+
```

---

## Detalhe Comandado do Procedimento de Rollback

### Passo 1: Bloquear Acesso e Ativar Página de Manutenção (1 minuto)
Redirecionar o tráfego de produção para a página estática de manutenção temporária:
```bash
gcloud run services update amatec-erp \
  --set-env-vars MAINTENANCE_MODE=true \
  --region europe-west2 \
  --project=bukulo-geste
```

---

### Passo 2: Reverter o Código da Aplicação no Git (3 minutos)
Reverter o repositório para a tag estável anterior `v0.9.9-stable`:
```bash
git checkout v0.9.9-stable
npm run build
```

Reimplantar a versão anterior no Cloud Run:
```bash
gcloud run deploy amatec-erp \
  --image gcr.io/bukulo-geste/amatec-erp:v0.9.9-stable \
  --platform managed \
  --region europe-west2 \
  --port 3000 \
  --project=bukulo-geste
```

---

### Passo 3: Reverter as Regras de Segurança do Firestore (2 minutos)
Restaurar as regras de segurança do estado anterior:
```bash
git checkout v0.9.9-stable -- firestore.rules
firebase deploy --only firestore:rules --project=bukulo-geste
```

---

### Passo 4: Restaurar a Base de Dados do Firestore (se aplicável, 8 minutos)
Caso tenha ocorrido corrupção de dados na base de produção, restaurar o backup efetuado no início da janela:
```bash
# Identificar a pasta do backup realizado às 22:00
BACKUP_FOLDER=$(gsutil ls gs://bukulo-geste-backups/ | tail -n 1)

# Executar a importação dos dados
gcloud firestore import ${BACKUP_FOLDER} --project=bukulo-geste
```

---

### Passo 5: Testes de Validação pós-Rollback (2 minutos)
1. Confirmar retorno do serviço na URL pública.
2. Efetuar login com conta de teste e verificar o acesso aos módulos padrão do ERP.
3. Desativar a flag de modo de manutenção:
```bash
gcloud run services update amatec-erp \
  --remove-env-vars MAINTENANCE_MODE \
  --region europe-west2 \
  --project=bukulo-geste
```

---

## Matriz de Contactos de Emergência (On-Call Team)

| Função | Responsável | Contacto Telefónico | Canal Interno |
| :--- | :--- | :--- | :--- |
| **CTO** | Eng. Manuel Fernandes | +244 923 000 101 | `@mfernandes` |
| **Lead DevOps** | Eng. Josué Jaime | +244 923 000 102 | `@jjaime` |
| **SysAdmin Firestore** | Eng. Carlos Rocha | +244 923 000 103 | `@crocha` |
| **Diretor Médico** | Dr. António Sousa | +244 923 000 201 | `@asousa` |

---

## Procedimento pós-Rollback
Após a conclusão com sucesso da reversão e estabilização do ambiente:
1. Agendar reunião de análise pós-incidente (**Post-Mortem**) dentro de 24 horas.
2. Preencher e publicar o documento `/docs/POST-MORTEM-TEMPLATE.md`.
3. Notificar a direção executiva sobre os motivos da reversão e o plano de ação corretivo.
