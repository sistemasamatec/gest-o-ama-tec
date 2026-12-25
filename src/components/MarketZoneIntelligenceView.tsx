import React, { useState, useEffect, useMemo, useCallback } from "react";
import { toast } from "sonner";
import {
  MapPin,
  ShieldCheck,
  Lock,
  Plus,
  Compass,
  Building2,
  BarChart3,
  Copy,
  Download,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  RefreshCw,
  Trash2,
  Pencil,
} from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";

import { db, auth } from "../firebase";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  deleteDoc,
  query,
  getDocs,
  orderBy,
  limit,
} from "firebase/firestore";
import {
  Zone,
  IneCommuneData,
  ServiceOrder,
  Client,
  Booking,
  ServiceSchedule,
} from "../types";
import { normalizeRole } from "../utils/rbac";
import {
  PUBLIC_REFERENCE_LOCATIONS,
  computeZoneAnalytics,
  generateCampaignBriefingText,
  isValidLatLng,
  filterRecordsByPeriod,
  getZonePeriodLabel,
  buildZoneComparisonRows,
  type ZonePeriodFilter,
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
    <div className={`min-h-full p-2 sm:p-4 animate-pulse bg-transparent ${darkMode ? "text-slate-100" : "text-slate-900"}`}>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Header Skeleton */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-card p-6 rounded-2xl">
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

const ZONE_ANALYTICS_FETCH_LIMIT = 1000;

function MapViewportUpdater({ lat, lng, radiusKm }: { lat: number; lng: number; radiusKm: number }) {
  const map = useMap();

  useEffect(() => {
    if (!isValidLatLng(lat, lng)) return;
    const circleBounds = L.latLng(lat, lng).toBounds(Math.max(500, radiusKm * 2000));
    map.fitBounds(circleBounds, { padding: [24, 24], maxZoom: 15, animate: true });
  }, [map, lat, lng, radiusKm]);

  return null;
}

export function MarketZoneIntelligenceView({
  currentUserData,
  darkMode,
  serviceOrders,
  clients,
  loading: externalLoading,
}: MarketZoneIntelligenceViewProps) {
  const [zones, setZones] = useState<Zone[]>([]);
  const [ineCommunes, setIneCommunes] = useState<IneCommuneData[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  // Full bounded snapshot for accurate zone ads analytics (avoids global 100 OS truncation)
  const [fullOrders, setFullOrders] = useState<ServiceOrder[] | null>(null);
  const [fullClients, setFullClients] = useState<Client[] | null>(null);
  const [fullBookings, setFullBookings] = useState<Booking[]>([]);
  const [fullSchedules, setFullSchedules] = useState<ServiceSchedule[]>([]);
  const [isRefreshingData, setIsRefreshingData] = useState(false);
  const [ordersCapReached, setOrdersCapReached] = useState(false);
  const [clientsCapReached, setClientsCapReached] = useState(false);
  const [bookingsCapReached, setBookingsCapReached] = useState(false);
  const [schedulesCapReached, setSchedulesCapReached] = useState(false);
  const [periodFilter, setPeriodFilter] = useState<ZonePeriodFilter>("all");

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);
    return () => clearTimeout(timer);
  }, []);

  // Create / Edit Zone Form State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [isSavingZone, setIsSavingZone] = useState(false);
  const [newZoneName, setNewZoneName] = useState("");
  const [newZoneLat, setNewZoneLat] = useState<number>(-8.9189);
  const [newZoneLng, setNewZoneLng] = useState<number>(13.1856);
  const [newZoneRadius, setNewZoneRadius] = useState<number>(3);
  const [newZoneCenterSource, setNewZoneCenterSource] = useState<"public_geocode" | "manual_pin">("public_geocode");
  const [newZoneComunaId, setNewZoneComunaId] = useState<string>("");
  const [selectedPublicLocation, setSelectedPublicLocation] = useState<string>(PUBLIC_REFERENCE_LOCATIONS[0].name);

  // Delete confirmation modal state (replaces window.confirm)
  const [zoneToDelete, setZoneToDelete] = useState<Zone | null>(null);
  const [isDeletingZone, setIsDeletingZone] = useState(false);

  // Briefing Modal State
  const [showBriefingModal, setShowBriefingModal] = useState(false);
  const [copiedBriefing, setCopiedBriefing] = useState(false);

  // Check user permissions using normalizeRole (supports role/perfil/funcao/profile + accents)
  const rawRoleValue =
    currentUserData?.role ||
    currentUserData?.perfil ||
    currentUserData?.funcao ||
    currentUserData?.profile ||
    "";
  const normalizedRole = normalizeRole(rawRoleValue);
  const isLegacyMarketingRole = String(rawRoleValue).trim().toLowerCase() === "marketing";
  const isSuperAdmin = Boolean(currentUserData?.isSuperAdmin);
  const hasAccess =
    normalizedRole === "admin" ||
    normalizedRole === "gerente" ||
    isLegacyMarketingRole ||
    isSuperAdmin;

  const fetchAnalyticsDataset = useCallback(async () => {
    if (!auth.currentUser) return;
    setIsRefreshingData(true);
    try {
      const [ordersSnap, clientsSnap, bookingsSnap, schedulesSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, "serviceOrders"),
            orderBy("createdAt", "desc"),
            limit(ZONE_ANALYTICS_FETCH_LIMIT)
          )
        ),
        getDocs(
          query(
            collection(db, "clients"),
            orderBy("createdAt", "desc"),
            limit(ZONE_ANALYTICS_FETCH_LIMIT)
          )
        ),
        getDocs(
          query(
            collection(db, "bookings"),
            orderBy("createdAt", "desc"),
            limit(ZONE_ANALYTICS_FETCH_LIMIT)
          )
        ),
        getDocs(
          query(
            collection(db, "serviceSchedules"),
            orderBy("createdAt", "desc"),
            limit(ZONE_ANALYTICS_FETCH_LIMIT)
          )
        ),
      ]);

      setFullOrders(ordersSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as ServiceOrder));
      setFullClients(clientsSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Client));
      setFullBookings(bookingsSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Booking));
      setFullSchedules(schedulesSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as ServiceSchedule));
      setOrdersCapReached(ordersSnap.size >= ZONE_ANALYTICS_FETCH_LIMIT);
      setClientsCapReached(clientsSnap.size >= ZONE_ANALYTICS_FETCH_LIMIT);
      setBookingsCapReached(bookingsSnap.size >= ZONE_ANALYTICS_FETCH_LIMIT);
      setSchedulesCapReached(schedulesSnap.size >= ZONE_ANALYTICS_FETCH_LIMIT);
      setDataError(null);
    } catch (err: any) {
      console.error("[ZoneIntelligence] Error loading analytics dataset:", err);
      setDataError("Não foi possível carregar o histórico completo de OS/clientes/agendamentos. A mostrar apenas os registos em memória.");
    } finally {
      setIsRefreshingData(false);
    }
  }, []);

  // Load Zones from Firestore when authenticated (stable subscription without selectedZoneId dep)
  useEffect(() => {
    if (!hasAccess) {
      setLoading(false);
      setIsInitialLoading(false);
      return;
    }

    let unsubSnapshot: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (unsubSnapshot) {
        unsubSnapshot();
        unsubSnapshot = null;
      }

      if (user) {
        const unsubscribe = onSnapshot(
          query(collection(db, "zones"), limit(100)),
          (snapshot) => {
            const zoneList: Zone[] = [];
            snapshot.forEach((docSnap) => {
              const data = docSnap.data();
              if (!isValidLatLng(data.center?.lat, data.center?.lng)) return;
              zoneList.push({
                id: docSnap.id,
                name: data.name || "Zona Sem Nome",
                center: { lat: data.center.lat, lng: data.center.lng },
                radiusKm: typeof data.radiusKm === "number" && data.radiusKm > 0 ? data.radiusKm : 3,
                centerSource: data.centerSource || "manual_pin",
                comunaId: typeof data.comunaId === "string" ? data.comunaId : "",
                companyId: data.companyId || "amatec",
                branchId: data.branchId,
                createdAt: data.createdAt || "",
                createdByUid: data.createdByUid,
                createdByName: data.createdByName,
                updatedAt: data.updatedAt,
                updatedByUid: data.updatedByUid,
                updatedByName: data.updatedByName,
              });
            });

            zoneList.sort((a, b) => a.name.localeCompare(b.name, "pt-AO"));
            setZones(zoneList);
            setSelectedZoneId((prev) => {
              if (prev && zoneList.some((z) => z.id === prev)) return prev;
              return zoneList.length > 0 ? zoneList[0].id : null;
            });
            setDataError(null);
            setLoading(false);
            setIsInitialLoading(false);
          },
          (error) => {
            console.error("[ZoneIntelligence] Error fetching zones:", error);
            setDataError("Erro ao carregar zonas do Firestore. Verifique as suas permissões de gestão.");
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
  }, [hasAccess]);

  // Load real INE Communes from Firestore (no fake/estimated fallbacks)
  useEffect(() => {
    if (!hasAccess) return;

    let unsubSnapshot: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (unsubSnapshot) {
        unsubSnapshot();
        unsubSnapshot = null;
      }

      if (user) {
        const unsubscribe = onSnapshot(
          query(collection(db, "ineCommunes"), limit(100)),
          (snapshot) => {
            const list: IneCommuneData[] = [];
            snapshot.forEach((docSnap) => {
              const d = docSnap.data();
              if (!d.communeName) return;
              list.push({
                id: docSnap.id,
                communeName: String(d.communeName),
                municipalityName: d.municipalityName ? String(d.municipalityName) : undefined,
                provinceName: d.provinceName ? String(d.provinceName) : undefined,
                socioEconomicClass: d.socioEconomicClass || undefined,
                estimatedPopulation:
                  typeof d.estimatedPopulation === "number" && d.estimatedPopulation > 0
                    ? d.estimatedPopulation
                    : undefined,
                avgMonthlyIncomeKz:
                  typeof d.avgMonthlyIncomeKz === "number" && d.avgMonthlyIncomeKz > 0
                    ? d.avgMonthlyIncomeKz
                    : undefined,
                housingTypePredominance: d.housingTypePredominance
                  ? String(d.housingTypePredominance)
                  : undefined,
                notes: d.notes ? String(d.notes) : undefined,
              });
            });
            setIneCommunes(list);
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
  }, [hasAccess]);

  // Fetch bounded full dataset once on mount for authorized users
  useEffect(() => {
    if (!hasAccess) return;
    fetchAnalyticsDataset();
  }, [hasAccess, fetchAnalyticsDataset]);

  const effectiveOrders = fullOrders ?? serviceOrders;
  const effectiveClients = fullClients ?? clients;

  const filteredOrders = useMemo(
    () => filterRecordsByPeriod(effectiveOrders, periodFilter),
    [effectiveOrders, periodFilter]
  );

  const filteredBookings = useMemo(
    () => filterRecordsByPeriod(fullBookings, periodFilter),
    [fullBookings, periodFilter]
  );

  const filteredSchedules = useMemo(
    () => filterRecordsByPeriod(fullSchedules, periodFilter),
    [fullSchedules, periodFilter]
  );

  const periodLabel = useMemo(() => getZonePeriodLabel(periodFilter), [periodFilter]);

  const zoneComparisonRows = useMemo(
    () =>
      buildZoneComparisonRows(
        zones,
        filteredOrders,
        effectiveClients,
        ineCommunes,
        filteredBookings,
        filteredSchedules
      ),
    [zones, filteredOrders, effectiveClients, ineCommunes, filteredBookings, filteredSchedules]
  );

  const currentZone = useMemo(() => {
    return zones.find((z) => z.id === selectedZoneId) || null;
  }, [zones, selectedZoneId]);

  const currentAnalytics = useMemo(() => {
    if (!currentZone) return null;
    const row = zoneComparisonRows.find((r) => r.zone.id === currentZone.id);
    if (row) return row.analytics;
    return computeZoneAnalytics(
      currentZone,
      filteredOrders,
      effectiveClients,
      zones,
      ineCommunes,
      filteredBookings,
      filteredSchedules
    );
  }, [currentZone, zoneComparisonRows, filteredOrders, effectiveClients, zones, ineCommunes, filteredBookings, filteredSchedules]);

  const currentIneCommune = useMemo(() => {
    if (!currentZone) return undefined;
    return ineCommunes.find((c) => c.id === currentZone.comunaId);
  }, [currentZone, ineCommunes]);

  const openCreateForm = () => {
    setEditingZoneId(null);
    setNewZoneName("");
    setNewZoneCenterSource("public_geocode");
    setSelectedPublicLocation(PUBLIC_REFERENCE_LOCATIONS[0].name);
    setNewZoneLat(PUBLIC_REFERENCE_LOCATIONS[0].lat);
    setNewZoneLng(PUBLIC_REFERENCE_LOCATIONS[0].lng);
    setNewZoneRadius(3);
    setNewZoneComunaId("");
    setIsFormOpen(true);
  };

  const openEditForm = (zone: Zone) => {
    setEditingZoneId(zone.id);
    setNewZoneName(zone.name);
    setNewZoneCenterSource(zone.centerSource || "manual_pin");
    setNewZoneLat(zone.center.lat);
    setNewZoneLng(zone.center.lng);
    setNewZoneRadius(zone.radiusKm);
    setNewZoneComunaId(zone.comunaId || "");
    const matchedRef = PUBLIC_REFERENCE_LOCATIONS.find(
      (loc) => Math.abs(loc.lat - zone.center.lat) < 0.001 && Math.abs(loc.lng - zone.center.lng) < 0.001
    );
    if (matchedRef) {
      setSelectedPublicLocation(matchedRef.name);
    }
    setIsFormOpen(true);
  };

  const handlePublicLocationChange = (name: string) => {
    setSelectedPublicLocation(name);
    const found = PUBLIC_REFERENCE_LOCATIONS.find((l) => l.name === name);
    if (found) {
      setNewZoneLat(found.lat);
      setNewZoneLng(found.lng);
    }
  };

  // Create or Edit Zone handler with authorship metadata & strict validation
  const handleSaveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newZoneName.trim();
    if (!trimmedName) {
      toast.warning("Por favor introduza o nome da zona.");
      return;
    }

    const lat = Number(newZoneLat);
    const lng = Number(newZoneLng);
    const radiusKm = Number(newZoneRadius);

    if (!isValidLatLng(lat, lng)) {
      toast.error("Coordenadas inválidas. Latitude deve estar entre -90 e 90 e Longitude entre -180 e 180.");
      return;
    }

    if (!Number.isFinite(radiusKm) || radiusKm < 0.5 || radiusKm > 50) {
      toast.error("O raio de cobertura deve estar entre 0,5 km e 50 km.");
      return;
    }

    if (!auth.currentUser) {
      toast.error("Sessão não autenticada. Aguarde a autenticação do sistema.");
      return;
    }

    const actorUid = auth.currentUser.uid;
    const actorName =
      currentUserData?.name ||
      currentUserData?.displayName ||
      auth.currentUser.displayName ||
      auth.currentUser.email ||
      "Gestor";
    const nowIso = new Date().toISOString();

    setIsSavingZone(true);
    try {
      const payload = {
        name: trimmedName,
        center: { lat, lng },
        radiusKm,
        centerSource: newZoneCenterSource,
        comunaId: newZoneComunaId,
        companyId: currentUserData?.companyId || "amatec",
        updatedAt: nowIso,
        updatedByUid: actorUid,
        updatedByName: actorName,
      };

      if (editingZoneId) {
        await updateDoc(doc(db, "zones", editingZoneId), payload);
        toast.success("Zona atualizada com sucesso!");
      } else {
        const docRef = await addDoc(collection(db, "zones"), {
          ...payload,
          createdAt: nowIso,
          createdByUid: actorUid,
          createdByName: actorName,
        });
        setSelectedZoneId(docRef.id);
        toast.success("Zona criada com sucesso!");
      }

      setIsFormOpen(false);
      setEditingZoneId(null);
      setNewZoneName("");
    } catch (err: any) {
      console.error("[ZoneIntelligence] Error saving zone:", err);
      toast.error(`Erro ao guardar zona: ${err.message || err}`);
    } finally {
      setIsSavingZone(false);
    }
  };

  // Delete Zone handler (via in-app confirmation modal)
  const handleConfirmDeleteZone = async () => {
    if (!zoneToDelete) return;
    if (!auth.currentUser) {
      toast.error("Sessão não autenticada.");
      return;
    }

    setIsDeletingZone(true);
    try {
      await deleteDoc(doc(db, "zones", zoneToDelete.id));
      if (selectedZoneId === zoneToDelete.id) {
        setSelectedZoneId(null);
      }
      toast.success(`Zona "${zoneToDelete.name}" eliminada com sucesso!`);
      setZoneToDelete(null);
    } catch (err: any) {
      console.error("[ZoneIntelligence] Error deleting zone:", err);
      toast.error(`Erro ao eliminar zona: ${err.message || err}`);
    } finally {
      setIsDeletingZone(false);
    }
  };

  const copyToClipboard = async (text: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(successMessage);
      return true;
    } catch {
      toast.error("Não foi possível copiar para a área de transferência.");
      return false;
    }
  };

  const handleCopyBriefing = async () => {
    if (!currentZone || !currentAnalytics) return;
    const text = generateCampaignBriefingText(currentZone, currentAnalytics, currentIneCommune, periodLabel);
    const ok = await copyToClipboard(text, "Briefing copiado para a área de transferência!");
    if (ok) {
      setCopiedBriefing(true);
      setTimeout(() => setCopiedBriefing(false), 3000);
    }
  };

  const handleCopyCoordinates = async () => {
    if (!currentZone) return;
    const text = `${currentZone.name}: ${currentZone.center.lat.toFixed(4)}, ${currentZone.center.lng.toFixed(4)} (Raio: ${currentZone.radiusKm} km)`;
    await copyToClipboard(text, "Coordenadas e raio copiados para os anúncios!");
  };

  const handleDownloadBriefing = () => {
    if (!currentZone || !currentAnalytics) return;
    const text = generateCampaignBriefingText(currentZone, currentAnalytics, currentIneCommune, periodLabel);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `briefing_campanha_${currentZone.name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.txt`;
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
          O módulo de Inteligência de Mercado por Zona está disponível apenas para perfis de <b>Administrador</b> e <b>Gerente</b>.
        </p>
      </div>
    );
  }

  const isLoading = externalLoading !== undefined ? externalLoading : (loading || isInitialLoading);

  if (isLoading) {
    return <MarketZoneIntelligenceSkeleton darkMode={darkMode} />;
  }

  const equipmentChartData = currentAnalytics
    ? Object.entries(currentAnalytics.equipmentTypeCounts)
        .map(([name, val]) => ({ name, val }))
        .sort((a, b) => b.val - a.val)
    : [];

  const brandChartData = currentAnalytics
    ? Object.entries(currentAnalytics.brandCounts)
        .map(([name, val]) => ({ name, val }))
        .sort((a, b) => b.val - a.val)
    : [];

  const statusChartData = currentAnalytics
    ? Object.entries(currentAnalytics.budgetStatusCounts)
        .map(([name, val]) => ({ name, val }))
        .sort((a, b) => b.val - a.val)
    : [];

  const channelChartData = currentAnalytics?.channelCounts
    ? Object.entries(currentAnalytics.channelCounts)
        .map(([name, val]) => ({ name, val }))
        .sort((a, b) => b.val - a.val)
    : [];

  const cappedCollections = [
    ordersCapReached ? "OS" : null,
    clientsCapReached ? "clientes" : null,
    bookingsCapReached ? "agendamentos (/agendar)" : null,
    schedulesCapReached ? "agenda interna" : null,
  ].filter(Boolean) as string[];

  const formatDateTime = (iso?: string) => {
    if (!iso) return "";
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso;
    return parsed.toLocaleDateString("pt-AO", { day: "2-digit", month: "2-digit", year: "numeric" });
  };

  return (
    <div className={`min-h-full p-2 sm:p-4 bg-transparent ${darkMode ? "text-slate-100" : "text-slate-900"}`}>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Banner & Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-card p-6 rounded-2xl">
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-brand-accent/10 text-brand-accent">
                Segmentação de Anúncios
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
              Análise agregada e anonimizada de pedidos reais (OS, /agendar e agenda interna) por zona geográfica para segmentar campanhas Meta Ads e Google Ads.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={fetchAnalyticsDataset}
              disabled={isRefreshingData}
              className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition flex items-center gap-1.5"
              title="Recarregar OS e clientes reais para atualizar os indicadores das zonas"
            >
              <RefreshCw size={14} className={isRefreshingData ? "animate-spin" : ""} />
              Atualizar
            </button>
            <button
              onClick={openCreateForm}
              className="px-4 py-2.5 rounded-xl bg-brand-accent hover:bg-brand-accent/90 text-white text-xs font-bold transition flex items-center gap-2 shadow-sm"
            >
              <Plus size={16} /> Nova Zona
            </button>
          </div>
        </div>

        {/* Alerts */}
        {dataError && (
          <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0" />
            <span>{dataError}</span>
          </div>
        )}

        {isLegacyMarketingRole && !normalizedRole && (
          <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0" />
            <span>
              O perfil <b>marketing</b> ainda não tem leitura configurada para clientes/OS no sistema. Peça a um administrador ou gerente para validar os dados.
            </span>
          </div>
        )}

        {cappedCollections.length > 0 && (
          <div className="p-3 rounded-xl border border-blue-500/20 bg-blue-500/5 text-blue-800 dark:text-blue-200 text-[11px] flex items-center gap-2">
            <AlertTriangle size={14} className="shrink-0" />
            <span>
              Análise limitada aos {ZONE_ANALYTICS_FETCH_LIMIT} registos mais recentes de {cappedCollections.join(", ")}.
            </span>
          </div>
        )}

        {/* Privacy & Methodology Guarantee Card */}
        <div className="bg-slate-900 text-slate-200 p-4 rounded-xl border border-slate-800 text-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-inner">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck size={20} />
            </div>
            <div>
              <p className="font-bold text-slate-100">Garantia de Anonimização & Qualidade para Anúncios</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                • Só liberta briefing por zona com <b>mínimo 10 pedidos reais e 10 clientes diferentes</b> (exclui testes e anulados).
                • Categorias &lt; 3 agrupadas/suprimidas (<b>k=3</b>, incluindo "Outros" &lt; 3).
                • <b>Isolamento total</b> de dados de ponto de técnicos (geo_attendance).
                • Nenhum dado pessoal (PII) é exposto ou exportado.
              </p>
            </div>
          </div>
        </div>

        {/* Create / Edit Zone Form */}
        {isFormOpen && (
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-brand-accent/30 shadow-lg space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <MapPin className="text-brand-accent" size={18} />
                {editingZoneId ? "Editar Zona Geográfica" : "Configurar Nova Zona Geográfica"}
              </h3>
              <button
                onClick={() => {
                  setIsFormOpen(false);
                  setEditingZoneId(null);
                }}
                className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold"
              >
                Cancelar
              </button>
            </div>

            <form onSubmit={handleSaveZone} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">Nome da Zona *</label>
                <input
                  type="text"
                  placeholder="Ex: Talatona Centro / Kilamba"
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
                  onChange={(e) => setNewZoneCenterSource(e.target.value as "public_geocode" | "manual_pin")}
                  className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 font-medium outline-none focus:border-brand-accent"
                >
                  <option value="public_geocode">Marco Público de Referência</option>
                  <option value="manual_pin">Pin Geométrico Manual (Lat / Lng)</option>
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
                    <label className="font-bold text-slate-700 dark:text-slate-300">Latitude Central (-90 a 90)</label>
                    <input
                      type="number"
                      step="0.0001"
                      min="-90"
                      max="90"
                      value={newZoneLat}
                      onChange={(e) => setNewZoneLat(Number(e.target.value))}
                      className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 font-medium outline-none focus:border-brand-accent"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">Longitude Central (-180 a 180)</label>
                    <input
                      type="number"
                      step="0.0001"
                      min="-180"
                      max="180"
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
                <label className="font-bold text-slate-700 dark:text-slate-300">Comuna de Referência (opcional)</label>
                <select
                  value={newZoneComunaId}
                  onChange={(e) => setNewZoneComunaId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 font-medium outline-none focus:border-brand-accent"
                >
                  <option value="">Nenhuma (usar só dados reais das OS)</option>
                  {ineCommunes.map((com) => (
                    <option key={com.id} value={com.id}>
                      {com.communeName}
                      {com.municipalityName ? ` (${com.municipalityName})` : ""}
                      {com.socioEconomicClass ? ` - Classe ${com.socioEconomicClass}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 lg:col-span-3 flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsFormOpen(false);
                    setEditingZoneId(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingZone}
                  className="px-5 py-2 rounded-xl bg-brand-accent text-white font-bold hover:bg-brand-accent/90 shadow-sm disabled:opacity-60"
                >
                  {isSavingZone ? "A guardar..." : editingZoneId ? "Guardar Alterações" : "Guardar Zona"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Zones Selector, Period Filter & Actions Bar */}
        <div className="flex flex-col gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">
                Zonas:
              </span>
              {zones.length === 0 && !loading && (
                <span className="text-xs text-slate-400 italic">Nenhuma zona cadastrada. Clique em "Nova Zona".</span>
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

            <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
              <select
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value as ZonePeriodFilter)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold outline-none focus:border-brand-accent"
                aria-label="Período de análise"
              >
                <option value="all">Todo o histórico</option>
                <option value="30d">Últimos 30 dias</option>
                <option value="90d">Últimos 90 dias</option>
                <option value="365d">Últimos 12 meses</option>
              </select>

              {currentZone && (
                <>
                  <button
                    onClick={handleCopyCoordinates}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition flex items-center gap-1"
                    title="Copiar coordenadas e raio para colar no Meta Ads / Google Ads"
                  >
                    <Copy size={13} />
                    Copiar Raio
                  </button>
                  <button
                    onClick={() => openEditForm(currentZone)}
                    className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    title="Editar Zona"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    onClick={() => setZoneToDelete(currentZone)}
                    className="p-2 rounded-lg text-rose-500 hover:bg-rose-500/10 transition"
                    title="Eliminar Zona"
                  >
                    <Trash2 size={16} />
                  </button>
                </>
              )}
            </div>
          </div>

          {zoneComparisonRows.length > 0 && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 overflow-x-auto">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Comparação de Zonas ({periodLabel})
                </span>
                <span className="text-[11px] text-slate-400">
                  {zoneComparisonRows.filter((r) => r.analytics.isEligibleForReport).length} de {zoneComparisonRows.length} desbloqueadas
                </span>
              </div>
              <table className="w-full text-left text-xs min-w-[640px]">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800">
                    <th className="py-1.5 pr-3">Zona</th>
                    <th className="py-1.5 px-2">Estado</th>
                    <th className="py-1.5 px-2 text-right">Pedidos</th>
                    <th className="py-1.5 px-2 text-right">Clientes dif.</th>
                    <th className="py-1.5 px-2 text-right">Ticket médio</th>
                    <th className="py-1.5 pl-2">Destaque (k ≥ 3)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {zoneComparisonRows.map((row) => {
                    const isSelected = row.zone.id === selectedZoneId;
                    const highlight = row.analytics.isEligibleForReport
                      ? [row.topEquipment, row.topBrand].filter(Boolean).join(" • ") || "Sem destaque k ≥ 3"
                      : "Bloqueada (< 10 clientes dif.)";
                    return (
                      <tr
                        key={row.zone.id}
                        onClick={() => setSelectedZoneId(row.zone.id)}
                        className={`cursor-pointer transition ${
                          isSelected
                            ? "bg-brand-accent/10"
                            : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        }`}
                      >
                        <td className="py-2 pr-3 font-bold text-slate-800 dark:text-slate-100">
                          {row.zone.name} <span className="font-normal text-slate-400">({row.zone.radiusKm} km)</span>
                        </td>
                        <td className="py-2 px-2">
                          {row.analytics.isEligibleForReport ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                              Desbloqueada
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300">
                              Faltam {Math.max(row.missingClients, row.missingOrders)}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right font-semibold tabular-nums">
                          {row.analytics.totalServiceOrders}
                        </td>
                        <td className="py-2 px-2 text-right font-bold tabular-nums text-brand-accent">
                          {row.analytics.totalUniqueClients}
                        </td>
                        <td className="py-2 px-2 text-right tabular-nums text-slate-600 dark:text-slate-300">
                          {row.analytics.isEligibleForReport && row.analytics.averageServiceValue > 0
                            ? `${row.analytics.averageServiceValue.toLocaleString("pt-AO")} Kz`
                            : "—"}
                        </td>
                        <td className="py-2 pl-2 text-slate-500 dark:text-slate-400">
                          {highlight}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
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
                  <h3 className="text-base font-black tracking-tight">
                    {currentAnalytics?.isEligibleForReport
                      ? "Relatório de Zona Desbloqueado (100% Anonimizado)"
                      : "Relatório Bloqueado — Dados Reais Insuficientes"}
                  </h3>
                  <p className="text-xs opacity-90 mt-0.5">
                    {currentAnalytics?.isEligibleForReport
                      ? `Zona com volume representativo (${currentAnalytics.totalServiceOrders} pedidos reais de ${currentAnalytics.totalUniqueClients} clientes diferentes). Indicadores liberados para anúncios.`
                      : `A regra exige no mínimo 10 pedidos reais de 10 clientes diferentes (OS + agendamentos não duplicados). Registos atuais: ${currentAnalytics?.totalServiceOrders || 0} pedidos / ${currentAnalytics?.totalUniqueClients || 0} clientes diferentes.`}
                  </p>
                  {currentAnalytics && (
                    <p className="text-[11px] opacity-80 mt-1">
                      Origem: <b>{currentAnalytics.serviceOrdersCount || 0}</b> OS •{" "}
                      <b>{currentAnalytics.bookingsCount || 0}</b> agendamentos online (/agendar) •{" "}
                      <b>{currentAnalytics.schedulesCount || 0}</b> agenda interna
                      {(currentAnalytics.excludedOrdersCount || 0) > 0 && (
                        <> • Excluídas: <b>{currentAnalytics.excludedOrdersCount}</b> (teste/simulação ou anuladas)</>
                      )}
                    </p>
                  )}
                  {currentAnalytics && !currentAnalytics.isEligibleForReport && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 max-w-md">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider">
                          <span>Pedidos reais</span>
                          <span>{Math.min(10, currentAnalytics.totalServiceOrders)} / 10</span>
                        </div>
                        <div className="h-2 rounded-full bg-amber-500/20 overflow-hidden">
                          <div
                            className="h-full bg-amber-500 rounded-full transition-all"
                            style={{ width: `${Math.min(100, (currentAnalytics.totalServiceOrders / 10) * 100)}%` }}
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider">
                          <span>Clientes diferentes</span>
                          <span>{Math.min(10, currentAnalytics.totalUniqueClients)} / 10</span>
                        </div>
                        <div className="h-2 rounded-full bg-amber-500/20 overflow-hidden">
                          <div
                            className="h-full bg-amber-500 rounded-full transition-all"
                            style={{ width: `${Math.min(100, (currentAnalytics.totalUniqueClients / 10) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  )}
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
                  onClick={() => openEditForm(currentZone)}
                  className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition flex items-center gap-2 shadow-sm shrink-0"
                >
                  <Pencil size={15} /> Ajustar Zona / Raio
                </button>
              )}
            </div>

            {/* Grid Layout: Left Map + Right INE Data & Aggregates */}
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
                    <MapViewportUpdater
                      lat={currentZone.center.lat}
                      lng={currentZone.center.lng}
                      radiusKm={currentZone.radiusKm}
                    />
                    <TileLayer
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      attribution="&copy; OpenStreetMap"
                    />
                    <Marker position={[currentZone.center.lat, currentZone.center.lng]}>
                      <Popup>
                        <div className="p-1 text-xs">
                          <b>{currentZone.name}</b>
                          <br />
                          Fonte: {currentZone.centerSource === "manual_pin" ? "Pin Manual" : "Marco Público"}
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
                  <p><b>Fonte:</b> {currentZone.centerSource === "manual_pin" ? "Pin Geométrico Manual" : "Marco Público de Referência"}</p>
                  {currentZone.createdByName && (
                    <p><b>Criada por:</b> {currentZone.createdByName} ({formatDateTime(currentZone.createdAt)})</p>
                  )}
                  {currentZone.updatedByName && currentZone.updatedAt && (
                    <p><b>Atualizada por:</b> {currentZone.updatedByName} ({formatDateTime(currentZone.updatedAt)})</p>
                  )}
                </div>
              </div>

              {/* INE Socioeconomic Profile Card (only real Firestore records — no invented values) */}
              <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 flex-wrap gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Building2 className="text-brand-accent" size={18} /> Perfil Socioeconómico INE (Base de Dados)
                  </h3>
                  {currentIneCommune && (
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">
                      Comuna: {currentIneCommune.communeName}
                    </span>
                  )}
                </div>

                {currentIneCommune ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                    {currentIneCommune.socioEconomicClass && (
                      <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                        <p className="text-slate-400 font-bold uppercase text-[10px]">Classe Socioeconómica</p>
                        <p className="text-base font-black text-brand-accent mt-0.5">
                          Classe {currentIneCommune.socioEconomicClass}
                        </p>
                      </div>
                    )}

                    {typeof currentIneCommune.estimatedPopulation === "number" && (
                      <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                        <p className="text-slate-400 font-bold uppercase text-[10px]">População</p>
                        <p className="text-base font-black text-slate-800 dark:text-slate-100 mt-0.5">
                          {currentIneCommune.estimatedPopulation.toLocaleString("pt-AO")} hab.
                        </p>
                      </div>
                    )}

                    {typeof currentIneCommune.avgMonthlyIncomeKz === "number" && (
                      <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                        <p className="text-slate-400 font-bold uppercase text-[10px]">Rendimento Mensal Médio</p>
                        <p className="text-base font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                          {currentIneCommune.avgMonthlyIncomeKz.toLocaleString("pt-AO")} Kz
                        </p>
                      </div>
                    )}

                    {(currentIneCommune.housingTypePredominance || currentIneCommune.notes) && (
                      <div className="col-span-2 sm:col-span-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                        {currentIneCommune.housingTypePredominance && (
                          <>
                            <p className="text-slate-400 font-bold uppercase text-[10px]">Predominância Habitacional</p>
                            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-0.5">
                              {currentIneCommune.housingTypePredominance}
                            </p>
                          </>
                        )}
                        {currentIneCommune.notes && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 italic">
                            "{currentIneCommune.notes}"
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">
                    Sem dados oficiais INE carregados na base de dados para esta zona. Os indicadores e o briefing usam apenas as ordens de serviço reais.
                  </p>
                )}
              </div>
            </div>

            {/* Aggregated Market Statistics */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 flex-wrap gap-2">
                <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <BarChart3 className="text-brand-accent" size={20} /> Estatísticas Agregadas da Base Real
                </h3>
                {currentAnalytics && (
                  <span className="text-xs font-bold text-slate-400">
                    Correspondência: {currentAnalytics.matchedByGpsCount || 0} GPS / {currentAnalytics.matchedByTextCount || 0} morada ou comuna
                  </span>
                )}
              </div>

              {currentAnalytics?.isEligibleForReport ? (
                <div className="space-y-6">
                  {/* Summary Metric Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <p className="text-slate-400 font-bold uppercase text-[10px]">Volume de Pedidos Reais</p>
                      <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                        {currentAnalytics.totalServiceOrders}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {currentAnalytics.serviceOrdersCount || 0} OS • {currentAnalytics.bookingsCount || 0} /agendar • {currentAnalytics.schedulesCount || 0} agenda
                      </p>
                    </div>

                    <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <p className="text-slate-400 font-bold uppercase text-[10px]">Clientes Diferentes</p>
                      <p className="text-2xl font-black text-brand-accent mt-1">
                        {currentAnalytics.totalUniqueClients}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">Regra de 10 clientes diferentes cumprida</p>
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
                  <div className={`grid grid-cols-1 md:grid-cols-2 ${channelChartData.length > 0 ? "lg:grid-cols-2" : "lg:grid-cols-3"} gap-6`}>
                    {/* Equipment Types Chart */}
                    <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-3">
                      <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Equipamentos (k &ge; 3)
                      </h4>
                      <div className="h-56 w-full">
                        {equipmentChartData.length > 0 ? (
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={equipmentChartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                              <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" />
                              <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                              <Bar dataKey="val" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        ) : (
                          <p className="text-xs text-slate-400 italic h-full flex items-center justify-center text-center">
                            Sem categorias com k &ge; 3.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Brands Distribution Chart */}
                    <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-3">
                      <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Marcas Predominantes (k &ge; 3)
                      </h4>
                      <div className="h-56 w-full">
                        {brandChartData.length > 0 ? (
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={brandChartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                              <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" />
                              <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                              <Bar dataKey="val" fill="#10b981" radius={[4, 4, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        ) : (
                          <p className="text-xs text-slate-400 italic h-full flex items-center justify-center text-center">
                            Sem marcas com k &ge; 3.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Budget / Payment Status Chart */}
                    <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-3">
                      <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Estado Orçamento / Pago (k &ge; 3)
                      </h4>
                      <div className="h-56 w-full">
                        {statusChartData.length > 0 ? (
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={statusChartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                              <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" />
                              <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                              <Bar dataKey="val" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        ) : (
                          <p className="text-xs text-slate-400 italic h-full flex items-center justify-center text-center">
                            Sem estados com k &ge; 3.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Acquisition Channels Chart */}
                    {channelChartData.length > 0 && (
                      <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-3">
                        <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          Canais de Origem (k &ge; 3)
                        </h4>
                        <div className="h-56 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={channelChartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                              <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" />
                              <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                              <Bar dataKey="val" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    )}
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
                    Para garantir que nenhum comportamento individual de cliente possa ser deduzido, os gráficos e o briefing só são libertados quando a zona atingir pelo menos 10 pedidos reais (OS + /agendar + agenda) de 10 clientes diferentes.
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
              Selecione uma zona existente acima ou crie uma nova zona para analisar os dados de anúncios.
            </p>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {zoneToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0">
                <Trash2 size={20} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Eliminar zona "{zoneToDelete.name}"?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Esta ação remove apenas a configuração geográfica da zona. Nenhum cliente ou ordem de serviço será apagado.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setZoneToDelete(null)}
                disabled={isDeletingZone}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteZone}
                disabled={isDeletingZone}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
              >
                {isDeletingZone ? "A eliminar..." : "Eliminar Zona"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Briefing Modal */}
      {showBriefingModal && currentZone && currentAnalytics && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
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

            <div className="p-5 overflow-y-auto font-mono text-xs bg-slate-950 text-emerald-400 leading-relaxed whitespace-pre-wrap selection:bg-emerald-800">
              {generateCampaignBriefingText(currentZone, currentAnalytics, currentIneCommune, periodLabel)}
            </div>

            <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900 flex-wrap gap-2">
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
