import React, { useState, useEffect, useMemo } from "react";
import { toast } from "sonner";
import {
  MapPin,
  ShieldCheck,
  Lock,
  Plus,
  Compass,
  Building2,
  TrendingUp,
  BarChart3,
  Copy,
  Download,
  AlertTriangle,
  Layers,
  Sparkles,
  CheckCircle2,
  Info,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup, Circle } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";

import { db, auth } from "../firebase";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  onSnapshot,
  addDoc,
  doc,
  deleteDoc,
  serverTimestamp,
  query,
  getDocs,
} from "firebase/firestore";
import {
  Zone,
  ZoneAnalytics,
  IneCommuneData,
  ServiceOrder,
  Client,
} from "../types";
import {
  DEFAULT_INE_COMMUNES,
  PUBLIC_REFERENCE_LOCATIONS,
  computeZoneAnalytics,
  generateCampaignBriefingText,
} from "../lib/zoneIntelligence";

// Fix Leaflet marker icons
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

// @ts-ignore
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
});

interface MarketZoneIntelligenceViewProps {
  currentUserData: any;
  darkMode: boolean;
  serviceOrders: ServiceOrder[];
  clients: Client[];
  loading?: boolean;
}

export function MarketZoneIntelligenceSkeleton({ darkMode = false }: { darkMode?: boolean }) {
  return (
    <div className={`min-h-screen p-4 md:p-8 animate-pulse ${darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"}`}>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Header Skeleton */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="h-5 w-28 bg-slate-200 dark:bg-slate-800 rounded-full" />
              <div className="h-5 w-44 bg-slate-200 dark:bg-slate-800 rounded-full" />
            </div>
            <div className="h-8 w-72 sm:w-96 bg-slate-200 dark:bg-slate-800 rounded-xl" />
            <div className="h-4 w-full max-w-xl bg-slate-100 dark:bg-slate-800/60 rounded-md" />
          </div>
          <div className="h-10 w-36 bg-slate-200 dark:bg-slate-800 rounded-xl shrink-0" />
        </div>

        {/* Privacy Card Skeleton */}
        <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-slate-800 shrink-0" />
          <div className="space-y-2 flex-1">
            <div className="h-4 w-64 bg-slate-800 rounded" />
            <div className="h-3 w-3/4 max-w-lg bg-slate-800/60 rounded" />
          </div>
        </div>

        {/* Zones Selector Bar Skeleton */}
        <div className="flex items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center gap-2 overflow-hidden">
            <div className="h-4 w-14 bg-slate-200 dark:bg-slate-800 rounded mr-2" />
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-8 w-28 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0" />
            ))}
          </div>
          <div className="h-8 w-36 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0" />
        </div>

        {/* Eligibility Banner Skeleton */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-800 shrink-0" />
            <div className="space-y-2">
              <div className="h-5 w-64 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-3.5 w-80 bg-slate-100 dark:bg-slate-800/60 rounded" />
            </div>
          </div>
          <div className="h-9 w-44 bg-slate-200 dark:bg-slate-800 rounded-xl shrink-0" />
        </div>

        {/* Grid: Map + Socioeconomic Profile Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Map Card */}
          <div className="lg:col-span-1 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="h-4 w-36 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-5 w-20 bg-slate-100 dark:bg-slate-800 rounded-full" />
            </div>
            <div className="h-72 rounded-xl bg-slate-100 dark:bg-slate-800" />
            <div className="space-y-1.5 pt-1">
              <div className="h-3 w-48 bg-slate-100 dark:bg-slate-800/60 rounded" />
              <div className="h-3 w-56 bg-slate-100 dark:bg-slate-800/60 rounded" />
            </div>
          </div>

          {/* Ine Socioeconomic Profile Card */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="h-4 w-52 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-6 w-32 bg-slate-100 dark:bg-slate-800 rounded-full" />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl space-y-2">
                  <div className="h-3 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
                  <div className="h-6 w-20 bg-slate-300 dark:bg-slate-700 rounded" />
                </div>
              ))}
              <div className="col-span-2 sm:col-span-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl space-y-2">
                <div className="h-3 w-36 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-4 w-48 bg-slate-200 dark:bg-slate-700 rounded" />
              </div>
            </div>
          </div>
        </div>

        {/* Aggregated Statistics Skeleton */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="h-5 w-60 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="h-4 w-40 bg-slate-100 dark:bg-slate-800/60 rounded" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl space-y-2">
                <div className="h-3 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-8 w-16 bg-slate-300 dark:bg-slate-700 rounded-lg" />
                <div className="h-3 w-44 bg-slate-100 dark:bg-slate-800/60 rounded" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export const InteligenciaMercadoSkeleton = MarketZoneIntelligenceSkeleton;

const CHART_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#64748b",
];

export function MarketZoneIntelligenceView({
  currentUserData,
  darkMode,
  serviceOrders,
  clients,
  loading: externalLoading,
}: MarketZoneIntelligenceViewProps) {
  const [zones, setZones] = useState<Zone[]>([]);
  const [ineCommunes, setIneCommunes] = useState<IneCommuneData[]>(DEFAULT_INE_COMMUNES);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Fallback to transition smoothly from skeleton
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 800);

    return () => clearTimeout(timer);
  }, []);

  // New Zone Form State
  const [isCreatingZone, setIsCreatingZone] = useState(false);
  const [newZoneName, setNewZoneName] = useState("");
  const [newZoneLat, setNewZoneLat] = useState<number>(-8.9189);
  const [newZoneLng, setNewZoneLng] = useState<number>(13.1856);
  const [newZoneRadius, setNewZoneRadius] = useState<number>(3);
  const [newZoneCenterSource, setNewZoneCenterSource] = useState<"public_geocode" | "manual_pin">("public_geocode");
  const [newZoneComunaId, setNewZoneComunaId] = useState<string>("talatona");
  const [selectedPublicLocation, setSelectedPublicLocation] = useState<string>("Talatona - Nó de Via S10");

  // Briefing Modal State
  const [showBriefingModal, setShowBriefingModal] = useState(false);
  const [copiedBriefing, setCopiedBriefing] = useState(false);
  const [isSimulatingOS, setIsSimulatingOS] = useState(false);

  // Check user permissions (admin, gerente, marketing)
  const userRole = (currentUserData?.role || "tecnico").toLowerCase();
  const isSuperAdmin = currentUserData?.isSuperAdmin || false;
  const hasAccess = ["admin", "gerente", "marketing"].includes(userRole) || isSuperAdmin;

  // Load Zones from Firestore when authenticated
  useEffect(() => {
    let unsubSnapshot: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (unsubSnapshot) {
        unsubSnapshot();
        unsubSnapshot = null;
      }

      if (user) {
        const unsubscribe = onSnapshot(
          collection(db, "zones"),
          (snapshot) => {
            const zoneList: Zone[] = [];
            snapshot.forEach((docSnap) => {
              const data = docSnap.data();
              zoneList.push({
                id: docSnap.id,
                name: data.name || "Zona Sem Nome",
                center: data.center || { lat: -8.9189, lng: 13.1856 },
                radiusKm: data.radiusKm || 3,
                centerSource: data.centerSource || "public_geocode",
                comunaId: data.comunaId || "talatona",
                companyId: data.companyId || "amatec",
                branchId: data.branchId,
                createdAt: data.createdAt || new Date().toISOString(),
              });
            });

            setZones(zoneList);
            if (zoneList.length > 0 && !selectedZoneId) {
              setSelectedZoneId(zoneList[0].id);
            }
            setLoading(false);
            setIsInitialLoading(false);
          },
          (error) => {
            console.error("[ZoneIntelligence] Error fetching zones:", error);
            setLoading(false);
            setIsInitialLoading(false);
          }
        );
        unsubSnapshot = unsubscribe;
      } else {
        setZones([]);
        setLoading(false);
      }
    });

    return () => {
      if (unsubSnapshot) unsubSnapshot();
      unsubAuth();
    };
  }, [selectedZoneId]);

  // Load INE Communes from Firestore or fallback to DEFAULT_INE_COMMUNES when authenticated
  useEffect(() => {
    let unsubSnapshot: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (unsubSnapshot) {
        unsubSnapshot();
        unsubSnapshot = null;
      }

      if (user) {
        const unsubscribe = onSnapshot(
          collection(db, "ineCommunes"),
          (snapshot) => {
            if (!snapshot.empty) {
              const list: IneCommuneData[] = [];
              snapshot.forEach((docSnap) => {
                const d = docSnap.data();
                list.push({
                  id: docSnap.id,
                  communeName: d.communeName || docSnap.id,
                  municipalityName: d.municipalityName || "Luanda",
                  provinceName: d.provinceName || "Luanda",
                  socioEconomicClass: d.socioEconomicClass || "Média",
                  estimatedPopulation: d.estimatedPopulation || 100000,
                  avgMonthlyIncomeKz: d.avgMonthlyIncomeKz || 300000,
                  housingTypePredominance: d.housingTypePredominance || "Habitação urbana",
                  notes: d.notes || "",
                });
              });
              setIneCommunes(list);
            }
          },
          (error) => {
            console.error("[ZoneIntelligence] Error fetching INE communes:", error);
          }
        );
        unsubSnapshot = unsubscribe;
      }
    });

    return () => {
      if (unsubSnapshot) unsubSnapshot();
      unsubAuth();
    };
  }, []);

  const currentZone = useMemo(() => {
    return zones.find((z) => z.id === selectedZoneId) || null;
  }, [zones, selectedZoneId]);

  const currentAnalytics = useMemo(() => {
    if (!currentZone) return null;
    return computeZoneAnalytics(currentZone, serviceOrders, clients, zones);
  }, [currentZone, serviceOrders, clients, zones]);

  const currentIneCommune = useMemo(() => {
    if (!currentZone) return undefined;
    return ineCommunes.find((c) => c.id === currentZone.comunaId);
  }, [currentZone, ineCommunes]);

  // Handle Public Reference Location Selection
  const handlePublicLocationChange = (name: string) => {
    setSelectedPublicLocation(name);
    const found = PUBLIC_REFERENCE_LOCATIONS.find((l) => l.name === name);
    if (found) {
      setNewZoneLat(found.lat);
      setNewZoneLng(found.lng);
    }
  };

  // Create new Zone handler
  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newZoneName.trim()) {
      toast.warning("Por favor introduza o nome da zona.");
      return;
    }

    if (!auth.currentUser) {
      toast.error("Sessão não autenticada. Aguarde a autenticação do sistema.");
      return;
    }

    try {
      const zoneData = {
        name: newZoneName.trim(),
        center: { lat: Number(newZoneLat), lng: Number(newZoneLng) },
        radiusKm: Number(newZoneRadius),
        centerSource: newZoneCenterSource,
        comunaId: newZoneComunaId,
        companyId: currentUserData?.companyId || "amatec",
        createdAt: new Date().toISOString(),
      };

      const docRef = await addDoc(collection(db, "zones"), zoneData);
      setIsCreatingZone(false);
      setNewZoneName("");
      setSelectedZoneId(docRef.id);
      toast.success("Zona criada com sucesso!");
    } catch (err: any) {
      console.error("[ZoneIntelligence] Error creating zone:", err);
      toast.error(`Erro ao criar zona: ${err.message || err}`);
    }
  };

  // Delete Zone handler
  const handleDeleteZone = async (zoneId: string) => {
    if (!auth.currentUser) {
      toast.error("Sessão não autenticada.");
      return;
    }
    if (!window.confirm("Tem a certeza que deseja eliminar esta zona?")) return;
    try {
      await deleteDoc(doc(db, "zones", zoneId));
      if (selectedZoneId === zoneId) {
        setSelectedZoneId(null);
      }
      toast.success("Zona eliminada com sucesso!");
    } catch (err: any) {
      console.error("[ZoneIntelligence] Error deleting zone:", err);
      toast.error(`Erro ao eliminar zona: ${err.message || err}`);
    }
  };

  // Simulate 10 Service Orders in selected zone for verification testing
  const handleSimulateTestOrders = async () => {
    if (!currentZone) return;
    setIsSimulatingOS(true);

    try {
      const brands = ["Apple", "Samsung", "HP", "Dell", "Xiaomi", "LG"];
      const types = ["Smartphone", "Laptop", "Eletrodoméstico", "Impressora", "Televisor"];
      const statuses = ["aprovado", "pendente", "pago"];

      for (let i = 1; i <= 10; i++) {
        // Create unique simulated client
        const clientRef = await addDoc(collection(db, "clients"), {
          name: `Cliente Simulado ${i} (${currentZone.name})`,
          email: `simulated_client_${Date.now()}_${i}@test.com`,
          phone: `923000${i.toString().padStart(3, "0")}`,
          whatsapp: `923000${i.toString().padStart(3, "0")}`,
          nif: `541000${i.toString().padStart(3, "0")}`,
          clientType: "singular",
          province: "Luanda",
          neighborhood: currentZone.name,
          address: `Rua Principal de ${currentZone.name}, Casa ${i}`,
          location: {
            // Random offset within zone radius
            lat: currentZone.center.lat + (Math.random() - 0.5) * (currentZone.radiusKm / 111),
            lng: currentZone.center.lng + (Math.random() - 0.5) * (currentZone.radiusKm / 111),
          },
          createdAt: new Date().toISOString(),
          isTestData: true,
          isSimulated: true,
        });

        // Create simulated OS for this client
        await addDoc(collection(db, "serviceOrders"), {
          clientId: clientRef.id,
          clientName: `Cliente Simulado ${i} (${currentZone.name})`,
          equipmentType: types[i % types.length],
          brand: brands[i % brands.length],
          model: `Modelo Teste X${i}`,
          serialNumber: `SN-SIM-${Date.now()}-${i}`,
          budgetStatus: statuses[i % statuses.length],
          suggestedBudget: 25000 + (i * 5000),
          total: 25000 + (i * 5000),
          equipmentCondition: "Bom estado de conservação",
          reportedDefect: "Manutenção simulada de verificação de zona",
          createdAt: new Date().toISOString(),
          isTestData: true,
          isSimulated: true,
        });
      }

      toast.success(`10 Ordens de Serviço simuladas adicionadas à zona "${currentZone.name}".`);
    } catch (err: any) {
      console.error("[ZoneIntelligence] Error generating simulated OS:", err);
      toast.error(`Erro ao gerar OS simuladas: ${err.message || err}`);
    } finally {
      setIsSimulatingOS(false);
    }
  };

  const handleCopyBriefing = () => {
    if (!currentZone || !currentAnalytics) return;
    const text = generateCampaignBriefingText(currentZone, currentAnalytics, currentIneCommune);
    navigator.clipboard.writeText(text);
    setCopiedBriefing(true);
    setTimeout(() => setCopiedBriefing(false), 3000);
  };

  const handleDownloadBriefing = () => {
    if (!currentZone || !currentAnalytics) return;
    const text = generateCampaignBriefingText(currentZone, currentAnalytics, currentIneCommune);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `briefing_campanha_${currentZone.name.toLowerCase().replace(/\s+/g, "_")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!hasAccess) {
    return (
      <div className="min-h-screen p-6 md:p-10 flex flex-col items-center justify-center text-center">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mb-4">
          <Lock size={32} />
        </div>
        <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-2">
          Acesso Restrito ao Módulo
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md">
          O módulo de Inteligência de Mercado por Zona está disponível apenas para perfis de <b>Administrador</b>, <b>Gerente</b> e <b>Marketing</b>.
        </p>
      </div>
    );
  }

  const isLoading = externalLoading !== undefined ? externalLoading : (loading || isInitialLoading);

  if (isLoading) {
    return <MarketZoneIntelligenceSkeleton darkMode={darkMode} />;
  }

  // Format chart data helper
  const equipmentChartData = currentAnalytics
    ? Object.entries(currentAnalytics.equipmentTypeCounts).map(([name, val]) => ({ name, val }))
    : [];

  const brandChartData = currentAnalytics
    ? Object.entries(currentAnalytics.brandCounts).map(([name, val]) => ({ name, val }))
    : [];

  return (
    <div className={`min-h-screen p-4 md:p-8 ${darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"}`}>
      {/* Top Banner & Header */}
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-brand-accent/10 text-brand-accent">
                Módulo Avançado
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-emerald-500/10 text-emerald-500 flex items-center gap-1">
                <ShieldCheck size={12} /> Privacy First & k-Anonimidade
              </span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              <Compass className="text-brand-accent" size={28} />
              Inteligência de Mercado por Zona
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
              Análise agregada e anonimizada de dados de ordens de serviço por zona geográfica para otimização de campanhas Meta Ads e Google Ads.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsCreatingZone(!isCreatingZone)}
              className="px-4 py-2.5 rounded-xl bg-brand-accent hover:bg-brand-accent/90 text-white text-xs font-bold transition flex items-center gap-2 shadow-sm"
            >
              <Plus size={16} /> Criar Nova Zona
            </button>
          </div>
        </div>

        {/* Privacy & Methodology Guarantee Card */}
        <div className="bg-slate-900 text-slate-200 p-4 rounded-xl border border-slate-800 text-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-inner">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck size={20} />
            </div>
            <div>
              <p className="font-bold text-slate-100">Garantia de Anonimização & Rigor de Proteção de Dados</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                • Relatório só liberta com <b>mínimo 10 OS e 10 clientes únicos</b>.
                • Categorias &lt; 3 agrupadas em <b>"Outros"</b> (k-anonimidade).
                • <b>Isolamento total</b> de dados de ponto de técnicos (geo_attendance).
                • Nenhum dado pessoal (PII) é exposto ou exportado.
              </p>
            </div>
          </div>
        </div>

        {/* Create Zone Modal / Form */}
        {isCreatingZone && (
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-brand-accent/30 shadow-lg space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <MapPin className="text-brand-accent" size={18} /> Configurar Nova Zona Geográfica
              </h3>
              <button
                onClick={() => setIsCreatingZone(false)}
                className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold"
              >
                Cancelar
              </button>
            </div>

            <form onSubmit={handleCreateZone} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">Nome da Zona *</label>
                <input
                  type="text"
                  placeholder="Ex: Talatona Centro / Condomínio Alvalade"
                  value={newZoneName}
                  onChange={(e) => setNewZoneName(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 font-medium outline-none focus:border-brand-accent"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">Fonte das Coordenadas</label>
                <select
                  value={newZoneCenterSource}
                  onChange={(e) => setNewZoneCenterSource(e.target.value as any)}
                  className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 font-medium outline-none focus:border-brand-accent"
                >
                  <option value="public_geocode">Endereço Público Geocodificado (Google Places / Marco)</option>
                  <option value="manual_pin">Pin Geométrico Manual (Latitude / Longitude)</option>
                </select>
              </div>

              {newZoneCenterSource === "public_geocode" ? (
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Marco Público de Referência</label>
                  <select
                    value={selectedPublicLocation}
                    onChange={(e) => handlePublicLocationChange(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 font-medium outline-none focus:border-brand-accent"
                  >
                    {PUBLIC_REFERENCE_LOCATIONS.map((loc) => (
                      <option key={loc.name} value={loc.name}>
                        {loc.name} ({loc.lat.toFixed(3)}, {loc.lng.toFixed(3)})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">Latitude Central</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={newZoneLat}
                      onChange={(e) => setNewZoneLat(Number(e.target.value))}
                      className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 font-medium outline-none focus:border-brand-accent"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">Longitude Central</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={newZoneLng}
                      onChange={(e) => setNewZoneLng(Number(e.target.value))}
                      className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 font-medium outline-none focus:border-brand-accent"
                      required
                    />
                  </div>
                </>
              )}

              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">Raio de Cobertura ({newZoneRadius} km)</label>
                <input
                  type="range"
                  min="0.5"
                  max="50"
                  step="0.5"
                  value={newZoneRadius}
                  onChange={(e) => setNewZoneRadius(Number(e.target.value))}
                  className="w-full accent-brand-accent cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">Comuna INE Associada</label>
                <select
                  value={newZoneComunaId}
                  onChange={(e) => setNewZoneComunaId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 font-medium outline-none focus:border-brand-accent"
                >
                  {ineCommunes.map((com) => (
                    <option key={com.id} value={com.id}>
                      {com.communeName} ({com.municipalityName}) - Classe {com.socioEconomicClass}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 lg:col-span-3 flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreatingZone(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-brand-accent text-white font-bold hover:bg-brand-accent/90 shadow-sm"
                >
                  Salvar Zona
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Zones Selector & Actions Bar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">
              Zonas:
            </span>
            {zones.length === 0 && !loading && (
              <span className="text-xs text-slate-400 italic">Nenhuma zona cadastrada. Clique em "Criar Nova Zona".</span>
            )}
            {zones.map((z) => (
              <button
                key={z.id}
                onClick={() => setSelectedZoneId(z.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 ${
                  selectedZoneId === z.id
                    ? "bg-brand-accent text-white shadow-sm"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                <MapPin size={14} />
                {z.name}
              </button>
            ))}
          </div>

          {currentZone && (
            <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
              <button
                onClick={handleSimulateTestOrders}
                disabled={isSimulatingOS}
                title="Adiciona 10 OS e 10 clientes simulados nesta zona para testar a regra de anonimização"
                className="px-3 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-xs font-bold transition flex items-center gap-1"
              >
                <Sparkles size={14} />
                {isSimulatingOS ? "Gerando..." : "Simular 10 OS (Teste)"}
              </button>
              <button
                onClick={() => handleDeleteZone(currentZone.id)}
                className="p-2 rounded-lg text-rose-500 hover:bg-rose-500/10 transition"
                title="Eliminar Zona"
              >
                <Trash2 size={16} />
              </button>
            </div>
          )}
        </div>

        {/* Main Workspace for Selected Zone */}
        {currentZone ? (
          <div className="space-y-6">
            {/* Status & Eligibility Banner */}
            <div
              className={`p-5 rounded-2xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${
                currentAnalytics?.isEligibleForReport
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200"
                  : "bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200"
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold ${
                    currentAnalytics?.isEligibleForReport
                      ? "bg-emerald-500 text-white"
                      : "bg-amber-500 text-white"
                  }`}
                >
                  {currentAnalytics?.isEligibleForReport ? <CheckCircle2 size={24} /> : <Lock size={22} />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black tracking-tight">
                      {currentAnalytics?.isEligibleForReport
                        ? "Relatório de Zona Desbloqueado (100% Anonimizado)"
                        : "Relatório Bloqueado — Dados Insuficientes"}
                    </h3>
                  </div>
                  <p className="text-xs opacity-90 mt-0.5">
                    {currentAnalytics?.isEligibleForReport
                      ? `Zona com volume representativo (${currentAnalytics.totalServiceOrders} OS e ${currentAnalytics.totalUniqueClients} clientes únicos). Indicadores liberados para exportação.`
                      : `A regra de k-anonimidade exige no mínimo 10 OS e 10 clientes únicos para libertar o briefing. Registos atuais: ${currentAnalytics?.totalServiceOrders || 0} OS / ${currentAnalytics?.totalUniqueClients || 0} Clientes.`}
                  </p>
                </div>
              </div>

              {currentAnalytics?.isEligibleForReport ? (
                <button
                  onClick={() => setShowBriefingModal(true)}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition flex items-center gap-2 shadow-sm shrink-0"
                >
                  <Copy size={15} /> Gerar Briefing de Campanha
                </button>
              ) : (
                <button
                  onClick={handleSimulateTestOrders}
                  disabled={isSimulatingOS}
                  className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition flex items-center gap-2 shadow-sm shrink-0"
                >
                  <Sparkles size={15} /> Adicionar 10 OS de Teste
                </button>
              )}
            </div>

            {/* Grid Layout: Left Map + Right Ine Data & Aggregates */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Map View Card */}
              <div className="lg:col-span-1 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <MapPin className="text-brand-accent" size={16} /> Mapa da Zona Geográfica
                  </h3>
                  <span className="text-[11px] font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-full">
                    Raio: {currentZone.radiusKm} km
                  </span>
                </div>

                <div className="h-72 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 relative">
                  <MapContainer
                    center={[currentZone.center.lat, currentZone.center.lng]}
                    zoom={12}
                    scrollWheelZoom={false}
                    className="h-full w-full z-0"
                  >
                    <TileLayer
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      attribution="&copy; OpenStreetMap"
                    />
                    <Marker position={[currentZone.center.lat, currentZone.center.lng]}>
                      <Popup>
                        <div className="p-1 text-xs">
                          <b>{currentZone.name}</b>
                          <br />
                          Fonte: {currentZone.centerSource}
                          <br />
                          Raio: {currentZone.radiusKm} km
                        </div>
                      </Popup>
                    </Marker>
                    <Circle
                      center={[currentZone.center.lat, currentZone.center.lng]}
                      radius={currentZone.radiusKm * 1000}
                      pathOptions={{
                        color: currentAnalytics?.isEligibleForReport ? "#10b981" : "#f59e0b",
                        fillColor: currentAnalytics?.isEligibleForReport ? "#10b981" : "#f59e0b",
                        fillOpacity: 0.15,
                      }}
                    />
                  </MapContainer>
                </div>

                <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1 pt-1">
                  <p><b>Centro:</b> Lat {currentZone.center.lat.toFixed(4)}, Lng {currentZone.center.lng.toFixed(4)}</p>
                  <p><b>Fonte das Coordenadas:</b> {currentZone.centerSource === "manual_pin" ? "Pin Geométrico Manual" : "Endereço Público Geocodificado"}</p>
                </div>
              </div>

              {/* Ine Socioeconomic Profile Card */}
              <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Building2 className="text-brand-accent" size={18} /> Perfil Socioeconómico INE (Dados Públicos)
                  </h3>
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    Comuna: {currentIneCommune?.communeName || "Desconhecida"}
                  </span>
                </div>

                {currentIneCommune ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                    <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                      <p className="text-slate-400 font-bold uppercase text-[10px]">Classe Socioeconómica</p>
                      <p className="text-base font-black text-brand-accent mt-0.5">
                        Classe {currentIneCommune.socioEconomicClass}
                      </p>
                    </div>

                    <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                      <p className="text-slate-400 font-bold uppercase text-[10px]">População Estimada</p>
                      <p className="text-base font-black text-slate-800 dark:text-slate-100 mt-0.5">
                        {currentIneCommune.estimatedPopulation.toLocaleString("pt-AO")} hab.
                      </p>
                    </div>

                    <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                      <p className="text-slate-400 font-bold uppercase text-[10px]">Rendimento Mensal Médio</p>
                      <p className="text-base font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {currentIneCommune.avgMonthlyIncomeKz.toLocaleString("pt-AO")} Kz
                      </p>
                    </div>

                    <div className="col-span-2 sm:col-span-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                      <p className="text-slate-400 font-bold uppercase text-[10px]">Predominância Habitacional</p>
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-0.5">
                        {currentIneCommune.housingTypePredominance}
                      </p>
                      {currentIneCommune.notes && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 italic">
                          "{currentIneCommune.notes}"
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">Sem informação INE configurada para esta comuna.</p>
                )}
              </div>
            </div>

            {/* Aggregated Market Statistics (Only Visible / Detailed when Eligible) */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <BarChart3 className="text-brand-accent" size={20} /> Estatísticas Agregadas da Base Interna
                </h3>
                <span className="text-xs font-bold text-slate-400">
                  k-Anonimidade (k=3 aplicado a todas as categorias)
                </span>
              </div>

              {currentAnalytics?.isEligibleForReport ? (
                <div className="space-y-6">
                  {/* Summary Metric Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <p className="text-slate-400 font-bold uppercase text-[10px]">Volume de Ordens de Serviço</p>
                      <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                        {currentAnalytics.totalServiceOrders}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">Total de reparações efetuadas na zona</p>
                    </div>

                    <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <p className="text-slate-400 font-bold uppercase text-[10px]">Clientes Únicos Registados</p>
                      <p className="text-2xl font-black text-brand-accent mt-1">
                        {currentAnalytics.totalUniqueClients}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">Regra dos 10 clientes cumprida</p>
                    </div>

                    <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <p className="text-slate-400 font-bold uppercase text-[10px]">Ticket Médio de Serviço</p>
                      <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                        {currentAnalytics.averageServiceValue.toLocaleString("pt-AO")} Kz
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">Média por reparação na zona</p>
                    </div>
                  </div>

                  {/* Charts Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Equipment Types Chart */}
                    <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-3">
                      <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Distribuição por Tipo de Equipamento (k &ge; 3)
                      </h4>
                      <div className="h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={equipmentChartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                            <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" />
                            <YAxis tick={{ fontSize: 10 }} />
                            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                            <Bar dataKey="val" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    {/* Brands Distribution Chart */}
                    <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-3">
                      <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Marcas Predominantes na Zona (k &ge; 3)
                      </h4>
                      <div className="h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={brandChartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                            <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" />
                            <YAxis tick={{ fontSize: 10 }} />
                            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                            <Bar dataKey="val" fill="#10b981" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center space-y-3 bg-slate-50 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
                    <Lock size={24} />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Estatísticas Detalhadas Bloqueadas por Anonimização
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Para garantir que nenhum comportamento individual de cliente possa ser deduzido, os gráficos só são exibidos quando a zona atingir pelo menos 10 ordens de serviço de 10 clientes distintos.
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-12 text-center space-y-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
            <MapPin className="mx-auto text-slate-300 dark:text-slate-600" size={40} />
            <h3 className="text-base font-bold text-slate-700 dark:text-slate-300">
              Nenhuma Zona Selecionada
            </h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Selecione uma zona existente acima ou crie uma nova zona para iniciar a análise de inteligência de mercado.
            </p>
          </div>
        )}
      </div>

      {/* Briefing Modal */}
      {showBriefingModal && currentZone && currentAnalytics && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
              <div className="flex items-center gap-2">
                <Sparkles className="text-brand-accent" size={20} />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Briefing de Campanha de Marketing — Meta Ads / Google Ads
                </h3>
              </div>
              <button
                onClick={() => setShowBriefingModal(false)}
                className="text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                Fechar
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-5 overflow-y-auto font-mono text-xs bg-slate-950 text-emerald-400 leading-relaxed whitespace-pre-wrap selection:bg-emerald-800">
              {generateCampaignBriefingText(currentZone, currentAnalytics, currentIneCommune)}
            </div>

            {/* Modal Actions Footer */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900">
              <span className="text-[11px] text-slate-400 font-sans">
                {copiedBriefing ? "✔ Copiado para a área de transferência!" : "Pronto para colar no Ads Manager."}
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownloadBriefing}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
                >
                  <Download size={14} /> Descarregar TXT
                </button>
                <button
                  onClick={handleCopyBriefing}
                  className="px-4 py-2 rounded-xl bg-brand-accent hover:bg-brand-accent/90 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
                >
                  <Copy size={14} /> {copiedBriefing ? "Copiado!" : "Copiar Briefing"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
