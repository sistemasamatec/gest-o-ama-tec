import React, { useState, useEffect } from "react";
import { Handshake, Users, Target, FileCheck, Megaphone, Sparkles, ShoppingBag, TrendingUp, PieChart, HelpCircle } from "lucide-react";
import { ConnectPartnersView } from "./ConnectPartnersView";
import { ConnectLeadsView } from "./ConnectLeadsView";
import { ConnectCommissionsView } from "./ConnectCommissionsView";
import { ConnectListingsView } from "./ConnectListingsView";
import { ConnectFinanceView } from "./ConnectFinanceView";
import { ConnectAdviceView } from "./ConnectAdviceView";
import { ConnectCampaignsView } from "./ConnectCampaignsView";
import { AppUser } from "../../types";
import { db } from "../../firebase";
import { collection, query, where, onSnapshot } from "firebase/firestore";

interface ConnectViewProps {
  currentUserData?: AppUser | null;
  darkMode?: boolean;
}

type ConnectSubTab = "partners" | "listings" | "leads" | "advice" | "commissions" | "finance" | "campaigns";

export function ConnectView({ currentUserData, darkMode }: ConnectViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<ConnectSubTab>("partners");
  const [pendingAdviceCount, setPendingAdviceCount] = useState(0);

  // Escutar contagem de pedidos de opinião pendentes
  useEffect(() => {
    const q = query(
      collection(db, "connect_advice_requests"),
      where("status", "==", "pendente")
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setPendingAdviceCount(snapshot.size);
      },
      (err) => {
        console.warn("Erro ao escutar contagem de pedidos de opinião:", err);
      }
    );
    return () => unsubscribe();
  }, []);

  return (
    <div className="space-y-6">
      {/* Module Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-1 overflow-x-auto custom-scrollbar">
        <button
          onClick={() => setActiveSubTab("partners")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap ${
            activeSubTab === "partners"
              ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 shadow-sm"
              : "text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Rede de Parceiros</span>
        </button>

        <button
          onClick={() => setActiveSubTab("listings")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap ${
            activeSubTab === "listings"
              ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 shadow-sm"
              : "text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Anúncios & Artigos</span>
        </button>

        <button
          onClick={() => setActiveSubTab("leads")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap ${
            activeSubTab === "leads"
              ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 shadow-sm"
              : "text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <Target className="w-4 h-4" />
          <span>Encaminhamento de Leads</span>
        </button>

        <button
          onClick={() => setActiveSubTab("advice")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap relative ${
            activeSubTab === "advice"
              ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 shadow-sm"
              : "text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <HelpCircle className="w-4 h-4 text-amber-500" />
          <span>Consultoria de Compra</span>
          {pendingAdviceCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-white shadow-xs">
              {pendingAdviceCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveSubTab("commissions")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap ${
            activeSubTab === "commissions"
              ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 shadow-sm"
              : "text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <FileCheck className="w-4 h-4" />
          <span>Gestão de Comissões</span>
        </button>

        <button
          onClick={() => setActiveSubTab("finance")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap ${
            activeSubTab === "finance"
              ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 shadow-sm"
              : "text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <TrendingUp className="w-4 h-4 text-cyan-500" />
          <span>Relatório Financeiro</span>
        </button>

        <button
          onClick={() => setActiveSubTab("campaigns")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap ${
            activeSubTab === "campaigns"
              ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 shadow-sm"
              : "text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          }`}
        >
          <Megaphone className="w-4 h-4" />
          <span>Campanhas & Banners</span>
        </button>
      </div>

      {/* Sub-Tab Content */}
      {activeSubTab === "partners" && (
        <ConnectPartnersView currentUserData={currentUserData} />
      )}

      {activeSubTab === "listings" && (
        <ConnectListingsView currentUserData={currentUserData} />
      )}

      {activeSubTab === "leads" && (
        <ConnectLeadsView currentUserData={currentUserData} />
      )}

      {activeSubTab === "advice" && (
        <ConnectAdviceView currentUserData={currentUserData} />
      )}

      {activeSubTab === "commissions" && (
        <ConnectCommissionsView currentUserData={currentUserData} />
      )}

      {activeSubTab === "finance" && (
        <ConnectFinanceView currentUserData={currentUserData} />
      )}

      {activeSubTab === "campaigns" && (
        <ConnectCampaignsView currentUserData={currentUserData} />
      )}
    </div>
  );
}
