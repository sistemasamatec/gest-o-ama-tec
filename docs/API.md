# Saúde Ocupacional v1.0 — API Reference

## Visão Geral

Esta documentação detalha as interfaces de API e a estrutura dos dados para o módulo de **Saúde Ocupacional v1.0** do Ama Tec ERP v3.0.0. A comunicação é feita através de HTTPS RESTful Endpoints (Cloud Functions) e acessos diretos via SDK do Firebase Firestore com regras de segurança ativas.

---

## Autenticação & Autorização

Todas as requisições enviadas aos endpoints da API requerem um token de autenticação JWT do Firebase válido no cabeçalho HTTP `Authorization`.

```http
Authorization: Bearer <FIREBASE_ID_TOKEN>
```

### Níveis de Permissão (Roles)
* `admin`: Acesso irrestrito a todos os recursos e relatórios.
* `medico`: Permissão de leitura e escrita em diagnósticos, ASOs, laudos e alertas clínicos.
* `rh`: Permissão de gestão em EPIs, agendamento de exames ASO, acompanhamento de validades e envio de convocações.
* `tecnico`: Permissão para inserção de medições na Smart Health Station e gestão de entregas de EPI.
* `colaborador`: Permissão exclusiva para leitura dos seus próprios registos e consulta do seu histórico biométrico.

---

## Cloud Functions Endpoints

### 1. Registar Medição Biométrica
* **Endpoint:** `POST /api/health/readings`
* **Descrição:** Regista os sinais vitais recolhidos na Smart Health Station e calcula automaticamente o indicador de risco.

**Request Body:**
```json
{
  "employeeId": "EMP_001",
  "employeeName": "Carlos Manuel Silva",
  "systolicBP": 165,
  "diastolicBP": 105,
  "heartRate": 98,
  "spo2": 94,
  "temperature": 36.8,
  "glucose": 110,
  "weight": 78.5,
  "height": 175,
  "deviceId": "STATION_LUANDA_01",
  "notes": "Triagem matinal de rotina."
}
```

**Response Success (201 Created):**
```json
{
  "success": true,
  "readingId": "read_99a81f02c",
  "riskLevel": "crítico",
  "autoAlertTriggered": true,
  "alertId": "alt_71bc9942",
  "timestamp": "2026-07-24T08:30:00Z"
}
```

---

### 2. Obter Histórico Biométrico do Colaborador
* **Endpoint:** `GET /api/health/readings/:collaboratorId`
* **Parâmetros de Consulta (Query Params):** `limit` (default: 20), `startDate`, `endDate`.

**Response Success (200 OK):**
```json
{
  "employeeId": "EMP_001",
  "totalRecords": 12,
  "readings": [
    {
      "id": "read_99a81f02c",
      "systolicBP": 165,
      "diastolicBP": 105,
      "heartRate": 98,
      "spo2": 94,
      "temperature": 36.8,
      "glucose": 110,
      "bmi": 25.6,
      "riskLevel": "crítico",
      "timestamp": "2026-07-24T08:30:00Z"
    }
  ]
}
```

---

### 3. Disparar Alerta Médico Manualmente
* **Endpoint:** `POST /api/health/alerts/:readingId/trigger`
* **Descrição:** Permite ao técnico de saúde ou médico converter uma anomalia observada num alerta formal de atenção ou crítico.

**Request Body:**
```json
{
  "riskLevel": "crítico",
  "alertType": "Suspeita de Arritmia / Taquicardia",
  "description": "Frequência cardíaca acima de 120 bpm em repouso.",
  "assignedDoctorId": "DOC_4412"
}
```

**Response Success (200 OK):**
```json
{
  "success": true,
  "alertId": "alt_88f910a",
  "status": "ativo",
  "message": "Alerta criado e notificações enviadas com sucesso."
}
```

---

### 4. Resolver ou Atualizar Alerta Clínico
* **Endpoint:** `PUT /api/health/alerts/:alertId/resolve`

**Request Body:**
```json
{
  "status": "resolvido",
  "resolutionNotes": "Colaborador medicado e reavaliado após 30 minutos de repouso. PA estabilizada em 125/82 mmHg.",
  "resolvedBy": "Dra. Maria Eugénia Santos"
}
```

**Response Success (200 OK):**
```json
{
  "success": true,
  "alertId": "alt_71bc9942",
  "status": "resolvido",
  "resolvedAt": "2026-07-24T09:15:00Z"
}
```

---

### 5. Criar Acompanhamento / Consulta (Follow-Up)
* **Endpoint:** `POST /api/health/followups`

**Request Body:**
```json
{
  "employeeId": "EMP_001",
  "employeeName": "Carlos Manuel Silva",
  "doctorName": "Dra. Maria Eugénia Santos",
  "specialty": "Cardiologia Ocupacional",
  "reason": "Acompanhamento de Hipertensão Arterial Estágio 2",
  "scheduledDate": "2026-07-28T09:00:00Z",
  "notes": "Trazer diário de PA dos últimos 7 dias."
}
```

**Response Success (201 Created):**
```json
{
  "success": true,
  "followUpId": "fol_3310aa88",
  "status": "agendado",
  "calendarEventCreated": true
}
```

---

### 6. Gerar Laudo Médico / Relatório
* **Endpoint:** `POST /api/health/reports/generate`

**Request Body:**
```json
{
  "reportType": "relatorio_anual_aptidao",
  "department": "Manutenção Técnica",
  "period": "2026-Q2",
  "includeBiometrics": true
}
```

**Response Success (200 OK):**
```json
{
  "success": true,
  "reportId": "rep_2026_q2_maint",
  "downloadUrl": "https://storage.googleapis.com/bukulo-geste/reports/laudo_q2_2026.pdf",
  "generatedAt": "2026-07-24T07:15:00Z"
}
```

---

## Esquemas das Coleções Firestore

### 1. `healthProfiles`
```json
{
  "employeeId": "EMP_001",
  "employeeName": "Carlos Manuel Silva",
  "department": "Manutenção Técnica",
  "jobTitle": "Técnico Especialista de Campo",
  "bloodType": "O+",
  "allergies": ["Penicilina", "Poeira Industrial"],
  "chronicConditions": ["Hipertensão Arterial Sistêmica"],
  "continuousMedications": ["Enalapril 10mg"],
  "emergencyContactName": "Maria Silva (Esposa)",
  "emergencyContactPhone": "+244 923 111 222",
  "weightKg": 78.5,
  "heightCm": 175,
  "bmi": 25.6,
  "bmiCategory": "Sobrepeso",
  "lastExamDate": "2026-01-15",
  "nextExamDate": "2027-01-15",
  "status": "ativo",
  "createdAt": "2026-01-15T08:00:00Z",
  "updatedAt": "2026-07-24T08:30:00Z"
}
```

### 2. `healthReadings`
```json
{
  "employeeId": "EMP_001",
  "employeeName": "Carlos Manuel Silva",
  "systolicBP": 165,
  "diastolicBP": 105,
  "heartRate": 98,
  "spo2": 94,
  "temperature": 36.8,
  "glucose": 110,
  "weight": 78.5,
  "height": 175,
  "bmi": 25.6,
  "riskLevel": "crítico",
  "deviceId": "STATION_LUANDA_01",
  "notes": "Crise hipertensiva detetada na triagem da manhã.",
  "timestamp": "2026-07-24T08:30:00Z"
}
```

### 3. `healthAlerts`
```json
{
  "employeeId": "EMP_001",
  "employeeName": "Carlos Manuel Silva",
  "alertType": "Hipertensão Arterial Crítica",
  "riskLevel": "crítico",
  "metricValue": "165/105 mmHg",
  "thresholdValue": "140/90 mmHg",
  "status": "ativo",
  "description": "Pressão arterial em níveis de emergência médica. Requer acompanhamento imediato.",
  "createdAt": "2026-07-24T08:30:00Z"
}
```

### 4. `healthFollowUps`
```json
{
  "employeeId": "EMP_001",
  "employeeName": "Carlos Manuel Silva",
  "doctorName": "Dra. Maria Eugénia Santos",
  "specialty": "Cardiologia / Saúde Ocupacional",
  "reason": "Acompanhamento de Crise Hipertensiva",
  "scheduledDate": "2026-07-28T09:00:00Z",
  "status": "agendado",
  "notes": "Trazer diário de pressão arterial dos últimos 7 dias.",
  "createdAt": "2026-07-24T08:35:00Z"
}
```

### 5. `healthASOs`
```json
{
  "employeeId": "EMP_001",
  "employeeName": "Carlos Manuel Silva",
  "examType": "periodico",
  "examDate": "2026-01-15",
  "validUntil": "2027-01-15",
  "result": "Apto com Restrições",
  "doctorName": "Dra. Maria Eugénia Santos",
  "crmDoc": "Ordem dos Médicos Angola - CÓD 4412",
  "restrictions": "Restrição para trabalho em altura acima de 2m.",
  "certificateUrl": "https://storage.googleapis.com/bukulo-geste/aso/aso_emp001_2026.pdf",
  "createdAt": "2026-01-15T09:00:00Z"
}
```

### 6. `healthEPIs`
```json
{
  "employeeId": "EMP_001",
  "employeeName": "Carlos Manuel Silva",
  "epiName": "Capacete de Segurança com Carneira Catraca - Classe B",
  "caNumber": "CA-38192",
  "quantity": 1,
  "deliveryDate": "2026-01-10",
  "replacementDate": "2027-01-10",
  "status": "entregue",
  "deliveryProofUrl": "https://storage.googleapis.com/bukulo-geste/epi/comprovativo_emp001_capacete.pdf",
  "notes": "Equipamento entregue em perfeito estado de conservação.",
  "createdAt": "2026-01-10T10:00:00Z"
}
```

---

## Tratamento de Erros (Error Handling)

A API utiliza códigos padrão de resposta HTTP acompanhados de uma estrutura JSON descritiva de erro:

```json
{
  "error": {
    "code": "PERMISSION_DENIED",
    "message": "O utilizador atual não tem permissão para assinar ou emitir laudos médicos.",
    "details": {
      "requiredRole": ["medico", "admin"],
      "userRole": "tecnico"
    },
    "timestamp": "2026-07-24T07:20:00Z"
  }
}
```

### Tabela de Códigos Comuns de Erro

| Código HTTP | Código Interno | Descrição |
| :--- | :--- | :--- |
| `400 Bad Request` | `INVALID_PAYLOAD` | Campos obrigatórios em falta ou formato inválido de medição. |
| `401 Unauthorized` | `UNAUTHENTICATED` | Token JWT ausente, expirado ou inválido. |
| `403 Forbidden` | `PERMISSION_DENIED` | Papel do utilizador não possui privilégios suficientes para a operação. |
| `404 Not Found` | `RESOURCE_NOT_FOUND` | Registo de colaborador, alerta ou ASO não encontrado no Firestore. |
| `500 Internal Server Error` | `INTERNAL_ERROR` | Falha inesperada durante a execução da Cloud Function. |
