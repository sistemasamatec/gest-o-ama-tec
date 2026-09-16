# Feature 3: Relatórios Executivos Avançados — Dashboards Analytics

**Plataforma:** Ama Tec ERP v3.0.0  
**Módulo:** Saúde Ocupacional v1.1.0  
**Data:** 24 de Julho de 2026  

---

## 📌 Visão Geral
A funcionalidade de **Relatórios Executivos Avançados & Analytics** fornece painéis visuais interativos e adaptados para três perfis distintos de liderança: **Recursos Humanos & SST**, **Médicos Ocupacionais** e **Direção Executiva (CEO/CFO)**. Os dashboards utilizam bibliotecas de visualização modernas (`recharts` em React) alimentadas por funções de agregação em tempo real do Firestore.

---

## 📊 Estrutura dos 3 Dashboards Executivos

```
+-------------------------------------------------------------------------------+
| ESTRUTURA DOS DASHBOARDS ANALYTICS                                            |
+-------------------------------------------------------------------------------+
|  1. DASHBOARD RH & SST                                                        |
|     ├── Taxa de Compliance de ASOs (% em dia)                                 |
|     ├── Taxa de Conformidade e Entrega de EPIs por Setor                       |
|     ├── Índice de Absenteísmo e Incidência de Baixas Médicas                  |
|     └── Alertas de Riscos de Postos de Trabalho                               |
+-------------------------------------------------------------------------------+
|  2. DASHBOARD MÉDICO CLINICO                                                  |
|     ├── Visão Geral de Doentes de Alto Risco Cardíaco/Metabólico               |
|     ├── Distribuição de ASOs por Categoria (Apto, Restrições, Inapto)          |
|     ├── Tempo Médio de Resposta a Alertas Biométricos Críticos                 |
|     └── Tendências de Prevalência de Patologias Ocupacionais                   |
+-------------------------------------------------------------------------------+
|  3. DASHBOARD EXECUTIVO (CEO / ADMIN)                                         |
|     ├── Score de Saúde Organizacional (Organizational Health Index)           |
|     ├── Investimento vs. Poupança na Prevenção de Sinistros (ROI)             |
|     ├── Mapa de Calor (Heatmap) de Risco por Departamento                     |
|     └── Projeção Preditiva de Custos com Saúde Laboral                        |
+-------------------------------------------------------------------------------+
```

---

## 🛠️ Especificação de Componentes & Visualizações (`recharts`)

### Visualizações Gráficas Principais:
1. **Gráfico de Linha (Line Chart):** Evolução temporal da Taxa de Conformidade de ASOs e Média de Pressão Arterial do departamento.
2. **Gráfico de Barras Agrupadas (Bar Chart):** Comparativo de entregas de EPIs válidos versus expirados por posto de trabalho.
3. **Gráfico de Rosca (Pie / Donut Chart):** Distribuição percentual dos resultados de ASOs (Apto, Restrições, Inapto).
4. **Mapa de Risco (Heatmap Grid):** Matriz visual de gravidade por departamento (Manutenção, Administração, Operações).

---

## 💻 Exemplo de Código do Componente Dashboard RH em React (`Recharts`)

```tsx
import React, { useState, useEffect } from 'react';
import { 
  ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, 
  Tooltip, Legend, CartesianGrid, PieChart, Pie, Cell 
} from 'recharts';
import { Shield, Activity, FileCheck, AlertTriangle } from 'lucide-react';

const COLORS = ['#059669', '#d97706', '#dc2626'];

export const HRAnalyticsDashboard: React.FC = () => {
  const [dataMonthlyCompliance, setDataMonthlyCompliance] = useState([
    { month: 'Jan', complianceASO: 92, complianceEPI: 88 },
    { month: 'Fev', complianceASO: 94, complianceEPI: 90 },
    { month: 'Mar', complianceASO: 91, complianceEPI: 93 },
    { month: 'Abr', complianceASO: 96, complianceEPI: 95 },
    { month: 'Mai', complianceASO: 98, complianceEPI: 97 },
  ]);

  const [asoDistribution, setAsoDistribution] = useState([
    { name: 'Apto', value: 340 },
    { name: 'Apto c/ Restrição', value: 25 },
    { name: 'Inapto', value: 5 },
  ]);

  return (
    <div className="p-6 space-y-6 bg-slate-50 min-h-screen">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard Executivo de SST & Saúde</h1>
          <p className="text-sm text-slate-500">Métricas consolidadas de conformidade e riscos ocupacionais</p>
        </div>
        <button 
          onClick={() => window.print()}
          className="px-4 py-2 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 shadow-sm transition-all"
        >
          Exportar Relatório PDF
        </button>
      </div>

      {/* Cartões de KPI */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="p-3 bg-emerald-100 rounded-lg text-emerald-600"><FileCheck className="w-6 h-6"/></div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Compliance de ASOs</p>
            <h3 className="text-2xl font-bold text-slate-900">96.8%</h3>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="p-3 bg-blue-100 rounded-lg text-blue-600"><Shield className="w-6 h-6"/></div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Conformidade EPIs</p>
            <h3 className="text-2xl font-bold text-slate-900">95.2%</h3>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="p-3 bg-amber-100 rounded-lg text-amber-600"><Activity className="w-6 h-6"/></div>
          <div>
            <p className="text-xs text-slate-500 font-medium">ASOs a Caducar (30d)</p>
            <h3 className="text-2xl font-bold text-slate-900">14</h3>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="p-3 bg-rose-100 rounded-lg text-rose-600"><AlertTriangle className="w-6 h-6"/></div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Alertas Críticos Pendentes</p>
            <h3 className="text-2xl font-bold text-slate-900">2</h3>
          </div>
        </div>
      </div>

      {/* Gráficos Principais */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="text-lg font-bold text-slate-800 mb-4">Evolução Mensal de Taxa de Conformidade (%)</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dataMonthlyCompliance}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" />
                <YAxis domain={[80, 100]} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="complianceASO" name="Compliance ASO" stroke="#059669" strokeWidth={3} />
                <Line type="monotone" dataKey="complianceEPI" name="Compliance EPI" stroke="#2563eb" strokeWidth={3} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="text-lg font-bold text-slate-800 mb-4">Distribuição de Pareceres Médicos de Aptidão</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={asoDistribution} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                  {asoDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
```
