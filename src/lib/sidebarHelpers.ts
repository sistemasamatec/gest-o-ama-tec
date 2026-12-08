import type { Branch } from "../types";

export interface SidebarSubItem {
  id: string;
  label: string;
  subTab: string;
}

export const MODULE_SUBMENUS: Record<string, SidebarSubItem[]> = {
  finance: [
    { id: "finance-exec", label: "Resumo Financeiro", subTab: "executivo" },
    { id: "finance-profitability", label: "Rentabilidade OS", subTab: "rentabilidade" },
    { id: "finance-treasury", label: "Tesouraria & Previsão", subTab: "tesouraria" },
    { id: "finance-goals", label: "Metas & Reservas", subTab: "executivo:metas" },
    { id: "finance-accounts", label: "Contas & Bancos", subTab: "executivo:contas" },
    { id: "finance-reports-v2", label: "Relatórios Executivos", subTab: "executivo:relatorios" },
    { id: "finance-tx", label: "Transações", subTab: "transactions" },
    { id: "finance-inv", label: "Faturas", subTab: "invoices" },
    { id: "finance-payroll", label: "Folha Salarial", subTab: "payroll" },
  ],
  hr: [
    { id: "hr-dash", label: "Painel Executivo RH", subTab: "dashboard" },
    { id: "hr-overview", label: "Colaboradores", subTab: "employees" },
    { id: "hr-structure", label: "Departamentos & Cargos", subTab: "structure" },
    { id: "hr-attendance", label: "Assiduidade & Escalas", subTab: "attendance_shifts" },
    { id: "hr-payroll", label: "Processamento Salarial", subTab: "payroll" },
    { id: "hr-prod", label: "Produtividade & Comissões", subTab: "produtividade" },
    { id: "hr-leaves", label: "Ausências & Férias", subTab: "leave" },
    { id: "hr-contracts", label: "Contratos", subTab: "contracts" },
    { id: "hr-perf", label: "Avaliações", subTab: "performance" },
    { id: "hr-dev", label: "Formação & Disciplina", subTab: "development" },
    { id: "hr-recruit", label: "Recrutamento", subTab: "recruitment" },
    { id: "hr-compliance", label: "Conformidade & MAPTSS", subTab: "compliance" },
    { id: "hr-docs", label: "Documentos Oficiais", subTab: "documents" },
  ],
  settings: [
    { id: "settings-geral", label: "Empresa & Geral", subTab: "geral" },
    { id: "settings-theme", label: "Tema do Sistema", subTab: "theme" },
    { id: "settings-notif", label: "Notificações", subTab: "notifications" },
    { id: "settings-saft", label: "SAF-T AGT", subTab: "saft" },
    { id: "settings-audit", label: "Auditoria", subTab: "audit" },
    { id: "settings-backup", label: "Backup & BD", subTab: "backup" },
    { id: "settings-web", label: "Integração Web", subTab: "web" },
  ],
};

export function normalizeSidebarSearch(text: string): string {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function doesTabMatchSearch(
  tab: { id: string; label: string; section: string },
  sectionSubtitle: string,
  query: string,
): boolean {
  const q = normalizeSidebarSearch(query);
  if (!q) return true;
  if (normalizeSidebarSearch(tab.label).includes(q)) return true;
  if (normalizeSidebarSearch(tab.section).includes(q)) return true;
  if (normalizeSidebarSearch(sectionSubtitle).includes(q)) return true;

  const subItems = MODULE_SUBMENUS[tab.id] || [];
  return subItems.some((sub) => normalizeSidebarSearch(sub.label).includes(q));
}

export interface BranchCostCenterSummary {
  id: string;
  name: string;
  code: string;
  isMain: boolean;
  recordCount: number;
}

export function buildBranchSummaries(
  branches: Branch[],
  orders: Array<{ branchId?: string }> = [],
  transactions: Array<{ branchId?: string }> = [],
): BranchCostCenterSummary[] {
  const activeBranches = (branches || []).filter((b) => b.status !== "inactive");
  return activeBranches.map((branch) => {
    const orderCount = (orders || []).filter((o) => o.branchId === branch.id).length;
    const txCount = (transactions || []).filter((t) => t.branchId === branch.id).length;
    return {
      id: branch.id,
      name: branch.name,
      code: branch.code || "FIL",
      isMain: Boolean(branch.isMain),
      recordCount: orderCount + txCount,
    };
  });
}
