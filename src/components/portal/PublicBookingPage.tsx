import React, { useState, useEffect } from "react";
import { 
  Calendar, Clock, CheckCircle2, AlertCircle, ArrowRight, ArrowLeft, 
  Wrench, ShieldCheck, Laptop, Home, Building2, MapPin, Phone, 
  Mail, User, FileText, Camera, Smartphone, Sparkles, Send, QrCode, 
  HelpCircle, Check, Loader2, Navigation, MessageSquare
} from "lucide-react";
import { addDoc, collection } from "firebase/firestore";
import { db } from "../../firebase";
import { Booking } from "../../types";

interface PublicBookingPageProps {
  darkMode?: boolean;
  onBackToApp?: () => void;
}

const SERVICE_OPTIONS = [
  { id: "reparacao", label: "Reparação", icon: Wrench, desc: "Diagnóstico e reparação de avarias físicas ou componentes" },
  { id: "manutencao", label: "Manutenção", icon: ShieldCheck, desc: "Limpeza técnica, troca de pasta térmica e revisão geral" },
  { id: "instalacao", label: "Instalação", icon: Laptop, desc: "Montagem, configuração de software e periféricos" },
  { id: "diagnostico", label: "Diagnóstico Técnico", icon: HelpCircle, desc: "Peritagem completa e relatório de avaria" },
  { id: "informatica", label: "Informática & Redes", icon: Smartphone, desc: "Suporte para computadores, servidores e redes" },
  { id: "residencial", label: "Atendimento Residencial", icon: Home, desc: "Visita e reparação técnica ao seu domicílio" },
  { id: "empresarial", label: "Atendimento Empresarial", icon: Building2, desc: "Assistência corporativa para empresas e escritórios" },
  { id: "outro", label: "Outro Serviço", icon: Sparkles, desc: "Serviços específicos ou consultoria técnica" },
];

const LOCATION_OPTIONS = [
  { id: "workshop", label: "Entrega na Oficina", desc: "Entrega e recolha no nosso laboratório técnico", icon: Building2 },
  { id: "residence", label: "Ao Domicílio / Residencial", desc: "O técnico desloca-se à sua residência", icon: Home },
  { id: "company", label: "Na Sua Empresa", desc: "Atendimento no seu escritório ou instalações", icon: Building2 },
];

const TIME_SLOTS = [
  { id: "08:30 - 10:30", label: "08:30 - 10:30 (Início da Manhã)" },
  { id: "10:30 - 12:30", label: "10:30 - 12:30 (Final da Manhã)" },
  { id: "13:30 - 15:30", label: "13:30 - 15:30 (Início da Tarde)" },
  { id: "15:30 - 17:30", label: "15:30 - 17:30 (Final da Tarde)" },
  { id: "17:30 - 19:00", label: "17:30 - 19:00 (Pós-Laboral)" },
];

export function PublicBookingPage({ darkMode = false, onBackToApp }: PublicBookingPageProps) {
  const [step, setStep] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedBooking, setSubmittedBooking] = useState<{ id: string; clientName: string; serviceType: string; scheduledDate: string } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // URL Query Params parsing for source and initial state
  const [source, setSource] = useState<Booking["source"]>("web");
  const [channel, setChannel] = useState<string>("direct");

  // Step 1: Service
  const [selectedService, setSelectedService] = useState<string>("reparacao");
  const [customServiceNotes, setCustomServiceNotes] = useState<string>("");

  // Step 2: Client Info & Verification
  const [clientPhone, setClientPhone] = useState<string>("");
  const [clientName, setClientName] = useState<string>("");
  const [clientEmail, setClientEmail] = useState<string>("");
  const [clientWhatsapp, setClientWhatsapp] = useState<string>("");
  const [clientCompany, setClientCompany] = useState<string>("");
  const [clientNif, setClientNif] = useState<string>("");
  const [matchedClientId, setMatchedClientId] = useState<string | null>(null);
  const [isCheckingPhone, setIsCheckingPhone] = useState(false);
  const [phoneLookupNotice, setPhoneLookupNotice] = useState<string | null>(null);

  // Step 3: Equipment & Problem
  const [deviceType, setDeviceType] = useState<string>("Computador / Portátil");
  const [deviceBrand, setDeviceBrand] = useState<string>("");
  const [deviceModel, setDeviceModel] = useState<string>("");
  const [deviceSerial, setDeviceSerial] = useState<string>("");
  const [deviceProblem, setDeviceProblem] = useState<string>("");
  const [devicePhotos, setDevicePhotos] = useState<string[]>([]);

  // Step 4: Location
  const [locationType, setLocationType] = useState<string>("workshop");
  const [address, setAddress] = useState<string>("");
  const [gpsCoordinates, setGpsCoordinates] = useState<string>("");
  const [isGettingGps, setIsGettingGps] = useState(false);

  // Step 5: Schedule Date & Time
  const tomorrowStr = new Date(Date.now() + 86400000).toISOString().split("T")[0];
  const [scheduledDate, setScheduledDate] = useState<string>(tomorrowStr);
  const [preferredTime, setPreferredTime] = useState<string>("10:30 - 12:30");

  // Initialize query parameters on mount
  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const srcParam = urlParams.get("source") || urlParams.get("origem") || "web";
      const chanParam = urlParams.get("channel") || urlParams.get("canal") || "direct";
      const srvParam = urlParams.get("service") || urlParams.get("servico");
      const locParam = urlParams.get("location") || urlParams.get("local");

      const validSources: Booking["source"][] = [
        "web", "portal", "manual", "whatsapp", "woocommerce", "facebook", 
        "instagram", "google", "qr_code", "reception", "phone", "direct"
      ];

      if (validSources.includes(srcParam as any)) {
        setSource(srcParam as Booking["source"]);
      }
      if (chanParam) setChannel(chanParam);

      if (srvParam && SERVICE_OPTIONS.some(s => s.id === srvParam)) {
        setSelectedService(srvParam);
      }
      if (locParam && LOCATION_OPTIONS.some(l => l.id === locParam)) {
        setLocationType(locParam);
      }
    } catch (e) {
      console.warn("Could not parse query parameters:", e);
    }
  }, []);

  // Safe client verification via backend endpoint (No browser client exposure)
  const handlePhoneBlur = async () => {
    const digits = clientPhone.replace(/\D/g, "");
    if (digits.length < 7) {
      setPhoneLookupNotice(null);
      setMatchedClientId(null);
      return;
    }

    try {
      setIsCheckingPhone(true);
      const res = await fetch("/api/portal/client-lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: clientPhone.trim() }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.exists && data.clientName) {
          setMatchedClientId(data.clientId || null);
          setPhoneLookupNotice(`Encontrámos o seu registo: Olá, ${data.clientName}!`);
          if (!clientName.trim()) {
            setClientName(data.clientName);
          }
        } else {
          setPhoneLookupNotice(null);
          setMatchedClientId(null);
        }
      }
    } catch (err) {
      console.warn("Client lookup error (silent fallback):", err);
    } finally {
      setIsCheckingPhone(false);
    }
  };

  const handleGetGps = () => {
    if (!navigator.geolocation) {
      setErrorMessage("Geolocalização não suportada pelo seu navegador.");
      return;
    }
    setIsGettingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsGettingGps(false);
        setGpsCoordinates(`${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`);
      },
      (err) => {
        setIsGettingGps(false);
        setErrorMessage("Não foi possível obter a sua localização GPS: " + err.message);
      },
      { timeout: 10000 }
    );
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).slice(0, 3).forEach(file => {
      const reader = new FileReader();
      reader.onload = (loadEvt) => {
        if (loadEvt.target?.result) {
          setDevicePhotos(prev => [...prev.slice(0, 2), loadEvt.target!.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const validateCurrentStep = (): boolean => {
    setErrorMessage(null);
    if (step === 1) {
      if (!selectedService) {
        setErrorMessage("Por favor, selecione um tipo de serviço.");
        return false;
      }
      return true;
    }
    if (step === 2) {
      if (!clientName.trim()) {
        setErrorMessage("O nome do cliente é obrigatório.");
        return false;
      }
      if (!clientPhone.trim() || clientPhone.replace(/\D/g, "").length < 7) {
        setErrorMessage("Por favor, insira um número de telefone válido para contacto.");
        return false;
      }
      return true;
    }
    if (step === 3) {
      if (!deviceProblem.trim()) {
        setErrorMessage("Por favor, descreva resumidamente o problema ou serviço pretendido.");
        return false;
      }
      return true;
    }
    if (step === 4) {
      if (locationType !== "workshop" && !address.trim()) {
        setErrorMessage("Para atendimento ao domicílio ou empresa, indique a sua morada ou localização.");
        return false;
      }
      return true;
    }
    if (step === 5) {
      if (!scheduledDate) {
        setErrorMessage("Selecione uma data para o agendamento.");
        return false;
      }
      return true;
    }
    return true;
  };

  const handleNext = () => {
    if (validateCurrentStep()) {
      setStep(prev => Math.min(prev + 1, 5));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleBack = () => {
    setErrorMessage(null);
    setStep(prev => Math.max(prev - 1, 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmitBooking = async () => {
    if (!validateCurrentStep()) return;

    try {
      setIsSubmitting(true);
      setErrorMessage(null);

      const chosenServiceObj = SERVICE_OPTIONS.find(s => s.id === selectedService);
      const serviceTitle = chosenServiceObj ? chosenServiceObj.label : selectedService;

      // Construct payload adhering strictly to Firestore whitelist rule
      const bookingPayload: any = {
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        serviceType: serviceTitle,
        description: deviceProblem.trim() + (customServiceNotes ? `\n[Notas]: ${customServiceNotes}` : ""),
        scheduledDate: scheduledDate,
        date: scheduledDate,
        status: "pendente",
        source: source || "web",
        channel: channel || "direct",
        createdAt: new Date().toISOString(),
      };

      if (clientEmail.trim()) bookingPayload.clientEmail = clientEmail.trim();
      if (clientWhatsapp.trim()) bookingPayload.clientWhatsapp = clientWhatsapp.trim();
      if (clientCompany.trim()) bookingPayload.clientCompany = clientCompany.trim();
      if (clientNif.trim()) bookingPayload.clientNif = clientNif.trim();

      if (deviceType.trim()) bookingPayload.deviceType = deviceType.trim();
      if (deviceBrand.trim()) bookingPayload.deviceBrand = deviceBrand.trim();
      if (deviceModel.trim()) bookingPayload.deviceModel = deviceModel.trim();
      if (deviceSerial.trim()) bookingPayload.deviceSerial = deviceSerial.trim();
      if (deviceProblem.trim()) bookingPayload.deviceProblem = deviceProblem.trim();
      if (devicePhotos.length > 0) bookingPayload.devicePhotos = devicePhotos;

      if (locationType) bookingPayload.locationType = locationType;
      if (address.trim()) bookingPayload.address = address.trim();
      if (gpsCoordinates.trim()) bookingPayload.gpsCoordinates = gpsCoordinates.trim();
      if (preferredTime.trim()) bookingPayload.preferredTime = preferredTime.trim();

      // Direct submission to Firestore 'bookings' collection
      const docRef = await addDoc(collection(db, "bookings"), bookingPayload);

      // Create in-app staff notification safely
      try {
        await addDoc(collection(db, "notifications"), {
          title: `Novo Agendamento Online: ${clientName}`,
          message: `${serviceTitle} solicitado para ${scheduledDate} (${preferredTime}). Canal: ${source || "web"}.`,
          type: "service",
          category: "booking",
          targetRole: "admin",
          createdAt: new Date().toISOString(),
          read: false,
          source: source || "web",
        });
      } catch (notifErr) {
        console.warn("Could not dispatch internal notification:", notifErr);
      }

      setSubmittedBooking({
        id: docRef.id,
        clientName: clientName.trim(),
        serviceType: serviceTitle,
        scheduledDate,
      });

    } catch (err: any) {
      console.error("[PublicBookingPage] Submission error:", err);
      setErrorMessage("Não foi possível enviar o seu agendamento: " + (err.message || "Erro de comunicação."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const getWhatsAppConfirmationLink = () => {
    if (!submittedBooking) return "";
    const msg = encodeURIComponent(
      `Olá! Fiz um pedido de agendamento no site:\n\n` +
      `*Nome:* ${submittedBooking.clientName}\n` +
      `*Serviço:* ${submittedBooking.serviceType}\n` +
      `*Data Pretendida:* ${submittedBooking.scheduledDate} (${preferredTime})\n` +
      `*Ref do Pedido:* ${submittedBooking.id.substring(0, 8).toUpperCase()}\n\n` +
      `Gostaria de confirmar a disponibilidade da equipa técnica.`
    );
    return `https://wa.me/?text=${msg}`;
  };

  return (
    <div className={`min-h-screen py-8 px-4 sm:px-6 lg:px-8 transition-colors ${darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"}`}>
      <div className="max-w-3xl mx-auto space-y-6">
        
        {/* Header Branding */}
        <div className="flex items-center justify-between border-b pb-4 border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-indigo-600 flex items-center justify-center text-white shadow-md">
              <Calendar size={22} />
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
                Gestão Tec — Agendamento Online
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Reserve a sua assistência técnica especializada em poucos passos
              </p>
            </div>
          </div>

          {onBackToApp && (
            <button
              onClick={onBackToApp}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
            >
              Voltar ao ERP
            </button>
          )}
        </div>

        {/* Source Badge if present */}
        {source && source !== "web" && (
          <div className="flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-800/50 w-fit">
            <QrCode size={14} />
            <span>Origem: {source.toUpperCase()}</span>
          </div>
        )}

        {/* Success Confirmation View */}
        {submittedBooking ? (
          <div className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/60 rounded-3xl p-8 shadow-xl text-center space-y-6 animate-fadeIn">
            <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 size={36} />
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-black text-slate-900 dark:text-white">
                Pedido de Agendamento Enviado com Sucesso!
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                Recebemos o seu pedido. A nossa equipa técnica irá rever a disponibilidade e entrar em contacto consigo para confirmar o horário.
              </p>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-5 max-w-md mx-auto text-left space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-500 dark:text-slate-400">Referência:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white uppercase">{submittedBooking.id.substring(0, 10)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-500 dark:text-slate-400">Cliente:</span>
                <span className="font-bold text-slate-900 dark:text-white">{submittedBooking.clientName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-500 dark:text-slate-400">Serviço:</span>
                <span className="font-bold text-slate-900 dark:text-white">{submittedBooking.serviceType}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500 dark:text-slate-400">Data Prevista:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">{submittedBooking.scheduledDate} ({preferredTime})</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <a
                href={getWhatsAppConfirmationLink()}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs uppercase tracking-wider shadow-md hover:shadow-lg transition-all"
              >
                <MessageSquare size={16} />
                Notificar por WhatsApp
              </a>

              <button
                onClick={() => {
                  setSubmittedBooking(null);
                  setStep(1);
                  setClientName("");
                  setClientPhone("");
                  setDeviceProblem("");
                  setDevicePhotos([]);
                }}
                className="w-full sm:w-auto px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-xs transition-all"
              >
                Fazer Novo Agendamento
              </button>
            </div>
          </div>
        ) : (
          /* Step Wizard Form */
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
            
            {/* Step Progress Indicators */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                <span>Passo {step} de 5</span>
                <span className="text-brand-600 dark:text-brand-400">
                  {step === 1 && "1. Tipo de Serviço"}
                  {step === 2 && "2. Seus Dados"}
                  {step === 3 && "3. Equipamento & Avaria"}
                  {step === 4 && "4. Local de Atendimento"}
                  {step === 5 && "5. Data & Confirmação"}
                </span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden flex">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    className={`h-full flex-1 transition-all duration-300 border-r last:border-r-0 border-white dark:border-slate-900 ${
                      i <= step ? "bg-gradient-to-r from-brand-600 to-indigo-600" : "bg-transparent"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Error Message Alert */}
            {errorMessage && (
              <div className="flex items-center gap-2 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs font-semibold animate-shake">
                <AlertCircle size={16} className="shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Step 1: Services Selection */}
            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Selecione o Serviço Desejado</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Escolha a categoria que melhor corresponde à sua necessidade</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {SERVICE_OPTIONS.map((srv) => {
                    const IconComp = srv.icon;
                    const isSelected = selectedService === srv.id;
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => setSelectedService(srv.id)}
                        className={`text-left p-4 rounded-2xl border transition-all flex flex-col justify-between space-y-2 ${
                          isSelected
                            ? "border-brand-600 dark:border-brand-500 bg-brand-50/50 dark:bg-brand-950/30 ring-2 ring-brand-500/20"
                            : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/60"
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                            isSelected ? "bg-brand-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          }`}>
                            <IconComp size={18} />
                          </div>
                          {isSelected && <Check size={18} className="text-brand-600 dark:text-brand-400" />}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900 dark:text-white">{srv.label}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">{srv.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 2: Client Details with Phone Lookup */}
            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Identificação do Cliente</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Insira o seu contacto para confirmação do agendamento</p>
                </div>

                <div className="space-y-3 pt-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Telefone Principal <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="tel"
                        value={clientPhone}
                        onChange={(e) => setClientPhone(e.target.value)}
                        onBlur={handlePhoneBlur}
                        placeholder="Ex: 923 000 000"
                        className="w-full pl-10 pr-10 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 outline-none"
                      />
                      {isCheckingPhone && (
                        <Loader2 size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-brand-600 animate-spin" />
                      )}
                    </div>
                  </div>

                  {phoneLookupNotice && (
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold animate-fadeIn">
                      <CheckCircle2 size={14} className="shrink-0" />
                      <span>{phoneLookupNotice}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Nome Completo <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder="Seu nome ou razão social"
                        className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        WhatsApp (Opcional)
                      </label>
                      <input
                        type="tel"
                        value={clientWhatsapp}
                        onChange={(e) => setClientWhatsapp(e.target.value)}
                        placeholder="Caso seja diferente do telefone"
                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        E-mail (Opcional)
                      </label>
                      <div className="relative">
                        <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="email"
                          value={clientEmail}
                          onChange={(e) => setClientEmail(e.target.value)}
                          placeholder="exemplo@dominio.com"
                          className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Empresa / Entidade (Opcional)
                      </label>
                      <input
                        type="text"
                        value={clientCompany}
                        onChange={(e) => setClientCompany(e.target.value)}
                        placeholder="Nome da sua empresa se aplicável"
                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        NIF (Opcional)
                      </label>
                      <input
                        type="text"
                        value={clientNif}
                        onChange={(e) => setClientNif(e.target.value)}
                        placeholder="NIF para faturação"
                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Step 3: Equipment & Symptoms */}
            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Equipamento & Descrição da Avaria</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Forneça detalhes do aparelho para prepararmos as ferramentas adequadas</p>
                </div>

                <div className="space-y-3 pt-2">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Tipo de Equipamento
                      </label>
                      <select
                        value={deviceType}
                        onChange={(e) => setDeviceType(e.target.value)}
                        className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 outline-none"
                      >
                        <option value="Computador / Portátil">Computador / Portátil</option>
                        <option value="Servidor / Rede">Servidor / Bastidor / Rede</option>
                        <option value="Smartphone / Tablet">Smartphone / Tablet</option>
                        <option value="Impressora / POS">Impressora / POS</option>
                        <option value="Ar Condicionado / Climatização">Ar Condicionado / Climatização</option>
                        <option value="Equipamento Industrial">Equipamento Industrial / Elétrico</option>
                        <option value="Outro">Outro Equipamento</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Marca
                      </label>
                      <input
                        type="text"
                        value={deviceBrand}
                        onChange={(e) => setDeviceBrand(e.target.value)}
                        placeholder="Ex: Dell, HP, Apple, Samsung"
                        className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Modelo
                      </label>
                      <input
                        type="text"
                        value={deviceModel}
                        onChange={(e) => setDeviceModel(e.target.value)}
                        placeholder="Ex: Latitude 5420, iPhone 14"
                        className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Número de Série / IMEI (Opcional)
                    </label>
                    <input
                      type="text"
                      value={deviceSerial}
                      onChange={(e) => setDeviceSerial(e.target.value)}
                      placeholder="Para melhor rastreio e garantias"
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Descrição do Problema / Sintomas <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      rows={3}
                      value={deviceProblem}
                      onChange={(e) => setDeviceProblem(e.target.value)}
                      placeholder="Ex: Não liga, ecrã partido após queda, sobreaquecimento intenso, etc."
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 outline-none resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Fotografias do Equipamento / Avaria (Opcional, máx 3)
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      {devicePhotos.map((photo, idx) => (
                        <div key={idx} className="relative w-20 h-20 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden group">
                          <img src={photo} alt="Preview" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setDevicePhotos(prev => prev.filter((_, i) => i !== idx))}
                            className="absolute inset-0 bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-xs font-bold"
                          >
                            Remover
                          </button>
                        </div>
                      ))}
                      {devicePhotos.length < 3 && (
                        <label className="w-20 h-20 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-brand-500 flex flex-col items-center justify-center text-slate-400 hover:text-brand-600 cursor-pointer transition-all">
                          <Camera size={20} />
                          <span className="text-[10px] font-bold mt-1">Adicionar</span>
                          <input type="file" accept="image/*" multiple onChange={handlePhotoUpload} className="hidden" />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Step 4: Location */}
            {step === 4 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Local de Atendimento</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Indique onde prefere que o serviço seja realizado</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  {LOCATION_OPTIONS.map((loc) => {
                    const IconComp = loc.icon;
                    const isSelected = locationType === loc.id;
                    return (
                      <button
                        key={loc.id}
                        type="button"
                        onClick={() => setLocationType(loc.id)}
                        className={`text-left p-4 rounded-2xl border transition-all flex flex-col justify-between space-y-2 ${
                          isSelected
                            ? "border-brand-600 dark:border-brand-500 bg-brand-50/50 dark:bg-brand-950/30 ring-2 ring-brand-500/20"
                            : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/60"
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                            isSelected ? "bg-brand-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          }`}>
                            <IconComp size={18} />
                          </div>
                          {isSelected && <Check size={18} className="text-brand-600 dark:text-brand-400" />}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900 dark:text-white">{loc.label}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">{loc.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {locationType !== "workshop" && (
                  <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800 animate-fadeIn">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Morada Completa / Ponto de Referência <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <MapPin size={16} className="absolute left-3.5 top-3 text-slate-400" />
                        <textarea
                          rows={2}
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Ex: Bairro Talatona, Rua das Acácias, Casa nº 14 (Próximo à bomba de combustível)"
                          className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 outline-none resize-none"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleGetGps}
                        disabled={isGettingGps}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all"
                      >
                        <Navigation size={14} className={isGettingGps ? "animate-spin text-brand-500" : ""} />
                        {isGettingGps ? "A obter GPS..." : "Usar Minha Localização Atual"}
                      </button>
                      {gpsCoordinates && (
                        <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                          GPS: {gpsCoordinates}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 5: Schedule Date, Time & Final Summary */}
            {step === 5 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Data Pretendida & Confirmação</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Escolha o dia e horário que mais lhe convém</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Data Preferencial <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Calendar size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="date"
                        min={tomorrowStr}
                        value={scheduledDate}
                        onChange={(e) => setScheduledDate(e.target.value)}
                        className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Período / Intervalo Horário Preferido
                    </label>
                    <div className="relative">
                      <Clock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <select
                        value={preferredTime}
                        onChange={(e) => setPreferredTime(e.target.value)}
                        className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 outline-none"
                      >
                        {TIME_SLOTS.map((t) => (
                          <option key={t.id} value={t.id}>{t.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Booking Summary Card */}
                <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 rounded-2xl p-4 space-y-2.5 text-xs">
                  <p className="font-black text-slate-900 dark:text-white uppercase tracking-wider text-[11px] pb-1 border-b border-slate-200 dark:border-slate-700">
                    Resumo do Agendamento
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-600 dark:text-slate-300">
                    <div><strong className="text-slate-900 dark:text-white">Serviço:</strong> {SERVICE_OPTIONS.find(s => s.id === selectedService)?.label || selectedService}</div>
                    <div><strong className="text-slate-900 dark:text-white">Cliente:</strong> {clientName} ({clientPhone})</div>
                    <div><strong className="text-slate-900 dark:text-white">Equipamento:</strong> {deviceType} {deviceBrand} {deviceModel}</div>
                    <div><strong className="text-slate-900 dark:text-white">Local:</strong> {LOCATION_OPTIONS.find(l => l.id === locationType)?.label || locationType}</div>
                    <div className="sm:col-span-2"><strong className="text-slate-900 dark:text-white">Problema:</strong> {deviceProblem}</div>
                  </div>
                </div>
              </div>
            )}

            {/* Navigation / Actions footer */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-all"
                >
                  <ArrowLeft size={14} /> Anterior
                </button>
              ) : (
                <div />
              )}

              {step < 5 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 px-6 py-2.5 bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-700 hover:to-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md hover:shadow-lg transition-all"
                >
                  Continuar <ArrowRight size={14} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmitBooking}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-7 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg hover:shadow-xl transition-all disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" /> A Processar...
                    </>
                  ) : (
                    <>
                      <Send size={16} /> Confirmar & Enviar Agendamento
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
