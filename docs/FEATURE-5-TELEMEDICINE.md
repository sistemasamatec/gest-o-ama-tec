# Feature 5: Telemedicina & Video Consultas Integradas

**Plataforma:** Ama Tec ERP v3.0.0  
**Módulo:** Saúde Ocupacional v1.1.0 / v2.0.0  
**Data:** 24 de Julho de 2026  

---

## 📌 Visão Geral
A funcionalidade de **Telemedicina & Video Consultas Integradas** disponibiliza um canal encriptado de comunicação por vídeo em tempo real entre os colaboradores e a equipa de Médicos Ocupacionais. A solução elimina deslocações desnecessárias para consultas de rotina ou reavaliações de acompanhamento, permitindo o compartilhamento de ecrã para análise de exames e a emissão de laudos com assinatura digital durante a própria chamada.

---

## 🎥 Arquitetura da Solução de Videochamada

```
+-------------------------------------------------------------------------------+
| FLUXO DA VIDEOCHAMADA DE TELEMEDICINA                                         |
+-------------------------------------------------------------------------------+
|  1. Colaborador / RH solicita Teleconsulta no Agendamento                    |
|  2. Médico Ocupacional confirma e gera Sala Encriptada                       |
|  3. Link Seguro (JWT Signed) enviado 15 min antes via Push / E-mail           |
|  4. Realização da Videochamada (Jitsi Meet WebRTC / Zoom Health SDK)          |
|  5. Gravação Encriptada opcional gravada no Cloud Storage (HIPAA Compliant)   |
|  6. Emissão do Parecer & Assinatura Digital do Laudo ASO                      |
+-------------------------------------------------------------------------------+
```

---

## 🛠️ Especificação de Funcionalidades Principais

1. **Video & Áudio WebRTC de Alta Definição:**
   - Integração via `Jitsi Meet WebRTC SDK` ou `Zoom Video SDK` para navegadores web e aplicações móveis sem necessidade de instalação de plugins externos.

2. **Compartilhamento de Ecrã (Screen Sharing):**
   - O Médico Ocupacional pode compartilhar laudos de ECG, exames de audiometria ou gráficos biométricos em tempo real durante a consulta.

3. **Assinatura Digital de Laudos durante a Chamada:**
   - Possibilidade de gerar, assinar com certificado digital (padrão PKI) e homologar o ASO enquanto a videochamada decorre.

4. **Gravação de Segurança & Arquivo Clínico:**
   - Caso haja consentimento assinado do doente, a chamada é encriptada e guardada no Google Cloud Storage com retenção legal estipulada em 20 anos.

---

## 🔒 Conformidade com Normas de Saúde (HIPAA / LGPD)

- **Encriptação End-to-End (E2EE):** Sinalização via TLS 1.3 e mídia encriptada com SRTP (Secure Real-Time Transport Protocol).
- **Controlo de Acesso Estrito:** As salas virtuais expiram automaticamente 30 minutos após o término agendado da consulta.

---

## 💻 Exemplo de Integração do Componente de Videochamada em React

```tsx
import React, { useEffect, useRef, useState } from 'react';
import { Video, Mic, MicOff, VideoOff, PhoneOff, FileText, Shield } from 'lucide-react';

interface TelemedicineRoomProps {
  roomName: string;
  userDisplayName: string;
  userRole: 'medico' | 'colaborador';
  onCallEnd: () => void;
}

export const TelemedicineRoom: React.FC<TelemedicineRoomProps> = ({
  roomName,
  userDisplayName,
  userRole,
  onCallEnd
}) => {
  const jitsiContainerRef = useRef<HTMLDivElement>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);

  useEffect(() => {
    // Carregar o script do Jitsi External API dinamicamente
    const domain = 'meet.jit.si';
    const options = {
      roomName: `amatec-health-${roomName}`,
      width: '100%',
      height: '100%',
      parentNode: jitsiContainerRef.current,
      userInfo: { displayName: `${userRole === 'medico' ? 'Dr(a).' : ''} ${userDisplayName}` },
      configOverwrite: {
        startWithAudioMuted: false,
        enableWelcomePage: false,
        prejoinPageEnabled: false
      },
      interfaceConfigOverwrite: {
        TOOLBAR_BUTTONS: ['microphone', 'camera', 'desktop', 'hangup', 'chat', 'raisehand']
      }
    };

    // @ts-ignore
    const api = new window.JitsiMeetExternalAPI(domain, options);

    api.addEventListener('videoConferenceLeft', () => {
      onCallEnd();
    });

    return () => api.dispose();
  }, [roomName, userDisplayName, userRole]);

  return (
    <div className="flex flex-col h-screen bg-slate-900 text-white">
      {/* Barra Superior */}
      <div className="flex justify-between items-center px-6 py-4 bg-slate-800 border-b border-slate-700">
        <div className="flex items-center space-x-3">
          <Shield className="w-6 h-6 text-emerald-400" />
          <div>
            <h2 className="font-bold text-lg">Consulta de Telemedicina Encriptada</h2>
            <p className="text-xs text-slate-400">Sala: {roomName} | Sessão Clínica Segura</p>
          </div>
        </div>
        {userRole === 'medico' && (
          <button className="flex items-center space-x-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 rounded-lg text-sm font-medium transition-all">
            <FileText className="w-4 h-4" />
            <span>Emitir ASO na Chamada</span>
          </button>
        )}
      </div>

      {/* Contentor do Vídeo WebRTC */}
      <div className="flex-1 w-full bg-black relative" ref={jitsiContainerRef} />
    </div>
  );
};
```
