# Estratégia de Relações com Investidores (Investor Relations & VC/PE Strategy)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 14 — Investor Relations & Institutional Engagement  

---

## 📌 1. Visão Geral do Departamento de IR

O departamento de **Relações com Investidores (Investor Relations - IR)** é responsável pela comunicação transparente e sistemática entre a Direção Executiva da Ama Tec, os acionistas atuais, investidores de Venture Capital/Private Equity e os analistas do mercado de capitais (*Sell-side Analysts*).

---

## 🛠️ 2. Calendário de Relações com Investidores & Eventos de Comunicação

```
+-----------------------------------------------------------------------------------+
| RITMO DE COMUNICAÇÃO DE INVESTOR RELATIONS                                        |
+-----------------------------------------------------------------------------------+
|  1. Relatório Mensal do Investidor (Monthly Investor Update)                      |
|     ├── Métricas de ARR, Burn Rate, NRR, Run-Rate e marcos de contratação         |
|                                                                                   |
|  2. Earnings Call Trimestral (Quarterly Earnings Call & Financial Release)        |
|     ├── Conferência com investidores e apresentação de resultados auditados       |
|                                                                                   |
|  3. Dia do Investidor Anual (Annual Investor & Analyst Day)                       |
|     ├── Apresentação de produto, roadmap de IA e reuniões individuais com VCs     |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Código do Portal de Comunicação de Investidores (TypeScript / React Component)

```typescript
import React, { useState, useEffect } from 'react';
import { DollarSign, TrendingUp, Users, ShieldCheck, Download, Calendar } from 'lucide-react';

interface FinancialMetric {
  label: string;
  value: string;
  changeYoY: string;
}

export const InvestorRelationsPortalWidget: React.FC = () => {
  const [metrics, setMetrics] = useState<FinancialMetric[]>([
    { label: 'ARR (Annual Recurring Revenue)', value: '$25,000,000', changeYoY: '+120%' },
    { label: 'Net Revenue Retention (NRR)', value: '128%', changeYoY: '+6%' },
    { label: 'Margem Bruta (Gross Margin)', value: '76%', changeYoY: '+4%' },
    { label: 'Rule of 40 Score', value: '58%', changeYoY: '+12%' }
  ]);

  return (
    <div className="w-full max-w-4xl border border-slate-200 rounded-2xl bg-white shadow-xl p-6 font-sans">
      <div className="flex items-center justify-between border-b border-slate-200 pb-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp className="text-emerald-600" /> Portal de Relações com Investidores — Ama Tec
          </h2>
          <p className="text-xs text-slate-500">Informação Financeira Auditada para Mercado de Capitais</p>
        </div>
        <span className="bg-emerald-100 text-emerald-800 text-xs font-semibold px-3 py-1 rounded-full border border-emerald-300">
          Status: Series A Prepared
        </span>
      </div>

      {/* Grid de Métricas Financeiras */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {metrics.map((m, idx) => (
          <div key={idx} className="bg-slate-50 p-4 rounded-xl border border-slate-200">
            <span className="text-xs text-slate-500 block mb-1">{m.label}</span>
            <span className="text-xl font-extrabold text-slate-900 block">{m.value}</span>
            <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1 mt-1">
              <TrendingUp size={12} /> {m.changeYoY} vs ano anterior
            </span>
          </div>
        ))}
      </div>

      {/* Secção de Downloads do Data Room */}
      <div className="bg-slate-900 text-white p-5 rounded-xl flex items-center justify-between">
        <div>
          <h4 className="font-bold text-sm">Aceder ao Institutional Data Room</h4>
          <p className="text-xs text-slate-400">Modelos financeiro em Excel, Pitch Deck Series A e Auditoria IFRS.</p>
        </div>
        <button className="bg-emerald-500 hover:bg-emerald-600 text-slate-900 font-bold px-4 py-2 rounded-lg text-xs flex items-center gap-2 transition">
          <Download size={14} /> Solicitar Access Key
        </button>
      </div>
    </div>
  );
};
```

---

## 🔒 4. Conformidade de Relações com Investidores
1. **Regulação de Divulgação Fair Disclosure (Reg FD):** Garantia de que todas as informações relevantes sobre o desempenho da empresa são divulgadas simultaneamente a todo o mercado, evitando informações privilegiadas.
