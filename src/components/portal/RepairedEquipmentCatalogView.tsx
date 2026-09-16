import React, { useState } from "react";
import { Search, Wrench, ArrowRight, ShieldCheck, CheckCircle2, Sparkles, Building2, Home, Tv, Flame, Coffee, Wind } from "lucide-react";
import { REPAIRED_EQUIPMENT_CATEGORIES, MACRO_CATEGORIES, FEATURED_REPAIRED_EQUIPMENT } from "../../data/equipmentCategories";

interface RepairedEquipmentCatalogViewProps {
  onRequestRepair: (categoryTitle?: string, itemTitle?: string) => void;
}

export function RepairedEquipmentCatalogView({ onRequestRepair }: RepairedEquipmentCatalogViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedMacro, setSelectedMacro] = useState<"all" | "domestico" | "industrial">("all");

  const filteredCategories = REPAIRED_EQUIPMENT_CATEGORIES.filter((group) => {
    const matchesMacro = selectedMacro === "all" || group.macroCategory === selectedMacro;
    const term = searchTerm.toLowerCase().trim();
    if (!term) return matchesMacro;

    const matchesTitle = group.title.toLowerCase().includes(term);
    const matchesItem = group.items.some((item) => item.toLowerCase().includes(term));
    return matchesMacro && (matchesTitle || matchesItem);
  });

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white p-6 sm:p-8 shadow-lg border border-slate-800">
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-bold mb-3">
            <Sparkles className="w-3.5 h-3.5" /> Catálogo de Assistência Técnica Ama Tec
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight mb-2">
            Equipamentos Reparados & Manutenção Especializada
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-6">
            Reparação especializada com bancada técnica própria para <strong>TVs, Máquinas de Lavar Roupa/Loiça, Air Fryers, Máquinas de Café, Micro-ondas, Fornos e Exaustores</strong>, além de equipamentos industriais, informática e sistemas elétricos.
          </p>

          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Pesquisar por equipamento (ex: TV, Máquina de Lavar, Air Fryer, Forno, Café...)"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-800/80 border border-slate-700 text-white placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center gap-1.5 bg-slate-800/80 p-1 rounded-xl border border-slate-700">
              <button
                onClick={() => setSelectedMacro("all")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  selectedMacro === "all"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Todos
              </button>
              <button
                onClick={() => setSelectedMacro("domestico")}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  selectedMacro === "domestico"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Home className="w-3.5 h-3.5" /> Doméstico
              </button>
              <button
                onClick={() => setSelectedMacro("industrial")}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  selectedMacro === "industrial"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Building2 className="w-3.5 h-3.5" /> Industrial & Profissional
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Featured Core Repaired Equipment Cards */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Tv className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <span>Principais Equipamentos em Destaque de Reparação</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Clique em qualquer equipamento para abrir imediatamente o pedido de reparação.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURED_REPAIRED_EQUIPMENT.map((eq, i) => (
            <div
              key={i}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:border-blue-500 hover:shadow-md transition-all flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform">
                      {eq.icon}
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {eq.shortName}
                      </h4>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                        {eq.badge}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
                  {eq.description}
                </p>

                <div className="space-y-1 mb-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                    Avarias Frequentes Resolvidas:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {eq.commonFaults.slice(0, 3).map((fault, fIdx) => (
                      <span
                        key={fIdx}
                        className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                      >
                        • {fault}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <button
                onClick={() => onRequestRepair("Eletrodomésticos e Cozinha Doméstica", eq.shortName)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-sm"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Reparar {eq.shortName}</span>
                <ArrowRight className="w-3.5 h-3.5 ml-auto" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Macro Category Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {MACRO_CATEGORIES.map((macro) => (
          <div
            key={macro.id}
            onClick={() => setSelectedMacro(macro.id)}
            className={`p-5 rounded-2xl border transition-all cursor-pointer ${
              selectedMacro === macro.id
                ? "bg-blue-500/5 border-blue-500/30 dark:bg-blue-950/20"
                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{macro.icon}</span>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {macro.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {macro.description}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {macro.subcategories.map((sub, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                >
                  {sub}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* 9 Equipment Category Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredCategories.map((catGroup) => (
          <div
            key={catGroup.id}
            className="flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm hover:border-blue-500/40 transition-all group"
          >
            <div className="flex items-center justify-between mb-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl p-2 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                  {catGroup.icon}
                </span>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {catGroup.title}
                  </h4>
                  <span className="text-[10px] font-semibold tracking-wide uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                    {catGroup.macroCategory === "domestico" ? "Doméstico" : "Industrial & Profissional"}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex-1 space-y-1.5 mb-4">
              {catGroup.items.map((item, idx) => {
                const isMatch = searchTerm && item.toLowerCase().includes(searchTerm.toLowerCase().trim());
                return (
                  <div
                    key={idx}
                    onClick={() => onRequestRepair(catGroup.title, item)}
                    className={`flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                      isMatch
                        ? "bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-bold"
                        : "text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-slate-800/80"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className={`w-3.5 h-3.5 flex-shrink-0 ${isMatch ? "text-amber-500" : "text-blue-500"}`} />
                      <span>{item}</span>
                    </div>
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                      Pedir
                    </span>
                  </div>
                );
              })}
            </div>

            <button
              onClick={() => onRequestRepair(catGroup.title)}
              className="w-full mt-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold transition-all shadow-sm"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Solicitar Reparação desta Categoria</span>
              <ArrowRight className="w-3.5 h-3.5 ml-auto" />
            </button>
          </div>
        ))}
      </div>

      {filteredCategories.length === 0 && (
        <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          <p className="text-slate-500 dark:text-slate-400 text-sm mb-3">
            Nenhum equipamento encontrado para a pesquisa "{searchTerm}".
          </p>
          <button
            onClick={() => {
              setSearchTerm("");
              setSelectedMacro("all");
            }}
            className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold"
          >
            Limpar Filtros
          </button>
        </div>
      )}

      {/* Guarantee and Quality banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/40 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-8 h-8 text-blue-600 dark:text-blue-400 flex-shrink-0" />
          <div>
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              Garantia & Peças Originais Ama Tec
            </h4>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              Todas as reparações incluem diagnóstico prévio, garantia técnica até 90 dias e suporte direto pós-serviço da Ama Tec.
            </p>
          </div>
        </div>
        <button
          onClick={() => onRequestRepair()}
          className="whitespace-nowrap px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm transition-colors"
        >
          Pedir Orçamento Grátis
        </button>
      </div>
    </div>
  );
}
