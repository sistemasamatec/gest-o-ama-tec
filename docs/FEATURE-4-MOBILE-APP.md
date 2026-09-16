# Feature 4: Aplicação Móvel Nativa (iOS & Android)

**Plataforma:** Ama Tec ERP v3.0.0  
**Módulo:** Saúde Ocupacional v1.1.0 / v2.0.0  
**Data:** 24 de Julho de 2026  

---

## 📌 Visão Geral
A **Aplicação Móvel Nativa de Saúde Ocupacional** expande o acesso ao portal para os dispositivos de bolso dos colaboradores e médicos. Desenvolvida em **React Native** com arquitetura multiplataforma (iOS e Android), a app garante autenticação biométrica rápida (FaceID/Fingerprint), receção imediata de Notificações Push para alertas críticos e suporte completo para consulta de dados em modo offline através de uma cache local encriptada em `SQLite`.

---

## 📱 Estrutura de Telas & Funcionalidades (App Navigation)

```
+-------------------------------------------------------------------------------+
| ESTRUTURA DE NAVEGAÇÃO DA APLICAÇÃO MÓVEL                                    |
+-------------------------------------------------------------------------------+
|  1. LoginScreen                                                               |
|     ├── Autenticação por E-mail + Biometria (FaceID / TouchID)                |
|  2. DashboardScreen (Ecrã Principal)                                          |
|     ├── Resumo do Último Sinais Vital & Estado de Aptidão de ASO              |
|     └── Botão de Emergência / Disparo Rápido de Alerta Biométrico             |
|  3. HealthProfileScreen                                                       |
|     ├── Ficha Médica Pessoal, Tipo Sanguíneo, Alergias & Contactos            |
|  4. ReadingsHistoryScreen                                                     |
|     ├── Gráficos Interativos de Pressão, SpO2 e Frequência Cardíaca           |
|  5. Alerts & NotificationsScreen                                              |
|     ├── Lista de Alertas Ativos & Centro de Mensagens com a Equipa Médica     |
|  6. AppointmentBookingScreen                                                  |
|     ├── Agendamento de Consultas Preventivas e Follow-ups                     |
+-------------------------------------------------------------------------------+
```

---

## ⚙️ Arquitetura do Sistema Móvel

### Tech Stack:
- **Framework:** React Native 0.74+ com TypeScript.
- **Navegação:** React Navigation v6 (Native Stack Navigator + Bottom Tabs).
- **Gerenciamento de Estado:** Zustand / React Query.
- **Autenticação Biométrica:** `react-native-biometrics`.
- **Armazenamento Offline:** `react-native-quick-sqlite` (Banco de dados local encriptado).
- **Notificações Push:** Firebase Cloud Messaging (FCM) via `@react-native-firebase/messaging`.

---

## 🔔 Notificações Push & Sincronização em Segundo Plano

1. **Notificações Críticas de Alta Prioridade:**
   - Disparadas instantaneamente quando a estação biométrica ou o smartwatch regista leitura de risco **Crítico** (ex.: PA Sistólica ≥ 160 mmHg ou SpO2 < 90%).
   - Som e vibração distintos para chamar a atenção imediata do utilizador ou do médico.

2. **Background Sync (Sincronização em Segundo Plano):**
   - Utiliza `react-native-background-actions` para recolher leituras do HealthKit/Fitbit sem necessidade da aplicação estar aberta no ecrã.

---

## 💻 Exemplo de Código de Autenticação Biométrica & Push (React Native)

```typescript
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import ReactNativeBiometrics, { BiometryTypes } from 'react-native-biometrics';
import messaging from '@react-native-firebase/messaging';

export const BiometricAuthScreen: React.FC = ({ navigation }: any) => {
  const [biometryType, setBiometryType] = useState<string | null>(null);
  const rnBiometrics = new ReactNativeBiometrics();

  useEffect(() => {
    // 1. Verificar suporte a Biometria no dispositivo
    rnBiometrics.isSensorAvailable().then((resultObject) => {
      const { available, biometryType } = resultObject;
      if (available && biometryType === BiometryTypes.FaceID) {
        setBiometryType('Face ID');
      } else if (available && biometryType === BiometryTypes.TouchID) {
        setBiometryType('Touch ID');
      } else if (available && biometryType === BiometryTypes.Biometrics) {
        setBiometryType('Biometria');
      }
    });

    // 2. Registar Token de Push Notification do Firebase
    messaging().requestPermission().then(authStatus => {
      if (authStatus === messaging.AuthorizationStatus.AUTHORIZED) {
        messaging().getToken().then(token => {
          console.log('FCM Push Token:', token);
        });
      }
    });
  }, []);

  const handleBiometricLogin = async () => {
    try {
      const { success } = await rnBiometrics.simplePrompt({
        promptMessage: 'Confirme a sua identidade para aceder ao Portal de Saúde'
      });

      if (success) {
        navigation.replace('DashboardMain');
      } else {
        Alert.alert('Autenticação Falhou', 'Não foi possível validar a biometria.');
      }
    } catch (error) {
      console.error('Erro na biometria:', error);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Ama Tec Saúde Ocupacional</Text>
      <Text style={styles.subtitle}>Acesso Seguro ao Seu Portal de Saúde</Text>

      {biometryType && (
        <TouchableOpacity style={styles.biometricButton} onPress={handleBiometricLogin}>
          <Text style={styles.buttonText}>Entrar com {biometryType}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a', padding: 20 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#ffffff', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#94a3b8', marginBottom: 40 },
  biometricButton: { backgroundColor: '#2563eb', paddingVertical: 14, paddingHorizontal: 28, borderRadius: 12 },
  buttonText: { color: '#ffffff', fontWeight: 'bold', fontSize: 16 }
});
```
