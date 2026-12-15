import React, { useMemo } from "react";
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileCheck2,
  Globe,
  GraduationCap,
  Layers,
  Send,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import * as XLSX from "../../../lib/xlsxCompat";
import { Card } from "../../../ui/Card";
import { DenseTable } from "../../../ui/DenseTable";
import type {
  Candidate,
  InterviewRecord,
  InternshipRecord,
  JobApplication,
  JobPosting,
  RecruitmentCampaign,
  TechnicalAssessment,
} from "../../../types";
import { computeRecruitmentAnalytics } from "../../../lib/recruitmentUtils";

interface RecruitmentOverviewAndAnalyticsProps {
  mode: "overview" | "analytics";
  jobs: JobPosting[];
  candidates: Candidate[];
  applications: JobApplication[];
  interviews: InterviewRecord[];
  assessments: TechnicalAssessment[];
  internships: InternshipRecord[];
  campaigns: RecruitmentCampaign[];
  canExport: boolean;
  onNavigateSubTab: (tab: string) => void;
  onCreateJob: () => void;
  onCreateCandidate: () => void;
}

const STAGE_COLORS = [
  "#64748b",
  "#3b82f6",
  "#0ea5e9",
  "#f59e0b",
  "#d97706",
  "#10b981",
  "#059669",
  "#ef4444",
  "#6366f1",
];

export const RecruitmentOverviewAndAnalytics: React.FC<
  RecruitmentOverviewAndAnalyticsProps
> = ({
  mode,
  jobs,
  candidates,
  applications,
  interviews,
  assessments,
  internships,
  campaigns,
  canExport,
  onNavigateSubTab,
  onCreateJob,
  onCreateCandidate,
}) => {
  const analytics = useMemo(
    () =>
      computeRecruitmentAnalytics({
        jobs,
        candidates,
        applications,
        interviews,
        assessments,
        internships,
      }),
    [jobs, candidates, applications, interviews, assessments, internships],
  );

  const handleExportReport = () => {
    const wb = XLSX.utils.book_new();
    const summaryRows = [
      { Indicador: "Vagas Abertas", Valor: analytics.openJobsCount },
      { Indicador: "Publicadas no Ama Tec Carreiras", Valor: analytics.publishedOnCareersCount },
      { Indicador: "Candidaturas Recebidas", Valor: analytics.totalApplicationsCount },
      { Indicador: "Candidaturas Pendentes", Valor: analytics.pendingScreeningCount },
      { Indicador: "Entrevistas Agendadas", Valor: analytics.scheduledInterviewsCount },
      { Indicador: "Candidatos em Avaliação", Valor: analytics.inEvaluationCount },
      { Indicador: "Propostas Emitidas", Valor: analytics.offersIssuedCount },
      { Indicador: "Contratações Concluídas", Valor: analytics.hiredCount },
      { Indicador: "Estágios Ativos", Valor: analytics.activeInternshipsCount },
      { Indicador: "Banco de Talentos", Valor: analytics.talentPoolCount },
      { Indicador: "Taxa de Conversão (%)", Valor: analytics.conversionRatePct },
      {
        Indicador: "Tempo Médio de Contratação (dias)",
        Valor: analytics.avgTimeToHireDays ?? "N/D",
      },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), "Resumo_RH");
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        analytics.bySource.map((s) => ({
          Origem: s.label,
          Candidaturas: s.count,
          Contratacoes: s.hires,
          Conversao_Pct: s.count > 0 ? Math.round((s.hires / s.count) * 1000) / 10 : 0,
        })),
      ),
      "Por_Origem",
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        analytics.byDepartment.map((d) => ({
          Departamento: d.department,
          Vagas_Abertas: d.openJobs,
          Candidaturas: d.applications,
          Contratacoes: d.hires,
        })),
      ),
      "Por_Departamento",
    );
    XLSX.writeFile(wb, `Indicadores_Recrutamento_AmaTec_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const kpis = [
    {
      label: "Vagas abertas",
      value: analytics.openJobsCount,
      sub: `${analytics.publishedOnCareersCount} no Ama Tec Carreiras`,
      icon: Briefcase,
      tab: "jobs",
    },
    {
      label: "Candidaturas recebidas",
      value: analytics.totalApplicationsCount,
      sub: `${analytics.totalCandidatesCount} perfis únicos`,
      icon: Users,
      tab: "pipeline",
    },
    {
      label: "Entrevistas agendadas",
      value: analytics.scheduledInterviewsCount,
      sub: `${interviews.filter((i) => i.status === "realizada").length} realizadas`,
      icon: Calendar,
      tab: "interviews",
    },
    {
      label: "Em avaliação",
      value: analytics.inEvaluationCount,
      sub: `${assessments.filter((a) => a.passed).length} aptos em testes`,
      icon: ClipboardCheck,
      tab: "tests",
    },
    {
      label: "Propostas emitidas",
      value: analytics.offersIssuedCount,
      sub: `Conversão ${analytics.conversionRatePct}%`,
      icon: Send,
      tab: "pipeline",
    },
    {
      label: "Contratações concluídas",
      value: analytics.hiredCount,
      sub:
        analytics.avgTimeToHireDays !== null
          ? `Média ${analytics.avgTimeToHireDays} dias`
          : "Sem fechos registados",
      icon: CheckCircle2,
      tab: "pipeline",
    },
    {
      label: "Estágios ativos",
      value: analytics.activeInternshipsCount,
      sub: `${internships.filter((i) => i.status === "convertido").length} convertidos`,
      icon: GraduationCap,
      tab: "internships",
    },
    {
      label: "Candidaturas pendentes",
      value: analytics.pendingScreeningCount,
      sub: `${analytics.talentPoolCount} no banco de talentos`,
      icon: Layers,
      tab: "pipeline",
    },
  ];

  const totalCampaignClicks = campaigns.reduce((s, c) => s + (Number(c.clicksCount) || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-base font-bold text-slate-900 dark:text-white">
            {mode === "overview"
              ? "Visão Geral de Recrutamento e Talento"
              : "Indicadores e Relatórios de Seleção"}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Dados operacionais reais de vagas, funil de candidaturas, entrevistas, testes técnicos e canais de captação.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {mode === "overview" ? (
            <>
              <button
                onClick={onCreateJob}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors whitespace-nowrap"
              >
                Nova Vaga
              </button>
              <button
                onClick={onCreateCandidate}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                Registar Candidato
              </button>
            </>
          ) : (
            canExport && (
              <button
                onClick={handleExportReport}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap"
              >
                <Download size={14} /> Exportar Excel
              </button>
            )
          )}
        </div>
      </div>

      {/* 8 KPIs Principais (Secção 3.A) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => onNavigateSubTab(kpi.tab)}
              className="text-left bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-4 hover:border-indigo-300 dark:hover:border-indigo-600 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <span className="truncate">{kpi.label}</span>
                <Icon size={15} className="text-slate-400 shrink-0" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {kpi.value}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                {kpi.sub}
              </div>
            </button>
          );
        })}
      </div>

      {/* Funil por Etapa & Canais */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h5 className="text-sm font-bold text-slate-900 dark:text-white">
                Funil de Candidaturas (9 Etapas)
              </h5>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Distribuição atual no pipeline de recrutamento
              </p>
            </div>
            <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">
              {analytics.totalApplicationsCount} total
            </span>
          </div>
          {analytics.totalApplicationsCount === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-center text-slate-400 text-xs">
              <FileCheck2 size={28} className="mb-2 opacity-60" />
              Sem candidaturas registadas ainda. Crie uma vaga ou registe o primeiro candidato.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.byStage} margin={{ top: 8, right: 12, left: -12, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: "#64748b" }}
                    interval={0}
                    angle={-20}
                    textAnchor="end"
                    height={52}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Candidaturas" radius={[6, 6, 0, 0]}>
                    {analytics.byStage.map((_, idx) => (
                      <Cell key={idx} fill={STAGE_COLORS[idx % STAGE_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h5 className="text-sm font-bold text-slate-900 dark:text-white">
                Eficácia por Canal
              </h5>
              <Globe size={16} className="text-slate-400" />
            </div>
            <div className="space-y-2.5">
              {analytics.bySource.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  Sem dados de origem disponíveis.
                </p>
              ) : (
                analytics.bySource.slice(0, 6).map((src) => {
                  const pct =
                    analytics.totalApplicationsCount > 0
                      ? Math.round((src.count / analytics.totalApplicationsCount) * 100)
                      : 0;
                  return (
                    <div key={src.source} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                          {src.label}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                          {src.count} ({pct}%) · {src.hires} contr.
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full"
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Cliques rastreados (UTM)</span>
            <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
              {totalCampaignClicks}
            </span>
          </div>
        </Card>
      </div>

      {/* Tabela por Departamento e Eficiência */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <TrendingUp size={16} className="text-indigo-500" />
            <h5 className="text-sm font-bold text-slate-900 dark:text-white">
              Desempenho por Departamento
            </h5>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Conversão global: {analytics.conversionRatePct}%
          </span>
        </div>
        <DenseTable
          data={analytics.byDepartment}
          columns={[
            {
              header: "Departamento",
              accessor: (row) => (
                <span className="font-semibold text-slate-900 dark:text-white">
                  {row.department}
                </span>
              ),
            },
            {
              header: "Vagas Abertas",
              className: "text-right",
              accessor: (row) => <span className="tabular-nums">{row.openJobs}</span>,
            },
            {
              header: "Candidaturas",
              className: "text-right",
              accessor: (row) => <span className="tabular-nums">{row.applications}</span>,
            },
            {
              header: "Contratações",
              className: "text-right",
              accessor: (row) => <span className="tabular-nums font-semibold text-emerald-600">{row.hires}</span>,
            },
            {
              header: "Conversão",
              className: "text-right",
              accessor: (row) => (
                <span className="tabular-nums text-slate-500">
                  {row.applications > 0
                    ? `${Math.round((row.hires / row.applications) * 1000) / 10}%`
                    : "0%"}
                </span>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
};
