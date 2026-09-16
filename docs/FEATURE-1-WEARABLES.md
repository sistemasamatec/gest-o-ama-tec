# Feature 1: Integração com Wearables & Smartwatches (Apple, Fitbit, Garmin)

**Plataforma:** Ama Tec ERP v3.0.0  
**Módulo:** Saúde Ocupacional v1.1.0  
**Data:** 24 de Julho de 2026  

---

## 📌 Visão Geral
A funcionalidade de **Integração com Wearables** permite a recolha e sincronização contínua de parâmetros fisiológicos e sinais vitais diretamente de relógios inteligentes (Smartwatches) e rastreadores de atividade dos colaboradores. Esta integração elimina a dependência exclusiva de medições pontuais e permite a deteção precoce de anomalias cardíacas, episódios de stress extremo ou descompensação respiratória.

---

## 🛠️ Arquitetura Técnica & Fluxo de Dados

```
+-------------------------------------------------------------------------------+
| FLUXO DE INTEGRACÃO DE WEARABLES                                              |
+-------------------------------------------------------------------------------+
|  [ Apple Watch / HealthKit ] ──┐                                             |
|  [ Fitbit Sense / OAuth 2.0 ] ──┼──> [ Cloud Function: syncWearableData ]   |
|  [ Garmin Forerunner / API ]  ──┘                   │                         |
|                                                     ▼                         |
|                                    [ Coleção 'healthReadings' ]               |
|                                                     │                         |
|                                                     ▼                         |
|                                    [ Trigger de Alerta Biométrico ]           |
+-------------------------------------------------------------------------------+
```

---

## 📲 APIs Suportadas & Parâmetros Recolhidos

### 1. Apple HealthKit (iOS / WatchOS)
- **Framework:** `@react-native-health/healthkit` / `Apple HealthKit Native API`.
- **Métricas:** Frequência Cardíaca (BPM), Saturação de Oxigénio (SpO2 %), Variabilidade da Frequência Cardíaca (HRV ms), Temperatura de Pulso (°C) e Passos Diários.
- **Frequência de Sincronização:** Em segundo plano a cada 15 minutos via `HKObserverQuery`.

### 2. Fitbit API (Web API v1.2)
- **Autenticação:** OAuth 2.0 PKCE.
- **Endpoints:** `https://api.fitbit.com/1/user/-/heart/date/today/1d/1min.json`
- **Métricas:** Pulsação em tempo real, SpO2 noturno, Pontuação de Stress e Estágios de Sono.

### 3. Garmin Health API
- **Autenticação:** OAuth 1.0a / OAuth 2.0 Server-to-Server Webhook.
- **Métricas:** Nível de Energia (Body Battery), Stress, Frequência Respiratória e SpO2.

---

## 🔒 Segurança, Privacidade & Modos Operacionais

### Privacidade e Consentimento (Opt-In):
1. **Ativação Voluntária:** A sincronização de wearables requer a autorização expressa do colaborador na aplicação móvel.
2. **Encriptação End-to-End:** Todos os dados biométricos em trânsito são protegidos por TLS 1.3 e armazenados em repouso com AES-256.
3. **Anonimização para RH:** A equipa de RH visualiza apenas indicadores agregados por departamento; o acesso aos dados individuais contínuos é restrito ao próprio colaborador e ao Médico Ocupacional.

### Funcionamento Offline:
- Caso o dispositivo móvel perca ligação à internet, as medições biométricas são armazenadas em cache local (`SQLite` / `AsyncStorage`) e sincronizadas automaticamente assim que a conexão for restabelecida.

---

## 💻 Exemplo de Código de Integração (Cloud Function Node.js / TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import axios from "axios";

interface WearableSyncPayload {
  provider: 'apple_health' | 'fitbit' | 'garmin';
  accessToken: string;
  readings: {
    heartRate?: number;
    spo2?: number;
    steps?: number;
    timestamp: string;
  }[];
}

export const syncWearableData = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Utilizador não autenticado.');
  }

  const userId = request.auth.uid;
  const data = request.data as WearableSyncPayload;
  const db = getFirestore();

  if (!data.readings || data.readings.length === 0) {
    return { status: 'NO_DATA' };
  }

  const batch = db.batch();

  for (const reading of data.readings) {
    const docRef = db.collection('healthReadings').doc();
    
    // Determinar nível de risco automático
    let riskLevel: 'Normal' | 'Atenção' | 'Crítico' = 'Normal';
    if ((reading.heartRate && reading.heartRate > 120) || (reading.spo2 && reading.spo2 < 92)) {
      riskLevel = 'Crítico';
    } else if ((reading.heartRate && reading.heartRate > 100) || (reading.spo2 && reading.spo2 < 95)) {
      riskLevel = 'Atenção';
    }

    batch.set(docRef, {
      userId,
      provider: data.provider,
      heartRate: reading.heartRate || null,
      spo2: reading.spo2 || null,
      steps: reading.steps || 0,
      riskLevel,
      source: 'wearable',
      timestamp: reading.timestamp || FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp()
    });

    // Se for crítico, gerar alerta imediato na coleção healthAlerts
    if (riskLevel === 'Crítico') {
      const alertRef = db.collection('healthAlerts').doc();
      batch.set(alertRef, {
        userId,
        type: 'WEARABLE_CRITICAL_SPIKE',
        heartRate: reading.heartRate,
        spo2: reading.spo2,
        status: 'Pendente',
        message: `Disparo biométrico crítico detetado via ${data.provider}: FC ${reading.heartRate} BPM / SpO2 ${reading.spo2}%`,
        createdAt: FieldValue.serverTimestamp()
      });
    }
  }

  await batch.commit();
  return { status: 'SUCCESS', syncedCount: data.readings.length };
});
```
