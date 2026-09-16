# Personal Health Copilot (Assistente de Saúde Pessoal do Colaborador)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 13 — Copilot Ecosystem  
**Módulo:** `personal-health-copilot`  

---

## 📌 1. Visão Geral
O **Personal Health Copilot** é o assistente virtual inteligente disponível na aplicação móvel do **Ama Tec ERP v3.0.0** para todos os colaboradores das empresas clientes. O copiloto atua como um companheiro proativo de saúde e bem-estar, realizando triagem inteligente de sintomas, acompanhando métricas biométricas de *wearables*, fornecendo lembretes de medicação e oferecendo orientação ergonómica personalizada.

---

## 🛠️ 2. Capacidades Principais do Personal Health Copilot

```
+-----------------------------------------------------------------------------------+
| FUNCIONALIDADES DO PERSONAL HEALTH COPILOT                                        |
+-----------------------------------------------------------------------------------+
|  1. Triagem Inteligente de Sintomas (Symptom Checker)                             |
|     ├── Análise conversacional de queixas (cefaleias, dores nas costas, fadiga)  |
|     └── Encaminhamento automático para Urgência, Consulta Ocupacional ou Repouso  |
|                                                                                   |
|  2. Gestão Proativa de Hábitos e Sono                                             |
|     ├── Integração com Apple Health e Google Health Connect                       |
|     └── Alertas de hidratação, postura e higiene do sono                          |
|                                                                                   |
|  3. Agendamento Autónomo e Acompanhamento de Exames                               |
|     ├── Notificação de caducidade de ASO e agendamento direto na app              |
|     └── Explicação simplificada de resultados de análises laboratoriais            |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Código do Motor de Triagem de Sintomas do Colaborador (TypeScript / React Component)

```typescript
import React, { useState } from 'react';
import { Bot, Send, AlertTriangle, CheckCircle, ShieldCheck } from 'lucide-react';

interface ChatMessage {
  sender: 'user' | 'copilot';
  text: string;
  urgencyLevel?: 'NORMAL' | 'WARNING' | 'CRITICAL';
}

export const PersonalHealthCopilotWidget: React.FC<{ userId: string }> = ({ userId }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      sender: 'copilot',
      text: 'Olá! Sou o seu Assistente de Saúde AmaTec. Como posso ajudar o seu bem-estar hoje?'
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSendMessage = async () => {
    if (!inputText.trim() || loading) return;

    const userMsg = inputText;
    setInputText('');
    setMessages(prev => [...prev, { sender: 'user', text: userMsg }]);
    setLoading(true);

    try {
      // Chamada à API do AmaTec Health-LLM Router
      const response = await fetch('/api/ai/health-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, prompt: userMsg })
      });

      const data = await response.json();
      setMessages(prev => [
        ...prev,
        {
          sender: 'copilot',
          text: data.reply,
          urgencyLevel: data.urgencyLevel
        }
      ]);
    } catch (error) {
      setMessages(prev => [
        ...prev,
        { sender: 'copilot', text: 'Desculpe, ocorreu um erro de ligação. Tente novamente.' }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[500px] w-full max-w-lg border border-slate-200 rounded-2xl bg-white shadow-xl overflow-hidden">
      {/* Header */}
      <div className="bg-emerald-600 text-white p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-500/30 rounded-xl">
            <Bot size={22} className="text-white" />
          </div>
          <div>
            <h3 className="font-semibold text-sm">Personal Health Copilot</h3>
            <p className="text-xs text-emerald-100 flex items-center gap-1">
              <ShieldCheck size={12} /> AmaTec AI Engine v3 Active
            </p>
          </div>
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50">
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] rounded-2xl p-3 text-sm ${
              msg.sender === 'user' 
                ? 'bg-emerald-600 text-white rounded-br-none' 
                : 'bg-white text-slate-800 border border-slate-200 rounded-bl-none shadow-sm'
            }`}>
              {msg.urgencyLevel === 'CRITICAL' && (
                <div className="flex items-center gap-1 text-red-600 font-bold mb-1 text-xs">
                  <AlertTriangle size={14} /> Recomendação Prioritária
                </div>
              )}
              {msg.text}
            </div>
          </div>
        ))}
        {loading && <div className="text-xs text-slate-400 italic">O Copilot está a analisar...</div>}
      </div>

      {/* Input */}
      <div className="p-3 border-t border-slate-200 bg-white flex items-center gap-2">
        <input
          type="text"
          className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          placeholder="Descreva como se sente ou faça uma pergunta..."
          value={inputText}
          onChange={e => setInputText(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSendMessage()}
        />
        <button
          onClick={handleSendMessage}
          className="bg-emerald-600 hover:bg-emerald-700 text-white p-2 rounded-xl transition"
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
};
```

---

## 🔒 4. Privacidade e Isenção de Responsabilidade Médica (Medical Disclaimer)
1. **Triagem, Não Diagnóstico:** O Personal Health Copilot deixa explicitado que fornece orientação de saúde baseada em diretrizes clínicas, não substituindo a consulta com um Médico Ocupacional.
2. **Confidencialidade com o Empregador:** Nenhuma conversa do colaborador com o Personal Health Copilot é partilhada com o RH da empresa. Apenas estatísticas consolidadas e anonimizadas são utilizadas em relatórios populacionais.
