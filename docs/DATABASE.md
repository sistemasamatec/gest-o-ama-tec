# Saúde Ocupacional v1.0 — Database Schema

## Visão Geral

O modelo de dados do módulo de **Saúde Ocupacional v1.0** do Ama Tec ERP v3.0.0 é estruturado no **Firebase Cloud Firestore**. O esquema foi otimizado para permitir leituras biométricas em tempo real, consultas rápidas para relatórios de RH, validação rigorosa de permissões (RBAC) e auditabilidade contínua.

---

## Estrutura das Coleções

### 1. `healthProfiles`
* **Descrição:** Armazena o perfil de saúde e ficha clínica unificada do colaborador.
* **Tamanho Esperado:** 1 documento por colaborador ativo (Ex.: 1.000 a 10.000 documentos).

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `employeeId` | `string` | Identificador único do colaborador no ERP (Foreign Key). |
| `employeeName` | `string` | Nome completo do colaborador. |
| `department` | `string` | Departamento operacional ou administrativo. |
| `jobTitle` | `string` | Cargo/Função exercida. |
| `bloodType` | `string` | Tipo sanguíneo (ex.: "O+", "A-"). |
| `allergies` | `array<string>` | Lista de alergias conhecidas. |
| `chronicConditions` | `array<string>` | Lista de doenças ou condições crónicas. |
| `continuousMedications` | `array<string>` | Medicamentos de uso diário/contínuo. |
| `emergencyContactName` | `string` | Nome do contacto de emergência. |
| `emergencyContactPhone` | `string` | Número de telefone do contacto de emergência. |
| `weightKg` | `number` | Peso em quilogramas. |
| `heightCm` | `number` | Altura em centímetros. |
| `bmi` | `number` | Índice de Massa Corporal calculado. |
| `bmiCategory` | `string` | Categoria do IMC ("Normal", "Sobrepeso", "Obesidade I"). |
| `lastExamDate` | `string (ISO)` | Data do último exame ocupacional realizado. |
| `nextExamDate` | `string (ISO)` | Data prevista para o próximo exame ocupacional. |
| `status` | `string` | Estado do perfil ("ativo", "inativo", "afastado"). |
| `createdAt` | `timestamp / string` | Data de criação da ficha. |
| `updatedAt` | `timestamp / string` | Data da última atualização. |

---

### 2. `healthReadings`
* **Descrição:** Regista todas as medições de sinais vitais efetuadas na Smart Health Station.
* **Tamanho Esperado:** Elevado crescimento (Ex.: 20.000 a 500.000 documentos/ano).

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `employeeId` | `string` | Identificador do colaborador (Foreign Key). |
| `employeeName` | `string` | Nome do colaborador no momento do registo. |
| `systolicBP` | `number` | Pressão Arterial Sistólica (mmHg). |
| `diastolicBP` | `number` | Pressão Arterial Diastólica (mmHg). |
| `heartRate` | `number` | Frequência Cardíaca (bpm). |
| `spo2` | `number` | Saturação de Oxigénio no sangue (%). |
| `temperature` | `number` | Temperatura Corporal (°C). |
| `glucose` | `number` | Nível de Glicemia Capilar (mg/dL). |
| `weight` | `number` | Peso registado na estação (kg). |
| `height` | `number` | Altura registada (cm). |
| `bmi` | `number` | IMC calculado na medição. |
| `riskLevel` | `string` | Nível de risco ("normal", "atenção", "crítico"). |
| `deviceId` | `string` | Código identificador do terminal biométrico. |
| `notes` | `string` | Observações pontuais registradas pelo operador/técnico. |
| `timestamp` | `timestamp / string` | Carimbo de data/hora exato da leitura. |

---

### 3. `healthAlerts`
* **Descrição:** Regista os alertas clínicos disparados automaticamente ou criados por equipas médicas.
* **Tamanho Esperado:** Médio (Ex.: 500 a 5.000 documentos/ano).

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `employeeId` | `string` | Identificador do colaborador (Foreign Key). |
| `employeeName` | `string` | Nome do colaborador. |
| `alertType` | `string` | Tipo de alerta (ex.: "Hipertensão Crítica", "Hipoxia Leve"). |
| `riskLevel` | `string` | Classificação do risco ("atenção", "crítico"). |
| `metricValue` | `string` | Valor registado que motivou o alerta. |
| `thresholdValue` | `string` | Valor de referência fisiológica ultrapassado. |
| `status` | `string` | Estado do alerta ("ativo", "em_analise", "resolvido"). |
| `description` | `string` | Detalhes do alerta e orientações de triagem. |
| `createdAt` | `timestamp / string` | Data e hora da geração do alerta. |

---

### 4. `healthFollowUps`
* **Descrição:** Acompanhamentos médicos, consultas agendadas e planos de ação.
* **Tamanho Esperado:** Médio (Ex.: 1.000 a 10.000 documentos).

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `employeeId` | `string` | Identificador do colaborador (Foreign Key). |
| `employeeName` | `string` | Nome do colaborador. |
| `doctorName` | `string` | Nome do médico responsável pelo acompanhamento. |
| `specialty` | `string` | Especialidade clínica (ex.: "Cardiologia Ocupacional"). |
| `reason` | `string` | Motivo do agendamento ou consulta. |
| `scheduledDate` | `string (ISO)` | Data e hora da consulta agendada. |
| `status` | `string` | Estado ("agendado", "pendente", "concluido", "cancelado"). |
| `notes` | `string` | Anotações médicas, recomendações e prescrições. |
| `createdAt` | `timestamp / string` | Data de criação do registo. |

---

### 5. `healthASOs`
* **Descrição:** Registo dos Atestados de Saúde Ocupacional (ASO) emitidos.
* **Tamanho Esperado:** 1 a 3 documentos por colaborador/ano.

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `employeeId` | `string` | Identificador do colaborador (Foreign Key). |
| `employeeName` | `string` | Nome do colaborador. |
| `examType` | `string` | Tipo de exame ("admissional", "periodico", "mudanca_funcao", "retorno_trabalho", "demissional"). |
| `examDate` | `string (YYYY-MM-DD)` | Data de realização do exame. |
| `validUntil` | `string (YYYY-MM-DD)` | Data limite de validade do ASO. |
| `result` | `string` | Parecer final ("Apto", "Apto com Restrições", "Inapto"). |
| `doctorName` | `string` | Médico emissor do ASO. |
| `crmDoc` | `string` | Número de registo profissional / Ordem dos Médicos. |
| `restrictions` | `string` | Descrição das restrições de trabalho (se aplicável). |
| `certificateUrl` | `string` | Link seguro para o documento PDF em armazenamento. |
| `createdAt` | `timestamp / string` | Data de inserção do documento no sistema. |

---

### 6. `healthEPIs`
* **Descrição:** Histórico de fichas de entrega e substituição de EPIs por colaborador.
* **Tamanho Esperado:** 5 a 20 documentos por colaborador/ano.

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `employeeId` | `string` | Identificador do colaborador (Foreign Key). |
| `employeeName` | `string` | Nome do colaborador. |
| `epiName` | `string` | Nome do Equipamento de Proteção Individual. |
| `caNumber` | `string` | Número do Certificado de Aprovação (CA). |
| `quantity` | `number` | Quantidade entregue. |
| `deliveryDate` | `string (YYYY-MM-DD)` | Data de entrega efetiva. |
| `replacementDate` | `string (YYYY-MM-DD)` | Data prevista para troca ou devolução. |
| `status` | `string` | Estado do EPI ("entregue", "vencido", "substituido", "devolvido"). |
| `deliveryProofUrl` | `string` | Link para a ficha/comprovativo de receção assinado. |
| `notes` | `string` | Observações sobre conservação ou motivo da troca. |
| `createdAt` | `timestamp / string` | Data de criação do registo. |

---

## Relações entre Coleções (Foreign Keys & Diagrama)

* **`employees.id` (ERP Core)**
  * `1 : 1` com `healthProfiles.employeeId`
  * `1 : N` com `healthReadings.employeeId`
  * `1 : N` com `healthAlerts.employeeId`
  * `1 : N` com `healthFollowUps.employeeId`
  * `1 : N` com `healthASOs.employeeId`
  * `1 : N` com `healthEPIs.employeeId`

---

## Índices Requeridos no Firestore (`firestore.indexes.json`)

Para evitar timeouts e assegurar respostas rápidas nas consultas do painel de controlo:

1. **`healthReadings`:**
   * `employeeId` (ASC) + `timestamp` (DESC)
   * `riskLevel` (ASC) + `timestamp` (DESC)
2. **`healthAlerts`:**
   * `status` (ASC) + `createdAt` (DESC)
   * `riskLevel` (ASC) + `status` (ASC) + `createdAt` (DESC)
3. **`healthASOs`:**
   * `employeeId` (ASC) + `validUntil` (ASC)
   * `validUntil` (ASC) + `result` (ASC)
4. **`healthEPIs`:**
   * `employeeId` (ASC) + `replacementDate` (ASC)
   * `status` (ASC) + `replacementDate` (ASC)
