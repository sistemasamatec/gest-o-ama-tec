import React, { useState, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Clock, MapPin, Play, Pause, Square, Navigation, AlertCircle, Camera, Check, 
  Sliders, ShieldAlert, CheckCircle2, Save, Map, Compass, RefreshCw, Eye,
  Radio, Users, Activity
} from 'lucide-react';
import { 
  collection, addDoc, doc, onSnapshot, setDoc, query, where, orderBy, getDocs, limit 
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../firebase';
import { AttendanceAction, ServiceOrder, ServiceSchedule } from '../types';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { MapContainer, TileLayer, Marker, Popup, Circle, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

// Fix Leaflet icons
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
});

export interface GeoConfigState {
  lat: number;
  lng: number;
  radius: number;
  enabled: boolean;
  blockOutside: boolean;
  requirePhoto: boolean;
  address: string;
}

const DEFAULT_CONFIG: GeoConfigState = {
  lat: -8.879256,
  lng: 13.256092,
  radius: 150, // 150m
  enabled: true,
  blockOutside: false,
  requirePhoto: false,
  address: "Sede Central (Golf 2, Luanda)"
};

// Haversine formula to calculate distance in meters
function getDistanceInMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371000; // metres
  const phi1 = lat1 * Math.PI / 180;
  const phi2 = lat2 * Math.PI / 180;
  const deltaPhi = (lat2 - lat1) * Math.PI / 180;
  const deltaLambda = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

interface GeoTimeTrackingViewProps {
  currentUserData: any;
  darkMode: boolean;
  loading?: boolean;
  serviceOrders?: ServiceOrder[];
  serviceSchedules?: ServiceSchedule[];
}

export function GeoTimeTrackingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Top Header & Tab Navigation Skeleton */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-700 shrink-0" />
            <div className="h-7 w-64 sm:w-80 bg-slate-200 dark:bg-slate-700 rounded-xl" />
          </div>
          <div className="h-4 w-72 sm:w-96 bg-slate-100 dark:bg-slate-800 rounded-md" />
        </div>

        <div className="flex flex-wrap bg-slate-200/50 dark:bg-slate-800 p-1 rounded-lg gap-1">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-8 w-24 bg-slate-100 dark:bg-slate-700/60 rounded-md" />
          ))}
        </div>
      </div>

      {/* Main Grid: Left Clock/Profile Card + Right Action Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Side: Profile & Real-time Clock Card */}
        <div className="col-span-1 p-6 rounded-2xl border bg-white dark:bg-slate-800 border-slate-150 dark:border-slate-700/60 shadow-sm flex flex-col items-center text-center space-y-5">
          <div className="w-20 h-20 rounded-full bg-slate-200 dark:bg-slate-700" />
          <div className="space-y-2 w-full flex flex-col items-center">
            <div className="h-5 w-36 bg-slate-200 dark:bg-slate-700 rounded-md" />
            <div className="h-3.5 w-24 bg-slate-100 dark:bg-slate-700/50 rounded" />
          </div>
          <div className="w-full h-px bg-slate-100 dark:bg-slate-700" />
          <div className="space-y-2 w-full flex flex-col items-center">
            <div className="h-3 w-40 bg-slate-100 dark:bg-slate-700/50 rounded" />
            <div className="h-10 w-48 bg-slate-200 dark:bg-slate-700 rounded-xl" />
          </div>
          <div className="w-full h-14 bg-slate-100 dark:bg-slate-700/50 rounded-xl" />
        </div>

        {/* Right Side: Action Panel + GPS Status + Buttons + Map */}
        <div className="col-span-1 lg:col-span-2 p-6 rounded-2xl border bg-white dark:bg-slate-800 border-slate-150 dark:border-slate-700/60 shadow-sm flex flex-col space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="h-5 w-44 bg-slate-200 dark:bg-slate-700 rounded-md" />
              <div className="h-3.5 w-64 bg-slate-100 dark:bg-slate-700/50 rounded" />
            </div>
            <div className="h-6 w-32 bg-slate-100 dark:bg-slate-700/60 rounded-full" />
          </div>

          {/* Photo / Camera bar */}
          <div className="h-14 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl" />

          {/* 4 Big Action Buttons (Entrada, Pausa, Retorno, Saída) */}
          <div className="grid grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-slate-100 dark:bg-slate-700/60 flex flex-col items-center justify-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-600" />
                <div className="h-3.5 w-16 bg-slate-200 dark:bg-slate-600 rounded" />
              </div>
            ))}
          </div>

          {/* Interactive Map Skeleton */}
          <div className="w-full h-56 rounded-xl bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700" />
        </div>
      </div>
    </div>
  );
}

export const PontoGeoSkeleton = GeoTimeTrackingSkeleton;

export function GeoTimeTrackingView({
  currentUserData,
  darkMode,
  loading: externalLoading,
  serviceOrders = [],
  serviceSchedules = [],
}: GeoTimeTrackingViewProps) {
  const [activeTab, setActiveTab] = useState<'registo' | 'historico' | 'ao_vivo' | 'dashboard' | 'config'>('registo');
  const [geoConfig, setGeoConfig] = useState<GeoConfigState>(DEFAULT_CONFIG);
  const [loadingConfig, setLoadingConfig] = useState(true);

  useEffect(() => {
    let unsubSnapshot: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (unsubSnapshot) {
        unsubSnapshot();
        unsubSnapshot = null;
      }

      if (user) {
        const docRef = doc(db, 'geo_settings', 'config');
        unsubSnapshot = onSnapshot(docRef, (snap) => {
          if (snap.exists()) {
            setGeoConfig(snap.data() as GeoConfigState);
          }
          setLoadingConfig(false);
        }, (error) => {
          console.warn("Notice reading geo settings:", error);
          setLoadingConfig(false);
        });
      } else {
        setLoadingConfig(false);
      }
    });

    return () => {
      if (unsubSnapshot) unsubSnapshot();
      unsubAuth();
    };
  }, []);

  const userRole = (currentUserData?.role || (currentUserData as any)?.perfil || (currentUserData as any)?.funcao || "").toLowerCase();
  const canViewDashboard = ['admin', 'rh', 'gerente'].includes(userRole);
  const canViewLiveMap = ['admin', 'gerente'].includes(userRole);

  const isLoading = externalLoading !== undefined ? externalLoading : loadingConfig;

  if (isLoading) {
    return <GeoTimeTrackingSkeleton />;
  }

  return (
    <div className={`space-y-6 ${darkMode ? 'text-white' : 'text-slate-900'}`}>
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 gap-4">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight flex items-center gap-2">
            <Compass className="text-brand-accent animate-pulse" size={28} />
            Ponto por Geolocalização
          </h1>
          <p className="text-sm text-slate-500">Registo de presença em tempo real com validação de GPS e Cerca Virtual</p>
        </div>

        <div className="flex flex-wrap bg-slate-200/50 dark:bg-slate-800 p-1 rounded-lg gap-1">
          <button
            onClick={() => setActiveTab('registo')}
            className={`px-4 py-2 rounded-md text-xs font-bold uppercase transition-all ${
              activeTab === 'registo' ? 'bg-white dark:bg-slate-700 text-brand-accent shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            Meu Ponto
          </button>
          
          <button
            onClick={() => setActiveTab('historico')}
            className={`px-4 py-2 rounded-md text-xs font-bold uppercase transition-all ${
              activeTab === 'historico' ? 'bg-white dark:bg-slate-700 text-brand-accent shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            Meu Histórico
          </button>

          {canViewLiveMap && (
            <button
              onClick={() => setActiveTab('ao_vivo')}
              className={`px-4 py-2 rounded-md text-xs font-bold uppercase transition-all flex items-center gap-1.5 ${
                activeTab === 'ao_vivo' ? 'bg-white dark:bg-slate-700 text-brand-accent shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              Técnicos ao Vivo
            </button>
          )}

          {canViewDashboard && (
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`px-4 py-2 rounded-md text-xs font-bold uppercase transition-all ${
                activeTab === 'dashboard' ? 'bg-white dark:bg-slate-700 text-brand-accent shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              Dashboard RH
            </button>
          )}

          {canViewDashboard && (
            <button
              onClick={() => setActiveTab('config')}
              className={`px-4 py-2 rounded-md text-xs font-bold uppercase transition-all ${
                activeTab === 'config' ? 'bg-white dark:bg-slate-700 text-brand-accent shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              Configuração GPS
            </button>
          )}
        </div>
      </div>

      {loadingConfig ? (
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="animate-spin text-brand-accent" size={32} />
          <span className="ml-3 text-sm font-bold">A carregar configurações GPS...</span>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          {activeTab === 'registo' && (
            <motion.div
              key="registo"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
               <TimeTracker
                 currentUserData={currentUserData}
                 darkMode={darkMode}
                 geoConfig={geoConfig}
                 serviceOrders={serviceOrders}
                 serviceSchedules={serviceSchedules}
               />
            </motion.div>
          )}
          
          {activeTab === 'historico' && (
             <motion.div
              key="historico"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <TimeHistory currentUserData={currentUserData} darkMode={darkMode} />
            </motion.div>
          )}

          {activeTab === 'ao_vivo' && canViewLiveMap && (
            <motion.div
              key="ao_vivo"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <LiveTechniciansMapView darkMode={darkMode} />
            </motion.div>
          )}

          {activeTab === 'dashboard' && canViewDashboard && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <DashboardRH darkMode={darkMode} geoConfig={geoConfig} />
            </motion.div>
          )}

          {activeTab === 'config' && canViewDashboard && (
            <motion.div
              key="config"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <GeoConfig darkMode={darkMode} geoConfig={geoConfig} />
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------
// Sub-components & Hooks for Live Tracking
// ----------------------------------------------------------------------

function useLiveTracking(currentUserData: any) {
  const [isTracking, setIsTracking] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const lastWriteTimeRef = useRef<number>(0);

  const techId = auth.currentUser?.uid || currentUserData?.uid || currentUserData?.id;
  const techName = currentUserData?.name || auth.currentUser?.displayName || 'Técnico';
  const companyId = currentUserData?.companyId || 'amatec';

  useEffect(() => {
    if (!techId) return;

    const docRef = doc(db, 'live_locations', techId);
    const unsub = onSnapshot(docRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.isActive) {
          setIsTracking(true);
        } else {
          setIsTracking(false);
        }
      }
    }, (error) => {
      console.warn("Notice checking live_locations doc:", error);
    });

    return () => unsub();
  }, [techId]);

  useEffect(() => {
    if (!isTracking || !techId) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    if (!('geolocation' in navigator)) return;

    const updateLocationInFirestore = async (pos: GeolocationPosition) => {
      const now = Date.now();
      // Throttle: 60 seconds (1 minute between updates)
      if (now - lastWriteTimeRef.current >= 60000 || lastWriteTimeRef.current === 0) {
        lastWriteTimeRef.current = now;
        try {
          await setDoc(doc(db, 'live_locations', techId), {
            companyId,
            userId: techId,
            employeeUserId: techId,
            technicianId: techId,
            technicianName: techName,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            timestamp: new Date().toISOString(),
            isActive: true
          }, { merge: true });
        } catch (e) {
          console.error("Error updating live_location:", e);
        }
      }
    };

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        updateLocationInFirestore(pos);
      },
      (err) => {
        console.warn("Live tracking watchPosition error:", err);
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 }
    );

    watchIdRef.current = id;

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [isTracking, techId, techName]);

  const startTracking = async (initialPos: GeolocationPosition) => {
    if (!techId) return;
    lastWriteTimeRef.current = Date.now();
    try {
      await setDoc(doc(db, 'live_locations', techId), {
        companyId,
        userId: techId,
        employeeUserId: techId,
        technicianId: techId,
        technicianName: techName,
        lat: initialPos.coords.latitude,
        lng: initialPos.coords.longitude,
        accuracy: initialPos.coords.accuracy,
        timestamp: new Date().toISOString(),
        isActive: true
      }, { merge: true });
    } catch (e) {
      console.error("Error starting live location:", e);
    }
    setIsTracking(true);
  };

  const stopTracking = async () => {
    if (!techId) return;
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsTracking(false);
    try {
      await setDoc(doc(db, 'live_locations', techId), {
        companyId,
        userId: techId,
        employeeUserId: techId,
        technicianId: techId,
        isActive: false,
        timestamp: new Date().toISOString()
      }, { merge: true });
    } catch (e) {
      console.error("Error stopping live location:", e);
    }
  };

  return { isTracking, startTracking, stopTracking };
}

interface LiveTechnicianLocation {
  id: string;
  technicianId: string;
  technicianName: string;
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: string;
  isActive: boolean;
}

function LiveTechniciansMapView({ darkMode }: { darkMode: boolean }) {
  const [locations, setLocations] = useState<LiveTechnicianLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTech, setSelectedTech] = useState<LiveTechnicianLocation | null>(null);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'live_locations'), where('isActive', '==', true));
    const unsub = onSnapshot(q, (snapshot) => {
      const docs: LiveTechnicianLocation[] = [];
      snapshot.forEach((docSnap) => {
        docs.push({ id: docSnap.id, ...docSnap.data() } as LiveTechnicianLocation);
      });
      setLocations(docs);
      setLoading(false);
    }, (error) => {
      console.error("Error subscribing to live_locations:", error);
      setLoading(false);
    });

    return () => unsub();
  }, []);

  const formatTimeAgo = (timestampStr: string) => {
    if (!timestampStr) return "Desconhecido";
    const date = new Date(timestampStr);
    const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);
    if (diffSec < 0) return "Agora mesmo";
    if (diffSec < 60) return `Há ${diffSec} seg${diffSec > 1 ? 's' : ''}`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `Há ${diffMin} min${diffMin > 1 ? 's' : ''}`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `Há ${diffHours} h`;
    return `Há ${Math.floor(diffHours / 24)} d`;
  };

  const isSignalLost = (timestampStr: string) => {
    if (!timestampStr) return true;
    const diffSec = (now.getTime() - new Date(timestampStr).getTime()) / 1000;
    return diffSec > 300; // > 5 minutes without update
  };

  const defaultCenter: [number, number] = [-8.879256, 13.256092];
  const center: [number, number] = selectedTech && selectedTech.lat && selectedTech.lng
    ? [selectedTech.lat, selectedTech.lng]
    : locations.length > 0 && locations[0].lat && locations[0].lng
    ? [locations[0].lat, locations[0].lng]
    : defaultCenter;

  return (
    <div className={`p-6 rounded-2xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-100'} shadow-sm space-y-6`}>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Radio className="text-emerald-500 animate-pulse" size={22} />
            Técnicos ao Vivo no Terreno
          </h2>
          <p className="text-xs text-slate-500">Monitorização em tempo real de técnicos em serviço via GPS contínuo</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            {locations.length} {locations.length === 1 ? 'Técnico Ativo' : 'Técnicos Ativos'}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <RefreshCw className="animate-spin text-brand-accent" size={32} />
          <span className="ml-3 text-sm font-bold">A carregar localizações ao vivo...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="col-span-1 space-y-3 max-h-[500px] overflow-y-auto pr-1">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-2">
              Em Serviço ({locations.length})
            </h3>
            {locations.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-center text-xs text-slate-400 font-medium">
                Nenhum técnico em serviço com GPS ativo no momento.
              </div>
            ) : (
              locations.map((tech) => {
                const signalLost = isSignalLost(tech.timestamp);
                const isSelected = selectedTech?.id === tech.id;
                return (
                  <div
                    key={tech.id}
                    onClick={() => setSelectedTech(tech)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'border-brand-accent bg-brand-accent/5 dark:bg-brand-accent/10 shadow-sm'
                        : darkMode
                        ? 'bg-slate-900/50 border-slate-700 hover:border-slate-600'
                        : 'bg-slate-50 border-slate-100 hover:border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-sm truncate">{tech.technicianName}</span>
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${signalLost ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`} />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{formatTimeAgo(tech.timestamp)}</span>
                      <span>Precisão ±{Math.round(tech.accuracy || 0)}m</span>
                    </div>
                    {signalLost && (
                      <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 mt-1 block">
                        ⚠️ Sem atualização há &gt;5 mins
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="col-span-1 lg:col-span-3 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 min-h-[450px] relative z-0">
            <MapContainer
              center={center}
              zoom={13}
              scrollWheelZoom={true}
              style={{ height: "100%", width: "100%", minHeight: "450px" }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              {locations.map((tech) => {
                if (!tech.lat || !tech.lng) return null;
                const signalLost = isSignalLost(tech.timestamp);
                return (
                  <React.Fragment key={tech.id}>
                    <Marker position={[tech.lat, tech.lng]}>
                      <Popup>
                        <div className="p-1 space-y-1">
                          <p className="font-bold text-sm text-slate-900">{tech.technicianName}</p>
                          <p className="text-xs text-slate-600">
                            Última atualização: <b>{formatTimeAgo(tech.timestamp)}</b>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Precisão GPS: ±{Math.round(tech.accuracy || 0)}m
                          </p>
                          {signalLost && (
                            <p className="text-[11px] font-bold text-amber-600">
                              ⚠️ Sinal GPS fraco ou parado há mais de 5 minutos
                            </p>
                          )}
                        </div>
                      </Popup>
                    </Marker>
                    <Circle
                      center={[tech.lat, tech.lng]}
                      radius={tech.accuracy || 20}
                      pathOptions={{
                        color: signalLost ? '#f59e0b' : '#10b981',
                        fillColor: signalLost ? '#f59e0b' : '#10b981',
                        fillOpacity: 0.15
                      }}
                    />
                  </React.Fragment>
                );
              })}
            </MapContainer>
          </div>
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------
// Sub-components
// ----------------------------------------------------------------------

function TimeTracker({
  currentUserData,
  darkMode,
  geoConfig,
  serviceOrders = [],
  serviceSchedules = [],
}: {
  currentUserData: any;
  darkMode: boolean;
  geoConfig: GeoConfigState;
  serviceOrders?: ServiceOrder[];
  serviceSchedules?: ServiceSchedule[];
}) {
  const liveTracking = useLiveTracking(currentUserData);
  const [time, setTime] = useState(new Date());
  const [location, setLocation] = useState<{lat: number; lng: number; acc: number} | null>(null);
  const [locationError, setLocationError] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  
  const [distance, setDistance] = useState<number | null>(null);
  const [isWithinGeofence, setIsWithinGeofence] = useState<boolean>(true);
  const [workContext, setWorkContext] = useState<'sede' | 'campo_os'>('sede');
  const [selectedOSId, setSelectedOSId] = useState<string>('');

  const activeFieldOrders = React.useMemo(() => {
    const userNameNorm = String(currentUserData?.name || '').trim().toLowerCase();
    const userId = String(currentUserData?.id || currentUserData?.uid || auth.currentUser?.uid || '');
    return serviceOrders.filter((os) => {
      if (['Finalizado', 'Entregue', 'Cancelado', 'Concluído'].includes(os.status)) return false;
      const assignedToUser =
        !userNameNorm ||
        os.technician?.trim().toLowerCase() === userNameNorm ||
        os.secondaryTechnician?.trim().toLowerCase() === userNameNorm ||
        (Array.isArray(os.team) &&
          os.team.some((m) => m.id === userId || m.name?.trim().toLowerCase() === userNameNorm));
      return assignedToUser || os.serviceType === 'externo';
    });
  }, [serviceOrders, currentUserData]);

  const userRoleNorm = String(currentUserData?.role || '').toLowerCase();
  const hasFieldAuthorization =
    activeFieldOrders.length > 0 ||
    serviceSchedules.some(
      (s) =>
        s.locationType !== 'instalacoes_amatec' &&
        (s.technicianId === currentUserData?.id ||
          s.technicianName?.trim().toLowerCase() === String(currentUserData?.name || '').trim().toLowerCase()),
    ) ||
    ['tecnico', 'admin', 'gerente'].includes(userRoleNorm);

  // Real-time clock
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Get Location
  const locateMe = () => {
    setIsLocating(true);
    setLocationError('');
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setLocation({
            lat,
            lng,
            acc: pos.coords.accuracy
          });
          setIsLocating(false);
          
          if (geoConfig.enabled) {
            const dist = getDistanceInMeters(lat, lng, geoConfig.lat, geoConfig.lng);
            setDistance(dist);
            setIsWithinGeofence(dist <= geoConfig.radius);
          } else {
            setDistance(null);
            setIsWithinGeofence(true);
          }
        },
        (err) => {
          let errorMsg = 'Erro desconhecido ao obter GPS.';
          switch (err.code) {
            case err.PERMISSION_DENIED:
              errorMsg = 'Permissão de Geolocalização negada pelo utilizador.';
              break;
            case err.POSITION_UNAVAILABLE:
              errorMsg = 'Sinal GPS indisponível ou fraco no local atual.';
              break;
            case err.TIMEOUT:
              errorMsg = 'Tempo limite de busca do sinal GPS esgotado.';
              break;
          }
          setLocationError(errorMsg);
          setIsLocating(false);
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    } else {
      setLocationError('O seu navegador não suporta geolocalização por hardware.');
      setIsLocating(false);
    }
  };

  useEffect(() => {
    locateMe();
  }, [geoConfig]);

  const handleAction = async (actionType: AttendanceAction) => {
    let currentPos: { lat: number; lng: number; acc: number } | null = location;

    if (actionType === 'entrada') {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          if (!('geolocation' in navigator)) {
            reject(new Error('Navegador sem suporte a geolocalização.'));
            return;
          }
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0
          });
        });
        currentPos = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          acc: pos.coords.accuracy
        };
        setLocation(currentPos);
      } catch (err: any) {
        toast.error("Registo de Entrada cancelado: É obrigatório aceitar a permissão de geolocalização para registar a entrada e iniciar o serviço com rastreio contínuo.");
        return;
      }
    }

    if (!currentPos) {
      toast.warning("Aguarde que o sinal de GPS seja estabelecido ou permita o acesso à localização.");
      return;
    }

    if (geoConfig.requirePhoto && !photoFile) {
      toast.warning("É obrigatório capturar uma fotografia de confirmação (selfie) para registar o ponto.");
      return;
    }

    const allowFieldBypass = workContext === 'campo_os' && hasFieldAuthorization;

    if (geoConfig.enabled && geoConfig.blockOutside && !isWithinGeofence && !allowFieldBypass) {
      toast.error(`Registo bloqueado: Encontra-se fora do perímetro autorizado da sede (${Math.round(distance || 0)}m de distância). O raio máximo permitido é de ${geoConfig.radius}m. Se está em atendimento externo, selecione "Serviço Externo / Campo (OS)".`);
      return;
    }
    
    setLoadingAction(actionType);
    
    try {
      let photoUrl = '';
      if (photoFile) {
        photoUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(photoFile);
        });
      }

      const calculatedDistance = distance !== null ? Math.round(distance) : 0;
      const chosenOS = activeFieldOrders.find((o) => o.id === selectedOSId);

      // Create record
      const uid = auth.currentUser?.uid || currentUserData?.uid || currentUserData?.id || 'unknown';
      const record = {
        companyId: currentUserData?.companyId || 'amatec',
        userId: uid,
        employeeUserId: uid,
        userName: currentUserData?.name || auth.currentUser?.displayName || 'Desconhecido',
        action: actionType,
        timestamp: new Date().toISOString(),
        latitude: currentPos.lat,
        longitude: currentPos.lng,
        accuracy: currentPos.acc,
        address:
          workContext === 'campo_os'
            ? `Campo / OS ${chosenOS?.osNumber || 'Externa'}`
            : geoConfig.enabled && isWithinGeofence
              ? geoConfig.address
              : "Registo Externo / No Campo",
        workContext,
        serviceOrderId: chosenOS?.id || '',
        osNumber: chosenOS?.osNumber || '',
        device: navigator.userAgent.includes('Mobile') ? 'Telemóvel' : 'Computador',
        browser: 'Navegador Web', 
        os: navigator.userAgent,
        isWithinGeofence, 
        distanceToGeofence: calculatedDistance,
        status:
          workContext === 'campo_os'
            ? 'campo_os'
            : (geoConfig.enabled && !isWithinGeofence)
              ? 'fora_da_cerca'
              : 'valid',
        photoUrl,
        createdAt: new Date().toISOString(),
      };
      
      // Save locally if offline
      if (!navigator.onLine) {
        const offlineQueue = JSON.parse(localStorage.getItem('attendance_offline_queue') || '[]');
        offlineQueue.push(record);
        localStorage.setItem('attendance_offline_queue', JSON.stringify(offlineQueue));
        toast.info(`Guardado offline: ${actionType.toUpperCase()}. Sincronizará quando houver internet.`);
      } else {
        await addDoc(collection(db, 'geo_attendance'), record);
        toast.success(`Registo Efetuado com Sucesso: ${actionType.toUpperCase()}`);
      }

      if (actionType === 'entrada' && currentPos) {
        await liveTracking.startTracking({
          coords: {
            latitude: currentPos.lat,
            longitude: currentPos.lng,
            accuracy: currentPos.acc,
            altitude: null,
            altitudeAccuracy: null,
            heading: null,
            speed: null
          },
          timestamp: Date.now()
        } as GeolocationPosition);
      } else if (actionType === 'saida') {
        await liveTracking.stopTracking();
      }

      setPhotoFile(null); 
      setPhotoPreview(null);
    } catch (e: any) {
      console.error(e);
      toast.error('Erro ao registar ponto: ' + e.message);
    } finally {
      setLoadingAction(null);
    }
  };

  const allowFieldBypass = workContext === 'campo_os' && hasFieldAuthorization;
  const isBlocked = geoConfig.enabled && geoConfig.blockOutside && !isWithinGeofence && !allowFieldBypass;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      
      {/* Left panel: Info & Relógio */}
      <div className={`col-span-1 p-6 rounded-2xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-100'} shadow-sm flex flex-col items-center justify-center text-center space-y-6`}>
        <div className="w-24 h-24 rounded-full border-4 border-brand-accent/20 flex items-center justify-center bg-slate-100 dark:bg-slate-700 overflow-hidden relative shadow-inner">
          {currentUserData?.photoUrl ? (
            <img src={currentUserData.photoUrl} alt="User" className="w-full h-full object-cover" />
          ) : (
             <span className="text-3xl font-black text-slate-400 uppercase">
               {currentUserData?.name?.charAt(0) || '?'}
             </span>
          )}
        </div>
        
        <div>
          <h2 className="text-xl font-bold">{currentUserData?.name || 'Colaborador'}</h2>
          <p className="text-xs uppercase font-black text-slate-400 tracking-wider">{currentUserData?.role || 'Cargo não definido'}</p>
        </div>

        <div className="w-full h-px bg-slate-200 dark:bg-slate-700"></div>

        <div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">{format(time, "EEEE, d 'de' MMMM", { locale: ptBR })}</p>
          <h1 className="text-4xl font-black tracking-tight font-mono text-brand-accent">
            {format(time, 'HH:mm:ss')}
          </h1>
        </div>

        {/* Geofence Status Badge inside clock card */}
        {location && geoConfig.enabled && (
          <div className={`w-full p-3 rounded-xl border flex flex-col items-center gap-1 ${
            isWithinGeofence 
              ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/30 text-emerald-700 dark:text-emerald-400' 
              : 'bg-red-50 dark:bg-red-950/20 border-red-100 dark:border-red-900/30 text-red-700 dark:text-red-400'
          }`}>
            <span className="text-xs font-black uppercase tracking-wider flex items-center gap-1">
              {isWithinGeofence ? <CheckCircle2 size={14} /> : <ShieldAlert size={14} />}
              {isWithinGeofence ? 'Dentro do Perímetro' : 'Fora do Perímetro'}
            </span>
            <span className="text-[10px] font-medium opacity-80">
              Distância da Sede: {Math.round(distance || 0)}m de {geoConfig.radius}m permitidos
            </span>
          </div>
        )}

        {/* Live GPS Tracking Badge */}
        {liveTracking.isTracking && (
          <div className="w-full p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 flex flex-col items-center justify-center gap-1">
            <span className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              Rastreio Contínuo Ativo
            </span>
            <span className="text-[10px] opacity-80">Serviço Iniciado • Localização ao Vivo</span>
          </div>
        )}
      </div>

      {/* Center panel: Actions */}
      <div className={`col-span-1 lg:col-span-2 p-6 rounded-2xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-100'} shadow-sm flex flex-col`}>
        
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
           <div>
             <h3 className="text-lg font-bold mb-1">Painel de Presença</h3>
             <p className="text-xs text-slate-500">Selecione a ação correspondente para atualizar a sua folha de horas.</p>
           </div>
           <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider">
             <div className="relative flex h-3 w-3">
               <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${location ? 'bg-emerald-400' : 'bg-red-400'}`}></span>
               <span className={`relative inline-flex rounded-full h-3 w-3 ${location ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
             </div>
             {location ? 'Sinal GPS Ativo' : (isLocating ? 'A Obter GPS...' : 'GPS Desconectado')}
             <button onClick={locateMe} className="ml-1 p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors" title="Atualizar GPS">
               <RefreshCw size={14} className={isLocating ? "animate-spin text-brand-accent" : "text-slate-500"} />
             </button>
           </div>
        </div>

        {locationError && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border border-red-100 dark:border-red-900 flex items-start gap-3">
            <AlertCircle className="shrink-0 mt-0.5 animate-bounce" size={18} />
            <div className="text-sm">
              <span className="font-bold">Erro de Localização:</span> {locationError}
              <button onClick={locateMe} className="block mt-2 underline font-bold uppercase text-xs hover:text-red-800">Tentar Re-estabelecer Ligação</button>
            </div>
          </div>
        )}

        {isBlocked && (
          <div className="mb-6 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900 flex items-start gap-3">
            <ShieldAlert className="shrink-0 mt-0.5 animate-pulse text-amber-500" size={18} />
            <div className="text-sm">
              <span className="font-bold">Registo Bloqueado na Sede:</span> Está localizado a {Math.round(distance || 0)}m da sede. Para trabalho externo ou visita técnica, selecione o modo <strong>Serviço Externo / Campo (OS)</strong> abaixo.
            </div>
          </div>
        )}

        {/* Work Context Selector (Sede vs Campo / OS) */}
        <div className="mb-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
              Contexto do Ponto
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setWorkContext('sede')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  workContext === 'sede'
                    ? 'bg-brand-500 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                Sede / Oficina
              </button>
              <button
                type="button"
                onClick={() => setWorkContext('campo_os')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  workContext === 'campo_os'
                    ? 'bg-brand-500 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                Serviço Externo / Campo (OS)
              </button>
            </div>
          </div>
          {workContext === 'campo_os' && (
            <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-center">
              <select
                value={selectedOSId}
                onChange={(e) => setSelectedOSId(e.target.value)}
                className="w-full sm:flex-1 p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none"
              >
                <option value="">-- Vincular Ordem de Serviço (Opcional) --</option>
                {activeFieldOrders.map((os) => (
                  <option key={os.id} value={os.id}>
                    {os.osNumber} • {os.clientName} ({os.status})
                  </option>
                ))}
              </select>
              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                Permitido fora da cerca da sede
              </span>
            </div>
          )}
        </div>

        {/* Selfie Capture (Optional / Mandatory) */}
        <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <label className={`cursor-pointer flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold uppercase transition-all shadow-sm ${
              photoPreview ? 'bg-emerald-500 hover:bg-emerald-600 text-white' : 'bg-brand-accent/10 hover:bg-brand-accent/20 text-brand-accent'
            }`}>
              <Camera size={16} />
              {photoPreview ? 'Alterar Foto' : 'Capturar Selfie de Confirmação'}
              <input 
                type="file" 
                accept="image/*" 
                capture="user"
                className="hidden" 
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    const file = e.target.files[0];
                    setPhotoFile(file);
                    setPhotoPreview(URL.createObjectURL(file));
                  }
                }} 
              />
            </label>
            {geoConfig.requirePhoto && (
              <span className="text-[10px] font-bold uppercase text-red-500 px-2 py-0.5 bg-red-100 dark:bg-red-950/20 rounded-md">
                Obrigatório
              </span>
            )}
          </div>
          {photoPreview && (
            <div className="flex items-center gap-3">
              <span className="text-emerald-500 font-bold text-xs flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-1.5 rounded-lg border border-emerald-100 dark:border-emerald-900">
                <Check size={14} /> Foto Pronta
              </span>
              <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200">
                <img src={photoPreview} alt="Selfie" className="w-full h-full object-cover" />
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
           {/* Entrada */}
           <button 
             onClick={() => handleAction('entrada')}
             disabled={!location || isBlocked || !!loadingAction}
             className="relative overflow-hidden group flex flex-col items-center justify-center p-6 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100 hover:scale-[1.02] shadow-md active:scale-95"
           >
             <Play size={28} className="mb-2 relative z-10" />
             <span className="font-bold tracking-widest uppercase text-xs relative z-10">Entrada</span>
           </button>

           {/* Início Pausa */}
           <button 
             onClick={() => handleAction('inicio_pausa')}
             disabled={!location || isBlocked || !!loadingAction}
             className="relative overflow-hidden group flex flex-col items-center justify-center p-6 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100 hover:scale-[1.02] shadow-md active:scale-95"
           >
             <Pause size={28} className="mb-2 relative z-10" />
             <span className="font-bold tracking-widest uppercase text-xs relative z-10">Início Pausa</span>
           </button>

           {/* Fim Pausa */}
           <button 
             onClick={() => handleAction('fim_pausa')}
             disabled={!location || isBlocked || !!loadingAction}
             className="relative overflow-hidden group flex flex-col items-center justify-center p-6 rounded-2xl bg-blue-500 hover:bg-blue-600 text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100 hover:scale-[1.02] shadow-md active:scale-95"
           >
             <Clock size={28} className="mb-2 relative z-10" />
             <span className="font-bold tracking-widest uppercase text-xs relative z-10">Fim Pausa</span>
           </button>

           {/* Saida */}
           <button 
             onClick={() => handleAction('saida')}
             disabled={!location || isBlocked || !!loadingAction}
             className="relative overflow-hidden group flex flex-col items-center justify-center p-6 rounded-2xl bg-slate-800 hover:bg-slate-900 text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100 hover:scale-[1.02] shadow-md active:scale-95"
           >
             <Square size={28} className="mb-2 relative z-10" />
             <span className="font-bold tracking-widest uppercase text-xs relative z-10">Saída</span>
           </button>
        </div>

        {/* Map Container with Headquarters & Cerca Circle */}
        <div className="mt-6 flex-1 w-full bg-slate-100 dark:bg-slate-900 rounded-xl overflow-hidden relative border border-slate-200 dark:border-slate-700 min-h-[300px] flex items-center justify-center z-0 shadow-sm">
            {location ? (
               <MapContainer 
                 center={[location.lat, location.lng]} 
                 zoom={16} 
                 scrollWheelZoom={false}
                 style={{ height: "100%", width: "100%", minHeight: "300px" }}
               >
                 <TileLayer
                   attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                   url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                 />
                 
                 {/* User Marker */}
                 <Marker position={[location.lat, location.lng]}>
                   <Popup>
                     <div className="text-xs font-bold text-slate-800">
                       A sua posição atual <br />
                       <span className="font-normal text-[10px] text-slate-500">Precisão: ±{Math.round(location.acc)}m</span>
                     </div>
                   </Popup>
                 </Marker>

                 <Circle 
                    center={[location.lat, location.lng]} 
                    radius={location.acc} 
                    pathOptions={{ color: '#6366f1', fillColor: '#6366f1', fillOpacity: 0.1 }}
                 />

                 {/* Headquarters Marker & Circle */}
                 {geoConfig.enabled && (
                   <>
                     <Marker position={[geoConfig.lat, geoConfig.lng]}>
                       <Popup>
                         <div className="text-xs font-bold text-slate-800">
                           Sede Central / Filial Autorizada <br />
                           <span className="font-normal text-[10px] text-slate-500">{geoConfig.address}</span>
                         </div>
                       </Popup>
                     </Marker>
                     
                     <Circle 
                       center={[geoConfig.lat, geoConfig.lng]} 
                       radius={geoConfig.radius} 
                       pathOptions={{ 
                         color: isWithinGeofence ? '#10b981' : '#ef4444', 
                         fillColor: isWithinGeofence ? '#10b981' : '#ef4444', 
                         fillOpacity: 0.08 
                       }}
                     />

                     <Polyline 
                       positions={[[location.lat, location.lng], [geoConfig.lat, geoConfig.lng]]}
                       pathOptions={{ 
                         color: isWithinGeofence ? '#10b981' : '#ef4444', 
                         dashArray: '6, 6',
                         weight: 2
                       }}
                     />
                   </>
                 )}
               </MapContainer>
            ) : (
               <div className="text-center text-slate-400 p-6 flex flex-col items-center">
                  <MapPin size={36} className="text-brand-accent/50 mb-2 animate-bounce" />
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">A sintonizar coordenadas GPS...</p>
                  <p className="text-[10px] text-slate-400 max-w-xs">Garanta que o seu telemóvel ou computador tem a permissão de localização ativada para o navegador.</p>
               </div>
            )}
        </div>

      </div>
    </div>
  );
}

function TimeHistory({ currentUserData, darkMode }: { currentUserData: any; darkMode: boolean }) {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadLogs() {
      try {
        const uid = auth.currentUser?.uid || currentUserData?.uid || currentUserData?.id;
        const q = query(
          collection(db, 'geo_attendance'), 
          where('userId', '==', uid),
          orderBy('createdAt', 'desc')
        );
        
        const snaps = await getDocs(q);
        const data = snaps.docs.map(d => ({id: d.id, ...d.data()}));
        setLogs(data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    loadLogs();
  }, [currentUserData]);

  return (
    <div className={`p-6 rounded-2xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-100'} shadow-sm`}>
      <h3 className="text-lg font-bold mb-4">Meus Registos Recentes</h3>
      {loading ? (
        <div className="text-center py-6">
          <RefreshCw className="animate-spin text-brand-accent mx-auto mb-2" size={24} />
          <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">A carregar registos...</p>
        </div>
      ) : logs.length === 0 ? (
        <p className="text-sm text-slate-500 text-center py-8">Nenhum registo de ponto localizado no seu histórico.</p>
      ) : (
        <div className="space-y-3">
          {logs.map((log, i) => (
            <div key={i} className={`flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border gap-4 ${darkMode ? 'border-slate-700 bg-slate-800/50' : 'border-slate-100 bg-slate-50'}`}>
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 flex items-center justify-center rounded-full text-white ${
                  log.action === 'entrada' ? 'bg-emerald-500 shadow-md shadow-emerald-500/10' :
                  log.action === 'inicio_pausa' ? 'bg-amber-500 shadow-md shadow-amber-500/10' :
                  log.action === 'fim_pausa' ? 'bg-blue-500 shadow-md shadow-blue-500/10' : 'bg-slate-800 shadow-md shadow-slate-800/10'
                }`}>
                  {log.action === 'entrada' && <Play size={18} />}
                  {log.action === 'inicio_pausa' && <Pause size={18} />}
                  {log.action === 'fim_pausa' && <Clock size={18} />}
                  {log.action === 'saida' && <Square size={18} />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-black uppercase text-xs tracking-wider">{log.action.replace('_', ' ')}</p>
                    {log.photoUrl && (
                      <span className="text-[8px] font-black uppercase tracking-widest bg-brand-accent/10 text-brand-accent px-1.5 py-0.5 rounded flex items-center gap-1">
                        <Camera size={10} /> Foto
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 font-medium">{new Date(log.timestamp).toLocaleString()}</p>
                </div>
              </div>
              <div className="flex flex-col sm:items-end justify-center">
                <div className="flex items-center gap-1 text-xs text-slate-500 mb-1">
                  <MapPin size={12} className="text-slate-400" />
                  <span className="font-mono">Lat: {log.latitude.toFixed(4)}, Lng: {log.longitude.toFixed(4)}</span>
                </div>
                <div className="flex items-center gap-2 mt-1 sm:mt-0">
                  <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded-full ${
                    log.isWithinGeofence 
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400' 
                      : 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400'
                  }`}>
                    {log.isWithinGeofence ? 'Dentro da Cerca' : `Fora (${log.distanceToGeofence}m)`}
                  </span>
                  <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded-full ${
                    log.status === 'valid' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400' : 
                    'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                  }`}>
                    {log.status === 'valid' ? 'Aprovado' : 'Revisão'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function DashboardRH({ darkMode, geoConfig }: { darkMode: boolean; geoConfig: GeoConfigState }) {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  useEffect(() => {
    async function loadAllLogs() {
      try {
        const q = query(collection(db, 'geo_attendance'), orderBy('createdAt', 'desc'), limit(100));
        const snaps = await getDocs(q);
        setLogs(snaps.docs.map(d => ({id: d.id, ...d.data()})));
      } catch (err) {
        console.error("Erro ao obter registos:", err);
      } finally {
        setLoading(false);
      }
    }
    loadAllLogs();
  }, []);

  // Compute stats
  const stats = React.useMemo(() => {
    const today = new Date().toDateString();
    const todayLogs = logs.filter(l => new Date(l.timestamp).toDateString() === today);
    const uniqueUsers = new Set(todayLogs.map(l => l.userId)).size;
    const outsideFenceCount = todayLogs.filter(l => !l.isWithinGeofence).length;
    const insideFenceCount = todayLogs.filter(l => l.isWithinGeofence).length;

    return {
      totalToday: todayLogs.length,
      colaboradoresAtivos: uniqueUsers,
      foraCerca: outsideFenceCount,
      dentroCerca: insideFenceCount
    };
  }, [logs]);

  return (
    <div className="space-y-6">
      
      {/* Photo Modal */}
      <AnimatePresence>
        {selectedPhoto && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className={`max-w-md w-full p-6 rounded-2xl border ${darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-100 text-slate-900'} shadow-2xl relative`}
            >
              <h3 className="font-bold text-lg mb-4 uppercase tracking-tight">Foto de Confirmação</h3>
              <div className="w-full aspect-square rounded-xl overflow-hidden border border-slate-200 shadow-inner mb-4">
                <img src={selectedPhoto} alt="Selfie" className="w-full h-full object-cover" />
              </div>
              <button 
                onClick={() => setSelectedPhoto(null)}
                className="w-full py-2 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-black uppercase tracking-widest rounded-xl transition-all"
              >
                Fechar
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className={`p-6 rounded-2xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-100'} shadow-sm`}>
        <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
          <Sliders className="text-brand-accent" size={20} />
          Visão Geral RH - Hoje ({new Date().toLocaleDateString('pt-BR')})
        </h3>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30">
             <p className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest">Colaboradores Hoje</p>
             <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{stats.colaboradoresAtivos}</p>
          </div>
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30">
             <p className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">Registos Hoje</p>
             <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{stats.totalToday}</p>
          </div>
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/30">
             <p className="text-[10px] font-black text-amber-600 dark:text-amber-400 uppercase tracking-widest">Dentro da Cerca</p>
             <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{stats.dentroCerca}</p>
          </div>
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30">
             <p className="text-[10px] font-black text-red-600 dark:text-red-400 uppercase tracking-widest">Fora da Cerca</p>
             <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{stats.foraCerca}</p>
          </div>
        </div>

        {/* Dynamic HR Attendance Map */}
        <div className="mb-6">
          <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-3 flex items-center gap-1">
            <Map size={14} />
            Monitorização Geográfica em Tempo Real
          </h4>
          <div className="w-full bg-slate-100 dark:bg-slate-950 rounded-xl overflow-hidden relative border border-slate-200 dark:border-slate-800 min-h-[350px] z-0">
            <MapContainer 
              center={[geoConfig.lat, geoConfig.lng]} 
              zoom={14} 
              scrollWheelZoom={false}
              style={{ height: "350px", width: "100%" }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              
              {/* Authorized Center Geofence */}
              {geoConfig.enabled && (
                <>
                  <Marker position={[geoConfig.lat, geoConfig.lng]}>
                    <Popup>
                      <div className="text-xs font-bold text-slate-800">
                        Sede: {geoConfig.address} <br />
                        <span className="font-normal text-[10px] text-slate-500">Perímetro: {geoConfig.radius}m</span>
                      </div>
                    </Popup>
                  </Marker>
                  <Circle 
                    center={[geoConfig.lat, geoConfig.lng]} 
                    radius={geoConfig.radius} 
                    pathOptions={{ color: '#3b82f6', fillColor: '#3b82f6', fillOpacity: 0.1 }}
                  />
                </>
              )}

              {/* Attendance logs as map markers */}
              {logs.filter(log => log.latitude && log.longitude).map((log) => (
                <Marker 
                  key={log.id} 
                  position={[log.latitude, log.longitude]}
                >
                  <Popup>
                    <div className="text-xs space-y-1.5 p-1 text-slate-800 max-w-[200px]">
                      <p className="font-bold border-b pb-1 mb-1">{log.userName}</p>
                      <p className="capitalize"><b>Ação:</b> {log.action.replace('_', ' ')}</p>
                      <p><b>Hora:</b> {new Date(log.timestamp).toLocaleTimeString()}</p>
                      <p><b>GPS:</b> {log.isWithinGeofence ? "✓ Dentro da Cerca" : `✗ Fora (${log.distanceToGeofence}m)`}</p>
                      {log.photoUrl && (
                        <div className="mt-2 w-full aspect-video rounded overflow-hidden border border-slate-200 animate-fade-in">
                          <img src={log.photoUrl} alt="Colaborador" className="w-full h-full object-cover" />
                        </div>
                      )}
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </div>

        <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-3">Últimos Registos Laborais</h4>
        {loading ? (
          <div className="text-center py-6">
            <RefreshCw className="animate-spin text-brand-accent mx-auto mb-2" size={24} />
            <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Carregando registos...</p>
          </div>
        ) : (
          <div className="bg-slate-50 dark:bg-slate-900 rounded-xl overflow-x-auto border border-slate-100 dark:border-slate-800">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-100 dark:bg-slate-800 text-[10px] uppercase tracking-wider font-black text-slate-500">
                <tr>
                  <th className="p-3">Colaborador</th>
                  <th className="p-3">Ação</th>
                  <th className="p-3">Hora</th>
                  <th className="p-3">Localização (GPS)</th>
                  <th className="p-3">Cerca Virtual</th>
                  <th className="p-3 text-right">Foto / Verificação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-100/50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="p-3 font-semibold">{log.userName}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest ${
                        log.action === 'entrada' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400' :
                        log.action === 'saida' ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300' :
                        'bg-amber-100 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400'
                      }`}>
                        {log.action.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="p-3 font-medium text-slate-500">{new Date(log.timestamp).toLocaleString()}</td>
                    <td className="p-3 font-mono text-[10px] text-slate-500">
                      {log.latitude?.toFixed(5)}, {log.longitude?.toFixed(5)}
                    </td>
                    <td className="p-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider flex items-center w-fit gap-1 ${
                        log.isWithinGeofence 
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400' 
                          : 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400'
                      }`}>
                        {log.isWithinGeofence ? 'Dentro' : `Fora (${log.distanceToGeofence}m)`}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                       {log.photoUrl ? (
                         <button 
                           onClick={() => setSelectedPhoto(log.photoUrl)}
                           className="px-2.5 py-1 text-[9px] font-black bg-brand-accent text-white rounded-lg flex items-center gap-1 hover:bg-brand-accent/90 transition-colors uppercase tracking-widest ml-auto"
                         >
                           <Eye size={12} /> Ver Foto
                         </button>
                       ) : (
                         <span className="text-[10px] text-slate-400 italic">Sem Foto</span>
                       )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {logs.length === 0 && (
               <div className="p-8 text-center text-slate-500 font-bold uppercase tracking-wider text-xs">Nenhuma atividade registada hoje.</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function GeoConfig({ darkMode, geoConfig }: { darkMode: boolean; geoConfig: GeoConfigState }) {
  const [formData, setFormData] = useState<GeoConfigState>({ ...geoConfig });
  const [isSaving, setIsSaving] = useState(false);
  const [isLocatingAdmin, setIsLocatingAdmin] = useState(false);
  const [locationError, setLocationError] = useState('');

  const handleFetchCurrentLocation = () => {
    setIsLocatingAdmin(true);
    setLocationError('');
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setFormData(prev => ({
            ...prev,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude
          }));
          setIsLocatingAdmin(false);
        },
        (err) => {
          setLocationError('Não foi possível obter coordenadas automáticas. Verifique as permissões de GPS.');
          setIsLocatingAdmin(false);
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    } else {
      setLocationError('O seu browser não possui suporte à geolocalização.');
      setIsLocatingAdmin(false);
    }
  };

  const handleSave = async () => {
    if (isNaN(formData.lat) || isNaN(formData.lng) || isNaN(formData.radius)) {
      toast.warning("Latitude, Longitude e Raio devem ser valores numéricos válidos.");
      return;
    }

    setIsSaving(true);
    try {
      await setDoc(doc(db, 'geo_settings', 'config'), { ...formData, companyId: 'amatec' });
      toast.success("Configurações de Geolocalização salvas com sucesso!");
    } catch (err: any) {
      console.error(err);
      toast.error("Erro ao guardar definições GPS: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={`p-6 rounded-2xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-100'} shadow-sm space-y-6`}>
      <div className="flex justify-between items-start border-b border-slate-100 dark:border-slate-700 pb-4">
        <div>
          <h3 className="text-lg font-black uppercase tracking-tight">Configurações de Cerca Virtual</h3>
          <p className="text-xs text-slate-500">Defina o ponto geográfico de referência e as regras de restrição por GPS.</p>
        </div>
        <Sliders className="text-brand-accent" size={24} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Coordinates Column */}
        <div className="space-y-4">
          <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">Coordenadas da Sede</h4>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Latitude</label>
              <input 
                type="number" 
                step="any"
                value={formData.lat}
                onChange={(e) => setFormData({ ...formData, lat: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-brand-accent/20"
              />
            </div>
            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Longitude</label>
              <input 
                type="number" 
                step="any"
                value={formData.lng}
                onChange={(e) => setFormData({ ...formData, lng: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-brand-accent/20"
              />
            </div>
          </div>

          <button 
            type="button"
            onClick={handleFetchCurrentLocation}
            disabled={isLocatingAdmin}
            className="w-full py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 text-xs font-black uppercase tracking-wider text-brand-accent rounded-xl transition-all flex items-center justify-center gap-2"
          >
            <Compass className={isLocatingAdmin ? 'animate-spin' : ''} size={14} />
            {isLocatingAdmin ? 'A Obter Coordenadas...' : 'Obter Minha Posição Atual'}
          </button>

          {locationError && (
            <p className="text-[10px] text-red-500 font-bold">{locationError}</p>
          )}

          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Descrição do Local (Nome da Sede)</label>
            <input 
              type="text" 
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder="Ex: Escritório Principal Luanda"
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-brand-accent/20"
            />
          </div>
        </div>

        {/* Rules Column */}
        <div className="space-y-4">
          <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">Regras de Validação</h4>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Raio de Tolerância (metros)</label>
            <div className="flex gap-2">
              <input 
                type="number" 
                value={formData.radius}
                onChange={(e) => setFormData({ ...formData, radius: parseInt(e.target.value) || 0 })}
                className="flex-1 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-brand-accent/20"
              />
              <select 
                onChange={(e) => setFormData({ ...formData, radius: parseInt(e.target.value) || 150 })}
                className="px-2.5 py-2 text-xs bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold"
              >
                <option value="">Predefinidos</option>
                <option value="50">50m</option>
                <option value="100">100m</option>
                <option value="150">150m</option>
                <option value="300">300m</option>
                <option value="500">500m</option>
                <option value="1000">1km</option>
              </select>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
              <div>
                <span className="block text-xs font-black uppercase tracking-wider">Ativar Cerca Virtual</span>
                <span className="text-[10px] text-slate-500">Avalia e sinaliza se o colaborador está dentro ou fora da sede.</span>
              </div>
              <button 
                type="button"
                onClick={() => setFormData({ ...formData, enabled: !formData.enabled })}
                className={`w-12 h-6 rounded-full p-1 transition-all ${formData.enabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white transition-all ${formData.enabled ? 'translate-x-6' : 'translate-x-0'}`} />
              </button>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
              <div>
                <span className="block text-xs font-black uppercase tracking-wider">Bloquear Registo Externo</span>
                <span className="text-[10px] text-slate-500">Impedir totalmente o registo do ponto caso o utilizador esteja fora do raio.</span>
              </div>
              <button 
                type="button"
                disabled={!formData.enabled}
                onClick={() => setFormData({ ...formData, blockOutside: !formData.blockOutside })}
                className={`w-12 h-6 rounded-full p-1 transition-all disabled:opacity-40 ${formData.blockOutside ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white transition-all ${formData.blockOutside ? 'translate-x-6' : 'translate-x-0'}`} />
              </button>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
              <div>
                <span className="block text-xs font-black uppercase tracking-wider">Exigir Selfie Obrigatória</span>
                <span className="text-[10px] text-slate-500">Os colaboradores devem capturar uma foto com a câmara frontal antes de assinar.</span>
              </div>
              <button 
                type="button"
                onClick={() => setFormData({ ...formData, requirePhoto: !formData.requirePhoto })}
                className={`w-12 h-6 rounded-full p-1 transition-all ${formData.requirePhoto ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white transition-all ${formData.requirePhoto ? 'translate-x-6' : 'translate-x-0'}`} />
              </button>
            </div>
          </div>

        </div>

      </div>

      <div className="border-t border-slate-100 dark:border-slate-700 pt-4 flex justify-end gap-2">
        <button 
          onClick={handleSave}
          disabled={isSaving}
          className="px-6 py-2.5 bg-brand-accent hover:bg-brand-accent/90 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-1 shadow-lg shadow-brand-accent/20"
        >
          <Save size={16} />
          {isSaving ? 'A Gravar...' : 'Salvar Configurações'}
        </button>
      </div>
    </div>
  );
}
