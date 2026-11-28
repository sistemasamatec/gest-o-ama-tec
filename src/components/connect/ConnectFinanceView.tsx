import React, { useState, useEffect, useMemo } from "react";
import {
  TrendingUp,
  DollarSign,
  PieChart,
  Calendar,
  Building2,
  Tag,
  Filter,
  Search,
  Printer,
  ShieldAlert,
  Layers,
  ShoppingBag,
  Target,
  Percent,
  Award,
  AlertCircle,
  ChevronRight,
  Sparkles,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Briefcase,
  Users,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { db } from "../../firebase";
import { Timestamp } from "firebase/firestore";
import {
  ConnectPartner,
  ConnectCommission,
  ConnectListing,
  ConnectListingCost,
  ConnectPlanTier,
  getPartnerMonthlyFee,
  CONNECT_PLAN_CONFIGS,
  AppUser,
} from "../../types";

interface ConnectFinanceViewProps {
  currentUserData?: AppUser | null;
}

type PeriodFilterType = "mes_atual" | "mes_anterior" | "ultimos_3_meses" | "ano_atual" | "custom";

export function ConnectFinanceView({ currentUserData }: ConnectFinanceViewProps) {
  const role = currentUserData?.role || "operador";
  const isAuthorized = ["admin", "gerente"].includes(role);

  const [partners, setPartners] = useState<ConnectPartner[]>([]);
  const [commissions, setCommissions] = useState<ConnectCommission[]>([]);
  const [listings, setListings] = useState<ConnectListing[]>([]);
  const [listingCosts, setListingCosts] = useState<Record<string, ConnectListingCost>>({});
  const [loading, setLoading] = useState(true);

  // Filters
  const [periodFilter, setPeriodFilter] = useState<PeriodFilterType>("mes_atual");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [searchPartner, setSearchPartner] = useState("");
  const [planFilter, setPlanFilter] = useState<"todos" | ConnectPlanTier>("todos");
  const [viewTab, setViewTab] = useState<"overview" | "breakdown" | "commissions">("overview");

  // Load Firestore collections
  useEffect(() => {
    if (!isAuthorized) {
      setLoading(false);
      return;
    }

    const unsubPartners = onSnapshot(
      query(collection(db, "connect_partners"), orderBy("createdAt", "desc")),
      (snap) => {
        const list = snap.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as ConnectPartner[];
        setPartners(list);
      },
      (err) => console.error("Erro ao carregar parceiros:", err)
    );

    const unsubCommissions = onSnapshot(
      query(collection(db, "connect_commissions"), orderBy("createdAt", "desc")),
      (snap) => {
        const list = snap.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as ConnectCommission[];
        setCommissions(list);
      },
      (err) => console.error("Erro ao carregar comissões:", err)
    );

    const unsubListings = onSnapshot(
      query(collection(db, "connect_listings"), orderBy("createdAt", "desc")),
      (snap) => {
        const list = snap.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as ConnectListing[];
        setListings(list);
        setLoading(false);
      },
      (err) => {
        console.error("Erro ao carregar listings:", err);
        setLoading(false);
      }
    );

    const unsubCosts = onSnapshot(
      collection(db, "connect_listings_costs"),
      (snap) => {
        const map: Record<string, ConnectListingCost> = {};
        snap.docs.forEach((docSnap) => {
          map[docSnap.id] = {
            id: docSnap.id,
            listingId: docSnap.data().listingId || docSnap.id,
            ...docSnap.data(),
          } as ConnectListingCost;
        });
        setListingCosts(map);
      },
      (err) => console.warn("Aviso ao carregar custos:", err)
    );

    return () => {
      unsubPartners();
      unsubCommissions();
      unsubListings();
      unsubCosts();
    };
  }, [isAuthorized]);

  // Determine date bounds for current period filter
  const { dateRange, periodLabel, periodMonthsMultiplier } = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth(); // 0-indexed

    let start: Date;
    let end: Date = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    let label = "Mês Atual";
    let multiplier = 1;

    switch (periodFilter) {
      case "mes_atual": {
        start = new Date(currentYear, currentMonth, 1, 0, 0, 0);
        end = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59, 999);
        const monthNames = [
          "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
          "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
        ];
        label = `${monthNames[currentMonth]} ${currentYear}`;
        multiplier = 1;
        break;
      }
      case "mes_anterior": {
        const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
        const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;
        start = new Date(prevYear, prevMonth, 1, 0, 0, 0);
        end = new Date(prevYear, prevMonth + 1, 0, 23, 59, 59, 999);
        const monthNames = [
          "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
          "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
        ];
        label = `${monthNames[prevMonth]} ${prevYear}`;
        multiplier = 1;
        break;
      }
      case "ultimos_3_meses": {
        start = new Date(currentYear, currentMonth - 2, 1, 0, 0, 0);
        end = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59, 999);
        label = "Últimos 3 Meses";
        multiplier = 3;
        break;
      }
      case "ano_atual": {
        start = new Date(currentYear, 0, 1, 0, 0, 0);
        end = new Date(currentYear, 11, 31, 23, 59, 59, 999);
        label = `Ano ${currentYear}`;
        multiplier = currentMonth + 1;
        break;
      }
      case "custom": {
        if (customStartDate) {
          start = new Date(`${customStartDate}T00:00:00`);
        } else {
          start = new Date(currentYear, currentMonth, 1, 0, 0, 0);
        }
        if (customEndDate) {
          end = new Date(`${customEndDate}T23:59:59`);
        } else {
          end = new Date();
        }
        label = `De ${start.toLocaleDateString("pt-AO")} a ${end.toLocaleDateString("pt-AO")}`;
        const diffDays = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
        multiplier = Math.max(1, diffDays / 30);
        break;
      }
      default:
        start = new Date(currentYear, currentMonth, 1, 0, 0, 0);
        end = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59, 999);
        label = "Mês Atual";
        multiplier = 1;
    }

    return {
      dateRange: { start, end },
      periodLabel: label,
      periodMonthsMultiplier: multiplier,
    };
  }, [periodFilter, customStartDate, customEndDate]);

  // Filter commissions by period
  const periodCommissions = useMemo(() => {
    return commissions.filter((c) => {
      if (!c.createdAt) return true;
      const cDate = (c.createdAt as any).toDate
        ? (c.createdAt as any).toDate()
        : new Date(c.createdAt as any);
      return cDate >= dateRange.start && cDate <= dateRange.end;
    });
  }, [commissions, dateRange]);

  // Calculate MRR and Partner Membership metrics
  const mrrMetrics = useMemo(() => {
    const activePartners = partners.filter((p) => p.status === "active");
    const proPartners = activePartners.filter((p) => p.planTier === "pro");
    const basicPartners = activePartners.filter((p) => p.planTier !== "pro");

    const baseMonthlyMRR = activePartners.reduce(
      (sum, p) => sum + getPartnerMonthlyFee(p),
      0
    );

    const proMRR = proPartners.reduce(
      (sum, p) => sum + getPartnerMonthlyFee(p),
      0
    );

    const basicMRR = basicPartners.reduce(
      (sum, p) => sum + getPartnerMonthlyFee(p),
      0
    );

    const periodMRRTotal = Math.round(baseMonthlyMRR * periodMonthsMultiplier);

    return {
      activePartnersCount: activePartners.length,
      proCount: proPartners.length,
      basicCount: basicPartners.length,
      baseMonthlyMRR,
      proMRR,
      basicMRR,
      periodMRRTotal,
      annualProjectedMRR: baseMonthlyMRR * 12,
    };
  }, [partners, periodMonthsMultiplier]);

  // Calculate Commissions Breakdown by Type (Lead vs Listing)
  const commissionMetrics = useMemo(() => {
    // 1. Leads
    const leadComms = periodCommissions.filter(
      (c) => (c.type || "lead") === "lead" && c.status !== "cancelado"
    );
    const leadPaidComms = leadComms.filter((c) => c.status === "pago");
    const leadPendingComms = leadComms.filter((c) => c.status === "pendente");

    const leadTotalDealValue = leadComms.reduce((acc, c) => acc + (Number(c.dealValue) || 0), 0);
    const leadPaidAmount = leadPaidComms.reduce((acc, c) => acc + (Number(c.amountDue) || 0), 0);
    const leadPendingAmount = leadPendingComms.reduce((acc, c) => acc + (Number(c.amountDue) || 0), 0);
    const leadTotalAmount = leadPaidAmount + leadPendingAmount;

    // 2. Listings / Marketplace
    const listingComms = periodCommissions.filter(
      (c) => c.type === "listing" && c.status !== "cancelado"
    );
    const listingPaidComms = listingComms.filter((c) => c.status === "pago");
    const listingPendingComms = listingComms.filter((c) => c.status === "pendente");

    const listingTotalSalesValue = listingComms.reduce((acc, c) => acc + (Number(c.dealValue) || 0), 0);
    const listingPaidAmount = listingPaidComms.reduce((acc, c) => acc + (Number(c.amountDue) || 0), 0);
    const listingPendingAmount = listingPendingComms.reduce((acc, c) => acc + (Number(c.amountDue) || 0), 0);
    const listingTotalAmount = listingPaidAmount + listingPendingAmount;

    // 3. Combined
    const totalPaidAmount = leadPaidAmount + listingPaidAmount;
    const totalPendingAmount = leadPendingAmount + listingPendingAmount;
    const totalCommissionsAmount = totalPaidAmount + totalPendingAmount;

    return {
      lead: {
        totalDealValue: leadTotalDealValue,
        paidAmount: leadPaidAmount,
        paidCount: leadPaidComms.length,
        pendingAmount: leadPendingAmount,
        pendingCount: leadPendingComms.length,
        totalAmount: leadTotalAmount,
        totalCount: leadComms.length,
      },
      listing: {
        totalSalesValue: listingTotalSalesValue,
        paidAmount: listingPaidAmount,
        paidCount: listingPaidComms.length,
        pendingAmount: listingPendingAmount,
        pendingCount: listingPendingComms.length,
        totalAmount: listingTotalAmount,
        totalCount: listingComms.length,
      },
      combined: {
        totalPaidAmount,
        totalPendingAmount,
        totalCommissionsAmount,
        totalCommissionsCount: leadComms.length + listingComms.length,
      },
    };
  }, [periodCommissions]);

  // Consolidated Total Revenue
  const consolidatedRevenue = useMemo(() => {
    const realizedRevenue = mrrMetrics.periodMRRTotal + commissionMetrics.combined.totalPaidAmount;
    const potentialRevenue = mrrMetrics.periodMRRTotal + commissionMetrics.combined.totalCommissionsAmount;
    const pendingCollection = commissionMetrics.combined.totalPendingAmount;

    // Percentages of Realized Revenue
    const mrrShare = realizedRevenue > 0 ? (mrrMetrics.periodMRRTotal / realizedRevenue) * 100 : 0;
    const leadShare = realizedRevenue > 0 ? (commissionMetrics.lead.paidAmount / realizedRevenue) * 100 : 0;
    const listingShare = realizedRevenue > 0 ? (commissionMetrics.listing.paidAmount / realizedRevenue) * 100 : 0;

    return {
      realizedRevenue,
      potentialRevenue,
      pendingCollection,
      mrrShare: Math.round(mrrShare),
      leadShare: Math.round(leadShare),
      listingShare: Math.round(listingShare),
    };
  }, [mrrMetrics, commissionMetrics]);

  // AmaTec Direto Profit & Cost Metrics (artigos com partnerId == null / "" e status == "vendido")
  const amatecDirectMetrics = useMemo(() => {
    const directListings = listings.filter((l) => !l.partnerId || l.partnerId.trim() === "");

    const directSoldListings = directListings.filter((l) => {
      if (l.status !== "vendido") return false;
      const dateToCheck = (l.updatedAt as any)?.toDate
        ? (l.updatedAt as any).toDate()
        : (l.createdAt as any)?.toDate
        ? (l.createdAt as any).toDate()
        : new Date(l.updatedAt || l.createdAt || Date.now());
      return dateToCheck >= dateRange.start && dateToCheck <= dateRange.end;
    });

    const totalInvested = directSoldListings.reduce((sum, l) => {
      const cost = Number(listingCosts[l.id]?.costPrice) || 0;
      return sum + cost;
    }, 0);

    const totalBilled = directSoldListings.reduce((sum, l) => sum + (Number(l.price) || 0), 0);

    const totalProfit = directSoldListings.reduce((sum, l) => {
      const cost = Number(listingCosts[l.id]?.costPrice) || 0;
      const profit = listingCosts[l.id]?.profitAmount ?? (cost > 0 ? Number(l.price) - cost : Number(l.price));
      return sum + profit;
    }, 0);

    const avgRealizedMargin = totalBilled > 0 ? (totalProfit / totalBilled) * 100 : 0;

    // Active direct stock
    const directActiveListings = directListings.filter((l) => l.status === "ativo");
    const activeInvested = directActiveListings.reduce((sum, l) => {
      const cost = Number(listingCosts[l.id]?.costPrice) || 0;
      return sum + cost;
    }, 0);
    const activePotentialRevenue = directActiveListings.reduce((sum, l) => sum + (Number(l.price) || 0), 0);
    const activePotentialProfit = activePotentialRevenue - activeInvested;

    return {
      soldCount: directSoldListings.length,
      soldListings: directSoldListings,
      totalInvested,
      totalBilled,
      totalProfit,
      avgRealizedMargin: Math.round(avgRealizedMargin * 10) / 10,
      activeCount: directActiveListings.length,
      activeInvested,
      activePotentialRevenue,
      activePotentialProfit,
    };
  }, [listings, listingCosts, dateRange]);

  // Partner-by-Partner Financial Breakdown
  const partnerBreakdown = useMemo(() => {
    return partners.map((partner) => {
      const pMonthlyFee = getPartnerMonthlyFee(partner);
      const pPeriodMRR = partner.status === "active" ? Math.round(pMonthlyFee * periodMonthsMultiplier) : 0;

      // Partner commissions in period
      const partnerComms = periodCommissions.filter(
        (c) => c.partnerId === partner.id && c.status !== "cancelado"
      );

      const leadComms = partnerComms.filter((c) => (c.type || "lead") === "lead");
      const leadPaid = leadComms.filter((c) => c.status === "pago").reduce((sum, c) => sum + (c.amountDue || 0), 0);
      const leadPending = leadComms.filter((c) => c.status === "pendente").reduce((sum, c) => sum + (c.amountDue || 0), 0);

      const listingComms = partnerComms.filter((c) => c.type === "listing");
      const listingPaid = listingComms.filter((c) => c.status === "pago").reduce((sum, c) => sum + (c.amountDue || 0), 0);
      const listingPending = listingComms.filter((c) => c.status === "pendente").reduce((sum, c) => sum + (c.amountDue || 0), 0);

      const totalPaidCommissions = leadPaid + listingPaid;
      const totalPendingCommissions = leadPending + listingPending;
      const totalCommissions = totalPaidCommissions + totalPendingCommissions;

      const totalRealizedRevenue = pPeriodMRR + totalPaidCommissions;
      const totalPotentialRevenue = pPeriodMRR + totalCommissions;

      // Analysis / Plan Efficiency Evaluation
      let planEvaluation = "🌱 Estável";
      let planBadgeColor = "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300";

      if (partner.planTier === "pro") {
        if (totalPaidCommissions > pPeriodMRR * 1.5) {
          planEvaluation = "⭐ Parceiro de Alto Volume (Super Rentável)";
          planBadgeColor = "bg-emerald-500/10 text-emerald-600 border-emerald-500/30";
        } else {
          planEvaluation = "💎 Plano PRO Ativo (Mensalidade Consistente)";
          planBadgeColor = "bg-indigo-500/10 text-indigo-600 border-indigo-500/30";
        }
      } else {
        if (totalCommissions > 50000) {
          planEvaluation = "💡 Candidato a Upgrade PRO (Poupava em taxas de comissão)";
          planBadgeColor = "bg-amber-500/10 text-amber-600 border-amber-500/30";
        } else {
          planEvaluation = "🤝 Plano Básico (Atividade Moderada)";
          planBadgeColor = "bg-blue-500/10 text-blue-600 border-blue-500/30";
        }
      }

      return {
        partner,
        monthlyFee: pMonthlyFee,
        periodMRR: pPeriodMRR,
        leadPaid,
        leadPending,
        listingPaid,
        listingPending,
        totalPaidCommissions,
        totalPendingCommissions,
        totalCommissions,
        totalRealizedRevenue,
        totalPotentialRevenue,
        planEvaluation,
        planBadgeColor,
        commissionsCount: partnerComms.length,
      };
    });
  }, [partners, periodCommissions, periodMonthsMultiplier]);

  // Filtered partner breakdown for table
  const filteredPartnerBreakdown = useMemo(() => {
    return partnerBreakdown.filter((item) => {
      const matchesSearch =
        !searchPartner ||
        item.partner.companyName?.toLowerCase().includes(searchPartner.toLowerCase()) ||
        item.partner.name?.toLowerCase().includes(searchPartner.toLowerCase()) ||
        item.partner.location?.toLowerCase().includes(searchPartner.toLowerCase());

      const matchesPlan =
        planFilter === "todos" || (item.partner.planTier || "basico") === planFilter;

      return matchesSearch && matchesPlan;
    });
  }, [partnerBreakdown, searchPartner, planFilter]);

  const handlePrint = () => {
    window.print();
  };

  if (!isAuthorized) {
    return (
      <div className="p-8 max-w-3xl mx-auto text-center space-y-4">
        <div className="w-16 h-16 bg-amber-500/10 text-amber-500 rounded-3xl flex items-center justify-center mx-auto border border-amber-500/20">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-bold text-slate-900 dark:text-white">Acesso Restrito ao Módulo Financeiro</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          O Relatório Financeiro Combinado do Ama Tec 365 contém dados confidenciais de receitas e é reservado a Administradores e Gerentes.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner & Period Filter Controls */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-black text-[10px] uppercase tracking-wider border border-cyan-500/20">
                Ama Tec 365 • Visão Consolidada
              </span>
              <span className="text-slate-400 text-xs">•</span>
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {periodLabel}
              </span>
            </div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white mt-1">
              Relatório Financeiro Combinado
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Consolidação das 3 fontes de receita: Mensalidades de Adesão (MRR), Comissões de Leads e Vendas do Marketplace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Period Quick Selector */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800/80 p-1 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs">
              <button
                onClick={() => setPeriodFilter("mes_atual")}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                  periodFilter === "mes_atual"
                    ? "bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-400 shadow-sm"
                    : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Mês Atual
              </button>
              <button
                onClick={() => setPeriodFilter("mes_anterior")}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                  periodFilter === "mes_anterior"
                    ? "bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-400 shadow-sm"
                    : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Mês Anterior
              </button>
              <button
                onClick={() => setPeriodFilter("ultimos_3_meses")}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                  periodFilter === "ultimos_3_meses"
                    ? "bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-400 shadow-sm"
                    : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                3 Meses
              </button>
              <button
                onClick={() => setPeriodFilter("ano_atual")}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                  periodFilter === "ano_atual"
                    ? "bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-400 shadow-sm"
                    : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Ano Corrente
              </button>
              <button
                onClick={() => setPeriodFilter("custom")}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                  periodFilter === "custom"
                    ? "bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-400 shadow-sm"
                    : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Personalizado
              </button>
            </div>

            {/* Print Button */}
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition-all border border-slate-200 dark:border-slate-700"
              title="Imprimir Relatório"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir</span>
            </button>
          </div>
        </div>

        {/* Custom Range Picker (if selected) */}
        {periodFilter === "custom" && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-600 dark:text-slate-400">De:</span>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-medium text-slate-900 dark:text-white focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-600 dark:text-slate-400">Até:</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-medium text-slate-900 dark:text-white focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* TOP LEVEL KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Receita Realizada (MRR + Comissões Pagas) */}
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-5 rounded-3xl border border-slate-700 shadow-md relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-cyan-400">
              Receita Efetiva do Período
            </span>
            <div className="p-2 bg-cyan-500/20 text-cyan-400 rounded-xl">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-black font-mono tracking-tight text-white">
              {consolidatedRevenue.realizedRevenue.toLocaleString("pt-AO")}{" "}
              <span className="text-sm font-bold text-cyan-400">Kz</span>
            </p>
            <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>MRR + Comissões Liquidadas</span>
            </p>
          </div>
        </div>

        {/* Card 2: MRR de Adesão de Parceiros */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              MRR Mensalidades ({mrrMetrics.activePartnersCount} Parceiros)
            </span>
            <div className="p-2 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-xl">
              <Briefcase className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-black font-mono tracking-tight text-slate-900 dark:text-white">
              {mrrMetrics.periodMRRTotal.toLocaleString("pt-AO")}{" "}
              <span className="text-sm font-bold text-indigo-500">Kz</span>
            </p>
            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              <span className="font-bold text-indigo-600 dark:text-indigo-400">PRO: {mrrMetrics.proCount}</span>
              <span>•</span>
              <span>Básico: {mrrMetrics.basicCount}</span>
            </div>
          </div>
        </div>

        {/* Card 3: Comissões Pagas / Recebidas */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Comissões Recebidas
            </span>
            <div className="p-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-black font-mono tracking-tight text-emerald-600 dark:text-emerald-400">
              {commissionMetrics.combined.totalPaidAmount.toLocaleString("pt-AO")}{" "}
              <span className="text-sm font-bold text-emerald-500">Kz</span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Leads: {commissionMetrics.lead.paidAmount.toLocaleString("pt-AO")} Kz • Vendas: {commissionMetrics.listing.paidAmount.toLocaleString("pt-AO")} Kz
            </p>
          </div>
        </div>

        {/* Card 4: Comissões a Receber (Pendentes) */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Comissões Pendentes
            </span>
            <div className="p-2 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-xl">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-black font-mono tracking-tight text-amber-600 dark:text-amber-400">
              {commissionMetrics.combined.totalPendingAmount.toLocaleString("pt-AO")}{" "}
              <span className="text-sm font-bold text-amber-500">Kz</span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {commissionMetrics.lead.pendingCount + commissionMetrics.listing.pendingCount} comissões aguardam liquidação
            </p>
          </div>
        </div>
      </div>

      {/* REVENUE STREAM BREAKDOWN CARDS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Stream 1: Mensalidades MRR */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <Briefcase className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  1. Planos de Adesão (MRR)
                </h4>
                <p className="text-[11px] text-slate-400">Receita recorrente fixa de parceiros</p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-mono font-bold text-xs border border-indigo-500/20">
              {consolidatedRevenue.mrrShare}% da receita
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400 font-medium">
                Plano PRO ({CONNECT_PLAN_CONFIGS.pro.defaultMonthlyFee.toLocaleString("pt-AO")} Kz/mês)
              </span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {mrrMetrics.proMRR.toLocaleString("pt-AO")} Kz ({mrrMetrics.proCount} parceiros)
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400 font-medium">
                Plano Básico ({CONNECT_PLAN_CONFIGS.basico.defaultMonthlyFee.toLocaleString("pt-AO")} Kz/mês)
              </span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {mrrMetrics.basicMRR.toLocaleString("pt-AO")} Kz ({mrrMetrics.basicCount} parceiros)
              </span>
            </div>

            <div className="flex items-center justify-between pt-2 text-xs font-bold text-slate-700 dark:text-slate-300">
              <span>Projeção Anual de MRR (ARR):</span>
              <span className="text-indigo-600 dark:text-indigo-400 font-mono font-black">
                {mrrMetrics.annualProjectedMRR.toLocaleString("pt-AO")} Kz
              </span>
            </div>
          </div>
        </div>

        {/* Stream 2: Comissões de Leads */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                <Target className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  2. Comissões de Leads
                </h4>
                <p className="text-[11px] text-slate-400">Encaminhamento de compras & projetos</p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-cyan-50 dark:bg-cyan-950 text-cyan-600 dark:text-cyan-400 font-mono font-bold text-xs border border-cyan-500/20">
              {consolidatedRevenue.leadShare}% da receita
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400 font-medium">Volume Total de Negócios</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {commissionMetrics.lead.totalDealValue.toLocaleString("pt-AO")} Kz
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400 font-medium">Comissões Liquidadas</span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {commissionMetrics.lead.paidAmount.toLocaleString("pt-AO")} Kz ({commissionMetrics.lead.paidCount})
              </span>
            </div>

            <div className="flex items-center justify-between pt-2 text-xs font-bold text-slate-700 dark:text-slate-300">
              <span>Comissões Pendentes (A Cobrar):</span>
              <span className="text-amber-600 dark:text-amber-400 font-mono font-black">
                {commissionMetrics.lead.pendingAmount.toLocaleString("pt-AO")} Kz ({commissionMetrics.lead.pendingCount})
              </span>
            </div>
          </div>
        </div>

        {/* Stream 3: Comissões de Marketplace / Artigos */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  3. Comissões de Artigos
                </h4>
                <p className="text-[11px] text-slate-400">Venda de produtos de parceiros</p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400 font-mono font-bold text-xs border border-purple-500/20">
              {consolidatedRevenue.listingShare}% da receita
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400 font-medium">Volume Total de Vendas</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {commissionMetrics.listing.totalSalesValue.toLocaleString("pt-AO")} Kz
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400 font-medium">Comissões Liquidadas</span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {commissionMetrics.listing.paidAmount.toLocaleString("pt-AO")} Kz ({commissionMetrics.listing.paidCount})
              </span>
            </div>

            <div className="flex items-center justify-between pt-2 text-xs font-bold text-slate-700 dark:text-slate-300">
              <span>Comissões Pendentes (A Cobrar):</span>
              <span className="text-amber-600 dark:text-amber-400 font-mono font-black">
                {commissionMetrics.listing.pendingAmount.toLocaleString("pt-AO")} Kz ({commissionMetrics.listing.pendingCount})
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* SECÇÃO: LUCRO AMA TEC DIRETO (STOCK PRÓPRIO) */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                <DollarSign className="w-5 h-5" />
              </div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                Lucro Ama Tec Direto (Stock Próprio)
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-950 text-cyan-700 dark:text-cyan-300 font-extrabold text-[10px] border border-cyan-500/20">
                {periodLabel}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Controlo de Custo de Mercadorias Vendidas (CMV), Total Faturado e Lucro Líquido Realizado em artigos sem intermediação de parceiro.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {amatecDirectMetrics.soldCount} artigos vendidos no período
            </span>
          </div>
        </div>

        {/* 4 Cards de Métricas de Lucro Ama Tec Direto */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Total Investido */}
          <div className="p-4.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
              Total Investido (Custo)
            </span>
            <div className="mt-2">
              <p className="text-xl font-black font-mono text-slate-900 dark:text-white">
                {amatecDirectMetrics.totalInvested.toLocaleString("pt-AO")}{" "}
                <span className="text-xs font-bold text-slate-400">Kz</span>
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Soma de costPrice dos artigos vendidos</p>
            </div>
          </div>

          {/* Total Faturado */}
          <div className="p-4.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
              Total Faturado (Vendas)
            </span>
            <div className="mt-2">
              <p className="text-xl font-black font-mono text-slate-900 dark:text-white">
                {amatecDirectMetrics.totalBilled.toLocaleString("pt-AO")}{" "}
                <span className="text-xs font-bold text-cyan-500">Kz</span>
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Receita bruta de venda ao cliente</p>
            </div>
          </div>

          {/* Lucro Total */}
          <div className="p-4.5 rounded-2xl bg-emerald-500/5 dark:bg-emerald-950/20 border border-emerald-500/20 flex flex-col justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Lucro Total Realizado
            </span>
            <div className="mt-2">
              <p className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                +{amatecDirectMetrics.totalProfit.toLocaleString("pt-AO")}{" "}
                <span className="text-xs font-bold text-emerald-500">Kz</span>
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Faturação menos Custo de Compra</p>
            </div>
          </div>

          {/* Margem Média Realizada */}
          <div className="p-4.5 rounded-2xl bg-indigo-500/5 dark:bg-indigo-950/20 border border-indigo-500/20 flex flex-col justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Margem Média Realizada
            </span>
            <div className="mt-2">
              <p className="text-xl font-black font-mono text-indigo-600 dark:text-indigo-400">
                {amatecDirectMetrics.avgRealizedMargin}%
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Rentabilidade sobre o preço de venda</p>
            </div>
          </div>
        </div>

        {/* Tabela de Artigos Vendidos no Período */}
        {amatecDirectMetrics.soldListings.length > 0 ? (
          <div className="pt-2">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                Artigos Ama Tec Direto Vendidos no Período
              </span>
            </div>
            <div className="overflow-x-auto custom-scrollbar border border-slate-100 dark:border-slate-800 rounded-2xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px] border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3.5">Artigo</th>
                    <th className="py-2.5 px-3.5">Categoria</th>
                    <th className="py-2.5 px-3.5 text-right">Preço de Custo</th>
                    <th className="py-2.5 px-3.5 text-right">Preço de Venda</th>
                    <th className="py-2.5 px-3.5 text-right">Lucro Apurado</th>
                    <th className="py-2.5 px-3.5 text-center">Margem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                  {amatecDirectMetrics.soldListings.map((item) => {
                    const cost = Number(listingCosts[item.id]?.costPrice) || 0;
                    const price = Number(item.price) || 0;
                    const profit = listingCosts[item.id]?.profitAmount ?? (cost > 0 ? price - cost : price);
                    const margin = price > 0 ? ((profit / price) * 100).toFixed(1) : "0";

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-3.5 font-bold text-slate-900 dark:text-white">
                          <div className="flex items-center gap-2">
                            {item.photos && item.photos.length > 0 ? (
                              <img
                                src={item.photos[0]}
                                alt={item.title}
                                className="w-7 h-7 rounded-lg object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                                <ShoppingBag className="w-3.5 h-3.5" />
                              </div>
                            )}
                            <span className="truncate max-w-[200px]">{item.title}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3.5 text-slate-500 capitalize">{item.category}</td>
                        <td className="py-3 px-3.5 text-right font-mono text-slate-500">
                          {cost > 0 ? `${cost.toLocaleString("pt-AO")} Kz` : "—"}
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {price.toLocaleString("pt-AO")} Kz
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          +{Number(profit).toLocaleString("pt-AO")} Kz
                        </td>
                        <td className="py-3 px-3.5 text-center">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono font-bold text-[10px]">
                            {margin}%
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/40 border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
            Nenhum artigo Ama Tec Direto marcado como "vendido" no período selecionado ({periodLabel}).
          </div>
        )}

        {/* Resumo de Stock Ativo (Capital Imobilizado e Potencial) */}
        {amatecDirectMetrics.activeCount > 0 && (
          <div className="p-4 rounded-2xl bg-cyan-500/5 dark:bg-cyan-950/20 border border-cyan-500/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <span className="font-bold text-slate-900 dark:text-white">
                Stock Atual Ativo no Catálogo ({amatecDirectMetrics.activeCount} artigos):
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
              <div>
                <span className="text-slate-400">Custo Imobilizado:</span>{" "}
                <strong className="text-slate-900 dark:text-white">
                  {amatecDirectMetrics.activeInvested.toLocaleString("pt-AO")} Kz
                </strong>
              </div>
              <div>
                <span className="text-slate-400">Preço Catálogo:</span>{" "}
                <strong className="text-cyan-600 dark:text-cyan-400">
                  {amatecDirectMetrics.activePotentialRevenue.toLocaleString("pt-AO")} Kz
                </strong>
              </div>
              <div>
                <span className="text-slate-400">Lucro Projetado:</span>{" "}
                <strong className="text-emerald-600 dark:text-emerald-400">
                  +{amatecDirectMetrics.activePotentialProfit.toLocaleString("pt-AO")} Kz
                </strong>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* PARTNER-BY-PARTNER FINANCIAL BREAKDOWN TABLE */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden space-y-4 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
              Breakdown Financeiro por Parceiro
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Comparação detalhada de mensalidade contratada vs. comissões de leads e vendas de artigos para avaliar o ROI do parceiro.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchPartner}
                onChange={(e) => setSearchPartner(e.target.value)}
                placeholder="Pesquisar parceiro..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-medium focus:outline-none"
              />
            </div>

            {/* Plan Filter */}
            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value as any)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-bold focus:outline-none"
            >
              <option value="todos">Todos os Planos</option>
              <option value="pro">Apenas PRO</option>
              <option value="basico">Apenas Básico</option>
            </select>
          </div>
        </div>

        {filteredPartnerBreakdown.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-2">
            <Building2 className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700" />
            <p className="font-bold text-xs text-slate-700 dark:text-slate-300">Nenhum parceiro encontrado</p>
          </div>
        ) : (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">Parceiro & Empresa</th>
                  <th className="py-3 px-4 text-center">Plano Atual</th>
                  <th className="py-3 px-4 text-right">Mensalidade (MRR)</th>
                  <th className="py-3 px-4 text-right">Comissões Leads</th>
                  <th className="py-3 px-4 text-right">Comissões Artigos</th>
                  <th className="py-3 px-4 text-right">Total Receita Ama Tec</th>
                  <th className="py-3 px-4 text-center">Avaliação de Rentabilidade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {filteredPartnerBreakdown.map((row) => {
                  const isPro = (row.partner.planTier || "basico") === "pro";
                  return (
                    <tr
                      key={row.partner.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Parceiro */}
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center font-black text-xs shrink-0 border border-cyan-500/20">
                            {row.partner.companyName ? row.partner.companyName.charAt(0).toUpperCase() : "P"}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white text-xs">
                              {row.partner.companyName}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              {row.partner.name} • {row.partner.location || "Angola"}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Plano */}
                      <td className="py-4 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-black text-[10px] border ${
                            isPro
                              ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          {isPro && <Award className="w-3 h-3 text-indigo-500" />}
                          <span>{isPro ? "PRO" : "Básico"}</span>
                        </span>
                      </td>

                      {/* Mensalidade */}
                      <td className="py-4 px-4 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                        {row.monthlyFee.toLocaleString("pt-AO")}{" "}
                        <span className="text-[10px] text-slate-400">Kz/mês</span>
                      </td>

                      {/* Comissões Leads */}
                      <td className="py-4 px-4 text-right">
                        <p className="font-mono font-bold text-slate-900 dark:text-white">
                          {row.leadPaid.toLocaleString("pt-AO")} Kz
                        </p>
                        {row.leadPending > 0 && (
                          <p className="text-[10px] font-mono text-amber-600 dark:text-amber-400">
                            +{row.leadPending.toLocaleString("pt-AO")} Kz pend.
                          </p>
                        )}
                      </td>

                      {/* Comissões Artigos */}
                      <td className="py-4 px-4 text-right">
                        <p className="font-mono font-bold text-slate-900 dark:text-white">
                          {row.listingPaid.toLocaleString("pt-AO")} Kz
                        </p>
                        {row.listingPending > 0 && (
                          <p className="text-[10px] font-mono text-amber-600 dark:text-amber-400">
                            +{row.listingPending.toLocaleString("pt-AO")} Kz pend.
                          </p>
                        )}
                      </td>

                      {/* Total Receita Ama Tec */}
                      <td className="py-4 px-4 text-right font-mono font-black text-sm text-cyan-600 dark:text-cyan-400">
                        {row.totalRealizedRevenue.toLocaleString("pt-AO")} Kz
                      </td>

                      {/* Avaliação */}
                      <td className="py-4 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-xl text-[10px] font-bold border ${row.planBadgeColor}`}
                        >
                          {row.planEvaluation}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
