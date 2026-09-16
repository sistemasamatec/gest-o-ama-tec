export interface DiagnosticParams {
  description: string;
  equipmentType?: string;
  brandModel?: string;
  observations?: string;
  status?: string;
  accessories?: string;
  orderId?: string;
}

export const generateTechnicianDiagnostics = async (
  input: string | DiagnosticParams
) => {
  try {
    const payload = typeof input === "string" 
      ? { type: "diagnostics", description: input } 
      : { type: "diagnostics", ...input };

    const response = await fetch("/api/ai/insights", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || "Erro na resposta do servidor.");
    }
    const data = await response.json();
    return data.text;
  } catch (err) {
    console.error("Erro no diagnóstico de IA:", err);
    throw new Error("Não foi possível gerar o diagnóstico.");
  }
};

export const generateFinancialAnalysis = async (transactions: any[], invoices: any[], stats: any) => {
  try {
    // Only send the most recent/relevant data to prevent "PayloadTooLargeError" over network
    const recentTransactions = transactions.slice(0, 150);
    const recentInvoices = invoices.slice(0, 150);

    const response = await fetch("/api/ai/insights", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "financial", transactions: recentTransactions, invoices: recentInvoices, stats }),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || "Erro na resposta do servidor.");
    }
    const data = await response.json();
    return data.text;
  } catch (err) {
    console.error("Erro na análise financeira:", err);
    throw new Error("Não foi possível gerar o relatório.");
  }
};

export const generateHRAnalysis = async (employeeName: string, role: string, evaluations: any[], absences: number) => {
  try {
    const response = await fetch("/api/ai/insights", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "hr", employeeName, role, evaluations, absences }),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || "Erro na resposta do servidor.");
    }
    const data = await response.json();
    return data.text;
  } catch (err) {
    console.error("Erro na análise de RH:", err);
    throw new Error("Não foi possível gerar a avaliação.");
  }
};

export const generateManagerInsights = async (dashboardData: any) => {
  try {
    const response = await fetch("/api/ai/insights", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "manager", dashboardData }),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || "Erro na resposta do servidor.");
    }
    const data = await response.json();
    return data.text;
  } catch (err) {
    console.error("Erro nos insights de gestor:", err);
    throw new Error("Não foi possível gerar insights.");
  }
};
