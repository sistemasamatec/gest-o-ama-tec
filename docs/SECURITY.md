# Saúde Ocupacional v1.0 — Security & Compliance

## Visão Geral

O módulo de **Saúde Ocupacional v1.0** lida com **Dados Sensíveis de Saúde** (Informação Médica Protegida). Por conseguinte, a arquitetura de segurança segue rigorosamente o princípio do menor privilégio (*Least Privilege*), encriptação de ponta a ponta, auditoria imutável e conformidade com as normas internacionais (RGPD/LGPD) e regulamentações do setor de Saúde e Trabalho em Angola.

---

## Controlo de Acesso Baseado em Funções (RBAC)

A plataforma valida as permissões do utilizador através de *Custom Claims* injetados nos tokens JWT do Firebase Auth e reforçados nas regras do Firestore:

| Papel (Role) | Dados Clínicos (Pressão, Glicemia, Diagnóstico) | ASO / Aptidão | Ficha de EPI | Agendamentos & Follow-ups | Logs de Auditoria |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **`medico`** | **Leitura / Escrita Total** | **Leitura / Escrita Total** | Leitura | **Leitura / Escrita Total** | Leitura |
| **`rh`** | *Acesso Restrito* (Apenas Status/Alertas) | **Leitura / Gestão** | **Leitura / Gestão** | **Leitura / Escrita** | Sem Acesso |
| **`admin`** | **Leitura Total** | **Leitura / Gestão** | **Leitura / Gestão** | **Leitura / Gestão** | **Acesso Total** |
| **`tecnico`** | Escrita (Apenas Estação) / Leitura Básica | Leitura | **Escrita (Entregas)** | Leitura | Sem Acesso |
| **`colaborador`** | Leitura (Apenas Seus Dados) | Leitura (Apenas Seus ASOs) | Leitura (Seus EPIs) | Leitura (Suas Consultas) | Sem Acesso |

---

## Regras de Segurança do Firestore (`firestore.rules`) Explicadas

Abaixo apresenta-se o bloco principal das regras de segurança configuradas em produção no ficheiro `/firestore.rules`:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Função Auxiliar 1: Verifica se o utilizador está autenticado no Firebase Auth
    function isSignedIn() {
      return request.auth != null;
    }

    // Função Auxiliar 2: Procura o papel (role) do utilizador no seu documento /users/{uid}
    function getUserRole() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role;
    }

    // Função Auxiliar 3: Valida se a role do utilizador pertence a uma lista de papéis permitidos
    function hasRole(allowedRoles) {
      return isSignedIn() && (getUserRole() in allowedRoles);
    }

    // Coleção 1: Fichas Médicas de Saúde
    match /healthProfiles/{id} {
      // Permite leitura a Administradores, RH e Médicos
      allow read: if hasRole(['admin', 'rh', 'medico']) ||
        // Ou ao próprio colaborador dono da ficha
        (isSignedIn() && resource.data.employeeId == request.auth.uid);
      // Apenas Médicos e Admins podem criar ou alterar dados clínicos sensíveis
      allow write: if hasRole(['admin', 'medico']);
    }

    // Coleção 2: Leituras Biométricas da Smart Health Station
    match /healthReadings/{id} {
      allow read: if hasRole(['admin', 'rh', 'medico', 'tecnico']) ||
        (isSignedIn() && resource.data.employeeId == request.auth.uid);
      // Permite registo de medições a Técnicos de Estação, Médicos e Admins
      allow create: if hasRole(['admin', 'medico', 'tecnico']);
      allow update, delete: if hasRole(['admin', 'medico']);
    }

    // Coleção 3: Alertas Médicos
    match /healthAlerts/{id} {
      allow read: if hasRole(['admin', 'rh', 'medico']) ||
        (isSignedIn() && resource.data.employeeId == request.auth.uid);
      allow write: if hasRole(['admin', 'rh', 'medico']);
    }

    // Coleção 4: Acompanhamentos e Consultas (Follow-Ups)
    match /healthFollowUps/{id} {
      allow read, write: if hasRole(['admin', 'rh', 'medico']);
    }

    // Coleção 5: Atestados de Saúde Ocupacional (ASOs)
    match /healthASOs/{id} {
      allow read: if hasRole(['admin', 'rh', 'medico']) ||
        (isSignedIn() && resource.data.employeeId == request.auth.uid);
      allow write: if hasRole(['admin', 'rh', 'medico']);
    }

    // Coleção 6: Equipamentos de Proteção Individual (EPIs)
    match /healthEPIs/{id} {
      allow read: if hasRole(['admin', 'rh', 'medico', 'tecnico']) ||
        (isSignedIn() && resource.data.employeeId == request.auth.uid);
      allow write: if hasRole(['admin', 'rh', 'tecnico']);
    }
  }
}
```

---

## Encriptação de Dados

1. **Dados em Trânsito (Data in Transit):**
   * Todas as comunicações entre a aplicação web React, a Smart Health Station e os servidores do Firebase são forçadas através de **HTTPS/TLS 1.3** com suporte a HSTS.
2. **Dados em Repouso (Data at Rest):**
   * Os dados gravados no Firebase Cloud Firestore e os documentos (PDFs de ASO e comprovativos de EPI) armazenados no Firebase Storage são encriptados por padrão usando **AES-256** gerido pela infraestrutura Google Cloud.

---

## Trilhas de Auditoria (Audit Logging)

Todas as ações críticas no módulo geram registos imutáveis na coleção `audit_logs`. O sistema regista:
* **Identificador do Operador (`userId` / `userEmail`)**
* **Operação Efetuada (`CREATE_ASO`, `READ_CLINICAL_PROFILE`, `RESOLVE_ALERT`, `ISSUE_EPI`)**
* **Coleção e Documento Alvo (`targetCollection`, `targetDocId`)**
* **Endereço IP e User-Agent do Dispositivo**
* **Carimbo de Data/Hora de Alta Precisão (ISO UTC)**

---

## Conformidade Legal & Proteção de Dados (LGPD / RGPD)

1. **Minimização de Dados:** Coletam-se apenas as métricas de saúde estritamente necessárias para a avaliação da aptidão física no trabalho.
2. **Direito de Acesso e Transparência:** O colaborador tem o direito de visualizar todas as suas medições biométricas e ASOs diretamente no seu portal.
3. **Prazo de Retenção de Registos Médicos:** Os registos de saúde ocupacional são conservados em arquivo digital seguro pelo prazo mínimo legal obrigatoriamente estipulado pelas autoridades de saúde e trabalho (geralmente 20 anos).
4. **Anonimização em Relatórios:** Relatórios analíticos exportados para a gestão executiva contêm apenas indicadores estatísticos agregados sem identificação direta de nomes de colaboradores.

---

## Boas Práticas Recomendadas para Operadores

* ⚠️ **Nunca partilhar credenciais de médico ou RH.**
* ⚠️ **Efetuar logout automático** das estações biométricas compartilhadas após 5 minutos de inatividade.
* 📝 **Validar sempre o número de registo médico (CRM/Ordem)** ao associar atestados ASO.
