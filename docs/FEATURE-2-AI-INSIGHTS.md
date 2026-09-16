# Feature 2: Análise Preditiva de Saúde com Inteligência Artificial (Claude / Gemini API)

**Plataforma:** Ama Tec ERP v3.0.0  
**Módulo:** Saúde Ocupacional v1.1.0  
**Data:** 24 de Julho de 2026  

---

## 📌 Visão Geral
A funcionalidade de **Análise Preditiva de Saúde com Inteligência Artificial** integra modelos avançados de IA (como a Claude API da Anthropic e a Gemini API da Google) para analisar em tempo real os históricos biométricos, dados de ASOs, sintomas reportados e registos de wearables. O objetivo é atuar como um assistente pré-clínico inteligente para o Médico Ocupacional, emitindo sugestões de ação,Score de Risco Preditivo e relatórios resumidos antes que ocorra um evento de crise.

---

## 🧠 Arquitetura do Motor de IA

```
+-------------------------------------------------------------------------------+
| PIPELINE DE ANÁLISE PREDI TIVA VIA CLAUDE / GEMINI API                        |
+-------------------------------------------------------------------------------+
|  1. Extração de Séries Temporais (30 dias de Pressão, SpO2, FC)               |
|  2. Formatação do Prompt Estruturado em JSON Padrão Clínico                   |
|  3. Chamada Segura Server-Side (Cloud Function + Secret API Key)              |
|  4. Parsing do Ingestion Engine & Validação de Confiança (Confidence Score)   |
|  5. Gravação de Sugestão Preditiva na Ficha do Colaborador                    |
+-------------------------------------------------------------------------------+
```

---

## 🎯 Tipos de Alertas & Deteções Preditivas

1. **Predição de Crise Hipertensiva:** Identificação de tendência ascendente sustentada da pressão arterial diastólica ao longo de 14 dias.
2. **Deteção de Apneia do Sono / Fadiga Ocupacional:** Quedas recorrentes de SpO2 noturno associadas a episódios de taquicardia em trabalhadores noturnos.
3. **Indicador de Síndrome de Burnout / Stress Elevado:** Elevação continuada do batimento cardíaco em repouso associada à queda na variabilidade da frequência cardíaca (HRV).
4. **Alerta de Incompatibilidade de Posto de Trabalho:** Deteção automática se as restrições constantes no ASO entram em conflito com as exigências físicas registadas nos relatórios de atividade.

---

## 🔒 Segurança, LGPD/RGPD & Isenção de Responsabilidade

> ⚠️ **REGRA DE COMPLIANCE MÉDICO:** A análise gerada pela Inteligência Artificial é classificada estritamente como **Suporte de Decisão Médica (Decision Support)** e **NÃO** constitui um diagnóstico clínico definitivo. O diagnóstico e a conduta terapêutica continuam a ser da exclusiva responsabilidade do Médico Ocupacional humano credenciado.

- **Privacidade dos Dados no Prompts:** Nenhum dado de identificação pessoal direta (nome, BI, telefone) é enviado para as APIs externas. Os dados são pseudonimizados com IDs aleatórios antes do processamento.
- **Quota de Segurança (Rate Limiting):** Máximo de 5 análises preditivas completas por colaborador por dia para evitar sobrecarga e custos excessivos.

---

## 💻 Exemplo de Implementação do Prompt & Cloud Function (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import axios from "axios";

export const generateHealthInsights = onCall(async (request) => {
  if (!request.auth || !['medico', 'admin'].includes(request.auth.token.role)) {
    throw new HttpsError('permission-denied', 'Acesso restrito a médicos ocupacionais.');
  }

  const { targetUserId } = request.data;
  const db = getFirestore();

  // 1. Obter leituras históricas dos últimos 30 dias
  const readingsSnapshot = await db.collection('healthReadings')
    .where('userId', '==', targetUserId)
    .orderBy('timestamp', 'desc')
    .limit(30)
    .get();

  const readings = readingsSnapshot.docs.map(doc => doc.data());

  if (readings.length === 0) {
    return { status: 'INSUFFICIENT_DATA', message: 'Sem leituras suficientes para análise preditiva.' };
  }

  // 2. Construir o Prompt de Análise Clínica
  const systemPrompt = `Você é um assistente de inteligência artificial especializado em medicina do trabalho e cardiologia ocupacional.
Análise a série temporal de sinais vitais fornecida e retorne um objeto JSON estrito com o formato:
{
  "riskScore": number (0 a 100),
  "primaryTrend": string,
  "suspectedRisk": string,
  "recommendedAction": string,
  "confidenceScore": number (0.0 a 1.0)
}`;

  const userContent = `Dados Biométricos Anónimos do Doente (Últimas 30 leituras):
${JSON.stringify(readings.map(r => ({ bp: `${r.systolicBP}/${r.diastolicBP}`, hr: r.heartRate, spo2: r.spo2, date: r.timestamp })))}`;

  try {
    const response = await axios.post('https://api.anthropic.com/v1/messages', {
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 1000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userContent }]
    }, {
      headers: {
        'x-api-key': process.env.CLAUDE_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      }
    });

    const aiOutput = JSON.parse(response.data.content[0].text);

    // 3. Guardar insight preditivo na ficha médica
    await db.collection('healthProfiles').doc(targetUserId).collection('aiInsights').add({
      ...aiOutput,
      analyzedAt: new Date().toISOString(),
      generatedByRole: request.auth.token.role
    });

    return { status: 'SUCCESS', insight: aiOutput };
  } catch (error) {
    console.error('Erro na chamada da API de IA:', error);
    throw new HttpsError('internal', 'Falha ao processar análise preditiva.');
  }
});
```
