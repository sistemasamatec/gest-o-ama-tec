# Saúde Ocupacional v1.0 — Arquitetura Técnica

## Visão Geral do Módulo

O módulo de **Saúde Ocupacional v1.0** integra a plataforma **Ama Tec ERP v3.0.0**, oferecendo uma solução end-to-end para monitorização médica, conformidade legal de Higiene e Segurança no Trabalho (HST) e gestão biométrica automatizada nas empresas em Angola. A arquitetura foi desenhada para conectar a estação biométrica local (**Smart Health Station**) com o ecossistema na nuvem através do Firebase Firestore, permitindo processamento em tempo real, deteção precoce de riscos de saúde e gestão centralizada de registos de colaboradores.

A solução garante rastreabilidade total desde o registo inicial do colaborador até à emissão de Atestados de Saúde Ocupacional (ASO), acompanhamento de Equipamentos de Proteção Individual (EPI), gestão de alertas clínicos e auditoria contínua de acessos. Construído com foco em resiliência, baixa latência e elevada segurança dos dados clínicos, o módulo atende plenamente aos requisitos legais e regulatórios locais (como as diretivas do MAPTSS e do Ministério da Saúde de Angola).

---

## Componentes Principais

### 1. Medical Profiles (Fichas Médicas)
* **Função:** Registo clínico unificado do colaborador.
* **Mecanismo:** Centraliza antecedentes patológicos, tipo sanguíneo, alergias, condições crónicas, medicação contínua, contactos de emergência, histórico de exames e dados antropométricos (peso, altura, IMC).
* **Integração:** Conectado à coleção `healthProfiles` e sincronizado com os perfis gerais de colaboradores do ERP (`employees`).

### 2. ASO Exams (Exames Ocupacionais & Atestados)
* **Função:** Ciclo de vida de Exames de Aptidão Física e Mental.
* **Tipos de Exame:** Admissional, Periódico, Mudança de Função, Retorno ao Trabalho e Demissional.
* **Mecanismo:** Armazena resultados de aptidão (*Apto*, *Apto com Restrições*, *Inapto*), médicos examinadores com identificação do CRM/Ordem dos Médicos de Angola, validade do certificado e anexos digitais no Firebase Storage.

### 3. EPI Management (Gestão de Equipamentos de Proteção Individual)
* **Função:** Controlo de fichas de entrega e substituição de EPIs.
* **Mecanismo:** Regista números de Certificado de Aprovação (CA), quantidades, datas de entrega, prazos previsíveis de substituição, estado de conservação e comprovativos de receção assinados digitalmente ou anexados.

### 4. Smart Health Station (Medições Biométricas)
* **Função:** Captura e transmissão automática de parâmetros vitais.
* **Mecanismo:** Interface que se liga a leitores de pressão arterial (sistólica/diastólica), oxímetros (SpO2), termómetros e balanças. Valida os limites fisiológicos em tempo real e regista a leitura na coleção `healthReadings`.

### 5. Health Alerts (Alertas Críticos & Triagem)
* **Função:** Disparo e resolução de alertas de anomalia fisiológica.
* **Mecanismo:** Algoritmo automático que analisa cada nova leitura biométrica. Se a pressão arterial ultrapassar 140/90 mmHg, a SpO2 cair abaixo de 95% ou a glicemia exceder os limiares de segurança, um registo é criado em `healthAlerts` com nível de risco (*atenção* ou *crítico*), notificando a equipa médica e de RH.

### 6. Medical Reports (Laudos e Consultas)
* **Função:** Agendamento e registo de consultas de acompanhamento médico.
* **Mecanismo:** Mapeia consultas com médicos do trabalho, especialidades clínicas, motivos da convocação, pareceres técnicos e histórico de acompanhamentos em `healthFollowUps`.

---

## Fluxo de Dados (Diagrama em Texto ASCII)

```
+-----------------------------------------------------------------------------------+
|                                 CAMADA DE CLIENTE                                 |
|                                                                                   |
|  +--------------------+   +-----------------------+   +------------------------+  |
|  |   Smart Health     |   |   Portal do Médico /  |   |   Portal Colaborador / |  |
|  |     Station        |   |     RH / Admin        |   |      App Mobile        |  |
|  +---------+----------+   +-----------+-----------+   +-----------+------------+  |
|            |                          |                           |               |
+------------|--------------------------|---------------------------|---------------+
             | (HTTPS / WSS)            | (HTTPS / SDK Client)      | (HTTPS / SDK)
             v                          v                           v
+-----------------------------------------------------------------------------------+
|                             CAMADA DE BACKEND & SERVIÇOS                          |
|                                                                                   |
|  +-----------------------------------------------------------------------------+  |
|  |                            Firebase Authentication                          |  |
|  |                (Gestão de Sessão, JWT Tokens & Verificação RBAC)            |  |
|  +-------------------------------------+---------------------------------------+  |
|                                        |                                          |
|                                        v                                          |
|  +-----------------------------------------------------------------------------+  |
|  |                         Firestore Security Rules                            |  |
|  |                  (Autorização baseada em Roles & Coleções)                  |  |
|  +-------------------------------------+---------------------------------------+  |
|                                        |                                          |
|        +-------------------------------+-------------------------------+          |
|        |                               |                               |          |
|        v                               v                               v          |
|  +-----------+                  +--------------+                +-------------+   |
|  | Trigger & |                  | Engine de    |                | Registo de  |   |
|  | Validation|                  | Alertas (Auto|                | Auditoria   |   |
|  |   Service |                  | Escalamento) |                | (Audit Log) |   |
|  +-----+-----+                  +------+-------+                +------+------+   |
|        |                               |                               |          |
+--------|-------------------------------|-------------------------------|----------+
         |                               |                               |
         v                               v                               v
+-----------------------------------------------------------------------------------+
|                             CAMADA DE PERSISTÊNCIA                                |
|                                                                                   |
|  +-----------------------------------------------------------------------------+  |
|  |                       Firebase Firestore Database                           |  |
|  |                                                                             |  |
|  |  [healthProfiles]   [healthReadings]   [healthAlerts]   [healthFollowUps]   |  |
|  |  [healthASOs]       [healthEPIs]       [audit_logs]     [users]             |  |
|  +-------------------------------------+---------------------------------------+  |
|                                        |                                          |
|                                        v                                          |
|  +-----------------------------------------------------------------------------+  |
|  |                            Firebase Storage                                 |  |
|  |            (Certificados ASO, Guia de EPIs, Comprovativos PDF)              |  |
|  +-----------------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------------+
```

---

## Tecnologia Stack

* **Frontend:** React 18, TypeScript, Tailwind CSS, Lucide React Icons.
* **Backend:** Firebase Cloud Firestore, Firebase Cloud Functions (Node.js/TypeScript).
* **Armazenamento de Ficheiros:** Firebase Storage com suporte a URLs assinadas e tokens de acesso restrito.
* **Autenticação:** Firebase Authentication (Email/Password, Google OAuth).
* **Integrações de Módulo:**
  * **Agenda:** Sincronização de exames e follow-ups com o calendário corporativo do ERP.
  * **Notificações:** Alertas visuais na plataforma e envio de e-mails/webhooks de urgência.
  * **Recursos Humanos:** Associação direta com o módulo de colaboradores (`employees`) e payroll.

---

## Segurança

1. **Role-Based Access Control (RBAC):**
   * Controlo rígido de acesso através de regras de segurança no Firestore (`firestore.rules`).
   * Perfis autorizados: `admin`, `rh`, `medico`, `tecnico`, `colaborador`.
2. **Firestore Security Rules:**
   * Garantia de que utilizadores não autenticados não conseguem ler nem escrever registos clínicos confidenciais.
   * Regra por coleção exigindo verificação de função médica ou de RH para modificação de laudos.
3. **Audit Logging (Trilhas de Auditoria):**
   * Todos os acessos a dados sensíveis de saúde, criação de ASOs e alterações em alertas geram um registo imutável na coleção `audit_logs` contendo `userId`, `action`, `targetId` e `timestamp`.

---

## Performance

* **Índices Compostos no Firestore:** Índices otimizados para consultas frequentes, tais como `employeeId + timestamp` e `riskLevel + status`.
* **Caching de Dados:** Utilização de persistência offline nativa do SDK do Firestore e React Query para minimização de re-fetches desnecessários.
* **Lazy Loading & Code Splitting:** Carregamento sob procura das vistas de gráficos biométricos e renderizadores de PDFs de ASO/EPI para otimização da carga inicial.

---

## Deployment

* **Ambiente Staging:** Testado e aprovado com dados de teste estruturados no projeto Firebase staging.
* **Ambiente de Produção:**
  1. Compilação dos ativos estáticos via Vite/React.
  2. Implementação das regras de segurança via Firebase CLI (`firebase deploy --only firestores:rules`).
  3. Verificação contínua do estado dos serviços e logs via consola do Firebase e Ama Tec ERP Admin Panel.
