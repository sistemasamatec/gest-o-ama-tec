# Saúde Ocupacional v1.0 — Go-Live Runbook

## Visão Geral
Este Runbook descreve o procedimento operacional rigoroso para a execução da implantação em produção (Go-Live) do módulo de **Saúde Ocupacional v1.0** no **Ama Tec ERP v3.0.0**. Todas as etapas devem ser executadas em sequência cronológica exata pela equipa técnica responsável.

---

## Cronograma e Sequência Executiva

```
+-------------------------------------------------------------------------------+
| FASE 1: PRÉ-DEPLOY (T-24h a T-1h)                                            |
|   ├── [T-24h] Verificação do Checklist & Aprovações                           |
|   ├── [T-12h] Notificação de Janela de Manutenção aos Stakeholders            |
|   ├── [T-3h]  Mobilização da Equipa On-Call                                  |
|   └── [T-1h]  Sanity Check Final do Repositório                               |
+-------------------------------------------------------------------------------+
| FASE 2: DEPLOY EM PRODUÇÃO (22:00 - 22:30 WAT)                                |
|   ├── [22:00] Backup de Segurança do Firestore & Storage                      |
|   ├── [22:05] Implantação das Regras de Segurança (Firestore Rules)           |
|   ├── [22:10] Compilação & Deploy da Aplicação no Cloud Run                   |
|   └── [22:20] Execução do Smoke Test em Produção                              |
+-------------------------------------------------------------------------------+
| FASE 3: PÓS-DEPLOY & MONITORIZAÇÃO (22:30 - 23:00 WAT)                        |
|   ├── [22:30] Validação com Médicos e Gestores de RH                          |
|   ├── [22:45] Ativação da Monitorização Intensiva (Hypercare)                 |
|   └── [23:00] Declaração Oficial de Sucesso do Go-Live                        |
+-------------------------------------------------------------------------------+
```

---

## 1. Fase Pré-Deploy (T-24h a T-1h)

### [T-24h] Checklist Final & Convocatória
1. Reunir a equipa técnica e confirmar o preenchimento completo de `DEPLOYMENT-CHECKLIST.md`.
2. Confirmar que a tag de release `v1.0.0-saude-ocupacional` foi criada e assinada no Git.

### [T-12h] Notificação aos Stakeholders
Enviar notificação de manutenção programada para a janela das 22:00 às 23:00 WAT:
```bash
# E-mail enviado automaticamente para rh@amatec.co.ao e medicos@amatec.co.ao
"Estimada equipa, informamos que hoje, às 22:00 WAT, será efetuada a atualização do Ama Tec ERP v3.0.0 para disponibilização do módulo de Saúde Ocupacional v1.0."
```

### [T-1h] Sanity Check de Ambiente
Executar a verificação local no terminal:
```bash
git checkout main
git pull origin main
npm test
npm run build
```

---

## 2. Execução do Deploy (T-0 às 22:00 WAT)

### Passagem 1: Backup Preventivo da Base de Dados (22:00 WAT)
Executar a exportação completa dos dados de produção para o Google Cloud Storage:
```bash
gcloud firestore export gs://bukulo-geste-backups/prod-$(date +%Y%m%d-%H%M%S)/ \
  --project=bukulo-geste
```
*Aguardar a confirmação de conclusão do backup antes de avançar.*

---

### Passagem 2: Deploy de Regras do Firestore e Índices (22:05 WAT)
Implantar as regras de segurança e os índices compostos:
```bash
firebase deploy --only firestore:rules,firestore:indexes --project=bukulo-geste
```

---

### Passagem 3: Build & Deploy da Aplicação Web (22:10 WAT)
Executar o build de produção bundlado e atualizar a instância no Cloud Run:
```bash
npm run build
gcloud run deploy amatec-erp \
  --image gcr.io/bukulo-geste/amatec-erp:v1.0.0 \
  --platform managed \
  --region europe-west2 \
  --port 3000 \
  --project=bukulo-geste
```

---

### Passagem 4: Smoke Test de Produção (22:20 WAT)
Executar a validação funcional imediata através das contas de verificação:

1. **Acesso HTTP:** Verificar resposta `200 OK` na URL pública de produção.
2. **Login de Teste:** Testar autenticação com conta de verificação de Médico e RH.
3. **Validação de Coleções:** Confirmar que as 6 coleções de saúde estão acessíveis sem erros de permissão (`PERMISSION_DENIED`).
4. **Criação de Registo de Teste:** Registar 1 medição biométrica e verificar gravação na coleção `healthReadings`.

---

## 3. Fase Pós-Deploy & Hypercare (22:30 às 23:00 WAT)

### Validadores Designados:
- **Médico Validador:** Confirmar homologação de ASOs e visualização de fichas clínicas.
- **RH Validador:** Confirmar emissão do mapa de caducidade de EPIs e exportação para Excel.
- **SysAdmin:** Monitorizar logs no Google Cloud Logging.

### Comandos de Inspeção de Logs:
```bash
# Monitorização em tempo real de erros no servidor
gcloud logging read "resource.type=cloud_run_revision AND severity>=ERROR" \
  --limit=20 \
  --format="table(timestamp, textPayload, jsonPayload.message)"
```

---

## 4. Comunicação de Conclusão do Go-Live (23:00 WAT)

Ao concluir com sucesso o Smoke Test e a validação funcional:

1. Emitir o comunicado final por e-mail a toda a organização:
   > **"O módulo de Saúde Ocupacional v1.0 foi implantado com sucesso no Ama Tec ERP v3.0.0 e encontra-se 100% operacional para utilização."**
2. Iniciar o período de **Hypercare** (suporte reforçado durante as primeiras 72 horas).
