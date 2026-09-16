# Guia do Administrador — Saúde Ocupacional

## Visão Geral

Este guia destina-se aos **Administradores de Sistema (SysAdmins)** e equipas de IT responsáveis pela gestão técnica, infraestrutura, segurança, auditoria e manutenção da plataforma **Ama Tec ERP — Saúde Ocupacional v1.0**.

---

## 1. Gestão de Acessos e Matriz de Permissões (RBAC)

A gestão de utilizadores e atribuição de papéis (Roles) é efetuada através da consola do ERP em **"Administração" > "Gestão de Utilizadores"** ou via Firebase Console:

1. **Atribuir Role a Utilizador:**
   * Localize o e-mail do utilizador na tabela `users`.
   * Edite o campo `role` para um dos valores suportados: `admin`, `medico`, `rh`, `tecnico` ou `colaborador`.
2. **Sincronização de Custom Claims:**
   * A alteração da role no documento do Firestore é refletida instantaneamente na próxima renovação de token JWT do utilizador.

---

## 2. Auditoria e Análise de Logs (`audit_logs`)

Todas as operações sensíveis (leitura de fichas clínicas, emissão de ASOs, alteração de permissões) são registadas automaticamente na coleção `audit_logs`:

```json
{
  "userId": "usr_992182",
  "userEmail": "medico.chefe@amatec.co.ao",
  "action": "CREATE_ASO_EXAM",
  "targetCollection": "healthASOs",
  "targetDocId": "aso_emp001_2026",
  "ipAddress": "197.231.12.45",
  "timestamp": "2026-07-24T07:10:00Z"
}
```

* Para consultar os logs: Aceda a **"Administração" > "Logs do Sistema"** e filtre por módulo `"Saúde Ocupacional"`.

---

## 3. Configurações Globais do Módulo

* **Fuso Horário (Timezone):** Configurado por padrão para `Africa/Luanda` (WAT / UTC+1).
* **Idioma:** Português de Portugal (`pt-PT`).
* **Serviço de Notificações:**
  * Envio de e-mails via SendGrid / Firebase Trigger Email extension.
  * Integração de webhooks para alertas em tempo real.

---

## 4. Procedimentos de Backup & Restore

### A. Backup Automático do Firestore (Exportação Diária)
Os dados são salvaguardados diariamente para um bucket seguro do Google Cloud Storage (`gs://bukulo-geste-backups/`):

```bash
# Comando de exportação manual de coleções de Saúde
gcloud firestore export gs://bukulo-geste-backups/$(date +%Y%m%d) \
  --collection-ids='healthProfiles','healthReadings','healthAlerts','healthFollowUps','healthASOs','healthEPIs'
```

### B. Procedimento de Restauração (Restore)
```bash
# Restaurar a partir de um backup específico
gcloud firestore import gs://bukulo-geste-backups/20260724/
```

---

## 5. Monitorização de Desempenho & Métricas

* **Consumo de Leitura/Escrita Firestore:** Acompanhar na consola Google Cloud na secção *Firestore Metrics*.
* **Status das Regras de Segurança:** Validar se não ocorrem exceções `PERMISSION_DENIED` indesejadas através do Firebase Rules Monitor.

---

## 6. Troubleshooting Avançado (Resolução de Problemas)

| Sintoma / Erro | Causa Provável | Solução Recomendada |
| :--- | :--- | :--- |
| `FirebaseError: Missing or insufficient permissions` | Role do utilizador incorreta ou token JWT desatualizado. | Verificar a role do utilizador na coleção `users` e solicitar ao utilizador que efetue novo Login. |
| **Estação biométrica não envia medições** | Falha de rede ou bloqueio de porta no firewall local. | Confirmar conectividade HTTPS na porta 443 para `firestore.googleapis.com`. |
| **Erro ao carregar PDF de ASO** | Ficheiro excede o tamanho limite de 10MB ou formato inválido. | Garantir upload apenas em PDF/PNG até 10MB. |

---

## 7. Procedimento de Rollback de Regras de Segurança

Em caso de emergência ou bloqueio inadvertido de acesso aos utilizadores:
1. Abra o terminal com o Firebase CLI configurado.
2. Restaure a versão anterior das regras de segurança do Firestore:
```bash
firebase deploy --only firestore:rules
```

---

## Dúvidas Frequentes (FAQ do Administrador)

### 1. Como adicionar um novo utilizador com perfil Médico?
Crie o utilizador em *Administração > Utilizadores*, defina o e-mail corporativo e altere a role para `"medico"`.

### 2. Onde é configurado o limite de retenção dos backups?
O ciclo de vida do bucket de backup (`gs://bukulo-geste-backups`) está definido com retenção lifecycle de 365 dias para backups diários.

### 3. Como reiniciar a cache do Firestore em clientes afetados?
Instrua os utilizadores a limparem a cache do navegador ou execute `window.location.reload(true)` na consola do cliente.

### 4. As regras do Firestore podem ser testadas localmente antes do deploy?
Sim. Pode utilizar o Firebase Emulator Suite executando `firebase emulators:start`.

### 5. Qual é o limite de tamanho recomendado para fotos/PDFs de ASO?
O limite máximo do Firebase Storage está configurado para 10 MB por documento.

### 6. Como auditar quem alterou a validade de um ASO específico?
Aceda a *Logs de Auditoria*, introduza o ID do ASO na barra de pesquisa e filtre pelo tipo de evento `UPDATE_ASO_EXAM`.

### 7. Como habilitar autenticação de dois fatores (2FA) para Médicos e RH?
Ative a opção *Enforce Multi-Factor Authentication (MFA)* na consola do Firebase Auth para esses perfis.

### 8. O que fazer se um índice composto do Firestore for eliminado acidentalmente?
Execute `firebase deploy --only firestore:indexes` para re-implantar todos os índices declarados no projeto.

### 9. É possível integrar as medições biométricas com dispositivos IoT adicionais?
Sim, utilizando a API REST `/api/health/readings` protegida por chave de API ou Service Account Token.

### 10. Como solicitar aumento de quota do Firestore em produção?
Aceda à consola Google Cloud > Quotas e selecione *Request Increase* para a API do Cloud Firestore.
