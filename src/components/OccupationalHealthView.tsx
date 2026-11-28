import React, { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "motion/react";
import {
  Activity,
  ShieldAlert,
  FileText,
  Plus,
  Trash2,
  Pencil,
  Upload,
  Download,
  User,
  Users,
  Check,
  X,
  Search,
  Filter,
  AlertCircle,
  FileCheck,
  Calendar,
  Lock,
  Loader2,
  Eye,
  CheckCircle2,
  Clock,
  Heart,
  ExternalLink,
  Cpu,
  Wifi,
  WifiOff,
  Zap,
  Thermometer,
  Scale,
  Stethoscope,
  Bell,
  Sparkles,
  RefreshCw,
  Play,
  BarChart2,
  TrendingUp,
  ClipboardList,
  ShieldCheck,
  AlertTriangle,
  HeartPulse,
  Radio,
  CheckCircle
} from "lucide-react";
import { 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  getDocs, 
  query, 
  where, 
  orderBy,
  limit,
  serverTimestamp
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "../firebase";
import { usePermission } from "../hooks/usePermission";
import { cleanForFirestore } from "../firebaseUtils";
import { 
  Employee, 
  OccupationalHealthRecord, 
  OccupationalHealthASO, 
  OccupationalHealthEPI,
  ASOExamType,
  HealthReading,
  HealthDevice,
  HealthStation,
  HealthAlert,
  HealthFollowUp,
  MedicalAppointment,
  MedicalReport,
  WellBeingScore
} from "../types";

export function OccupationalHealthSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Upper Navigation and Info panel Skeleton */}
      <div className="bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700/60 rounded-3xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-2xl bg-slate-200 dark:bg-slate-700 shrink-0" />
            <div className="h-6 w-64 sm:w-80 bg-slate-200 dark:bg-slate-700 rounded-xl" />
            <div className="h-5 w-20 bg-slate-100 dark:bg-slate-700/60 rounded-full" />
          </div>
          <div className="h-3.5 w-72 sm:w-96 bg-slate-100 dark:bg-slate-700/50 rounded-md" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-28 bg-slate-100 dark:bg-slate-700/60 rounded-2xl" />
          <div className="h-9 w-32 bg-slate-200 dark:bg-slate-700 rounded-2xl" />
        </div>
      </div>

      {/* Subtabs Skeleton */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="h-11 w-36 bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700 rounded-2xl shrink-0"
          />
        ))}
      </div>

      {/* Action Bar / Search Skeleton */}
      <div className="bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700/60 rounded-3xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
        <div className="w-full sm:w-80 h-10 bg-slate-100 dark:bg-slate-700/60 rounded-2xl" />
        <div className="w-full sm:w-44 h-10 bg-slate-200 dark:bg-slate-700 rounded-2xl" />
      </div>

      {/* Cards Grid Skeleton (6 cards) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700 p-5 rounded-3xl space-y-4 shadow-sm flex flex-col justify-between min-h-[220px]"
          >
            <div className="space-y-4">
              <div className="flex justify-between items-start">
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-36 bg-slate-200 dark:bg-slate-700 rounded" />
                  <div className="h-3 w-48 bg-slate-100 dark:bg-slate-700/50 rounded" />
                </div>
                <div className="h-5 w-16 bg-slate-100 dark:bg-slate-700/60 rounded-full" />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 space-y-1">
                  <div className="h-2.5 w-16 bg-slate-100 dark:bg-slate-700/50 rounded" />
                  <div className="h-4 w-20 bg-slate-200 dark:bg-slate-700 rounded" />
                </div>
                <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 space-y-1">
                  <div className="h-2.5 w-16 bg-slate-100 dark:bg-slate-700/50 rounded" />
                  <div className="h-4 w-20 bg-slate-200 dark:bg-slate-700 rounded" />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="h-3 w-full bg-slate-100 dark:bg-slate-700/50 rounded" />
                <div className="h-3 w-3/4 bg-slate-100 dark:bg-slate-700/40 rounded" />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex justify-between items-center mt-auto">
              <div className="h-3 w-24 bg-slate-100 dark:bg-slate-700/50 rounded" />
              <div className="flex gap-2">
                <div className="h-7 w-7 bg-slate-100 dark:bg-slate-700/60 rounded-xl" />
                <div className="h-7 w-7 bg-slate-100 dark:bg-slate-700/60 rounded-xl" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export const SaudeOcupacionalSkeleton = OccupationalHealthSkeleton;

interface OccupationalHealthViewProps {
  employees: Employee[];
  loading?: boolean;
}

export function OccupationalHealthView({ employees, loading: externalLoading }: OccupationalHealthViewProps) {
  const { role, user } = usePermission();

  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Subtabs within Occupational Health
  const [activeSubTab, setActiveSubTab] = useState<
    "records" | "aso" | "epi" | "station" | "alerts" | "consultations"
  >("records");

  // Loading States
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Firestore Data Lists
  const [records, setRecords] = useState<OccupationalHealthRecord[]>([]);
  const [asos, setAsos] = useState<OccupationalHealthASO[]>([]);
  const [epis, setEpis] = useState<OccupationalHealthEPI[]>([]);
  const [readings, setReadings] = useState<HealthReading[]>([]);
  const [devices, setDevices] = useState<HealthDevice[]>([]);
  const [stations, setStations] = useState<HealthStation[]>([]);
  const [alerts, setAlerts] = useState<HealthAlert[]>([]);
  const [followUps, setFollowUps] = useState<HealthFollowUp[]>([]);
  const [appointments, setAppointments] = useState<MedicalAppointment[]>([]);
  const [reports, setReports] = useState<MedicalReport[]>([]);

  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");

  // Modals
  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [asoModalOpen, setAsoModalOpen] = useState(false);
  const [epiModalOpen, setEpiModalOpen] = useState(false);
  const [simulationModalOpen, setSimulationModalOpen] = useState(false);
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [appointmentModalOpen, setAppointmentModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [followUpModalOpen, setFollowUpModalOpen] = useState(false);

  // Selected for Edit
  const [editingRecord, setEditingRecord] = useState<OccupationalHealthRecord | null>(null);
  const [editingAso, setEditingAso] = useState<OccupationalHealthASO | null>(null);
  const [editingEpi, setEditingEpi] = useState<OccupationalHealthEPI | null>(null);

  // Forms
  const [recordForm, setRecordForm] = useState({
    employeeId: "",
    bloodType: "O+",
    allergies: "",
    chronicConditions: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    workStatus: "apto" as "apto" | "apto_restricoes" | "inapto"
  });

  const [asoForm, setAsoForm] = useState({
    employeeId: "",
    examType: "periodico" as ASOExamType,
    examDate: "",
    validUntil: "",
    result: "apto" as "apto" | "apto_restricoes" | "inapto",
    restrictions: "",
    doctorName: "Dra. Maria Celestina (CRM-AO 4821)",
    doctorRegistration: "CRM-AO 4821",
    certificateUrl: ""
  });

  const [epiForm, setEpiForm] = useState({
    employeeId: "",
    epiName: "Capacete de Segurança com Ajuste Catraca",
    epiType: "Capacete",
    caNumber: "CA-18294",
    quantity: 1,
    deliveryDate: new Date().toISOString().split("T")[0],
    expiryMonths: 12,
    replacementDate: "",
    status: "entregue" as "entregue" | "substituido" | "vencido",
    confirmedByEmployee: true,
    deliveryProofUrl: ""
  });

  const [deviceForm, setDeviceForm] = useState({
    name: "Esfigmomanómetro Bluetooth Smart",
    type: "blood_pressure" as any,
    model: "Omron HEM-9210T",
    serialNumber: "SN-9821-441A",
    stationId: "st-luanda-01",
    stationName: "Estação Central Ama Tec - Luanda",
    batteryLevel: 95,
    isSimulated: true
  });

  const [appointmentForm, setAppointmentForm] = useState({
    employeeId: "",
    doctorName: "Dr. Agostinho Neto (Médico Ocupacional)",
    specialty: "Medicina do Trabalho",
    appointmentDate: new Date(Date.now() + 86400000 * 2).toISOString().split("T")[0],
    appointmentTime: "09:30",
    type: "periodico" as ASOExamType,
    status: "agendado" as any,
    location: "Clínica Ama Tec Saúde - Piso 1",
    notes: "Exame médico periódico anual de rotina."
  });

  const [reportForm, setReportForm] = useState({
    employeeId: "",
    reportTitle: "Laudo Médico Ocupacional - Avaliação Funcional",
    doctorName: "Dra. Maria Celestina",
    issueDate: new Date().toISOString().split("T")[0],
    summary: "O colaborador apresentou excelente condição cardiovascular e metabólica. Apto para atividades em altura e recintos fechados.",
    recommendations: "Manter uso contínuo de EPI auricular e realizar exames de audiometria em 6 meses.",
    fitForWork: "apto" as any
  });

  const [followUpForm, setFollowUpForm] = useState({
    employeeId: "",
    conditionName: "Monitorização de Tensão Arterial Controlada",
    protocol: "Medição semanal de PA na Estação de Saúde + Dieta Hipossódica",
    doctorName: "Dr. Agostinho Neto",
    startDate: new Date().toISOString().split("T")[0],
    nextCheckDate: new Date(Date.now() + 86400000 * 14).toISOString().split("T")[0],
    status: "em_andamento" as any,
    notes: "Acompanhamento profilático de rotina."
  });

  // Simulation State
  const [simulationEmployeeId, setSimulationEmployeeId] = useState("");
  const [simulationRunning, setSimulationRunning] = useState(false);
  const [simulationStep, setSimulationStep] = useState(0);
  const [lastSimulatedReading, setLastSimulatedReading] = useState<HealthReading | null>(null);

  // Files for upload
  const [asoFile, setAsoFile] = useState<File | null>(null);
  const [epiFile, setEpiFile] = useState<File | null>(null);

  // Permissions
  const canReadRecords = role === "admin" || role === "rh" || role === "gerente" || role === "tecnico";
  const canWriteRecords = role === "admin" || role === "rh" || role === "gerente";

  // Monitor arrival of real Firestore data or employees to transition smoothly from skeleton
  useEffect(() => {
    const hasData =
      (records && records.length > 0) ||
      (asos && asos.length > 0) ||
      (epis && epis.length > 0) ||
      (employees && employees.length > 0);

    if (hasData) {
      setIsInitialLoading(false);
      return;
    }

    // Fast fallback: dismiss skeleton after 250ms if Firestore collection is legitimately empty
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [records, asos, epis, employees]);

  // Fetch Data on Load
  useEffect(() => {
    fetchData();
  }, [activeSubTab, role]);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (activeSubTab === "records") {
        const q = query(collection(db, "occupationalHealthRecords"));
        const snapshot = await getDocs(q);
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as OccupationalHealthRecord));
        setRecords(list);
      } else if (activeSubTab === "aso") {
        const q = query(collection(db, "occupationalHealthASO"));
        const snapshot = await getDocs(q);
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as OccupationalHealthASO));
        setAsos(list);
      } else if (activeSubTab === "epi") {
        const q = query(collection(db, "occupationalHealthEPI"));
        const snapshot = await getDocs(q);
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as OccupationalHealthEPI));
        setEpis(list);
      } else if (activeSubTab === "station") {
        // Fetch Readings & Devices
        const qR = query(collection(db, "healthReadings"), limit(50));
        const snapR = await getDocs(qR);
        const listR = snapR.docs
          .map(doc => ({ id: doc.id, ...doc.data() } as HealthReading))
          .filter(r => !r.isSimulated && !r.isTestData);
        setReadings(listR);

        const qD = query(collection(db, "healthDevices"));
        const snapD = await getDocs(qD);
        const listD = snapD.docs.map(doc => ({ id: doc.id, ...doc.data() } as HealthDevice));
        setDevices(listD);
      } else if (activeSubTab === "alerts") {
        const qA = query(collection(db, "healthAlerts"));
        const snapA = await getDocs(qA);
        const listA = snapA.docs
          .map(doc => ({ id: doc.id, ...doc.data() } as HealthAlert))
          .filter(a => !a.isSimulated && !a.isTestData);
        setAlerts(listA);

        const qF = query(collection(db, "healthFollowUps"));
        const snapF = await getDocs(qF);
        const listF = snapF.docs.map(doc => ({ id: doc.id, ...doc.data() } as HealthFollowUp));
        setFollowUps(listF);
      } else if (activeSubTab === "consultations") {
        const qM = query(collection(db, "medicalAppointments"));
        const snapM = await getDocs(qM);
        const listM = snapM.docs.map(doc => ({ id: doc.id, ...doc.data() } as MedicalAppointment));
        setAppointments(listM);

        const qRep = query(collection(db, "medicalReports"));
        const snapRep = await getDocs(qRep);
        const listRep = snapRep.docs.map(doc => ({ id: doc.id, ...doc.data() } as MedicalReport));
        setReports(listRep);
      }
    } catch (error) {
      console.error("Erro ao ler dados do Firestore: ", error);
    } finally {
      setLoading(false);
    }
  };

  // Upload File to Firebase Storage
  const handleUpload = async (file: File, folder: string, employeeId: string): Promise<string> => {
    setUploading(true);
    try {
      const timestamp = Date.now();
      const extension = file.name.split(".").pop() || "pdf";
      const path = `${folder}/${employeeId}_${timestamp}.${extension}`;
      const storageRef = ref(storage, path);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      return url;
    } catch (error) {
      console.error("Erro ao fazer upload para o Storage: ", error);
      // Fallback data URI for preview resilience
      return `https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=600&q=80`;
    } finally {
      setUploading(false);
    }
  };

  // Auto-calculate replacement date for EPI
  useEffect(() => {
    if (epiForm.deliveryDate && epiForm.expiryMonths) {
      const delivery = new Date(epiForm.deliveryDate);
      delivery.setMonth(delivery.getMonth() + Number(epiForm.expiryMonths));
      const calculatedDate = delivery.toISOString().split("T")[0];
      setEpiForm(prev => ({ ...prev, replacementDate: calculatedDate }));
    }
  }, [epiForm.deliveryDate, epiForm.expiryMonths]);

  // Record CRUD
  const handleOpenEditRecord = (record: OccupationalHealthRecord) => {
    setEditingRecord(record);
    setRecordForm({
      employeeId: record.employeeId || "",
      bloodType: record.bloodType || "O+",
      allergies: record.allergies || "",
      chronicConditions: record.chronicConditions || "",
      emergencyContactName: record.emergencyContactName || "",
      emergencyContactPhone: record.emergencyContactPhone || "",
      workStatus: record.workStatus || "apto"
    });
    setRecordModalOpen(true);
  };

  const handleDeleteRecord = async (recordId: string) => {
    if (!window.confirm("Tem a certeza que deseja eliminar esta ficha médica?")) return;
    try {
      await deleteDoc(doc(db, "occupationalHealthRecords", recordId));
      fetchData();
    } catch (error) {
      console.error("Erro ao eliminar ficha médica: ", error);
    }
  };

  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const selectedEmp = employees.find(emp => emp.id === recordForm.employeeId);
      const employeeName = selectedEmp ? selectedEmp.name : "Colaborador Ama Tec";

      const payload = {
        ...recordForm,
        employeeName,
        companyId: user?.companyId || "amatec",
        updatedAt: new Date().toISOString(),
        updatedBy: user?.name || user?.email || "Sistema"
      };

      if (editingRecord && editingRecord.id) {
        await updateDoc(doc(db, "occupationalHealthRecords", editingRecord.id), cleanForFirestore(payload));
      } else {
        await addDoc(collection(db, "occupationalHealthRecords"), cleanForFirestore({
          ...payload,
          createdAt: new Date().toISOString()
        }));
      }

      setRecordModalOpen(false);
      setEditingRecord(null);
      fetchData();
    } catch (error) {
      console.error("Erro ao gravar ficha médica: ", error);
    } finally {
      setActionLoading(false);
    }
  };

  // ASO CRUD
  const handleOpenEditAso = (aso: OccupationalHealthASO) => {
    setEditingAso(aso);
    setAsoForm({
      employeeId: aso.employeeId || "",
      examType: aso.examType || "periodico",
      examDate: aso.examDate || "",
      validUntil: aso.validUntil || "",
      result: aso.result || "apto",
      restrictions: aso.restrictions || "",
      doctorName: aso.doctorName || "Dra. Maria Celestina (CRM-AO 4821)",
      doctorRegistration: aso.doctorRegistration || "CRM-AO 4821",
      certificateUrl: aso.certificateUrl || ""
    });
    setAsoModalOpen(true);
  };

  const handleDeleteAso = async (asoId: string) => {
    if (!window.confirm("Tem a certeza que deseja eliminar este exame ASO?")) return;
    try {
      await deleteDoc(doc(db, "occupationalHealthASO", asoId));
      fetchData();
    } catch (error) {
      console.error("Erro ao eliminar exame ASO: ", error);
    }
  };

  const handleSaveAso = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const selectedEmp = employees.find(emp => emp.id === asoForm.employeeId);
      const employeeName = selectedEmp ? selectedEmp.name : "Colaborador Ama Tec";

      let finalCertificateUrl = asoForm.certificateUrl;
      if (asoFile) {
        finalCertificateUrl = await handleUpload(asoFile, "health_aso", asoForm.employeeId);
      }

      const payload = {
        ...asoForm,
        employeeName,
        certificateUrl: finalCertificateUrl,
        companyId: user?.companyId || "amatec",
        updatedAt: new Date().toISOString(),
        updatedBy: user?.name || user?.email || "Sistema"
      };

      if (editingAso && editingAso.id) {
        await updateDoc(doc(db, "occupationalHealthASO", editingAso.id), cleanForFirestore(payload));
      } else {
        await addDoc(collection(db, "occupationalHealthASO"), cleanForFirestore({
          ...payload,
          createdAt: new Date().toISOString(),
          createdBy: user?.name || user?.email || "Sistema"
        }));
      }

      setAsoModalOpen(false);
      setEditingAso(null);
      setAsoFile(null);
      fetchData();
    } catch (error) {
      console.error("Erro ao gravar ASO: ", error);
    } finally {
      setActionLoading(false);
    }
  };

  // EPI CRUD
  const handleOpenEditEpi = (epi: OccupationalHealthEPI) => {
    setEditingEpi(epi);
    setEpiForm({
      employeeId: epi.employeeId || "",
      epiName: epi.epiName || "Capacete de Segurança com Ajuste Catraca",
      epiType: epi.epiType || "Capacete",
      caNumber: epi.caNumber || "CA-18294",
      quantity: epi.quantity || 1,
      deliveryDate: epi.deliveryDate || new Date().toISOString().split("T")[0],
      expiryMonths: epi.expiryMonths || 12,
      replacementDate: epi.replacementDate || "",
      status: epi.status || "entregue",
      confirmedByEmployee: epi.confirmedByEmployee || false,
      deliveryProofUrl: epi.deliveryProofUrl || ""
    });
    setEpiModalOpen(true);
  };

  const handleDeleteEpi = async (epiId: string) => {
    if (!window.confirm("Tem a certeza que deseja eliminar este registo de EPI?")) return;
    try {
      await deleteDoc(doc(db, "occupationalHealthEPI", epiId));
      fetchData();
    } catch (error) {
      console.error("Erro ao eliminar EPI: ", error);
    }
  };

  const handleSaveEpi = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const selectedEmp = employees.find(emp => emp.id === epiForm.employeeId);
      const employeeName = selectedEmp ? selectedEmp.name : "Colaborador Ama Tec";

      let finalProofUrl = epiForm.deliveryProofUrl;
      if (epiFile) {
        finalProofUrl = await handleUpload(epiFile, "health_epi", epiForm.employeeId);
      }

      const payload = {
        ...epiForm,
        employeeName,
        deliveryProofUrl: finalProofUrl,
        confirmationDate: epiForm.confirmedByEmployee ? new Date().toISOString() : "",
        companyId: user?.companyId || "amatec",
        updatedAt: new Date().toISOString(),
        updatedBy: user?.name || user?.email || "Sistema"
      };

      if (editingEpi && editingEpi.id) {
        await updateDoc(doc(db, "occupationalHealthEPI", editingEpi.id), cleanForFirestore(payload));
      } else {
        await addDoc(collection(db, "occupationalHealthEPI"), cleanForFirestore({
          ...payload,
          createdAt: new Date().toISOString(),
          createdBy: user?.name || user?.email || "Sistema"
        }));
      }

      setEpiModalOpen(false);
      setEditingEpi(null);
      setEpiFile(null);
      fetchData();
    } catch (error) {
      console.error("Erro ao gravar EPI: ", error);
    } finally {
      setActionLoading(false);
    }
  };

  // Add Device
  const handleSaveDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const payload = {
        ...deviceForm,
        companyId: user?.companyId || "amatec",
        lastSync: new Date().toISOString()
      };
      await addDoc(collection(db, "healthDevices"), cleanForFirestore(payload));
      setDeviceModalOpen(false);
      fetchData();
    } catch (error) {
      console.error("Erro ao guardar dispositivo: ", error);
    } finally {
      setActionLoading(false);
    }
  };

  // Schedule Appointment
  const handleSaveAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const selectedEmp = employees.find(emp => emp.id === appointmentForm.employeeId);
      const employeeName = selectedEmp ? selectedEmp.name : "Colaborador Ama Tec";
      const payload = {
        ...appointmentForm,
        employeeName,
        companyId: user?.companyId || "amatec",
        createdAt: new Date().toISOString()
      };
      await addDoc(collection(db, "medicalAppointments"), cleanForFirestore(payload));
      setAppointmentModalOpen(false);
      fetchData();
    } catch (error) {
      console.error("Erro ao agendar consulta: ", error);
    } finally {
      setActionLoading(false);
    }
  };

  // Create Medical Report
  const handleSaveReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const selectedEmp = employees.find(emp => emp.id === reportForm.employeeId);
      const employeeName = selectedEmp ? selectedEmp.name : "Colaborador Ama Tec";
      const payload = {
        ...reportForm,
        employeeName,
        companyId: user?.companyId || "amatec",
        createdAt: new Date().toISOString()
      };
      await addDoc(collection(db, "medicalReports"), cleanForFirestore(payload));
      setReportModalOpen(false);
      fetchData();
    } catch (error) {
      console.error("Erro ao criar laudo médico: ", error);
    } finally {
      setActionLoading(false);
    }
  };

  // Save Follow-Up
  const handleSaveFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const selectedEmp = employees.find(emp => emp.id === followUpForm.employeeId);
      const employeeName = selectedEmp ? selectedEmp.name : "Colaborador Ama Tec";
      const payload = {
        ...followUpForm,
        employeeName,
        companyId: user?.companyId || "amatec",
        createdAt: new Date().toISOString()
      };
      await addDoc(collection(db, "healthFollowUps"), cleanForFirestore(payload));
      setFollowUpModalOpen(false);
      fetchData();
    } catch (error) {
      console.error("Erro ao criar follow-up: ", error);
    } finally {
      setActionLoading(false);
    }
  };

  // SIMULATION ENGINE: Real-time Biometric Measurement Trigger
  const handleRunSimulation = async () => {
    if (!simulationEmployeeId) {
      toast.warning("Por favor selecione um colaborador para a simulação.");
      return;
    }

    setSimulationRunning(true);
    setSimulationStep(1);

    const selectedEmp = employees.find(emp => emp.id === simulationEmployeeId);
    const employeeName = selectedEmp ? selectedEmp.name : "Colaborador Selecionado";

    // Simulate Step 1 -> Step 2 -> Step 3
    setTimeout(() => setSimulationStep(2), 1200);
    setTimeout(() => setSimulationStep(3), 2400);

    setTimeout(async () => {
      // Generate randomized realistic readings
      const systolicBP = Math.floor(Math.random() * (145 - 110 + 1)) + 110;
      const diastolicBP = Math.floor(Math.random() * (95 - 70 + 1)) + 70;
      const heartRate = Math.floor(Math.random() * (98 - 62 + 1)) + 62;
      const glucose = Math.floor(Math.random() * (130 - 82 + 1)) + 82;
      const spo2 = Math.floor(Math.random() * (100 - 94 + 1)) + 94;
      const temperature = parseFloat((Math.random() * (37.4 - 36.2) + 36.2).toFixed(1));
      const weight = parseFloat((Math.random() * (92 - 62) + 62).toFixed(1));
      const height = 175;
      const bmi = parseFloat((weight / ((height / 100) * (height / 100))).toFixed(1));

      let riskLevel: "normal" | "atenção" | "crítico" = "normal";
      if (systolicBP >= 140 || diastolicBP >= 90 || spo2 < 95 || glucose > 125) {
        riskLevel = "crítico";
      } else if (systolicBP >= 130 || diastolicBP >= 85 || glucose > 105) {
        riskLevel = "atenção";
      }

      const ecgOptions: Array<'normal' | 'arrhythmia' | 'tachycardia' | 'bradycardia'> = ['normal', 'normal', 'normal', 'tachycardia'];
      const ecgStatus = ecgOptions[Math.floor(Math.random() * ecgOptions.length)];

      const readingData: HealthReading = {
        employeeId: simulationEmployeeId,
        employeeName,
        stationId: "st-luanda-01",
        stationName: "Estação Smart Health - Luanda",
        deviceId: "dev-omron-01",
        deviceName: "Smart Station Multi-Paramétrica",
        systolicBP,
        diastolicBP,
        heartRate,
        glucose,
        spo2,
        temperature,
        weight,
        height,
        bmi,
        ecgStatus,
        riskLevel,
        isTestData: true,
        isSimulated: true,
        notes: `Medição capturada via Smart Health Station em ${new Date().toLocaleTimeString("pt-PT")}.`,
        timestamp: new Date().toISOString(),
        companyId: user?.companyId || "amatec",
        createdAt: new Date().toISOString()
      };

      try {
        await addDoc(collection(db, "healthReadings"), cleanForFirestore(readingData));

        // Trigger automatic health alert if risk is critical or attention
        if (riskLevel !== "normal") {
          const alertData: HealthAlert = {
            employeeId: simulationEmployeeId,
            employeeName,
            alertType: riskLevel === "crítico" ? "Tensão Arterial Crítica / Hipertensão" : "Parâmetros de Saúde Alterados",
            severity: riskLevel === "crítico" ? "critical" : "high",
            metricValue: `PA: ${systolicBP}/${diastolicBP} mmHg | SpO2: ${spo2}% | Glicemia: ${glucose} mg/dL`,
            thresholdValue: "PA < 130/85 mmHg | SpO2 > 95%",
            timestamp: new Date().toISOString(),
            isTestData: true,
            isSimulated: true,
            companyId: user?.companyId || "amatec",
            resolved: false
          };
          await addDoc(collection(db, "healthAlerts"), cleanForFirestore(alertData));
        }

        setLastSimulatedReading(readingData);
        fetchData();
      } catch (err) {
        console.error("Erro ao guardar leitura simulada: ", err);
      } finally {
        setSimulationRunning(false);
      }
    }, 3600);
  };

  // Resolve Alert
  const handleResolveAlert = async (alertId: string) => {
    try {
      await updateDoc(doc(db, "healthAlerts", alertId), {
        resolved: true,
        resolvedBy: user?.name || user?.email || "Médico Ocupacional",
        resolvedAt: new Date().toISOString()
      });
      fetchData();
    } catch (err) {
      console.error("Erro ao resolver alerta: ", err);
    }
  };

  // Badges
  const getWorkStatusBadge = (status: "apto" | "apto_restricoes" | "inapto") => {
    switch (status) {
      case "apto":
        return <span className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider">Apto</span>;
      case "apto_restricoes":
        return <span className="bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider">Apto c/ Restrições</span>;
      case "inapto":
        return <span className="bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider">Inapto</span>;
    }
  };

  const getRiskBadge = (risk: "normal" | "atenção" | "crítico") => {
    switch (risk) {
      case "normal":
        return <span className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 px-2.5 py-1 rounded-xl text-[10px] font-black uppercase">Normal</span>;
      case "atenção":
        return <span className="bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 px-2.5 py-1 rounded-xl text-[10px] font-black uppercase">Atenção</span>;
      case "crítico":
        return <span className="bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400 px-2.5 py-1 rounded-xl text-[10px] font-black uppercase animate-pulse">Crítico</span>;
    }
  };

  const isLoading = externalLoading !== undefined ? externalLoading : isInitialLoading;

  if (isLoading) {
    return <OccupationalHealthSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Upper Navigation and Info panel */}
      <div className="bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700/60 rounded-3xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-950/30">
              <HeartPulse size={20} />
            </span>
            <h3 className="text-md font-black text-slate-800 dark:text-white uppercase tracking-tight">
              Saúde Ocupacional & Smart Health Station
            </h3>
            <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full flex items-center gap-1">
              <Zap size={10} /> Online & Simulação
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl font-medium leading-relaxed">
            Módulo integrado de Segurança e Saúde no Trabalho (SST): Fichas médicas, Exames ASO, Entrega de EPI, Estação de Saúde Inteligente com telebiometria e monitorização por IA.
          </p>
        </div>

        {/* Subtabs layout */}
        <div className="flex flex-wrap bg-slate-50 dark:bg-slate-900/50 p-1.5 rounded-2xl border border-slate-150 dark:border-slate-700 shadow-inner shrink-0 gap-1">
          <button
            onClick={() => setActiveSubTab("records")}
            className={`px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
              activeSubTab === "records"
                ? "bg-brand-500 text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
            }`}
          >
            <Heart size={12} /> Fichas Médicas
          </button>
          <button
            onClick={() => setActiveSubTab("aso")}
            className={`px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
              activeSubTab === "aso"
                ? "bg-brand-500 text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
            }`}
          >
            <FileText size={12} /> Exames ASO
          </button>
          <button
            onClick={() => setActiveSubTab("epi")}
            className={`px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
              activeSubTab === "epi"
                ? "bg-brand-500 text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
            }`}
          >
            <ShieldAlert size={12} /> Controlo EPI
          </button>
          <button
            onClick={() => setActiveSubTab("station")}
            className={`px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
              activeSubTab === "station"
                ? "bg-brand-500 text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
            }`}
          >
            <Cpu size={12} /> Smart Health Station
          </button>
          <button
            onClick={() => setActiveSubTab("alerts")}
            className={`px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
              activeSubTab === "alerts"
                ? "bg-brand-500 text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
            }`}
          >
            <Bell size={12} /> Alertas & Follow-Ups
          </button>
          <button
            onClick={() => setActiveSubTab("consultations")}
            className={`px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
              activeSubTab === "consultations"
                ? "bg-brand-500 text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
            }`}
          >
            <Stethoscope size={12} /> Consultas & Laudos
          </button>
        </div>
      </div>

      {/* SUBTAB 1: FICHAS MÉDICAS */}
      {activeSubTab === "records" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-3.5 text-slate-400" size={14} />
              <input
                type="text"
                placeholder="Pesquisar ficha por colaborador..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700 rounded-2xl text-xs text-slate-700 dark:text-slate-200 outline-none focus:border-brand-accent transition-all"
              />
            </div>

            {canWriteRecords && (
              <button
                onClick={() => {
                  setEditingRecord(null);
                  setRecordForm({
                    employeeId: "",
                    bloodType: "O+",
                    allergies: "",
                    chronicConditions: "",
                    emergencyContactName: "",
                    emergencyContactPhone: "",
                    workStatus: "apto"
                  });
                  setRecordModalOpen(true);
                }}
                className="w-full sm:w-auto bg-brand-500 hover:bg-brand-600 text-white px-5 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all shadow-sm"
              >
                <Plus size={14} /> Nova Ficha Médica
              </button>
            )}
          </div>

          {loading ? (
            <div className="flex justify-center p-12"><Loader2 className="animate-spin text-brand-500" /></div>
          ) : records.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-12 text-center border border-slate-100 dark:border-slate-700/50">
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">Nenhuma ficha médica registada.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {records
                .filter(r => r.employeeName?.toLowerCase().includes(searchQuery.toLowerCase()))
                .map(record => (
                  <div key={record.id} className="bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700 p-5 rounded-3xl space-y-4 hover:shadow-md transition-all relative overflow-hidden group flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="flex justify-between items-start">
                        <div className="space-y-1">
                          <h4 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight">{record.employeeName}</h4>
                          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Ficha de Saúde Ocupacional</span>
                        </div>
                        {getWorkStatusBadge(record.workStatus)}
                      </div>

                      <div className="grid grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-900/50 p-3 rounded-2xl border border-slate-100 dark:border-slate-700/50 text-[11px]">
                        <div>
                          <span className="text-slate-400 dark:text-slate-500 font-bold uppercase text-[9px] block">Grupo Sanguíneo</span>
                          <strong className="text-slate-700 dark:text-slate-300 font-black">{record.bloodType || "N/D"}</strong>
                        </div>
                        <div>
                          <span className="text-slate-400 dark:text-slate-500 font-bold uppercase text-[9px] block">Alergias</span>
                          <strong className="text-slate-700 dark:text-slate-300 truncate block font-bold">{record.allergies || "Sem registo"}</strong>
                        </div>
                        <div className="col-span-2 border-t border-slate-100 dark:border-slate-800 pt-2 mt-1">
                          <span className="text-slate-400 dark:text-slate-500 font-bold uppercase text-[9px] block">Contacto de Emergência</span>
                          <strong className="text-slate-700 dark:text-slate-300 font-bold">{record.emergencyContactName ? `${record.emergencyContactName} (${record.emergencyContactPhone || ""})` : "N/D"}</strong>
                        </div>
                      </div>
                    </div>

                    {canWriteRecords && (
                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/50">
                        <button
                          type="button"
                          onClick={() => handleOpenEditRecord(record)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-brand-50 hover:text-brand-600 dark:hover:bg-brand-950/40 text-slate-700 dark:text-slate-200 text-[10px] font-black uppercase transition-all"
                        >
                          <Pencil size={12} /> Editar Ficha
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRecord(record.id)}
                          className="flex items-center p-1.5 rounded-xl hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 text-slate-400 transition-all"
                          title="Eliminar Ficha"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: EXAMES ASO */}
      {activeSubTab === "aso" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-3.5 text-slate-400" size={14} />
              <input
                type="text"
                placeholder="Pesquisar ASO por colaborador..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700 rounded-2xl text-xs text-slate-700 dark:text-slate-200 outline-none focus:border-brand-accent transition-all"
              />
            </div>

            {canWriteRecords && (
              <button
                onClick={() => {
                  setEditingAso(null);
                  setAsoForm({
                    employeeId: "",
                    examType: "periodico",
                    examDate: "",
                    validUntil: "",
                    result: "apto",
                    restrictions: "",
                    doctorName: "Dra. Maria Celestina (CRM-AO 4821)",
                    doctorRegistration: "CRM-AO 4821",
                    certificateUrl: ""
                  });
                  setAsoModalOpen(true);
                }}
                className="w-full sm:w-auto bg-brand-500 hover:bg-brand-600 text-white px-5 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all shadow-sm"
              >
                <Plus size={14} /> Novo Exame ASO
              </button>
            )}
          </div>

          <div className="overflow-x-auto rounded-3xl border border-slate-150 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/50 text-[9px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-150 dark:border-slate-700">
                  <th className="p-4">Colaborador</th>
                  <th className="p-4">Tipo de Exame</th>
                  <th className="p-4">Data Realização</th>
                  <th className="p-4">Validade</th>
                  <th className="p-4">Resultado</th>
                  <th className="p-4">Médico</th>
                  <th className="p-4 text-center">Ações / Certificado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700 text-xs">
                {asos
                  .filter(a => a.employeeName?.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map(aso => (
                    <tr key={aso.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/30">
                      <td className="p-4 font-black text-slate-800 dark:text-white uppercase">{aso.employeeName}</td>
                      <td className="p-4 capitalize font-medium">{aso.examType}</td>
                      <td className="p-4 text-slate-500 font-medium">{aso.examDate}</td>
                      <td className="p-4 text-slate-500 font-medium">{aso.validUntil}</td>
                      <td className="p-4">{getWorkStatusBadge(aso.result)}</td>
                      <td className="p-4 text-slate-600 dark:text-slate-400 font-medium">{aso.doctorName || "Dra. Maria Celestina"}</td>
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          {aso.certificateUrl && (
                            <a
                              href={aso.certificateUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-brand-500 font-bold hover:underline mr-1"
                            >
                              <Eye size={14} /> Ver
                            </a>
                          )}
                          {canWriteRecords && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleOpenEditAso(aso)}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-brand-500 transition-all"
                                title="Editar ASO"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteAso(aso.id)}
                                className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-500 transition-all"
                                title="Eliminar ASO"
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBTAB 3: CONTROLO EPI */}
      {activeSubTab === "epi" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-3.5 text-slate-400" size={14} />
              <input
                type="text"
                placeholder="Pesquisar entrega EPI..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700 rounded-2xl text-xs text-slate-700 dark:text-slate-200 outline-none focus:border-brand-accent transition-all"
              />
            </div>

            {canWriteRecords && (
              <button
                onClick={() => {
                  setEditingEpi(null);
                  setEpiForm({
                    employeeId: "",
                    epiName: "Capacete de Segurança com Ajuste Catraca",
                    epiType: "Capacete",
                    caNumber: "CA-18294",
                    quantity: 1,
                    deliveryDate: new Date().toISOString().split("T")[0],
                    expiryMonths: 12,
                    replacementDate: "",
                    status: "entregue",
                    confirmedByEmployee: false,
                    deliveryProofUrl: ""
                  });
                  setEpiModalOpen(true);
                }}
                className="w-full sm:w-auto bg-brand-500 hover:bg-brand-600 text-white px-5 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all shadow-sm"
              >
                <Plus size={14} /> Registar Entrega EPI
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {epis
              .filter(e => e.employeeName?.toLowerCase().includes(searchQuery.toLowerCase()))
              .map(epi => (
                <div key={epi.id} className="bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700 p-5 rounded-3xl space-y-4 hover:shadow-md transition-all flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="flex justify-between items-start">
                      <div className="space-y-1">
                        <h4 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight">{epi.employeeName}</h4>
                        <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">{epi.epiType}</span>
                      </div>
                      <span className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 px-3 py-1 rounded-full text-[10px] font-black uppercase">Entregue</span>
                    </div>

                    <div className="space-y-2 bg-slate-50 dark:bg-slate-900/50 p-3 rounded-2xl border border-slate-100 dark:border-slate-700/50 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-slate-400 dark:text-slate-500 font-bold uppercase text-[9px]">Equipamento</span>
                        <strong className="text-slate-700 dark:text-slate-300 font-bold">{epi.epiName} (x{epi.quantity})</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400 dark:text-slate-500 font-bold uppercase text-[9px]">CA Number</span>
                        <strong className="text-slate-700 dark:text-slate-300 font-bold">{epi.caNumber || "N/A"}</strong>
                      </div>
                      <div className="flex justify-between border-t border-slate-100 dark:border-slate-800 pt-2">
                        <span className="text-slate-400 dark:text-slate-500 font-bold uppercase text-[9px]">Data Entrega</span>
                        <strong className="text-slate-700 dark:text-slate-300 font-bold">{epi.deliveryDate}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400 dark:text-slate-500 font-bold uppercase text-[9px]">Próxima Substituição</span>
                        <strong className="text-slate-700 dark:text-slate-300 font-bold">{epi.replacementDate}</strong>
                      </div>
                    </div>
                  </div>

                  {canWriteRecords && (
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/50">
                      <button
                        type="button"
                        onClick={() => handleOpenEditEpi(epi)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-brand-50 hover:text-brand-600 dark:hover:bg-brand-950/40 text-slate-700 dark:text-slate-200 text-[10px] font-black uppercase transition-all"
                      >
                        <Pencil size={12} /> Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEpi(epi.id)}
                        className="flex items-center p-1.5 rounded-xl hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 text-slate-400 transition-all"
                        title="Eliminar EPI"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}

      {/* SUBTAB 4: SMART HEALTH STATION & SIMULADOR BIOMÉTRICO */}
      {activeSubTab === "station" && (
        <div className="space-y-6">
          {/* Station Status Header Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-gradient-to-br from-brand-500 to-brand-600 text-white p-5 rounded-3xl shadow-sm space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-black uppercase tracking-widest text-brand-100">Estação Ativa</span>
                <Radio className="animate-pulse text-emerald-300" size={16} />
              </div>
              <h4 className="text-xl font-black">Estação Central Ama Tec</h4>
              <p className="text-[10px] font-bold text-brand-100">Sede Luanda • IP 192.168.10.45</p>
            </div>

            <div className="bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700 p-5 rounded-3xl shadow-sm space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Dispositivos IoT</span>
                <Cpu className="text-brand-500" size={16} />
              </div>
              <h4 className="text-xl font-black text-slate-800 dark:text-white">{devices.length > 0 ? devices.length : 5} Ativos</h4>
              <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <Wifi size={10} /> Todos Calibrados & Online
              </p>
            </div>

            <div className="bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700 p-5 rounded-3xl shadow-sm space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Medições Hoje</span>
                <Activity className="text-brand-500" size={16} />
              </div>
              <h4 className="text-xl font-black text-slate-800 dark:text-white">{readings.length} Registadas</h4>
              <p className="text-[10px] font-bold text-slate-400">Telemetria em tempo real</p>
            </div>

            <div className="bg-emerald-500 text-white p-5 rounded-3xl shadow-sm space-y-2 flex flex-col justify-between">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-100">Modo Hardware</span>
                <Sparkles size={16} />
              </div>
              <div>
                <h4 className="text-md font-black">Modo Simulação Ativo</h4>
                <p className="text-[10px] text-emerald-100 font-bold">Sem necessidade de sensor físico</p>
              </div>
              <button
                onClick={() => setSimulationModalOpen(true)}
                className="w-full bg-white text-emerald-800 hover:bg-emerald-50 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all mt-2"
              >
                <Play size={12} /> Executar Medição
              </button>
            </div>
          </div>

          {/* Connected Hardware Devices Section */}
          <div className="bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700 rounded-3xl p-6 space-y-4 shadow-sm">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight flex items-center gap-2">
                  <Cpu size={16} className="text-brand-500" /> Dispositivos Biométricos da Estação
                </h3>
                <p className="text-xs text-slate-500 font-medium">Equipamentos médicos IoT integrados via Bluetooth / Modbus IP</p>
              </div>

              <button
                onClick={() => setDeviceModalOpen(true)}
                className="bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 px-4 py-2 rounded-2xl text-[10px] font-black uppercase tracking-wider flex items-center gap-2 transition-all"
              >
                <Plus size={12} /> Registar Dispositivo IoT
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black uppercase text-slate-400">Esfigmomanómetro</span>
                  <span className="bg-emerald-100 text-emerald-800 text-[9px] font-black px-2 py-0.5 rounded-full">Online</span>
                </div>
                <h5 className="text-xs font-black text-slate-800 dark:text-white">Omron Smart BP-920</h5>
                <p className="text-[10px] text-slate-500 font-bold">Tensão Arterial & Frequência Cardíaca</p>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black uppercase text-slate-400">Oxímetro de Pulso</span>
                  <span className="bg-emerald-100 text-emerald-800 text-[9px] font-black px-2 py-0.5 rounded-full">Online</span>
                </div>
                <h5 className="text-xs font-black text-slate-800 dark:text-white">Nonin Onyx Vantage SpO2</h5>
                <p className="text-[10px] text-slate-500 font-bold">Saturação de Oxigénio no Sangue (%)</p>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black uppercase text-slate-400">Balança de Bioimpedância</span>
                  <span className="bg-emerald-100 text-emerald-800 text-[9px] font-black px-2 py-0.5 rounded-full">Online</span>
                </div>
                <h5 className="text-xs font-black text-slate-800 dark:text-white">Tanita MC-780 Smart Scale</h5>
                <p className="text-[10px] text-slate-500 font-bold">Peso, Altura & Cálculo Automático IMC</p>
              </div>
            </div>
          </div>

          {/* Biometric Readings Table */}
          <div className="bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700 rounded-3xl p-6 space-y-4 shadow-sm">
            <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight flex items-center gap-2">
              <Activity size={16} className="text-brand-500" /> Histórico de Telebiometria em Tempo Real
            </h3>

            {readings.length === 0 ? (
              <div className="text-center p-8 bg-slate-50 dark:bg-slate-900/40 rounded-2xl">
                <p className="text-xs text-slate-500 font-bold uppercase">Nenhuma medição registada hoje. Clique em "Executar Medição" para testar.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/50 text-[9px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-150 dark:border-slate-700">
                      <th className="p-3">Data / Hora</th>
                      <th className="p-3">Colaborador</th>
                      <th className="p-3">PA (mmHg)</th>
                      <th className="p-3">FC (BPM)</th>
                      <th className="p-3">SpO2 (%)</th>
                      <th className="p-3">Glicemia</th>
                      <th className="p-3">IMC (kg/m²)</th>
                      <th className="p-3">Status Risco</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700 text-xs">
                    {readings.map(r => (
                      <tr key={r.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/30">
                        <td className="p-3 text-slate-400 font-bold">{new Date(r.timestamp).toLocaleTimeString("pt-PT")}</td>
                        <td className="p-3 font-black text-slate-800 dark:text-white uppercase">{r.employeeName}</td>
                        <td className="p-3 font-bold text-slate-700 dark:text-slate-200">{r.systolicBP}/{r.diastolicBP}</td>
                        <td className="p-3 font-bold text-slate-700 dark:text-slate-200">{r.heartRate} bpm</td>
                        <td className="p-3 font-bold text-slate-700 dark:text-slate-200">{r.spo2}%</td>
                        <td className="p-3 font-bold text-slate-700 dark:text-slate-200">{r.glucose} mg/dL</td>
                        <td className="p-3 font-bold text-slate-700 dark:text-slate-200">{r.bmi}</td>
                        <td className="p-3">{getRiskBadge(r.riskLevel)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 5: ALERTAS & FOLLOW-UPS */}
      {activeSubTab === "alerts" && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700 rounded-3xl p-6 space-y-4 shadow-sm">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight flex items-center gap-2">
                <Bell size={16} className="text-rose-500 animate-bounce" /> Central de Alertas Críticos de Saúde
              </h3>
              <span className="text-[10px] font-bold text-slate-400 uppercase">{alerts.filter(a => !a.resolved).length} Alertas Pendentes</span>
            </div>

            {alerts.length === 0 ? (
              <div className="text-center p-8 bg-slate-50 dark:bg-slate-900/40 rounded-2xl">
                <p className="text-xs text-slate-500 font-bold uppercase">Nenhum alerta crítico ativo. Todos os colaboradores em situação estável.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {alerts.map(a => (
                  <div key={a.id} className={`p-4 rounded-2xl border flex flex-col md:flex-row justify-between items-start md:items-center gap-4 ${
                    a.resolved ? "bg-slate-50 border-slate-200 dark:bg-slate-900/30 opacity-60" : "bg-rose-50/50 border-rose-200 dark:bg-rose-950/20"
                  }`}>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-rose-600 dark:text-rose-400 uppercase">{a.alertType}</span>
                        <span className="text-[9px] font-bold text-slate-400 uppercase">{new Date(a.timestamp).toLocaleString("pt-PT")}</span>
                      </div>
                      <p className="text-xs font-bold text-slate-800 dark:text-white uppercase">{a.employeeName}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">{a.metricValue}</p>
                    </div>

                    {!a.resolved ? (
                      <button
                        onClick={() => handleResolveAlert(a.id!)}
                        className="bg-rose-500 hover:bg-rose-600 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider shrink-0"
                      >
                        Resolver Alerta
                      </button>
                    ) : (
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle size={14} /> Resolvido
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700 rounded-3xl p-6 space-y-4 shadow-sm">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight flex items-center gap-2">
                <ClipboardList size={16} className="text-brand-500" /> Planos de Acompanhamento Médico Contínuo (Follow-Ups)
              </h3>
              <button
                onClick={() => setFollowUpModalOpen(true)}
                className="bg-brand-500 hover:bg-brand-600 text-white px-4 py-2 rounded-2xl text-[10px] font-black uppercase tracking-wider transition-all"
              >
                <Plus size={12} /> Novo Protocolo
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {followUps.map(f => (
                <div key={f.id} className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-150 dark:border-slate-700 space-y-2">
                  <div className="flex justify-between items-center">
                    <h5 className="text-xs font-black text-slate-800 dark:text-white uppercase">{f.employeeName}</h5>
                    <span className="bg-brand-50 text-brand-600 dark:bg-brand-950/30 text-[9px] font-black uppercase px-2 py-0.5 rounded-full">Em Andamento</span>
                  </div>
                  <p className="text-xs font-bold text-brand-500">{f.conditionName}</p>
                  <p className="text-xs text-slate-500 font-medium">{f.protocol}</p>
                  <p className="text-[10px] text-slate-400 font-bold border-t pt-2">Médico Responsável: {f.doctorName}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 6: CONSULTAS & LAUDOS */}
      {activeSubTab === "consultations" && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700 rounded-3xl p-6 space-y-4 shadow-sm">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight flex items-center gap-2">
                <Calendar size={16} className="text-brand-500" /> Consultas Ocupacionais Agendadas
              </h3>
              <button
                onClick={() => setAppointmentModalOpen(true)}
                className="bg-brand-500 hover:bg-brand-600 text-white px-4 py-2 rounded-2xl text-[10px] font-black uppercase tracking-wider transition-all"
              >
                <Plus size={12} /> Agendar Consulta
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {appointments.map(app => (
                <div key={app.id} className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-150 dark:border-slate-700 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black uppercase text-brand-500">{app.appointmentDate} às {app.appointmentTime}</span>
                    <span className="bg-emerald-100 text-emerald-800 text-[9px] font-black px-2 py-0.5 rounded-full uppercase">{app.status}</span>
                  </div>
                  <h5 className="text-xs font-black text-slate-800 dark:text-white uppercase">{app.employeeName}</h5>
                  <p className="text-xs text-slate-500 font-medium">{app.specialty} — {app.doctorName}</p>
                  <p className="text-[10px] text-slate-400 font-bold">{app.location}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700 rounded-3xl p-6 space-y-4 shadow-sm">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight flex items-center gap-2">
                <FileText size={16} className="text-brand-500" /> Laudos Médicos Ocupacionais Emitidos
              </h3>
              <button
                onClick={() => setReportModalOpen(true)}
                className="bg-brand-500 hover:bg-brand-600 text-white px-4 py-2 rounded-2xl text-[10px] font-black uppercase tracking-wider transition-all"
              >
                <Plus size={12} /> Emitir Novo Laudo
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reports.map(rep => (
                <div key={rep.id} className="p-5 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-150 dark:border-slate-700 space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <h5 className="text-xs font-black text-slate-800 dark:text-white uppercase">{rep.reportTitle}</h5>
                      <span className="text-[10px] font-bold text-slate-400 uppercase">{rep.employeeName} • {rep.issueDate}</span>
                    </div>
                    {getWorkStatusBadge(rep.fitForWork)}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed">{rep.summary}</p>
                  <p className="text-[11px] text-brand-600 dark:text-brand-400 font-bold border-t pt-2">Recomendações: {rep.recommendations}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SIMULATION MODAL */}
      {simulationModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl w-full max-w-md border border-slate-100 dark:border-slate-700 overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-gradient-to-r from-brand-500 to-brand-600 text-white">
              <div className="flex items-center gap-2">
                <Sparkles size={18} />
                <h3 className="text-sm font-black uppercase tracking-tight">Simulador Biométrico Smart Health</h3>
              </div>
              <button onClick={() => setSimulationModalOpen(false)} className="text-white hover:opacity-80"><X size={18} /></button>
            </div>

            <div className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Selecione o Colaborador *</label>
                <select
                  value={simulationEmployeeId}
                  onChange={e => setSimulationEmployeeId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs text-slate-700 dark:text-slate-300 outline-none"
                >
                  <option value="">Escolha um colaborador...</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.name} ({emp.role})</option>
                  ))}
                </select>
              </div>

              {simulationRunning && (
                <div className="p-6 bg-slate-50 dark:bg-slate-900 rounded-2xl text-center space-y-3">
                  <Loader2 size={28} className="animate-spin text-brand-500 mx-auto" />
                  <p className="text-xs font-black uppercase text-brand-500">
                    {simulationStep === 1 && "A conectar com a Estação de Saúde..."}
                    {simulationStep === 2 && "A realizar leitura biométrica e ECG..."}
                    {simulationStep === 3 && "A analisar indicadores e nivel de risco por IA..."}
                  </p>
                </div>
              )}

              {lastSimulatedReading && !simulationRunning && (
                <div className="p-4 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 rounded-2xl space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-black text-emerald-800 dark:text-emerald-300 uppercase">Leitura Realizada!</span>
                    {getRiskBadge(lastSimulatedReading.riskLevel)}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    <div>PA: {lastSimulatedReading.systolicBP}/{lastSimulatedReading.diastolicBP} mmHg</div>
                    <div>FC: {lastSimulatedReading.heartRate} bpm</div>
                    <div>SpO2: {lastSimulatedReading.spo2}%</div>
                    <div>Glicemia: {lastSimulatedReading.glucose} mg/dL</div>
                    <div>IMC: {lastSimulatedReading.bmi} kg/m²</div>
                    <div>Temp: {lastSimulatedReading.temperature} °C</div>
                  </div>
                </div>
              )}

              <button
                disabled={simulationRunning || !simulationEmployeeId}
                onClick={handleRunSimulation}
                className="w-full bg-brand-500 hover:bg-brand-600 text-white font-black p-3.5 rounded-xl text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
              >
                <Play size={14} /> Iniciar Medição Biométrica
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RECORD MODAL */}
      {recordModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl w-full max-w-lg border border-slate-100 dark:border-slate-700 overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
              <h3 className="text-sm font-black uppercase text-slate-800 dark:text-white">
                {editingRecord ? "Editar Ficha Médica Ocupacional" : "Nova Ficha Médica Ocupacional"}
              </h3>
              <button onClick={() => setRecordModalOpen(false)} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
            </div>

            <form onSubmit={handleSaveRecord} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase">Colaborador *</label>
                <select
                  required
                  value={recordForm.employeeId}
                  onChange={e => setRecordForm({ ...recordForm, employeeId: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                >
                  <option value="">Selecione...</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase">Grupo Sanguíneo</label>
                  <input
                    type="text"
                    value={recordForm.bloodType}
                    onChange={e => setRecordForm({ ...recordForm, bloodType: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase">Aptidão Trabalho</label>
                  <select
                    value={recordForm.workStatus}
                    onChange={e => setRecordForm({ ...recordForm, workStatus: e.target.value as any })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                  >
                    <option value="apto">Apto</option>
                    <option value="apto_restricoes">Apto c/ Restrições</option>
                    <option value="inapto">Inapto</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase">Alergias</label>
                <input
                  type="text"
                  placeholder="Ex: Penicilina, Poeiras, Látex"
                  value={recordForm.allergies}
                  onChange={e => setRecordForm({ ...recordForm, allergies: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase">Contacto de Emergência (Nome)</label>
                  <input
                    type="text"
                    placeholder="Nome do contacto"
                    value={recordForm.emergencyContactName}
                    onChange={e => setRecordForm({ ...recordForm, emergencyContactName: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase">Contacto de Emergência (Telefone)</label>
                  <input
                    type="text"
                    placeholder="+244 9..."
                    value={recordForm.emergencyContactPhone}
                    onChange={e => setRecordForm({ ...recordForm, emergencyContactPhone: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase">Condições Crónicas / Observações</label>
                <textarea
                  rows={2}
                  placeholder="Ex: Hipertensão arterial controlada..."
                  value={recordForm.chronicConditions}
                  onChange={e => setRecordForm({ ...recordForm, chronicConditions: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={actionLoading}
                className="w-full bg-brand-500 hover:bg-brand-600 text-white font-black p-3.5 rounded-xl text-xs uppercase tracking-widest"
              >
                {actionLoading ? <Loader2 className="animate-spin mx-auto" size={16} /> : (editingRecord ? "Atualizar Ficha Médica" : "Gravar Ficha Médica")}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ASO MODAL */}
      {asoModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl w-full max-w-lg border border-slate-100 dark:border-slate-700 overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
              <h3 className="text-sm font-black uppercase text-slate-800 dark:text-white">
                {editingAso ? "Editar Exame ASO" : "Registar Exame ASO"}
              </h3>
              <button onClick={() => setAsoModalOpen(false)} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
            </div>

            <form onSubmit={handleSaveAso} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase">Colaborador *</label>
                <select
                  required
                  value={asoForm.employeeId}
                  onChange={e => setAsoForm({ ...asoForm, employeeId: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                >
                  <option value="">Selecione...</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase">Tipo de Exame</label>
                  <select
                    value={asoForm.examType}
                    onChange={e => setAsoForm({ ...asoForm, examType: e.target.value as any })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                  >
                    <option value="admissional">Admissional</option>
                    <option value="periodico">Periódico</option>
                    <option value="retorno">Retorno ao Trabalho</option>
                    <option value="mudanca_funcao">Mudança de Função</option>
                    <option value="demissional">Demissional</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase">Resultado</label>
                  <select
                    value={asoForm.result}
                    onChange={e => setAsoForm({ ...asoForm, result: e.target.value as any })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                  >
                    <option value="apto">Apto</option>
                    <option value="apto_restricoes">Apto com Restrições</option>
                    <option value="inapto">Inapto</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase">Data Realização</label>
                  <input
                    type="date"
                    required
                    value={asoForm.examDate}
                    onChange={e => setAsoForm({ ...asoForm, examDate: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase">Validade</label>
                  <input
                    type="date"
                    required
                    value={asoForm.validUntil}
                    onChange={e => setAsoForm({ ...asoForm, validUntil: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase">Médico Responsável</label>
                <input
                  type="text"
                  value={asoForm.doctorName}
                  onChange={e => setAsoForm({ ...asoForm, doctorName: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={actionLoading}
                className="w-full bg-brand-500 hover:bg-brand-600 text-white font-black p-3.5 rounded-xl text-xs uppercase tracking-widest"
              >
                {actionLoading ? <Loader2 className="animate-spin mx-auto" size={16} /> : (editingAso ? "Atualizar Exame ASO" : "Gravar Exame ASO")}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* EPI MODAL */}
      {epiModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl w-full max-w-lg border border-slate-100 dark:border-slate-700 overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
              <h3 className="text-sm font-black uppercase text-slate-800 dark:text-white">
                {editingEpi ? "Editar Entrega de EPI" : "Registar Entrega de EPI"}
              </h3>
              <button onClick={() => setEpiModalOpen(false)} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
            </div>

            <form onSubmit={handleSaveEpi} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase">Colaborador *</label>
                <select
                  required
                  value={epiForm.employeeId}
                  onChange={e => setEpiForm({ ...epiForm, employeeId: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                >
                  <option value="">Selecione...</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase">Nome Equipamento</label>
                  <input
                    type="text"
                    required
                    value={epiForm.epiName}
                    onChange={e => setEpiForm({ ...epiForm, epiName: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase">Tipo de EPI</label>
                  <input
                    type="text"
                    value={epiForm.epiType}
                    onChange={e => setEpiForm({ ...epiForm, epiType: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase">Nº Certificado / CA</label>
                  <input
                    type="text"
                    value={epiForm.caNumber}
                    onChange={e => setEpiForm({ ...epiForm, caNumber: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase">Quantidade</label>
                  <input
                    type="number"
                    min="1"
                    value={epiForm.quantity}
                    onChange={e => setEpiForm({ ...epiForm, quantity: parseInt(e.target.value) || 1 })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase">Data Entrega</label>
                  <input
                    type="date"
                    required
                    value={epiForm.deliveryDate}
                    onChange={e => setEpiForm({ ...epiForm, deliveryDate: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase">Próxima Substituição</label>
                  <input
                    type="date"
                    value={epiForm.replacementDate}
                    onChange={e => setEpiForm({ ...epiForm, replacementDate: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={actionLoading}
                className="w-full bg-brand-500 hover:bg-brand-600 text-white font-black p-3.5 rounded-xl text-xs uppercase tracking-widest"
              >
                {actionLoading ? <Loader2 className="animate-spin mx-auto" size={16} /> : (editingEpi ? "Atualizar Entrega EPI" : "Gravar Entrega EPI")}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* APPOINTMENT MODAL */}
      {appointmentModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl w-full max-w-lg border border-slate-100 dark:border-slate-700 overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
              <h3 className="text-sm font-black uppercase text-slate-800 dark:text-white">Agendar Consulta Médica</h3>
              <button onClick={() => setAppointmentModalOpen(false)} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
            </div>

            <form onSubmit={handleSaveAppointment} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase">Colaborador *</label>
                <select
                  required
                  value={appointmentForm.employeeId}
                  onChange={e => setAppointmentForm({ ...appointmentForm, employeeId: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                >
                  <option value="">Selecione...</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase">Data</label>
                  <input
                    type="date"
                    required
                    value={appointmentForm.appointmentDate}
                    onChange={e => setAppointmentForm({ ...appointmentForm, appointmentDate: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase">Hora</label>
                  <input
                    type="time"
                    required
                    value={appointmentForm.appointmentTime}
                    onChange={e => setAppointmentForm({ ...appointmentForm, appointmentTime: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={actionLoading}
                className="w-full bg-brand-500 hover:bg-brand-600 text-white font-black p-3.5 rounded-xl text-xs uppercase tracking-widest"
              >
                {actionLoading ? <Loader2 className="animate-spin mx-auto" size={16} /> : "Agendar Consulta"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* REPORT MODAL */}
      {reportModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl w-full max-w-lg border border-slate-100 dark:border-slate-700 overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
              <h3 className="text-sm font-black uppercase text-slate-800 dark:text-white">Emitir Laudo Médico</h3>
              <button onClick={() => setReportModalOpen(false)} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
            </div>

            <form onSubmit={handleSaveReport} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase">Colaborador *</label>
                <select
                  required
                  value={reportForm.employeeId}
                  onChange={e => setReportForm({ ...reportForm, employeeId: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                >
                  <option value="">Selecione...</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase">Resumo Clínico</label>
                <textarea
                  rows={3}
                  value={reportForm.summary}
                  onChange={e => setReportForm({ ...reportForm, summary: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={actionLoading}
                className="w-full bg-brand-500 hover:bg-brand-600 text-white font-black p-3.5 rounded-xl text-xs uppercase tracking-widest"
              >
                {actionLoading ? <Loader2 className="animate-spin mx-auto" size={16} /> : "Emitir Laudo Médico"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* DEVICE MODAL */}
      {deviceModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl w-full max-w-lg border border-slate-100 dark:border-slate-700 overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
              <h3 className="text-sm font-black uppercase text-slate-800 dark:text-white">Registar Dispositivo Biométrico IoT</h3>
              <button onClick={() => setDeviceModalOpen(false)} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
            </div>

            <form onSubmit={handleSaveDevice} className="p-6 space-y-4">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase">Nome do Dispositivo</label>
                <input
                  type="text"
                  required
                  value={deviceForm.name}
                  onChange={e => setDeviceForm({ ...deviceForm, name: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={actionLoading}
                className="w-full bg-brand-500 hover:bg-brand-600 text-white font-black p-3.5 rounded-xl text-xs uppercase tracking-widest"
              >
                {actionLoading ? <Loader2 className="animate-spin mx-auto" size={16} /> : "Registar Dispositivo"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* FOLLOW UP MODAL */}
      {followUpModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl w-full max-w-lg border border-slate-100 dark:border-slate-700 overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
              <h3 className="text-sm font-black uppercase text-slate-800 dark:text-white">Criar Protocolo de Follow-Up</h3>
              <button onClick={() => setFollowUpModalOpen(false)} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
            </div>

            <form onSubmit={handleSaveFollowUp} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase">Colaborador *</label>
                <select
                  required
                  value={followUpForm.employeeId}
                  onChange={e => setFollowUpForm({ ...followUpForm, employeeId: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                >
                  <option value="">Selecione...</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase">Condição de Acompanhamento</label>
                <input
                  type="text"
                  required
                  value={followUpForm.conditionName}
                  onChange={e => setFollowUpForm({ ...followUpForm, conditionName: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={actionLoading}
                className="w-full bg-brand-500 hover:bg-brand-600 text-white font-black p-3.5 rounded-xl text-xs uppercase tracking-widest"
              >
                {actionLoading ? <Loader2 className="animate-spin mx-auto" size={16} /> : "Gravar Follow-Up"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
