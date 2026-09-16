# Saúde Ocupacional v1.0 — Configuração de Monitorização e Alertas

## Visão Geral
Este documento especifica a arquitetura de observabilidade, métricas e alertas configurados para garantir o acompanhamento em tempo real da saúde operacional, desempenho e segurança do módulo de **Saúde Ocupacional v1.0** no **Ama Tec ERP v3.0.0**.

---

## Arquitetura de Observabilidade

```
+-------------------------------------------------------------------------------+
| MONITORAÇÃO EM TEMPO REAL                                                     |
+-------------------------------------------------------------------------------+
|  1. Google Cloud Operations (Cloud Logging & Cloud Monitoring)                |
|  2. Dashboard de KPIs do ERP (Métricas de Negócio & Conformidade)            |
|  3. Registo de Auditoria de Acessos Clinicos (Coleção 'audit_logs')           |
|  4. Sistema de Alerta Crítico por E-mail & Webhook (Notificações)              |
+-------------------------------------------------------------------------------+
```

---

## 1. Métricas de Desempenho do Sistema (Infraestrutura)

### Métricas Chave (SLA & SLO)
- **Disponibilidade do Serviço (Uptime):** Target SLO ≥ 99.9%.
- **Latência P95 das Requisições:** Target ≤ 150ms para leituras do Firestore.
- **Taxa de Erro HTTP 5xx:** Target ≤ 0.05%.
- **Tempo de Resposta do Servidor:** Target ≤ 300ms.

### Painel de Monitorização no Google Cloud Monitoring
O dashboard personalizado `AmaTec-SaudeOcupacional-Prod` inclui os seguintes gráficos:
1. **Cloud Run Ingress Requests:** Volume de requisições por segundo (RPS) agrupadas por código HTTP (2xx, 4xx, 5xx).
2. **Firestore Read/Write Latency:** Média e percentil 95 da latência de leitura/escrita nas 6 coleções de saúde.
3. **Active User Sessions:** Total de utilizadores em sessão ativa por função (`medico`, `rh`, `colaborador`).
4. **Smart Health Station Ingestion Rate:** Frequência de dados biométricos recebidos por minuto.

---

## 2. Alertas Automáticos de Segurança e Performance

Os alertas estão configurados para disparar notificações imediatas por **E-mail**, **SMS** e webhook de **Chat Interno** para a equipa de SysAdmin e DevOps:

| Nome do Alerta | Condição de Disparo | Nível de Severidade | Canal de Notificação | Ação Corretiva Recomendada |
| :--- | :--- | :---: | :--- | :--- |
| `HighErrorRate` | Erros 5xx > 1% durante 5 minutos | 🔴 CRÍTICO | E-mail + SMS + Pager | Inspecionar logs do Cloud Run e verificar conexões do Firestore. |
| `HighLatency` | Latência P95 > 1000ms durante 10 minutos | 🟡 ALERTA | E-mail + Chat | Verificar índices compostos do Firestore e otimizar queries. |
| `PermissionDeniedSpike` | > 10 erros `PERMISSION_DENIED` em 1 min | 🔴 CRÍTICO | E-mail + Chat | Auditar tentativas de violação de acessos ou erro de atribuição de roles. |
| `CriticalHealthReading` | Leitura biométrica com risco **Crítico** | 🩺 CLÍNICO | Notificação no ERP + E-mail | Notificar imediatamente o Médico Ocupacional de serviço para triagem. |
| `StorageLimit` | Utilização do bucket de ficheiros > 85% | 🟡 ALERTA | E-mail | Executar política de ciclo de vida ou expandir a quota de armazenamento. |

---

## 3. Registos de Auditoria Clínica (`audit_logs`)

Todas as ações sensíveis realizadas na plataforma são automaticamente registadas na coleção `audit_logs` do Firestore com os seguintes metadados imutáveis:

```typescript
interface AuditLogEntry {
  id: string;
  timestamp: string;          // ISO 8601 UTC
  userId: string;             // UID do utilizador
  userEmail: string;          // E-mail corporativo
  userRole: 'medico' | 'rh' | 'admin' | 'tecnico' | 'colaborador';
  action: string;             // Ex: 'VIEW_MEDICAL_RECORD', 'CREATE_ASO_EXAM', 'UPDATE_EPI_DELIVERY'
  targetCollection: string;   // Coleção afetada
  targetDocId: string;        // ID do documento afetado
  ipAddress: string;          // IP de origem do pedido
  userAgent: string;          // Navegador / Dispositivo
}
```

### Consultas Frequentes de Auditoria (GCP Log Explorer):
```sql
-- Buscar todas as consultas a Fichas Médicas efetuadas nas últimas 24h
resource.type="cloud_run_revision"
jsonPayload.action="VIEW_MEDICAL_RECORD"
timestamp >= "2026-07-23T00:00:00Z"
```

---

## 4. Checklist de Verificação Diária de Observabilidade

O SysAdmin de serviço deve efetuar a seguinte verificação diária às **08:00 WAT**:

- [ ] Aceder ao painel de observabilidade no Google Cloud Console.
- [ ] Validar a inexistência de picos anómalos de erro nas últimas 24 horas.
- [ ] Verificar a taxa de execução dos backups automáticos do Firestore no bucket `gs://bukulo-geste-backups/`.
- [ ] Confirmar o recebimento dos relatórios de integridade biométrica sem alertas pendentes não triados.
