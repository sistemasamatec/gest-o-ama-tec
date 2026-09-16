# Apresentação: Formação para Administradores de TI — Administração do Módulo

---

## Bloco 1: Bem-vindo & Roadmap (10 min)

### Slide 1: Capa
# ⚙️ Administração Técnica & Infraestrutura
### Gestão de Permissões, Monitorização, Backups e Segurança no Firestore
**Plataforma:** Ama Tec ERP v3.0.0
*Duração: 2 Horas (120 Minutos)*

---

### Slide 2: Agenda da Sessão
* ⏱️ **00:00 - 00:10:** Papel do SysAdmin & Arquitetura
* ⏱️ **00:10 - 00:30:** Matriz de Permissões (RBAC) & Custom Claims
* ⏱️ **00:30 - 00:50:** Monitorização, Métrica & Performance
* ☕ **00:50 - 01:00:** PAUSA PARA CAFÉ (10 Min)
* ⏱️ **01:00 - 01:20:** Gestão de Backups & Disaster Recovery
* ⏱️ **01:20 - 01:40:** Firestore Security Rules & Audit Logs
* ⏱️ **01:40 - 01:55:** Troubleshooting & Resolução de Incidentes
* ⏱️ **01:55 - 02:00:** Manutenção Preventiva & Suporte

---

### Slide 4: Responsabilidades do SysAdmin
* 🔐 Garantir a correta atribuição de funções (roles) na coleção `users`.
* 🛡️ Manter e auditar as Regras de Segurança do Firestore (`firestore.rules`).
* 💾 Assegurar a rotina de backups diários e planos de recuperação de desastres.
* 📊 Monitorizar métricas de latência e consumo de recursos no Google Cloud.

---

## Bloco 2: Gestão de Roles & Permissões (20 min)

### Slide 6: Matriz de Permissões RBAC
| Coleção Firestore | `admin` | `medico` | `rh` | `tecnico` | `colaborador` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `healthProfiles` | RW | RW | R | R | R (Próprio) |
| `healthReadings` | RW | RW | R | C | R (Próprio) |
| `healthAlerts` | RW | RW | RW | R | R (Próprio) |
| `healthFollowUps` | RW | RW | RW | R | R (Próprio) |
| `healthASOs` | RW | RW | RW | R | R (Próprio) |
| `healthEPIs` | RW | R | RW | RW | R (Próprio) |

---

### Slide 8: Alteração de Roles de Utilizador
```javascript
// Exemplo de atualização de Role na coleção 'users'
await db.collection('users').doc(userId).update({
  role: 'medico',
  updatedAt: firebase.firestore.FieldValue.serverTimestamp()
});
```

---

### Slide 10: Auditoria de Acessos (`audit_logs`)
* 🔍 Todas as leituras e modificações críticas geram um log estruturado.
* 📋 Campos do log: `userId`, `userEmail`, `action`, `targetCollection`, `targetDocId`, `ipAddress`, `timestamp`.

---

## Bloco 3: Monitoring & Performance (20 min)

### Slide 14: Métricas de Desempenho no Google Cloud
* 📊 **Latência de Leitura:** Manter abaixo de 100ms.
* ⚡ **Throughput:** Suporte a até 500 gravações simultâneas na Smart Health Station.
* 🚨 **Alertas de Erro:** Notificação de falhas no monitor do Google Cloud.

---

## Bloco 4: Backup & Restore (20 min)

### Slide 22: Estratégia de Backup Diário
* 💾 Exportação automática das 6 coleções de Saúde para o Google Cloud Storage.
* 🗄️ Retention Lifecycle configurado para 365 dias no bucket `gs://bukulo-geste-backups/`.

---

### Slide 24: Execução de Backup Manual via CLI
```bash
# Comando de exportação via gcloud CLI
gcloud firestore export gs://bukulo-geste-backups/$(date +%Y%m%d) \
  --collection-ids='healthProfiles','healthReadings','healthAlerts','healthFollowUps','healthASOs','healthEPIs'
```

---

### Slide 26: Procedimento de Restauração (Restore)
```bash
# Importar coleção a partir de backup específico
gcloud firestore import gs://bukulo-geste-backups/20260724/
```

---

## Bloco 5: Segurança & Compliance (20 min)

### Slide 32: Estrutura do `firestore.rules`
* 🔒 Bloqueio padrão de acessos não autenticados.
* 🛡️ Funções auxiliares `isSignedIn()`, `getUserRole()` e `hasRole()`.

---

### Slide 36: Encriptação & Protocolos
* 🔐 Encriptação em trânsito: TLS 1.3 obrigatório.
* 🗄️ Encriptação em repouso: Google Cloud AES-256.

---

## Bloco 6: Troubleshooting Avançado (15 min)

### Slide 40: Resolução de Incidentes Comuns
* ❓ `PERMISSION_DENIED`: Validar token JWT e verificar documento na coleção `users`.
* ❓ **Conexão Intermitente na Estação:** Verificar resolução DNS e firewall para `firestore.googleapis.com`.

---

## Bloco 7: Manutenção Preventiva (10 min)

### Slide 46: Checklist Semanal do SysAdmin
- [ ] Verificar integridade dos backups diários no GCS.
- [ ] Validar ausência de erros de permissão no Firebase Console.
- [ ] Auditar contas ativas de médicos e equipa de RH.

---

## 📝 Notas para o Apresentador
* **Tempo Total:** 2 Horas (120 Minutos com pausa de 10 min).
* **Hands-on:** Demonstração ao vivo no terminal de execução de backup e verificação de logs.
