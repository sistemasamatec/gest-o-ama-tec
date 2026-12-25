import React, { useState, useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";
import {
  Save,
  X,
  CheckCircle,
  Camera,
  Trash2,
  Plus,
  Clock,
  Loader2,
  Smartphone,
  Calendar,
  Paperclip,
  Link,
  Search,
  Check,
  Users,
  ChevronDown,
} from "lucide-react";
import { motion } from "motion/react";
import {
  Tab,
  Client,
  Equipment,
  Employee,
  Attendance,
  Supplier,
  StockItem,
  AppUser,
  UserRole,
  ServiceOrder,
} from "../types";
import { calculatePayroll, parseInputNumber, safeStringDate, isValidPhoneNumber, sanitizePhoneForStorage } from "../lib/utils";
import { getDefaultVatRate, getDefaultExemption } from "../lib/taxRegime";
import { MultiImageUpload } from "./FormFields";
import { ImageUploader } from "./ImageUploader";
import { useAuth } from "../contexts/AuthContext";
import { useAppStore } from "../store";

const EXPENSE_CATEGORIES = [
  {
    id: "fst_agua",
    label: "62.1 - FST (Água)",
    category: "FST (Água)",
    expenseType: "utilitarios",
    defaultIvaDeductible: true,
  },
  {
    id: "fst_luz",
    label: "62.2 - FST (Luz)",
    category: "FST (Luz)",
    expenseType: "utilitarios",
    defaultIvaDeductible: true,
  },
  {
    id: "fst_renda",
    label: "62.3 - FST (Renda / Aluguer)",
    category: "FST (Renda)",
    expenseType: "aluguer",
    defaultIvaDeductible: true,
  },
  {
    id: "fst_comunicacoes",
    label: "62.4 - FST (Comunicações)",
    category: "FST (Comunicações)",
    expenseType: "comunicacoes",
    defaultIvaDeductible: true,
  },
  {
    id: "fst_combustivel",
    label: "62.5 - FST (Combustível)",
    category: "FST (Combustível)",
    expenseType: "combustivel",
    defaultIvaDeductible: false,
  },
  {
    id: "fst_manutencao",
    label: "62.6 - FST (Manutenção)",
    category: "FST (Manutenção)",
    expenseType: "manutencao",
    defaultIvaDeductible: true,
  },
  {
    id: "fst_representacao",
    label: "62.7 - FST (Despesas de Representação)",
    category: "FST (Despesas de Representação)",
    expenseType: "outros",
    defaultIvaDeductible: false,
  },
  {
    id: "pessoal_salarios",
    label: "64 - Gastos com o Pessoal (Salários)",
    category: "Gastos com o Pessoal",
    expenseType: "salario",
    defaultIvaDeductible: false,
  },
  {
    id: "outros",
    label: "62.9 - FST (Outros / Diversos)",
    category: "Outros",
    expenseType: "outros",
    defaultIvaDeductible: true,
  }
];

interface AddFormProps {
  tab: Tab;
  onBack: () => void;
  onSave: (data: any) => Promise<void>;
  initialData?: any;
  isEdit?: boolean;
}

export function AddForm({
  tab,
  onBack,
  onSave,
  initialData,
  isEdit,
}: AddFormProps) {
  const {
    clients,
    equipment,
    orders: serviceOrders,
    employees,
    attendance,
    suppliers,
    stock,
    users,
    invoices = [],
    transactions = [],
  } = useAppStore();
  const { currentUserData, companyInfo } = useAuth();
  // IVA e isenção por defeito vêm do regime definido em Configurações (taxRegime.ts)
  const defaultTaxRate = getDefaultVatRate(companyInfo);
  const defaultExemption = getDefaultExemption(companyInfo);
  const [formData, setFormData] = useState<any>(initialData || {});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [duplicateInvoice, setDuplicateInvoice] = useState<any>(null);
  const [pendingSubmitData, setPendingSubmitData] = useState<any>(null);
  const [showInvoiceClientSearch, setShowInvoiceClientSearch] = useState(false);
  const [invoiceClientSearchQuery, setInvoiceClientSearchQuery] = useState("");
  const invoiceClientSearchInputRef = useRef<HTMLInputElement>(null);
  const lastAutoFilled = useRef<string>("");

  const filteredInvoiceClients = useMemo(() => {
    const q = invoiceClientSearchQuery.trim().toLowerCase();
    if (!q) return clients.slice(0, 12);
    return clients
      .filter(
        (c) =>
          (c.name && c.name.toLowerCase().includes(q)) ||
          (c.nif && c.nif.toLowerCase().includes(q)) ||
          (c.phone && c.phone.toLowerCase().includes(q)) ||
          (c.whatsapp && c.whatsapp.toLowerCase().includes(q)) ||
          (c.email && c.email.toLowerCase().includes(q)),
      )
      .slice(0, 20);
  }, [clients, invoiceClientSearchQuery]);
  const [showFinanceClientSearch, setShowFinanceClientSearch] = useState(false);
  const [financeClientSearchQuery, setFinanceClientSearchQuery] = useState("");
  const financeClientSearchInputRef = useRef<HTMLInputElement>(null);

  const filteredFinanceClients = useMemo(() => {
    const normalizeText = (v?: unknown) =>
      String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const q = normalizeText(financeClientSearchQuery.trim());
    if (!q) return clients.slice(0, 50);
    return clients
      .filter(
        (c) =>
          normalizeText(c.name).includes(q) ||
          normalizeText(c.responsibleName).includes(q) ||
          normalizeText(c.nif).includes(q) ||
          normalizeText(c.phone).includes(q) ||
          normalizeText(c.whatsapp).includes(q) ||
          normalizeText(c.email).includes(q),
      )
      .slice(0, 50);
  }, [clients, financeClientSearchQuery]);
  const equipmentBrands = useMemo(() => Array.from(new Set(equipment.map(e => e.brand).filter(Boolean))), [equipment]);
  const dynamicEquipmentTypes = useMemo(() => {
    const types = new Set(["Televisor / Smart TV", "Máquina de Lavar", "Placa Eletrónica", "Micro-ondas", "Computador / Portátil", "Smartphone / Telemóvel", "Consola de Jogos", "Equipamento de Som"]);
    equipment.forEach(e => {
      if (e.type) types.add(e.type);
    });
    return Array.from(types);
  }, [equipment]);

  const handleImportContact = async () => {
    if (window !== window.top) {
      toast.info(
        "Para importar contactos, abra a aplicação num novo separador. Esta funcionalidade não é suportada em pré-visualização.",
      );
      return;
    }

    if ("contacts" in navigator && "ContactsManager" in window) {
      try {
        const props = ["name", "email", "tel"];
        const opts = { multiple: false };
        const contacts = await (navigator as any).contacts.select(props, opts);
        if (contacts && contacts.length > 0) {
          const contact = contacts[0];
          setFormData((prev: any) => ({
            ...prev,
            name: contact.name?.[0] || prev.name || "",
            email: contact.email?.[0] || prev.email || "",
            phone:
              sanitizePhoneForStorage(
                contact.tel?.[0]?.replace(/[^\d+\s()-]/g, "") || "",
              ) ||
              prev.phone ||
              "",
          }));
        }
      } catch (ex) {
        console.error("Nao foi possivel importar contato", ex);
        toast.error(
          "Não foi possível aceder aos contactos. Verifique as permissões.",
        );
      }
    } else {
      toast.warning(
        "A importação de contactos não é suportada neste navegador/dispositivo.",
      );
    }
  };

  const formatDateInput = (val: any) => {
    if (!val) return "";
    if (typeof val === "string") return val.split("T")[0];
    if (val?.toDate && typeof val.toDate === "function")
      return val.toDate().toISOString().split("T")[0];
    if (val instanceof Date) return val.toISOString().split("T")[0];
    return "";
  };

  useEffect(() => {
    lastAutoFilled.current = "";
    setShowInvoiceClientSearch(false);
    setInvoiceClientSearchQuery("");
    if (initialData) {
      if (
        tab === "os" &&
        initialData.partsUsed &&
        initialData.partsUsed.length > 0
      ) {
        const partsCost = initialData.partsUsed.reduce(
          (sum: number, p: any) => sum + (p.price || 0) * (p.quantity || 1),
          0,
        );
        setFormData({ ...initialData, partsCost });
      } else if (tab === "finance") {
        const base = { ...initialData };
        if (base.type === "expense" && !base.expenseType) {
          base.expenseType = "outros";
        }
        if (!base.paymentMethod) {
          base.paymentMethod = "Dinheiro em espécie";
        }
        if (!base.accountId) {
          base.accountId = "conta_gestao_operacional";
        }
        if (!base.date) {
          base.date = new Date().toISOString().split("T")[0];
        }
        setFormData(base);
      } else {
        setFormData(initialData);
      }
    }
  }, [initialData, tab]);

  useEffect(() => {
    if (tab === "payroll" && formData.employeeId && formData.month && !isEdit) {
      const combo = `${formData.employeeId}-${formData.month}`;
      if (lastAutoFilled.current !== combo) {
        const emp = employees?.find((e) => e.id === formData.employeeId);
        if (emp) {
          const [year, month] = formData.month.split("-");
          const monthAbsences = attendance.filter((a) => {
            const aDate = new Date(a.date);
            const aYear = aDate.getFullYear();
            const aMonth = aDate.getMonth() + 1;
            return (
              a.employeeId === emp.id &&
              a.status === "absent" &&
              aYear === parseInt(year) &&
              aMonth === parseInt(month)
            );
          }).length;

          setFormData((prev) => ({
            ...prev,
            absences: monthAbsences,
          }));
          lastAutoFilled.current = combo;
        }
      }
    }
  }, [
    formData.employeeId,
    formData.month,
    attendance,
    employees,
    tab,
    isEdit,
  ]);

  const validate = (data = formData) => {
    const newErrors: Record<string, string> = {};

    if (tab === "clients") {
      if (!data.name) newErrors.name = "Nome é obrigatório";

      if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
        newErrors.email = "E-mail inválido";
      }

      if (data.phone && !isValidPhoneNumber(data.phone)) {
        newErrors.phone = "Telefone inválido (Ex: +244 924 509 164 ou 922018397)";
      }

      if (data.whatsapp && !isValidPhoneNumber(data.whatsapp)) {
        newErrors.whatsapp = "WhatsApp inválido (Ex: +244 924 509 164 ou 922018397)";
      }

      if (
        (data.clientType === "empresa" || data.clientType === "empresarial") &&
        !data.nif
      ) {
        newErrors.nif = "NIF é obrigatório para empresas";
      } else if (data.nif && !/^\d{9,10}$/.test(data.nif)) {
        newErrors.nif = "NIF inválido (deve ter 9 ou 10 dígitos)";
      }

      if (!data.clientType)
        newErrors.clientType = "Tipo de cliente é obrigatório";
    }

    if (tab === "suppliers") {
      if (data.phone && !isValidPhoneNumber(data.phone)) {
        newErrors.phone = "Telefone inválido (Ex: +244 924 509 164 ou 922018397)";
      }
    }

    if (tab === "equipment") {
      if (!data.clientId) newErrors.clientId = "Cliente é obrigatório";
      if (!data.type) newErrors.type = "Tipo é obrigatório";
      if (!data.condition) newErrors.condition = "Estado é obrigatório";
    }

    if (tab === "stock") {
      if (!data.name) newErrors.name = "Nome é obrigatório";
    }

    if (tab === "finance") {
      if (!data.description) newErrors.description = "Descrição é obrigatória";
      if (data.amount === undefined || isNaN(data.amount) || data.amount <= 0)
        newErrors.amount = "Valor deve ser positivo";
      if (!data.date) newErrors.date = "Data é obrigatória";
      if (!data.paymentMethod) {
        data.paymentMethod = "Dinheiro em espécie";
      }
      if (!data.accountId) {
        data.accountId = "conta_gestao_operacional";
      }
      if (data.type === "expense" && !data.expenseType) {
        data.expenseType = "outros";
      }
    }

    if (tab === "invoices") {
      if (!data.clientId) newErrors.clientId = "Cliente é obrigatório";
      if (!data.date) newErrors.date = "Data é obrigatória";
      if (!data.dueDate) newErrors.dueDate = "Data de vencimento é obrigatória";
      if (!data.items || data.items.length === 0)
        newErrors.items = "Adicione pelo menos um item";
      if (data.taxRate === 0 && !(data.exemptionReason ?? defaultExemption.reason))
        newErrors.exemptionReason =
          "Motivo de isenção é obrigatório para taxa 0%";
    }

    if (tab === "os") {
      if (!data.clientId) newErrors.clientId = "Cliente é obrigatório";
      if (!data.equipmentType)
        newErrors.equipmentType = "Tipo de equipamento é obrigatório";
      if (!data.equipmentCondition)
        newErrors.equipmentCondition = "Estado do equipamento é obrigatório";
      if (!data.reportedDefect)
        newErrors.reportedDefect = "Defeito é obrigatório";
      if (!data.technician) newErrors.technician = "Técnico é obrigatório";
    }

    if (tab === "technicalReports") {
      if (!data.clientId) newErrors.clientId = "Cliente é obrigatório";
      if (!data.date) newErrors.date = "Data é obrigatória";
      if (!data.technician) newErrors.technician = "Técnico é obrigatório";
      if (!data.equipmentType)
        newErrors.equipmentType = "Tipo de equipamento é obrigatório";
      if (!data.reportedDefect)
        newErrors.reportedDefect = "Defeito é obrigatório";
      if (!data.technicalDiagnosis)
        newErrors.technicalDiagnosis = "Diagnóstico é obrigatório";
      if (!data.cause) newErrors.cause = "Causa é obrigatória";
      if (!data.solution) newErrors.solution = "Solução é obrigatória";
    }

    if (tab === "users") {
      if (!data.name) newErrors.name = "Nome é obrigatório";
      if (!data.email) newErrors.email = "E-mail é obrigatório";
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))
        newErrors.email = "E-mail inválido";
      if (!data.role) newErrors.role = "Nível de Acesso é obrigatório";
    }

    if (tab === "employees") {
      if (!data.name) newErrors.name = "Nome é obrigatório";
      if (!data.role) newErrors.role = "Cargo é obrigatório";
      if (!data.function) newErrors.function = "Função é obrigatória";

      if (data.biNumber && !/^\d{9}[A-Z]{2}\d{3}$/.test(data.biNumber)) {
        newErrors.biNumber = "BI Inválido (Ex: 123456789LA012)";
      }
      if (data.phone && !isValidPhoneNumber(data.phone)) {
        newErrors.phone = "Telefone inválido (Ex: +244 924 509 164 ou 922018397)";
      }
    }

    if (tab === "payroll") {
      if (!data.employeeId) newErrors.employeeId = "Funcionário é obrigatório";
      if (!data.month) newErrors.month = "Mês é obrigatório";
      if (data.revenueGenerated === undefined || isNaN(data.revenueGenerated))
        newErrors.revenueGenerated = "Receita inválida";
      if (data.absences === undefined || isNaN(data.absences))
        newErrors.absences = "Faltas inválidas";
      if (data.reportQuality === undefined || isNaN(data.reportQuality))
        newErrors.reportQuality = "Qualidade do relatório inválida";
    }

    if (tab === "online_purchases") {
      if (!data.description)
        newErrors.description = "Nome do item é obrigatório";
      if (!data.storeName) newErrors.storeName = "Loja é obrigatória";
      if (!data.date) newErrors.date = "Data do pedido é obrigatória";
      if (data.amount === undefined || isNaN(data.amount) || data.amount <= 0)
        newErrors.amount = "Valor deve ser positivo";
    }

    if (tab === "hr") {
      if (data.hrType === "leave") {
        if (!data.employeeId)
          newErrors.employeeId = "Funcionário é obrigatório";
        if (!data.startDate)
          newErrors.startDate = "Data de início é obrigatória";
        if (!data.endDate) newErrors.endDate = "Data de fim é obrigatória";
        if (!data.type) newErrors.type = "Tipo de ausência é obrigatório";
      } else if (data.hrType === "performance") {
        if (!data.employeeId)
          newErrors.employeeId = "Funcionário é obrigatório";
        if (!data.rating) newErrors.rating = "Avaliação é obrigatória";
        if (!data.reviewDate)
          newErrors.reviewDate = "Data da avaliação é obrigatória";
      } else if (data.hrType === "recruitment") {
        if (!data.name) newErrors.name = "Nome é obrigatório";
        if (!data.position) newErrors.position = "Cargo é obrigatório";
        if (!data.status) newErrors.status = "Estado é obrigatório";
        if (data.phone && !isValidPhoneNumber(data.phone)) {
          newErrors.phone = "Telefone inválido (Ex: +244 924 509 164 ou 922018397)";
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  useEffect(() => {
    validate();
  }, [formData, tab]);

  const handleFieldChange = (field: string, value: any) => {
    if (tab === "payroll" && (field === "employeeId" || field === "month")) {
      const empId = field === "employeeId" ? value : formData.employeeId;
      const month = field === "month" ? value : formData.month;

      if (empId && month) {
        const monthAttendance = attendance.filter(
          (a) => a.employeeId === empId && safeStringDate(a.date).startsWith(month),
        );
        const absences = monthAttendance.filter(
          (a) => a.status === "absent",
        ).length;
        const halfDays = monthAttendance.filter(
          (a) => a.status === "half_day",
        ).length;
        const lateDays = monthAttendance.filter(
          (a) => a.status === "late",
        ).length;
        const totalAbsences = absences + halfDays * 0.5 + lateDays * 0.25;

        let laborRevenue = 0;
        let commissionAmount = 0;

        const emp = employees?.find((e) => e.id === empId);
        if (emp && serviceOrders) {
          const completedOSs = serviceOrders.filter(
            (os) =>
              (os.technician === emp.name ||
                os.secondaryTechnician === emp.name) &&
              (os.status === "concluido" || os.status === "entrega") &&
              safeStringDate(os.createdAt).startsWith(month),
          );

          laborRevenue = completedOSs.reduce((acc, os) => {
            const partsCost = (os.partsUsed || []).reduce(
              (sum: number, p: any) => sum + (p.price || 0) * (p.quantity || 1),
              0,
            );
            const manualLabor = (os.priceCharged || os.total || 0) - partsCost;
            const isSplit = !!os.technician && !!os.secondaryTechnician;
            const share = isSplit ? 0.5 : 1;
            return acc + Math.max(0, manualLabor * share);
          }, 0);

          if (emp.commissionRate) {
            commissionAmount = laborRevenue * (emp.commissionRate / 100);
          }
        }

        setFormData((prev: any) => ({
          ...prev,
          [field]: value,
          absences: totalAbsences,
          revenueGenerated: prev.revenueGenerated ?? laborRevenue,
          commissionAmount: prev.commissionAmount ?? commissionAmount,
          commissionRate: prev.commissionRate ?? (emp?.commissionRate || 0),
        }));
        return;
      }
    }
    
    if (tab === "payroll" && (field === "commissionRate" || field === "revenueGenerated")) {
      setFormData((prev: any) => {
        const rate = field === "commissionRate" ? value : prev.commissionRate;
        const revenue = field === "revenueGenerated" ? value : prev.revenueGenerated;
        const amount = (Number(rate || 0) / 100) * Number(revenue || 0);
        return {
          ...prev,
          [field]: value,
          commissionAmount: amount
        };
      });
      return;
    }

    setFormData((prev: any) => {
      const next = { ...prev, [field]: value };
      if (tab === "finance") {
        if (field === "type") {
          if (value === "expense" || value === "despesa") {
            if (!next.expenseType) {
              next.expenseType = "outros";
            }
            if (!next.category) {
              next.category = "Outros";
            }
            if (next.isIvaDeductible === undefined) {
              next.isIvaDeductible = true;
            }
            delete next.isRetentionApplied;
            delete next.retentionAmount;
          } else if (value === "income" || value === "receita") {
            delete next.expenseType;
            if (next.isRetentionApplied === undefined) {
              next.isRetentionApplied = false;
            }
            if (next.retentionAmount === undefined) {
              next.retentionAmount = 0;
            }
          }
        }

        if (field === "amount" && (next.type === "income" || next.type === "receita") && next.isRetentionApplied) {
          const amt = Number(value) || 0;
          next.retentionAmount = Math.round(amt * 0.065 * 100) / 100;
        }

        if (field === "paymentMethod") {
          if (value === "Dinheiro em espécie") {
            next.accountId = "conta_gestao_operacional";
          } else if (value === "Transferência bancária" || value === "Pagamento por multicaixa Express") {
            next.accountId = "conta_empresarial";
          }
        }

        if (field === "isRetentionApplied") {
          if (value === true) {
            const amt = Number(next.amount) || 0;
            next.retentionAmount = Math.round(amt * 0.065 * 100) / 100;
          } else {
            next.retentionAmount = 0;
          }
        }
      }
      return next;
    });
  };

  const getSelectedCategoryOptionId = () => {
    if (!formData.category && !formData.expenseType) return "outros";
    const match = EXPENSE_CATEGORIES.find(
      (cat) =>
        cat.category === formData.category ||
        (cat.expenseType === formData.expenseType && cat.category === formData.category)
    );
    if (match) return match.id;
    
    if (formData.expenseType === "salario") return "pessoal_salarios";
    if (formData.expenseType === "combustivel") return "fst_combustivel";
    if (formData.expenseType === "aluguer") return "fst_renda";
    if (formData.expenseType === "utilitarios") {
      if (formData.category?.toLowerCase().includes("água") || formData.category?.toLowerCase().includes("agua")) return "fst_agua";
      return "fst_luz";
    }
    
    return "outros";
  };

  const handleCategoryDropdownChange = (selectedId: string) => {
    const chosen = EXPENSE_CATEGORIES.find((cat) => cat.id === selectedId) || EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
    setFormData((prev: any) => ({
      ...prev,
      category: chosen.category,
      expenseType: chosen.expenseType,
      isIvaDeductible: chosen.defaultIvaDeductible,
    }));
  };

  const handleBlur = (field: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const getFieldError = (field: string) => {
    return touched[field] || isSubmitted ? errors[field] : undefined;
  };

  const checkForDuplicateTransaction = () => {
    if (tab !== "finance" || formData.type !== "income" || !formData.clientId) {
      return null;
    }
    const amount = Number(formData.amount) || 0;
    const clientId = formData.clientId;
    const dateStr = formData.date || new Date().toISOString().split("T")[0];
    const dateObj = new Date(dateStr);

    // Look for any paid invoice for this client with amount ±1 Kz, and date ±3 days
    const possibleDuplicateInvoice = invoices.find((inv) => {
      if (inv.clientId !== clientId) return false;
      // Filter for paid invoices ("pago")
      if (inv.status !== "pago") return false;
      
      const invAmount = Number(inv.totalAmount || inv.netTotal) || 0;
      if (Math.abs(invAmount - amount) > 1) return false;

      // Check date diff ±3 days
      const invDateStr = inv.date;
      if (!invDateStr) return false;
      const invDate = new Date(invDateStr.split("T")[0]);
      const diffTime = Math.abs(dateObj.getTime() - invDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays <= 3;
    });

    return possibleDuplicateInvoice || null;
  };

  const handleConfirmDuplicate = async () => {
    setShowDuplicateModal(false);
    setIsSaving(true);
    try {
      await onSave(pendingSubmitData);
      onBack();
    } catch (error) {
      console.error("Error saving after duplicate warning:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitted(true);
    if (validate()) {
      setIsSaving(true);
      try {
        let finalData = formData;
        if (tab === "invoices") {
          if (isEdit) {
            // Em edição de fatura, enviar apenas campos autorizados de ciclo de vida para cumprir imutabilidade fiscal
            finalData = {
              status: formData.status || "pendente",
              paymentStatus: formData.status === "pago" ? "pago" : (formData.status === "cancelado" ? "cancelado" : "pendente"),
              paymentMethod: formData.paymentMethod,
              notes: formData.notes,
            };
          } else {
            const subtotal = (formData.items || []).reduce(
              (acc: number, item: any) => acc + (Number(item.total) || 0),
              0,
            );
            const taxRate =
              formData.taxRate !== undefined ? formData.taxRate : defaultTaxRate;
            const discount =
              formData.discount !== undefined ? formData.discount : 0;
            const discountAmount = (subtotal * discount) / 100;
            const taxableAmount = subtotal - discountAmount;
            const taxAmount = (taxableAmount * taxRate) / 100;
            const totalAmount = taxableAmount + taxAmount;
            const retentionAmount = formData.hasRetention
              ? taxableAmount * 0.065
              : 0;
            const stampTaxAmount = formData.hasStampTax
              ? taxableAmount * 0.02
              : 0;
            const netTotal = totalAmount - retentionAmount;

            finalData = {
              ...formData,
              subtotal,
              taxAmount,
              discountAmount,
              retentionAmount,
              stampTaxAmount,
              totalAmount,
              netTotal,
              taxRate,
              discount,
              exemptionCode:
                taxRate === 0 ? formData.exemptionCode || defaultExemption.code : null,
              exemptionReason:
                taxRate === 0 ? formData.exemptionReason || defaultExemption.reason : null,
            };
          }
        }

        if (tab === "payroll") {
          const employee = employees?.find((e) => e.id === formData.employeeId);
          if (employee) {
            const mergedEmp = {
              ...employee,
              baseSalary: Number(formData.baseSalary) || employee.baseSalary || 0,
              foodSubsidy: Number(formData.foodSubsidy) || employee.foodSubsidy || 0,
              transportSubsidy: Number(formData.transportSubsidy) || employee.transportSubsidy || 0,
              otherSubsidies: Number(formData.otherSubsidies) || employee.otherSubsidies || employee.allowances || 0,
            };
            const payrollData = calculatePayroll(
              mergedEmp,
              formData.revenueGenerated || 0,
              formData.absences || 0,
              formData.isPunctual || false,
              formData.isParticipative || false,
              formData.reportQuality || 0,
              formData.commissionAmount || 0,
              formData.otherDiscounts || 0,
            );
            finalData = {
              ...formData,
              ...payrollData,
              employeeName: employee.name,
              baseSalary: mergedEmp.baseSalary,
              foodSubsidy: mergedEmp.foodSubsidy,
              transportSubsidy: mergedEmp.transportSubsidy,
              otherSubsidies: mergedEmp.otherSubsidies,
              otherDiscounts: formData.otherDiscounts || 0,
            };
          }
        }

        if (tab === "os") {
          if (finalData.partsCost !== undefined) {
            const newCost = Number(finalData.partsCost) || 0;
            const oldCost = (finalData.partsUsed || []).reduce(
              (sum: number, p: any) => sum + (p.price || 0) * (p.quantity || 1),
              0,
            );
            if (newCost !== oldCost) {
              finalData.partsUsed = [
                {
                  partId: "custom",
                  name: "Peças Aplicadas (Ajuste Manual)",
                  quantity: 1,
                  price: newCost,
                },
              ];
            }
            delete finalData.partsCost;
          } else if (!finalData.partsUsed) {
            finalData.partsUsed = [];
          }
        }

        if (tab === "employees") {
          if (!finalData.status) finalData.status = "active";
          if (!finalData.role) finalData.role = "Técnico";
        }

        if (tab === "notifications") {
          finalData = {
            ...finalData,
            type: finalData.type || "whatsapp",
            trigger: finalData.trigger || "os_created",
            enabled: finalData.enabled !== false,
          };
        }

        // Check for duplicate transaction
        if (tab === "finance" && formData.type === "income" && formData.clientId) {
          const dup = checkForDuplicateTransaction();
          if (dup) {
            setDuplicateInvoice(dup);
            setPendingSubmitData(finalData);
            setShowDuplicateModal(true);
            setIsSaving(false);
            return;
          }
        }
        
        if (tab === "finance") {
          finalData = {
            ...finalData,
            amount: Number(finalData.amount) || 0,
            paymentMethod: finalData.paymentMethod || "Dinheiro em espécie",
            accountId: finalData.accountId || "conta_gestao_operacional",
            date: finalData.date || new Date().toISOString().split("T")[0],
          };
        }

        if (typeof finalData.phone === "string") {
          finalData = {
            ...finalData,
            phone: sanitizePhoneForStorage(finalData.phone),
          };
        }
        if (typeof finalData.whatsapp === "string") {
          finalData = {
            ...finalData,
            whatsapp: sanitizePhoneForStorage(finalData.whatsapp),
          };
        }

        if (tab === "clients") {
          const isCompany =
            finalData.clientType === "empresa" ||
            finalData.clientType === "empresarial";
          if (!isCompany && finalData.responsibleName !== undefined) {
            finalData = { ...finalData, responsibleName: "" };
          } else if (typeof finalData.responsibleName === "string") {
            finalData = {
              ...finalData,
              responsibleName: finalData.responsibleName.trim().slice(0, 120),
            };
          }
        }

        await onSave(finalData);
        // The parent component (App.tsx) handles the toast notification
        // We just need to go back immediately for a simpler flow
        onBack();
      } catch (error) {
        console.error("Error saving:", error);
      } finally {
        setIsSaving(false);
      }
    }
  };

  const renderFormFields = () => {
    switch (tab) {
      case "clients": {
        const isCompanyClient =
          formData.clientType === "empresa" ||
          formData.clientType === "empresarial";
        return (
          <div className="space-y-6">
            <div className="space-y-4">
              <div className="pt-2 pb-1 border-b border-slate-50 flex items-center justify-between">
                <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                  Informações Básicas
                </p>
                {"contacts" in navigator && "ContactsManager" in window && (
                  <button
                    type="button"
                    onClick={handleImportContact}
                    className="flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 rounded-lg px-2 py-1 transition-colors"
                  >
                    <Smartphone size={14} />
                    Importar Contacto
                  </button>
                )}
              </div>
              <InputField
                label="Data de Registo"
                type="date"
                value={formatDateInput(formData.createdAt)}
                onChange={(v) =>
                  handleFieldChange(
                    "createdAt",
                    v ? new Date(v).toISOString() : new Date().toISOString(),
                  )
                }
              />
              <InputField
                label={isCompanyClient ? "Nome da Empresa" : "Nome Completo"}
                placeholder={
                  isCompanyClient
                    ? "Ex: Empresa ABC, Lda."
                    : "Ex: Maria Oliveira"
                }
                value={formData.name}
                error={getFieldError("name")}
                onChange={(v) => handleFieldChange("name", v)}
                onBlur={() => handleBlur("name")}
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Tipo de Cliente <span className="text-red-500">*</span>
                  </label>
                  <select
                    className={`w-full bg-slate-50 border ${getFieldError("clientType") ? "border-red-500" : "border-slate-100"} rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors`}
                    onChange={(e) =>
                      handleFieldChange("clientType", e.target.value)
                    }
                    onBlur={() => handleBlur("clientType")}
                    value={formData.clientType || ""}
                  >
                    <option value="">Selecionar...</option>
                    <option value="singular">Singular</option>
                    <option value="empresa">Empresa</option>
                    {formData.clientType === "empresarial" && (
                      <option value="empresarial">Empresarial</option>
                    )}
                  </select>
                  {getFieldError("clientType") && (
                    <p className="text-[10px] text-red-500 font-bold">
                      {getFieldError("clientType")}
                    </p>
                  )}
                </div>
                <InputField
                  label="NIF"
                  placeholder="Ex: 1234567890"
                  value={formData.nif}
                  error={getFieldError("nif")}
                  onChange={(v) => handleFieldChange("nif", v)}
                  onBlur={() => handleBlur("nif")}
                  required={isCompanyClient}
                />
              </div>
              {(isCompanyClient || Boolean(formData.responsibleName)) && (
                <InputField
                  label="Nome do Responsável"
                  placeholder="Ex: João Manuel"
                  maxLength={120}
                  value={formData.responsibleName || ""}
                  onChange={(v) => handleFieldChange("responsibleName", v)}
                />
              )}
            </div>

            <div className="space-y-4">
              <div className="pt-2 pb-1 border-b border-slate-50">
                <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                  Contacto
                </p>
              </div>
              <InputField
                label="E-mail"
                type="email"
                placeholder="Ex: maria@example.com"
                value={formData.email}
                error={getFieldError("email")}
                onChange={(v) => handleFieldChange("email", v)}
                onBlur={() => handleBlur("email")}
              />
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Telefone"
                  placeholder="Ex: +244 924 509 164 ou 922018397"
                  value={formData.phone}
                  error={getFieldError("phone")}
                  onChange={(v) => handleFieldChange("phone", v)}
                  onBlur={() => handleBlur("phone")}
                />
                <InputField
                  label="WhatsApp"
                  placeholder="Ex: +244 924 509 164 ou 922018397"
                  value={formData.whatsapp}
                  error={getFieldError("whatsapp")}
                  onChange={(v) => handleFieldChange("whatsapp", v)}
                  onBlur={() => handleBlur("whatsapp")}
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="pt-2 pb-1 border-b border-slate-50">
                <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                  Morada
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Província"
                  placeholder="Ex: Luanda"
                  value={formData.province}
                  error={getFieldError("province")}
                  onChange={(v) => handleFieldChange("province", v)}
                  onBlur={() => handleBlur("province")}
                />
                <InputField
                  label="Bairro"
                  placeholder="Ex: Alvalade"
                  value={formData.neighborhood}
                  onChange={(v) => handleFieldChange("neighborhood", v)}
                />
              </div>
              <InputField
                label="Endereço"
                placeholder="Ex: Rua das Flores, 45"
                value={formData.address}
                onChange={(v) => handleFieldChange("address", v)}
              />
            </div>

            <div className="space-y-4">
              <div className="pt-2 pb-1 border-b border-slate-50 flex items-center justify-between">
                <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                  Agendamento de Serviço
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Criar Agendamento
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleFieldChange(
                        "scheduleService",
                        !formData.scheduleService,
                      )
                    }
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${formData.scheduleService ? "bg-indigo-600" : "bg-slate-300"}`}
                  >
                    <span
                      className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${formData.scheduleService ? "translate-x-5" : "translate-x-1"}`}
                    />
                  </button>
                </div>
              </div>

              {formData.scheduleService && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  className="space-y-4 border border-indigo-100 bg-indigo-50/30 p-4 rounded-xl"
                >
                  <InputField
                    label="Data do Agendamento / Entrada"
                    type="date"
                    value={
                      formData.scheduledDate ||
                      new Date().toISOString().split("T")[0]
                    }
                    onChange={(v) => handleFieldChange("scheduledDate", v)}
                    required
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <InputField
                      label="Aparelho a reparar"
                      placeholder="Ex: iPhone 13"
                      value={formData.scheduledDevice || ""}
                      onChange={(v) => handleFieldChange("scheduledDevice", v)}
                      required
                    />
                    <InputField
                      label="Defeito relatorio"
                      placeholder="Ex: Ecrã partido"
                      value={formData.scheduledDefect || ""}
                      onChange={(v) => handleFieldChange("scheduledDefect", v)}
                      required
                    />
                  </div>
                  
                  <div className="border border-indigo-200 dark:border-indigo-800/50 rounded-lg p-3 space-y-3 bg-white dark:bg-slate-800/50">
                     <h4 className="text-xs font-bold text-indigo-700 dark:text-indigo-400 uppercase">Equipa Técnica (Agendamento)</h4>
                     <div className="space-y-2">
                       {(formData.scheduledTeam || []).map((member: any, index: number) => (
                         <div key={index} className="flex flex-col sm:flex-row gap-2 bg-slate-50 dark:bg-slate-900 p-2 rounded-lg items-center">
                           <select 
                              value={member.name}
                              onChange={(e) => {
                                 const newTeam = [...(formData.scheduledTeam || [])];
                                 const emp = employees?.find(em => em.name === e.target.value);
                                 newTeam[index] = { ...newTeam[index], name: e.target.value, id: emp?.id, photoUrl: emp?.photoUrl };
                                 handleFieldChange("scheduledTeam", newTeam);
                              }}
                              className="flex-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-xs"
                           >
                              <option value="">Selecionar Técnico...</option>
                              {employees?.filter(e => e.status !== "inactive").map(e => (
                                 <option key={e.id} value={e.name}>{e.name}</option>
                              ))}
                           </select>
                           <input 
                              type="text" 
                              value={member.role}
                              onChange={(e) => {
                                 const newTeam = [...(formData.scheduledTeam || [])];
                                 newTeam[index].role = e.target.value;
                                 handleFieldChange("scheduledTeam", newTeam);
                              }}
                              placeholder="Função"
                              className="w-full sm:w-1/3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-xs"
                           />
                           <input 
                              type="number" 
                              value={member.percentage}
                              onChange={(e) => {
                                 const newTeam = [...(formData.scheduledTeam || [])];
                                 newTeam[index].percentage = Number(e.target.value);
                                 handleFieldChange("scheduledTeam", newTeam);
                              }}
                              placeholder="%"
                              className="w-16 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-xs"
                           />
                           <button type="button" onClick={() => {
                              const newTeam = formData.scheduledTeam.filter((_: any, i: number) => i !== index);
                              handleFieldChange("scheduledTeam", newTeam);
                           }} className="p-2 text-red-500 hover:bg-red-50 rounded-lg">
                              <Trash2 size={14} />
                           </button>
                         </div>
                       ))}
                       <button type="button" onClick={() => {
                          const newTeam = [...(formData.scheduledTeam || []), { name: '', role: 'Técnico Principal', percentage: 100 }];
                          handleFieldChange("scheduledTeam", newTeam);
                       }} className="text-xs font-bold text-indigo-600 hover:text-indigo-700">
                          + Atribuir Técnico
                       </button>
                     </div>
                  </div>

                  <TextAreaField
                    label="Observações do Agendamento (Opcional)"
                    placeholder=""
                    value={formData.scheduledObservations || ""}
                    onChange={(v) =>
                      handleFieldChange("scheduledObservations", v)
                    }
                  />
                </motion.div>
              )}
            </div>

            <div className="space-y-4">
              <div className="pt-2 pb-1 border-b border-slate-50">
                <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                  Informações Adicionais
                </p>
              </div>
              <InputField
                label="Observações"
                placeholder="Ex: Cliente prefere contacto via WhatsApp"
                value={formData.observations}
                onChange={(v) => handleFieldChange("observations", v)}
              />
              <TextAreaField
                label="Notas"
                placeholder="Ex: Informações adicionais sobre o cliente..."
                value={formData.notes}
                onChange={(v) => handleFieldChange("notes", v)}
              />
            </div>
          </div>
        );
      }
      case "equipment":
        return (
          <div className="space-y-4">
            <InputField
              label="Data de Registo"
              type="date"
              value={formatDateInput(formData.createdAt)}
              onChange={(v) =>
                handleFieldChange(
                  "createdAt",
                  v ? new Date(v).toISOString() : new Date().toISOString(),
                )
              }
            />

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">
                Cliente
              </label>
              <select
                disabled={formData.lockClient}
                className={`w-full bg-slate-50 border ${getFieldError("clientId") ? "border-red-500" : "border-slate-100"} rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors disabled:opacity-75 disabled:cursor-not-allowed`}
                onChange={(e) => {
                  const client = clients.find((c) => c.id === e.target.value);
                  setFormData({
                    ...formData,
                    clientId: e.target.value,
                    clientName: client?.name || "",
                  });
                }}
                onBlur={() => handleBlur("clientId")}
                value={formData.clientId || ""}
              >
                <option value="">Selecionar Cliente...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {formData.lockClient && (
                <p className="text-[10px] text-indigo-500 font-bold mt-1">
                  Cliente selecionado automaticamente e bloqueado.
                </p>
              )}
              {getFieldError("clientId") && (
                <p className="text-[10px] text-red-500 font-bold">
                  {getFieldError("clientId")}
                </p>
              )}
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">
                Tipo de Equipamento
              </label>
              <input
                type="text"
                list="dynamicEquipmentTypes"
                placeholder="Ex: Televisor, Micro-ondas, Smartphone"
                className={`w-full bg-slate-50 border ${getFieldError("type") ? "border-red-500" : "border-slate-100"} rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors`}
                value={formData.type || ""}
                onChange={(e) => handleFieldChange("type", e.target.value)}
                onBlur={() => handleBlur("type")}
              />
              {getFieldError("type") && (
                <p className="text-[10px] text-red-500 font-bold">
                  {getFieldError("type")}
                </p>
              )}
            </div>
            <InputField
              label="Marca"
              placeholder="Ex: LG, Samsung, Apple"
              value={formData.brand}
              error={getFieldError("brand")}
              onChange={(v) => handleFieldChange("brand", v)}
              onBlur={() => handleBlur("brand")}
              list="dynamicEquipmentBrands"
            />
            <InputField
              label="Modelo"
              placeholder="Ex: UE55TU7000K"
              value={formData.model}
              error={getFieldError("model")}
              onChange={(v) => handleFieldChange("model", v)}
              onBlur={() => handleBlur("model")}
            />
            <InputField
              label="Nº de Série"
              placeholder="Ex: SN123456"
              value={formData.serialNumber}
              error={getFieldError("serialNumber")}
              onChange={(v) => handleFieldChange("serialNumber", v)}
              onBlur={() => handleBlur("serialNumber")}
            />
            <InputField
              label="Estado Inicial"
              placeholder="Ex: Não liga, Ecrã partido"
              value={formData.condition}
              error={getFieldError("condition")}
              onChange={(v) => handleFieldChange("condition", v)}
              onBlur={() => handleBlur("condition")}
            />
            <InputField
              label="Observações"
              placeholder="Ex: Riscos laterais, led não acende"
              value={formData.observations}
              onChange={(v) => handleFieldChange("observations", v)}
            />

            <MultiImageUpload
              images={
                formData.photos ||
                (formData.imageUrl ? [formData.imageUrl] : [])
              }
              onChange={(images) => handleFieldChange("photos", images)}
            />

            <div className="pt-4 border-t border-slate-100">
              <label className="flex items-center gap-2 cursor-pointer mb-4">
                <input
                  type="checkbox"
                  checked={formData.preventiveMaintenanceEnabled || false}
                  onChange={(e) =>
                    handleFieldChange("preventiveMaintenanceEnabled", e.target.checked)
                  }
                  className="w-4 h-4 rounded text-brand-accent focus:ring-brand-accent/20"
                />
                <span className="text-sm font-bold text-slate-700 dark:text-slate-200">Ativar Manutenção Preventiva</span>
              </label>

              {formData.preventiveMaintenanceEnabled && (
                <div className="space-y-4 bg-slate-50 p-4 rounded-xl">
                  <InputField
                    label="Intervalo de Manutenção (Meses: 1, 3, 6, 12)"
                    type="number"
                    placeholder="Ex: 6"
                    value={formData.maintenanceIntervalMonths || ""}
                    onChange={(v) => handleFieldChange("maintenanceIntervalMonths", Number(v) || 0)}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <InputField
                      label="Última Manutenção"
                      type="date"
                      value={formData.lastMaintenanceDate ? new Date(formData.lastMaintenanceDate).toISOString().split('T')[0] : ""}
                      onChange={(v) => handleFieldChange("lastMaintenanceDate", v ? new Date(v).toISOString() : undefined)}
                    />
                    <InputField
                      label="Próxima Manutenção"
                      type="date"
                      value={formData.nextMaintenanceDate ? new Date(formData.nextMaintenanceDate).toISOString().split('T')[0] : ""}
                      onChange={(v) => handleFieldChange("nextMaintenanceDate", v ? new Date(v).toISOString() : undefined)}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      case "stock":
        return (
          <div className="space-y-4">
            <InputField
              label="Nome da Peça / Material"
              placeholder="Ex: Ecrã iPhone 13"
              value={formData.name}
              error={getFieldError("name")}
              onChange={(v) => handleFieldChange("name", v)}
              onBlur={() => handleBlur("name")}
            />
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">
                  Tipo de Item
                </label>
                <select
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors"
                  onChange={(e) => handleFieldChange("itemType", e.target.value)}
                  value={formData.itemType || "part"}
                >
                  <option value="part">Peça de Reposição</option>
                  <option value="scrap">Sucata (Para Peças)</option>
                  <option value="material_empresa">Material para Empresa</option>
                  <option value="componente">Componente Eletrónico</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">
                  Condição / Estado Físico
                </label>
                <select
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors"
                  onChange={(e) => handleFieldChange("conditionClass", e.target.value)}
                  value={formData.conditionClass || "novo"}
                >
                  <option value="novo">Nova</option>
                  <option value="usado">Usada</option>
                  <option value="recuperado">Recuperada</option>
                  <option value="recondicionado">Recondicionada</option>
                  <option value="danificado">Danificada</option>
                  <option value="inutilizado">Inutilizada</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="Código Interno / SKU"
                placeholder="Ex: PEC-0014"
                value={formData.internalCode}
                onChange={(v) => handleFieldChange("internalCode", v)}
              />
              <InputField
                label="Código Referência (OEM)"
                placeholder="Ex: A2482-LCD"
                value={formData.referenceCode}
                onChange={(v) => handleFieldChange("referenceCode", v)}
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <InputField
                label="Marca"
                placeholder="Ex: Apple"
                value={formData.brand}
                onChange={(v) => handleFieldChange("brand", v)}
              />
              <InputField
                label="Modelo Compatível"
                placeholder="Ex: iPhone 13"
                value={formData.model}
                onChange={(v) => handleFieldChange("model", v)}
              />
              <InputField
                label="Categoria / Tipo"
                placeholder="Ex: Ecrã, Bateria"
                value={formData.type}
                onChange={(v) => handleFieldChange("type", v)}
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <InputField
                label="Quantidade"
                type="number"
                placeholder="0"
                value={formData.quantity}
                onChange={(v) =>
                  handleFieldChange("quantity", v === "" ? "" : parseInputNumber(v))
                }
              />
              <InputField
                label="Stock Mínimo"
                type="number"
                placeholder="5"
                value={formData.minQuantity}
                onChange={(v) =>
                  handleFieldChange("minQuantity", v === "" ? "" : parseInputNumber(v))
                }
              />
              <InputField
                label="Stock Máximo"
                type="number"
                placeholder="50"
                value={formData.maxQuantity}
                onChange={(v) =>
                  handleFieldChange("maxQuantity", v === "" ? "" : parseInputNumber(v))
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="Preço Compra"
                type="text"
                placeholder="0.00"
                value={formData.purchasePrice}
                onChange={(v) =>
                  handleFieldChange(
                    "purchasePrice",
                    v === "" ? "" : parseInputNumber(v),
                  )
                }
              />
              <InputField
                label="Preço Venda"
                type="text"
                placeholder="0.00"
                value={formData.sellingPrice}
                onChange={(v) =>
                  handleFieldChange(
                    "sellingPrice",
                    v === "" ? "" : parseInputNumber(v),
                  )
                }
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <InputField
                label="Localização / Prateleira"
                placeholder="Ex: Prateleira A1"
                value={formData.location}
                onChange={(v) => handleFieldChange("location", v)}
              />
              <InputField
                label="Garantia (meses)"
                type="number"
                placeholder="3"
                value={formData.warrantyMonths}
                onChange={(v) =>
                  handleFieldChange("warrantyMonths", v === "" ? "" : parseInputNumber(v))
                }
              />
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">
                  Estado Comercial
                </label>
                <select
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors"
                  onChange={(e) => handleFieldChange("itemState", e.target.value)}
                  value={formData.itemState || "ativo"}
                >
                  <option value="ativo">Ativo</option>
                  <option value="inativo">Inativo</option>
                  <option value="obsoleto">Obsoleto</option>
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">
                Equipamentos Compatíveis (1 por linha: Marca | Modelo | Tipo)
              </label>
              <textarea
                rows={2}
                placeholder="Ex: LG | Dual Inverter | Ar Condicionado"
                className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-xs text-slate-700 outline-none focus:border-indigo-300"
                value={
                  Array.isArray(formData.compatibleEquipments)
                    ? formData.compatibleEquipments
                        .map((c: any) =>
                          [c.brand || "", c.model || "", c.equipmentType || ""].join(" | "),
                        )
                        .join("\n")
                    : formData.compatibleEquipmentsText || ""
                }
                onChange={(e) => {
                  const text = e.target.value;
                  const parsed = text
                    .split("\n")
                    .map((line) => line.trim())
                    .filter(Boolean)
                    .map((line) => {
                      const [brand = "", model = "", equipmentType = ""] = line
                        .split("|")
                        .map((s) => s.trim());
                      return { brand, model, equipmentType };
                    })
                    .filter((r) => r.brand);
                  handleFieldChange("compatibleEquipments", parsed);
                }}
              />
            </div>

            <ImageUploader
              moduleType="stock"
              companyId={currentUserData?.companyId || (companyInfo as any)?.id || "amatec"}
              entityId={formData.id || `stock_${Date.now()}`}
              currentImageUrl={formData.imageUrl}
              currentImagePath={formData.imagePath}
              disabled={currentUserData?.role === "tecnico"}
              onImageUploaded={(url, path) => {
                handleFieldChange("imageUrl", url);
                handleFieldChange("imagePath", path);
              }}
              onImageRemoved={() => {
                handleFieldChange("imageUrl", "");
                handleFieldChange("imagePath", "");
              }}
              label="Fotografia do Artigo / Peça"
            />
          </div>
        );
      case "os":
        return (
          <div className="space-y-4">
            <div className="pt-2 pb-1 border-b border-slate-50 dark:border-slate-700">
              <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                Informações Gerais
              </p>
            </div>

            <InputField
              label="Data de Registo"
              type="date"
              value={formatDateInput(formData.createdAt)}
              onChange={(v) =>
                handleFieldChange(
                  "createdAt",
                  v ? new Date(v).toISOString() : new Date().toISOString(),
                )
              }
            />

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">
                Cliente
              </label>
              <select
                className={`w-full bg-slate-50 border ${getFieldError("clientId") ? "border-red-500" : "border-slate-100"} rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors`}
                onChange={(e) => {
                  const client = clients.find((c) => c.id === e.target.value);
                  setFormData({
                    ...formData,
                    clientId: e.target.value,
                    clientName: client?.name,
                    equipmentId: "",
                  });
                }}
                onBlur={() => handleBlur("clientId")}
                value={formData.clientId || ""}
              >
                <option value="">Selecionar Cliente...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {getFieldError("clientId") && (
                <p className="text-[10px] text-red-500 font-bold">
                  {getFieldError("clientId")}
                </p>
              )}
            </div>

            {formData.clientId && (
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">
                  Equipamento Associado
                </label>
                <select
                  className={`w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors`}
                  onChange={(e) => {
                    const equip = equipment.find(
                      (eq) => eq.id === e.target.value,
                    );
                    if (equip) {
                      setFormData({
                        ...formData,
                        equipmentId: equip.id,
                        equipmentType: equip.type,
                        brand: equip.brand,
                        model: equip.model,
                        serialNumber: equip.serialNumber,
                        equipmentCondition: equip.condition,
                        imageUrl: equip.imageUrl,
                      });
                    } else {
                      setFormData({ ...formData, equipmentId: "" });
                    }
                  }}
                  value={formData.equipmentId || ""}
                >
                  <option value="">
                    Novo Equipamento / Selecionar Existente...
                  </option>
                  {equipment
                    .filter((eq) => eq.clientId === formData.clientId)
                    .map((eq) => (
                      <option key={eq.id} value={eq.id}>
                        {eq.brand} {eq.model} ({eq.serialNumber})
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div className="pt-2 pb-1 border-b border-slate-50">
              <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                Informações do Equipamento
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">
                  Tipo de Equipamento
                </label>
                <input
                  type="text"
                  list="dynamicEquipmentTypes"
                  placeholder="Ex: Televisor, Micro-ondas, Smartphone"
                  className={`w-full bg-slate-50 border ${getFieldError("equipmentType") ? "border-red-500" : "border-slate-100"} rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors`}
                  value={formData.equipmentType || ""}
                  onChange={(e) =>
                    handleFieldChange("equipmentType", e.target.value)
                  }
                  onBlur={() => handleBlur("equipmentType")}
                />
                {getFieldError("equipmentType") && (
                  <p className="text-[10px] text-red-500 font-bold">
                    {getFieldError("equipmentType")}
                  </p>
                )}
              </div>
              <InputField
                label="Marca"
                placeholder="Ex: LG, Samsung, Sony, Apple"
                value={formData.brand}
                onChange={(v) => handleFieldChange("brand", v)}
                list="dynamicEquipmentBrands"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="Modelo"
                placeholder="Ex: UE55TU7000K"
                value={formData.model}
                onChange={(v) => handleFieldChange("model", v)}
              />
              <InputField
                label="Número de Série"
                placeholder="Ex: SN123456"
                value={formData.serialNumber}
                onChange={(v) => handleFieldChange("serialNumber", v)}
              />
            </div>

            <InputField
              label="Estado do Equipamento"
              placeholder="Ex: Não liga, ecrã partido, não aquece"
              value={formData.equipmentCondition}
              error={getFieldError("equipmentCondition")}
              onChange={(v) => handleFieldChange("equipmentCondition", v)}
              onBlur={() => handleBlur("equipmentCondition")}
            />
            <InputField
              label="Acessórios Deixados"
              placeholder="Ex: Comando, Carregador, Cabo de Alimentação, Prato"
              value={formData.accessories}
              onChange={(v) => handleFieldChange("accessories", v)}
            />

            {/* Equipamentos Adicionais */}
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                    Equipamentos Adicionais (Mesmo Cliente / Visita)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Registe outros equipamentos trazidos pelo mesmo cliente nesta intervenção.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const currentList = formData.additionalEquipments || [];
                    setFormData({
                      ...formData,
                      additionalEquipments: [
                        ...currentList,
                        {
                          id: Date.now().toString(),
                          equipmentId: "",
                          equipmentType: "",
                          brand: "",
                          model: "",
                          serialNumber: "",
                          equipmentCondition: "",
                          reportedDefect: "",
                          accessories: "",
                        },
                      ],
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors cursor-pointer"
                >
                  <Plus size={14} /> Adicionar Equipamento
                </button>
              </div>

              {formData.additionalEquipments && formData.additionalEquipments.length > 0 && (
                <div className="space-y-4">
                  {formData.additionalEquipments.map((item: any, index: number) => (
                    <div key={item.id || index} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-3 relative">
                      <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                        <span className="text-xs font-bold text-slate-700">
                          Equipamento Extra #{index + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = (formData.additionalEquipments || []).filter((_: any, i: number) => i !== index);
                            setFormData({ ...formData, additionalEquipments: updated });
                          }}
                          className="text-slate-400 hover:text-red-500 transition-colors p-1"
                          title="Remover este equipamento"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      {formData.clientId && (
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-400 uppercase">
                            Selecionar Existente do Cliente ou Preencher
                          </label>
                          <select
                            className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs text-slate-700 outline-none focus:border-indigo-300"
                            value={item.equipmentId || ""}
                            onChange={(e) => {
                              const equip = equipment.find((eq) => eq.id === e.target.value);
                              const updated = [...(formData.additionalEquipments || [])];
                              if (equip) {
                                updated[index] = {
                                  ...updated[index],
                                  equipmentId: equip.id,
                                  equipmentType: equip.type,
                                  brand: equip.brand,
                                  model: equip.model,
                                  serialNumber: equip.serialNumber,
                                  equipmentCondition: equip.condition,
                                };
                              } else {
                                updated[index] = {
                                  ...updated[index],
                                  equipmentId: "",
                                };
                              }
                              setFormData({ ...formData, additionalEquipments: updated });
                            }}
                          >
                            <option value="">-- Selecionar Equipamento Existente do Cliente ou Digitar Abaixo --</option>
                            {equipment
                              .filter((eq) => eq.clientId === formData.clientId)
                              .map((eq) => (
                                <option key={eq.id} value={eq.id}>
                                  {eq.brand} {eq.model} ({eq.serialNumber || "S/N"})
                                </option>
                              ))}
                          </select>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-400 uppercase">Tipo</label>
                          <input
                            type="text"
                            list="dynamicEquipmentTypes"
                            placeholder="Ex: Micro-ondas, Monitor"
                            className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-700 outline-none focus:border-indigo-300"
                            value={item.equipmentType || ""}
                            onChange={(e) => {
                              const updated = [...(formData.additionalEquipments || [])];
                              updated[index] = { ...updated[index], equipmentType: e.target.value };
                              setFormData({ ...formData, additionalEquipments: updated });
                            }}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-400 uppercase">Marca</label>
                          <input
                            type="text"
                            list="dynamicEquipmentBrands"
                            placeholder="Ex: Samsung, LG"
                            className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-700 outline-none focus:border-indigo-300"
                            value={item.brand || ""}
                            onChange={(e) => {
                              const updated = [...(formData.additionalEquipments || [])];
                              updated[index] = { ...updated[index], brand: e.target.value };
                              setFormData({ ...formData, additionalEquipments: updated });
                            }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-400 uppercase">Modelo</label>
                          <input
                            type="text"
                            placeholder="Ex: MS23K3513"
                            className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-700 outline-none focus:border-indigo-300"
                            value={item.model || ""}
                            onChange={(e) => {
                              const updated = [...(formData.additionalEquipments || [])];
                              updated[index] = { ...updated[index], model: e.target.value };
                              setFormData({ ...formData, additionalEquipments: updated });
                            }}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-400 uppercase">Nº Série</label>
                          <input
                            type="text"
                            placeholder="Ex: SN987654"
                            className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-700 outline-none focus:border-indigo-300"
                            value={item.serialNumber || ""}
                            onChange={(e) => {
                              const updated = [...(formData.additionalEquipments || [])];
                              updated[index] = { ...updated[index], serialNumber: e.target.value };
                              setFormData({ ...formData, additionalEquipments: updated });
                            }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-400 uppercase">Estado / Avarias</label>
                          <input
                            type="text"
                            placeholder="Ex: Não aquece, botão solto"
                            className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-700 outline-none focus:border-indigo-300"
                            value={item.equipmentCondition || ""}
                            onChange={(e) => {
                              const updated = [...(formData.additionalEquipments || [])];
                              updated[index] = { ...updated[index], equipmentCondition: e.target.value };
                              setFormData({ ...formData, additionalEquipments: updated });
                            }}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-400 uppercase">Acessórios</label>
                          <input
                            type="text"
                            placeholder="Ex: Cabo de luz, prato"
                            className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-700 outline-none focus:border-indigo-300"
                            value={item.accessories || ""}
                            onChange={(e) => {
                              const updated = [...(formData.additionalEquipments || [])];
                              updated[index] = { ...updated[index], accessories: e.target.value };
                              setFormData({ ...formData, additionalEquipments: updated });
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="Senha/PIN"
                placeholder="Ex: 1234, Sem Senha, N/D"
                value={formData.password}
                onChange={(v) => handleFieldChange("password", v)}
              />
              <div className="flex items-center space-x-2 pt-6">
                <input
                  type="checkbox"
                  id="isWarrantyReturn"
                  checked={formData.isWarrantyReturn || false}
                  onChange={(e) =>
                    handleFieldChange("isWarrantyReturn", e.target.checked)
                  }
                  className="rounded border-slate-300 text-brand-accent focus:ring-brand-accent"
                />
                <label
                  htmlFor="isWarrantyReturn"
                  className="text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Retorno de Garantia?
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">
                  Garantia
                </label>
                <select
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  value={formData.warrantyStatus || "out_of_warranty"}
                  onChange={(e) =>
                    handleFieldChange("warrantyStatus", e.target.value)
                  }
                >
                  <option value="out_of_warranty">Sem Garantia</option>
                  <option value="in_warranty">Na Garantia</option>
                  <option value="voided">Garantia Anulada</option>
                </select>
              </div>
              {formData.warrantyStatus === "in_warranty" && (
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Dias de Garantia
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="Ex: 30"
                    className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    value={formData.warrantyDays || ""}
                    onChange={(e) =>
                      handleFieldChange("warrantyDays", Number(e.target.value))
                    }
                  />
                </div>
              )}
            </div>

            <MultiImageUpload
              images={
                formData.photos ||
                (formData.imageUrl ? [formData.imageUrl] : [])
              }
              onChange={(images) => handleFieldChange("photos", images)}
            />

            <div className="pt-2 pb-1 border-b border-slate-50">
              <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                Custos e Valores
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="Custo Estimado (Kz)"
                type="number"
                placeholder="0"
                value={formData.estimatedCost}
                onChange={(v) => handleFieldChange("estimatedCost", parseInputNumber(v))}
              />
              <InputField
                label="Custo Final (Kz)"
                type="number"
                placeholder="0"
                value={formData.finalCost}
                onChange={(v) => {
                  const val = v === "" ? "" : parseInputNumber(v);
                  setFormData({
                    ...formData,
                    finalCost: val,
                    priceCharged: val,
                  });
                }}
              />
            </div>

            <div className="mb-4">
              <InputField
                label="Valor das Peças Aplicadas (Kz)"
                type="number"
                placeholder="0"
                value={formData.partsCost}
                onChange={(v) => handleFieldChange("partsCost", parseInputNumber(v))}
              />
            </div>

            <div className="pt-2 pb-1 border-b border-slate-50">
              <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                Detalhes do Serviço
              </p>
            </div>

            <InputField
              label="Defeito Relatado"
              placeholder="Ex: Não carrega"
              value={formData.reportedDefect}
              error={getFieldError("reportedDefect")}
              onChange={(v) => handleFieldChange("reportedDefect", v)}
              onBlur={() => handleBlur("reportedDefect")}
            />
            <InputField
              label="Diagnóstico Técnico"
              placeholder="Ex: Bateria viciada"
              value={formData.technicalDiagnosis}
              onChange={(v) => handleFieldChange("technicalDiagnosis", v)}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="flex justify-between items-end">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Técnico Principal
                  </label>
                  <button type="button" onClick={() => {
                    const activeTechs = employees?.filter((e) => e.status !== "inactive" && (e.role?.toLowerCase()?.includes("tecnic") || e.role?.toLowerCase()?.includes("técnic")));
                    if (!activeTechs || activeTechs.length === 0) return;
                    
                    const orders = useAppStore.getState().orders || [];
                    const activeOrdersCount = activeTechs.map(t => {
                      const count = orders.filter(o => o.technician === t.name && ['pendente', 'em_orcamento', 'em_reparacao'].includes(o.status)).length;
                      return { name: t.name, count };
                    });
                    activeOrdersCount.sort((a, b) => a.count - b.count);
                    handleFieldChange("technician", activeOrdersCount[0].name);
                  }} className="text-[10px] font-bold text-brand-500 hover:text-brand-600 transition-colors">
                    + Auto-Atribuir (Round-Robin)
                  </button>
                </div>
                <select
                  className={`w-full bg-slate-50 dark:bg-slate-900 border ${getFieldError("technician") ? "border-red-300" : "border-slate-100 dark:border-slate-700"} rounded-xl p-3 text-sm text-slate-700 dark:text-white outline-none focus:border-brand-accent transition-colors`}
                  onChange={(e) =>
                    handleFieldChange("technician", e.target.value)
                  }
                  onBlur={() => handleBlur("technician")}
                  value={formData.technician || ""}
                >
                  <option value="">Selecionar Técnico Principal...</option>
                  {employees
                    ?.filter((e) => e.status !== "inactive")
                    .map((e) => (
                      <option key={e.id} value={e.name}>
                        {e.name} ({e.function || e.role})
                      </option>
                    ))}
                </select>
                {getFieldError("technician") && (
                  <p className="text-[10px] text-red-500 font-bold">
                    {getFieldError("technician")}
                  </p>
                )}
              </div>

              <div className="col-span-full border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-4">
                 <h4 className="text-xs font-bold text-slate-500 uppercase">Equipa Técnica Associada</h4>
                 <div className="space-y-3">
                   {(formData.team || []).map((member: any, index: number) => (
                     <div key={index} className="flex flex-col sm:flex-row gap-3 p-3 bg-slate-50 dark:bg-slate-900 rounded-lg">
                       <div className="flex-1">
                          <label className="text-[10px] font-bold text-slate-400">Técnico</label>
                          <select 
                            value={member.name} 
                            onChange={(e) => {
                               const newTeam = [...(formData.team || [])];
                               const emp = employees?.find(em => em.name === e.target.value);
                               newTeam[index] = { ...newTeam[index], name: e.target.value, id: emp?.id, photoUrl: emp?.photoUrl };
                               handleFieldChange("team", newTeam);
                            }}
                            className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-xs"
                          >
                            <option value="">Selecionar...</option>
                            {employees?.filter(e => e.status !== "inactive").map(e => (
                               <option key={e.id} value={e.name}>{e.name}</option>
                            ))}
                          </select>
                       </div>
                       <div className="flex-1">
                          <label className="text-[10px] font-bold text-slate-400">Função</label>
                          <input 
                            type="text" 
                            value={member.role} 
                            onChange={(e) => {
                               const newTeam = [...(formData.team || [])];
                               newTeam[index].role = e.target.value;
                               handleFieldChange("team", newTeam);
                            }}
                            placeholder="ex: Especialista Eletrónica" 
                            className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-xs"
                          />
                       </div>
                       <div className="w-full sm:w-24">
                          <label className="text-[10px] font-bold text-slate-400">Participação (%)</label>
                          <input 
                            type="number" 
                            value={member.percentage} 
                            onChange={(e) => {
                               const newTeam = [...(formData.team || [])];
                               newTeam[index].percentage = Number(e.target.value);
                               handleFieldChange("team", newTeam);
                            }}
                            className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-xs"
                          />
                       </div>
                       <div className="flex items-end">
                          <button type="button" onClick={() => {
                             const newTeam = formData.team.filter((_: any, i: number) => i !== index);
                             handleFieldChange("team", newTeam);
                          }} className="p-2 text-red-500 hover:bg-red-50 rounded-lg">
                             <Trash2 size={16} />
                          </button>
                       </div>
                     </div>
                   ))}
                   <button type="button" onClick={() => {
                      const newTeam = [...(formData.team || []), { name: '', role: 'Auxiliar Técnico', percentage: 0 }];
                      handleFieldChange("team", newTeam);
                   }} className="text-xs font-bold text-brand-500 hover:text-brand-600">
                      + Adicionar Membro da Equipa
                   </button>
                 </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">
                Estado da OS
              </label>
              <select
                className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors"
                onChange={(e) => handleFieldChange("status", e.target.value)}
                value={formData.status || "entrada"}
              >
                <option value="entrada">Entrada</option>
                <option value="diagnostico">Diagnóstico</option>
                <option value="orcamento">Orçamento</option>
                <option value="aprovacao">Aprovação</option>
                <option value="aguardando_peca">Aguardando Peça</option>
                <option value="reparacao">Reparação</option>
                <option value="teste">Teste de Qualidade</option>
                <option value="irreparavel">Irreparável (Sem Conserto)</option>
                <option value="entrega">Pronto / Entrega</option>
              </select>
            </div>
          </div>
        );
      case "procurement":
        return (
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">
                Fornecedor
              </label>
              <select
                className={`w-full bg-slate-50 border ${getFieldError("supplierId") ? "border-red-500" : "border-slate-100"} rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors`}
                onChange={(e) => {
                  const supplier = suppliers?.find(
                    (s) => s.id === e.target.value,
                  );
                  handleFieldChange("supplierId", e.target.value);
                  if (supplier)
                    handleFieldChange("supplierName", supplier.name);
                }}
                onBlur={() => handleBlur("supplierId")}
                value={formData.supplierId || ""}
              >
                <option value="">Selecionar Fornecedor...</option>
                {suppliers?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {getFieldError("supplierId") && (
                <p className="text-[10px] text-red-500 font-bold">
                  {getFieldError("supplierId")}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">
                Tipo de Compra
              </label>
              <select
                className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors"
                onChange={(e) =>
                  handleFieldChange("marketType", e.target.value)
                }
                value={formData.marketType || "online"}
              >
                <option value="online">Online</option>
                <option value="formal">Mercado Formal</option>
                <option value="informal">Mercado Informal</option>
              </select>
            </div>

            <InputField
              label="Data"
              type="date"
              value={formData.date}
              error={getFieldError("date")}
              onChange={(v) => handleFieldChange("date", v)}
              onBlur={() => handleBlur("date")}
            />

            <div className="pt-2 pb-1 border-b border-slate-50 flex justify-between items-center">
              <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                Itens da Ordem
              </p>
              <button
                type="button"
                onClick={() => {
                  const items = formData.items || [];
                  setFormData({
                    ...formData,
                    items: [
                      ...items,
                      { description: "", quantity: 1, unitPrice: 0, total: 0 },
                    ],
                  });
                }}
                className="text-[10px] font-bold text-indigo-600 flex items-center gap-1"
              >
                <Plus size={12} /> Adicionar Item
              </button>
            </div>

            <div className="space-y-3">
              {(formData.items || []).map((item: any, index: number) => (
                <div
                  key={index}
                  className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-3 relative group"
                >
                  <button
                    type="button"
                    onClick={() => {
                      const newItems = [...formData.items];
                      newItems.splice(index, 1);
                      setFormData({ ...formData, items: newItems });
                    }}
                    className="absolute -top-2 -right-2 w-6 h-6 bg-red-50 text-red-500 rounded-full flex items-center justify-center opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 size={12} />
                  </button>
                  {item.stockItemId && (
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2.5 py-1 rounded-lg w-max mb-2">
                      <Link size={10} />
                      Vinculado ao Stock: {stock?.find((s: any) => s.id === item.stockItemId)?.name || 'Item'}
                    </div>
                  )}
                  <InputField
                    label="Descrição"
                    value={item.description}
                    onChange={(v) => {
                      const newItems = [...formData.items];
                      newItems[index].description = v;
                      handleFieldChange("items", newItems);
                    }}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <InputField
                      label="Qtd"
                      type="text"
                      value={item.quantity}
                      onChange={(v) => {
                        const newItems = [...formData.items];
                        newItems[index].quantity = parseInputNumber(v) || 0;
                        newItems[index].total =
                          newItems[index].quantity * newItems[index].unitPrice;
                        handleFieldChange("items", newItems);
                      }}
                    />
                    <InputField
                      label="Preço Unit."
                      type="text"
                      value={item.unitPrice}
                      onChange={(v) => {
                        const newItems = [...formData.items];
                        newItems[index].unitPrice = parseInputNumber(v) || 0;
                        newItems[index].total =
                          newItems[index].quantity * newItems[index].unitPrice;
                        handleFieldChange("items", newItems);
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      case "suppliers":
        return (
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">
                Tipo de Fornecedor
              </label>
              <select
                className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors"
                onChange={(e) =>
                  handleFieldChange("supplierType", e.target.value)
                }
                value={formData.supplierType || "formal"}
              >
                <option value="formal">Mercado Formal (Empresa)</option>
                <option value="informal">
                  Mercado Informal (Pessoa Física)
                </option>
                <option value="online">Online</option>
              </select>
            </div>
            <InputField
              label="Nome / Empresa"
              value={formData.name}
              error={getFieldError("name")}
              onChange={(v) => handleFieldChange("name", v)}
              onBlur={() => handleBlur("name")}
              required
            />

            {formData.supplierType === "informal" ? (
              <>
                <InputField
                  label="BI (Bilhete de Identidade)"
                  value={formData.bi}
                  onChange={(v) => handleFieldChange("bi", v)}
                />
                <InputField
                  label="Local do Mercado"
                  placeholder="Ex: Mercado do Kikolo"
                  value={formData.marketLocation}
                  onChange={(v) => handleFieldChange("marketLocation", v)}
                />
              </>
            ) : (
              <InputField
                label="NIF"
                value={formData.nif}
                onChange={(v) => handleFieldChange("nif", v)}
              />
            )}

            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="E-mail"
                type="email"
                value={formData.email}
                onChange={(v) => handleFieldChange("email", v)}
              />
              <InputField
                label="Telefone"
                placeholder="Ex: +244 924 509 164 ou 922018397"
                value={formData.phone}
                error={getFieldError("phone")}
                onChange={(v) => handleFieldChange("phone", v)}
                onBlur={() => handleBlur("phone")}
              />
            </div>

            {formData.supplierType !== "informal" && (
              <InputField
                label="Endereço"
                value={formData.address}
                onChange={(v) => handleFieldChange("address", v)}
              />
            )}

            <InputField
              label="Categoria / Produtos"
              placeholder="Ex: Peças, Acessórios"
              value={formData.category}
              onChange={(v) => handleFieldChange("category", v)}
            />
          </div>
        );
      case "online_purchases":
        return (
          <div className="space-y-4">
            <InputField
              label="Nome do Item"
              placeholder="Ex: Ecrã iPhone 13"
              value={formData.description}
              error={getFieldError("description")}
              onChange={(v) => handleFieldChange("description", v)}
              onBlur={() => handleBlur("description")}
            />
            <InputField
              label="Loja / Fornecedor"
              placeholder="Ex: AliExpress"
              value={formData.storeName}
              error={getFieldError("storeName")}
              onChange={(v) => handleFieldChange("storeName", v)}
              onBlur={() => handleBlur("storeName")}
            />
            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="Data do Pedido"
                type="date"
                value={formData.date}
                error={getFieldError("date")}
                onChange={(v) => handleFieldChange("date", v)}
                onBlur={() => handleBlur("date")}
              />
              <InputField
                label="Valor (Kz)"
                type="text"
                value={formData.amount}
                error={getFieldError("amount")}
                onChange={(v) =>
                  handleFieldChange("amount", parseInputNumber(v))
                }
                onBlur={() => handleBlur("amount")}
              />
            </div>
            <InputField
              label="Número de Rastreio"
              placeholder="Ex: LP123456789CN"
              value={formData.trackingNumber}
              onChange={(v) => handleFieldChange("trackingNumber", v)}
            />
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">
                Status do Pedido
              </label>
              <select
                className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors"
                onChange={(e) => handleFieldChange("status", e.target.value)}
                value={formData.status || "pending"}
              >
                <option value="pending">Pendente</option>
                <option value="shipped">Enviado</option>
                <option value="delivered">Entregue</option>
                <option value="cancelled">Cancelado</option>
              </select>
            </div>
            <TextAreaField
              label="Observações"
              placeholder="Ex: Link do produto..."
              value={formData.notes}
              onChange={(v) => handleFieldChange("notes", v)}
            />
          </div>
        );
      case "finance":
        return (
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">
                Tipo
              </label>
              <select
                className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors"
                onChange={(e) => handleFieldChange("type", e.target.value)}
                value={formData.type || "income"}
              >
                <option value="income">Receita (Entrada)</option>
                <option value="expense">Despesa (Saída)</option>
              </select>
            </div>
            <InputField
              label="Descrição"
              placeholder="Ex: Venda de Acessório"
              value={formData.description}
              error={getFieldError("description")}
              onChange={(v) => handleFieldChange("description", v)}
              onBlur={() => handleBlur("description")}
            />
            <InputField
              label="Nº da Factura / Transação (Opcional)"
              placeholder="Ex: FR 001/2026 ou ID da Transferência"
              value={formData.documentNumber || ""}
              onChange={(v) => handleFieldChange("documentNumber", v)}
            />
            <InputField
              label="Valor"
              type="text"
              value={formData.amount}
              error={getFieldError("amount")}
              onChange={(v) => handleFieldChange("amount", parseInputNumber(v))}
              onBlur={() => handleBlur("amount")}
            />

            {formData.type === "income" ? (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                      Cliente (Opcional)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !showFinanceClientSearch;
                        setShowFinanceClientSearch(next);
                        if (next) {
                          setTimeout(() => {
                            financeClientSearchInputRef.current?.scrollIntoView({
                              block: "nearest",
                              behavior: "smooth",
                            });
                            financeClientSearchInputRef.current?.focus();
                          }, 20);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        showFinanceClientSearch
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/50"
                      }`}
                    >
                      <Search size={13} />
                      {showFinanceClientSearch ? "Fechar Pesquisa" : "Pesquisar"}
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-expanded={showFinanceClientSearch}
                    aria-haspopup="listbox"
                    onClick={() => {
                      const next = !showFinanceClientSearch;
                      setShowFinanceClientSearch(next);
                      if (next) {
                        setTimeout(() => {
                          financeClientSearchInputRef.current?.scrollIntoView({
                            block: "nearest",
                            behavior: "smooth",
                          });
                        }, 20);
                      }
                    }}
                    className={`w-full bg-slate-50 dark:bg-slate-900/50 border ${
                      showFinanceClientSearch
                        ? "border-indigo-400 dark:border-indigo-500"
                        : "border-slate-100 dark:border-slate-700"
                    } rounded-xl p-3 text-sm text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer`}
                  >
                    <span className="truncate">
                      {formData.clientId
                        ? clients.find((c) => c.id === formData.clientId)?.name ||
                          formData.clientName ||
                          "Cliente selecionado"
                        : "Nenhum / Geral"}
                    </span>
                    <ChevronDown
                      size={16}
                      className={`text-slate-400 shrink-0 transition-transform ${
                        showFinanceClientSearch ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {showFinanceClientSearch && (
                    <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-indigo-200 dark:border-indigo-800/60 shadow-lg space-y-2.5">
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1 min-w-0">
                          <Search
                            size={14}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                          />
                          <input
                            ref={financeClientSearchInputRef}
                            type="text"
                            value={financeClientSearchQuery}
                            onChange={(e) => setFinanceClientSearchQuery(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Escape") {
                                setShowFinanceClientSearch(false);
                              } else if (e.key === "Enter") {
                                e.preventDefault();
                              }
                            }}
                            placeholder={`Pesquisar por nome, NIF ou telefone (${clients.length})...`}
                            className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-400"
                          />
                          {financeClientSearchQuery && (
                            <button
                              type="button"
                              onClick={() => {
                                setFinanceClientSearchQuery("");
                                financeClientSearchInputRef.current?.focus();
                              }}
                              aria-label="Limpar pesquisa"
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                            >
                              <X size={13} />
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => financeClientSearchInputRef.current?.focus()}
                          className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Search size={13} />
                          Pesquisar
                        </button>
                      </div>

                      <div
                        role="listbox"
                        className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700/60 rounded-lg border border-slate-100 dark:border-slate-700/60"
                      >
                        <button
                          type="button"
                          role="option"
                          aria-selected={!formData.clientId}
                          onClick={() => {
                            setFormData({
                              ...formData,
                              clientId: "",
                              clientName: "",
                            });
                            setShowFinanceClientSearch(false);
                            setFinanceClientSearchQuery("");
                          }}
                          className="w-full px-3 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center justify-between transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Users size={13} className="text-slate-400 shrink-0" />
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                              Nenhum / Geral
                            </span>
                          </div>
                          {!formData.clientId && (
                            <Check size={14} className="text-indigo-500 shrink-0 ml-2" />
                          )}
                        </button>

                        {filteredFinanceClients.length === 0 ? (
                          <div className="p-3 text-center text-xs text-slate-400">
                            Nenhum cliente encontrado com "{financeClientSearchQuery}".
                          </div>
                        ) : (
                          filteredFinanceClients.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              role="option"
                              aria-selected={formData.clientId === c.id}
                              onClick={() => {
                                setFormData({
                                  ...formData,
                                  clientId: c.id,
                                  clientName: c.name,
                                });
                                setShowFinanceClientSearch(false);
                                setFinanceClientSearchQuery("");
                              }}
                              className="w-full px-3 py-2.5 text-left hover:bg-indigo-50/50 dark:hover:bg-slate-700/50 flex items-center justify-between transition-colors cursor-pointer"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                  {c.name}
                                </p>
                                {(c.responsibleName || c.nif || c.phone) && (
                                  <p className="text-[10px] text-slate-400 truncate">
                                    {c.responsibleName ? `Resp.: ${c.responsibleName}` : ""}
                                    {c.responsibleName && (c.nif || c.phone) ? " · " : ""}
                                    {c.nif ? `NIF: ${c.nif}` : ""}
                                    {c.nif && c.phone ? " · " : ""}
                                    {c.phone ? `Tel: ${c.phone}` : ""}
                                  </p>
                                )}
                              </div>
                              {formData.clientId === c.id && (
                                <Check size={14} className="text-emerald-500 shrink-0 ml-2" />
                              )}
                            </button>
                          ))
                        )}
                      </div>

                      {!financeClientSearchQuery.trim() &&
                        clients.length > filteredFinanceClients.length && (
                          <p className="text-[10px] text-slate-400 text-center">
                            A mostrar {filteredFinanceClients.length} de {clients.length} clientes. Pesquise para encontrar outros.
                          </p>
                        )}
                    </div>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Fonte de Receita
                  </label>
                  <select
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors"
                    onChange={(e) =>
                      handleFieldChange("source", e.target.value)
                    }
                    value={formData.source || "venda"}
                  >
                    <option value="servico">Prestação de Serviços</option>
                    <option value="venda">Venda de Bens/Equipamentos</option>
                    <option value="outros">Outros</option>
                  </select>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">
                      Retenção na Fonte Aplicada?
                    </label>
                    <select
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors"
                      onChange={(e) => {
                        const hasRetention = e.target.value === "true";
                        handleFieldChange("isRetentionApplied", hasRetention);
                      }}
                      value={formData.isRetentionApplied ? "true" : "false"}
                    >
                      <option value="false">Não</option>
                      <option value="true">Sim</option>
                    </select>
                  </div>
                  
                  {formData.isRetentionApplied && (
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase flex justify-between">
                        <span>Valor Retido (Kz)</span>
                        <span className="text-[9px] text-indigo-500 lowercase font-normal">(6.5% automático)</span>
                      </label>
                      <input
                        type="text"
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors"
                        value={formData.retentionAmount !== undefined ? formData.retentionAmount : ""}
                        onChange={(e) => handleFieldChange("retentionAmount", parseInputNumber(e.target.value))}
                      />
                    </div>
                  )}
                </div>

                {formData.isRetentionApplied && (
                  <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">
                    Valor Líquido (a registar na conta 43-Depósitos em Bancos):{" "}
                    <span className="font-bold">
                      {(Math.max(0, (Number(formData.amount) || 0) - (Number(formData.retentionAmount) || 0))).toLocaleString()} Kz
                    </span>
                  </p>
                )}

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Anexar Comprovativo (Foto ou PDF)
                  </label>
                  {formData.attachment ? (
                    <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl">
                      <div className="flex items-center gap-2 overflow-hidden">
                        <Paperclip size={16} className="text-indigo-500 shrink-0" />
                        <span className="text-xs text-slate-600 dark:text-slate-300 font-medium truncate">
                          {formData.attachmentName || "Comprovativo anexado"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          handleFieldChange("attachment", "");
                          handleFieldChange("attachmentName", "");
                        }}
                        className="text-red-500 hover:text-red-600 p-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors"
                        title="Remover anexo"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ) : (
                    <label className="flex items-center justify-center gap-2 p-3 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-dashed border-slate-200 dark:border-slate-600 rounded-xl cursor-pointer transition-colors text-slate-500 hover:text-slate-600">
                      <Plus size={16} />
                      <span className="text-xs font-bold">Escolher foto ou PDF</span>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = (event) => {
                            const base64 = event.target?.result as string;
                            handleFieldChange("attachment", base64);
                            handleFieldChange("attachmentName", file.name);
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Categoria
                  </label>
                  <input
                    type="text"
                    placeholder="Categoria..."
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors"
                    value={formData.category || ""}
                    onChange={(e) => handleFieldChange("category", e.target.value)}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Categoria de Despesa
                  </label>
                  <select
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors"
                    onChange={(e) => handleCategoryDropdownChange(e.target.value)}
                    value={getSelectedCategoryOptionId()}
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Dedutível para efeitos de IVA?
                  </label>
                  <select
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors"
                    onChange={(e) => handleFieldChange("isIvaDeductible", e.target.value === "true")}
                    value={formData.isIvaDeductible !== false ? "true" : "false"}
                  >
                    <option value="true">Sim</option>
                    <option value="false">Não</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Anexar Comprovativo (Foto ou PDF)
                  </label>
                  {formData.attachment ? (
                    <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl">
                      <div className="flex items-center gap-2 overflow-hidden">
                        <Paperclip size={16} className="text-indigo-500 shrink-0" />
                        <span className="text-xs text-slate-600 dark:text-slate-300 font-medium truncate">
                          {formData.attachmentName || "Comprovativo anexado"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          handleFieldChange("attachment", "");
                          handleFieldChange("attachmentName", "");
                        }}
                        className="text-red-500 hover:text-red-600 p-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors"
                        title="Remover anexo"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ) : (
                    <label className="flex items-center justify-center gap-2 p-3 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-dashed border-slate-200 dark:border-slate-600 rounded-xl cursor-pointer transition-colors text-slate-500 hover:text-slate-600">
                      <Plus size={16} />
                      <span className="text-xs font-bold">Escolher foto ou PDF</span>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = (event) => {
                            const base64 = event.target?.result as string;
                            handleFieldChange("attachment", base64);
                            handleFieldChange("attachmentName", file.name);
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                  )}
                </div>
              </>
            )}

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">
                Método de Pagamento
              </label>
              <select
                className={`w-full bg-slate-50 border ${getFieldError("paymentMethod") ? "border-red-500" : "border-slate-100"} rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors`}
                onChange={(e) =>
                  handleFieldChange("paymentMethod", e.target.value)
                }
                onBlur={() => handleBlur("paymentMethod")}
                value={formData.paymentMethod || "Dinheiro em espécie"}
              >
                <option value="Dinheiro em espécie">
                  Dinheiro em espécie
                </option>
                <option value="Transferência bancária">
                  Transferência bancária
                </option>
                <option value="Pagamento por multicaixa Express">
                  Pagamento por multicaixa Express
                </option>
              </select>
              {getFieldError("paymentMethod") && (
                <p className="text-[10px] text-red-500 font-bold">
                  {getFieldError("paymentMethod")}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">
                Conta de Movimentação *
              </label>
              <select
                className={`w-full bg-slate-50 border ${getFieldError("accountId") ? "border-red-500" : "border-slate-100"} rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors`}
                onChange={(e) => handleFieldChange("accountId", e.target.value)}
                onBlur={() => handleBlur("accountId")}
                value={formData.accountId || "conta_gestao_operacional"}
              >
                <option value="conta_gestao_operacional">Conta Gestão Operacional (Caixa)</option>
                <option value="conta_empresarial">Conta Bancária (BAI)</option>
              </select>
              {getFieldError("accountId") && (
                <p className="text-[10px] text-red-500 font-bold">
                  {getFieldError("accountId")}
                </p>
              )}
            </div>

            <InputField
              label="Data"
              type="date"
              value={formData.date}
              error={getFieldError("date")}
              onChange={(v) => handleFieldChange("date", v)}
              onBlur={() => handleBlur("date")}
            />
          </div>
        );
      case "invoices":
        return (
          <div className="space-y-6">
            {isEdit && (
              <div className="p-3 bg-amber-50/80 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 rounded-xl flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-300">
                <span className="font-bold shrink-0">Documento Emitido:</span>
                <span>
                  Conforme o regime fiscal angolano (Decreto 312/18), os itens e dados fiscais de faturas emitidas são imutáveis. Apenas o estado de liquidação/pagamento pode ser atualizado.
                </span>
              </div>
            )}
            <div className="space-y-4">
              <div className="pt-2 pb-1 border-b border-slate-50">
                <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                  Dados da Fatura
                </p>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">
                  Tipo de Documento
                </label>
                <select
                  disabled={isEdit}
                  className={`w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors ${isEdit ? "opacity-60 cursor-not-allowed bg-slate-100 dark:bg-slate-800/60" : ""}`}
                  onChange={(e) =>
                    handleFieldChange("invoiceType", e.target.value)
                  }
                  value={formData.invoiceType || "Fatura final"}
                >
                  <option value="Fatura final">Fatura final</option>
                  <option value="Fatura Recibo">Fatura Recibo</option>
                  <option value="Pro forma">Pro forma</option>
                  <option value="Recibo">Recibo</option>
                </select>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Cliente
                  </label>
                  {!isEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = !showInvoiceClientSearch;
                        setShowInvoiceClientSearch(next);
                        if (next) {
                          setTimeout(() => invoiceClientSearchInputRef.current?.focus(), 20);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        showInvoiceClientSearch
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/50"
                      }`}
                    >
                      <Search size={13} />
                      {showInvoiceClientSearch ? "Fechar Pesquisa" : "Pesquisar Cliente"}
                    </button>
                  )}
                </div>

                {showInvoiceClientSearch && !isEdit && (
                  <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-indigo-200 dark:border-indigo-800/60 shadow-lg space-y-2.5">
                    <div className="relative">
                      <Search
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        ref={invoiceClientSearchInputRef}
                        type="text"
                        value={invoiceClientSearchQuery}
                        onChange={(e) => setInvoiceClientSearchQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setShowInvoiceClientSearch(false);
                        }}
                        placeholder={`Pesquisar por nome, NIF ou telefone (${clients.length} clientes)...`}
                        className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-400"
                      />
                      {invoiceClientSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setInvoiceClientSearchQuery("")}
                          aria-label="Limpar pesquisa"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>

                    <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700/60 rounded-lg border border-slate-100 dark:border-slate-700/60">
                      <button
                        type="button"
                        onClick={() => {
                          setFormData({
                            ...formData,
                            clientId: "DIRECT_SALE",
                            clientName: "Consumidor Final",
                            clientNif: "999999999",
                            clientAddress: "",
                          });
                          setShowInvoiceClientSearch(false);
                          setInvoiceClientSearchQuery("");
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <Users size={13} className="text-indigo-500 shrink-0" />
                          <div>
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                              Venda Direta (Consumidor Final)
                            </p>
                            <p className="text-[10px] text-slate-400">
                              NIF: 999999999
                            </p>
                          </div>
                        </div>
                        {formData.clientId === "DIRECT_SALE" && (
                          <Check size={14} className="text-emerald-500 shrink-0" />
                        )}
                      </button>

                      {filteredInvoiceClients.length === 0 ? (
                        <div className="p-3 text-center text-xs text-slate-400">
                          Nenhum cliente encontrado com "{invoiceClientSearchQuery}".
                        </div>
                      ) : (
                        filteredInvoiceClients.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setFormData({
                                ...formData,
                                clientId: c.id,
                                clientName: c.name,
                                clientNif: c.nif,
                                clientAddress: c.address,
                              });
                              setShowInvoiceClientSearch(false);
                              setInvoiceClientSearchQuery("");
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-indigo-50/50 dark:hover:bg-slate-700/50 flex items-center justify-between transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                {c.name}
                              </p>
                              <p className="text-[10px] text-slate-400 truncate">
                                NIF: {c.nif || "Sem NIF"}
                                {c.phone ? ` · Tel: ${c.phone}` : ""}
                                {c.email ? ` · ${c.email}` : ""}
                              </p>
                            </div>
                            {formData.clientId === c.id && (
                              <Check size={14} className="text-emerald-500 shrink-0 ml-2" />
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}

                <select
                  disabled={isEdit}
                  className={`w-full bg-slate-50 border ${getFieldError("clientId") ? "border-red-500" : "border-slate-100"} rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors ${isEdit ? "opacity-60 cursor-not-allowed bg-slate-100 dark:bg-slate-800/60" : ""}`}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "DIRECT_SALE") {
                      setFormData({
                        ...formData,
                        clientId: val,
                        clientName: "Consumidor Final",
                        clientNif: "999999999",
                        clientAddress: "",
                      });
                    } else {
                      const client = clients.find((c) => c.id === val);
                      setFormData({
                        ...formData,
                        clientId: val,
                        clientName: client?.name,
                        clientNif: client?.nif,
                        clientAddress: client?.address,
                      });
                    }
                  }}
                  onBlur={() => handleBlur("clientId")}
                  value={formData.clientId || ""}
                >
                  <option value="">Selecionar Cliente...</option>
                  <option value="DIRECT_SALE">
                    Venda Direta (Consumidor Final)
                  </option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {getFieldError("clientId") && (
                  <p className="text-[10px] text-red-500 font-bold">
                    {getFieldError("clientId")}
                  </p>
                )}
              </div>

              {formData.clientId === "DIRECT_SALE" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <InputField
                    label="Nome do Cliente"
                    type="text"
                    disabled={isEdit}
                    value={formData.clientName}
                    onChange={(v) => handleFieldChange("clientName", v)}
                  />
                  <InputField
                    label="NIF"
                    type="text"
                    disabled={isEdit}
                    value={formData.clientNif}
                    onChange={(v) => handleFieldChange("clientNif", v)}
                  />
                  <div className="md:col-span-2">
                    <InputField
                      label="Endereço"
                      type="text"
                      disabled={isEdit}
                      value={formData.clientAddress}
                      onChange={(v) => handleFieldChange("clientAddress", v)}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Data"
                  type="date"
                  disabled={isEdit}
                  value={formData.date}
                  error={getFieldError("date")}
                  onChange={(v) => handleFieldChange("date", v)}
                  onBlur={() => handleBlur("date")}
                />
                <InputField
                  label="Vencimento"
                  type="date"
                  disabled={isEdit}
                  value={formData.dueDate}
                  error={getFieldError("dueDate")}
                  onChange={(v) => handleFieldChange("dueDate", v)}
                  onBlur={() => handleBlur("dueDate")}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="IVA (%)"
                  type="text"
                  disabled={isEdit}
                  value={formData.taxRate !== undefined ? formData.taxRate : defaultTaxRate}
                  onChange={(v) =>
                    handleFieldChange("taxRate", parseInputNumber(v))
                  }
                />
                <InputField
                  label="Desconto (%)"
                  type="text"
                  disabled={isEdit}
                  value={
                    formData.discount !== undefined ? formData.discount : 0
                  }
                  onChange={(v) =>
                    handleFieldChange("discount", parseInputNumber(v))
                  }
                />
              </div>

              {formData.taxRate === 0 && (
                <div className="space-y-3 p-4 bg-amber-50 rounded-xl border border-amber-100">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">
                      Código de Isenção (AGT)
                    </label>
                    <select
                      disabled={isEdit}
                      className={`w-full bg-white border border-slate-200 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors ${isEdit ? "opacity-60 cursor-not-allowed bg-slate-100 dark:bg-slate-800/60" : ""}`}
                      onChange={(e) =>
                        handleFieldChange("exemptionCode", e.target.value)
                      }
                      value={formData.exemptionCode || defaultExemption.code}
                    >
                      <option value="M10">
                        M10 - Isenção Artigo 12.º n.º 1 alínea a) do CIVA
                      </option>
                      <option value="M15">
                        M15 - Isenção Artigo 12.º n.º 1 alínea b) do CIVA
                      </option>
                      <option value="M00">
                        M00 - Isento nos termos do artigo 9.º do CIVA
                      </option>
                      <option value="M02">
                        M02 - Transmissão de bens e serviços não sujeita a IVA
                      </option>
                      <option value="M04">
                        M04 - IVA - Regime de Exclusão
                      </option>
                    </select>
                  </div>
                  <InputField
                    label="Motivo de Isenção (Texto Livre)"
                    disabled={isEdit}
                    value={formData.exemptionReason ?? defaultExemption.reason}
                    onChange={(v) => handleFieldChange("exemptionReason", v)}
                    error={getFieldError("exemptionReason")}
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Estado
                  </label>
                  <select
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors"
                    onChange={(e) =>
                      handleFieldChange("status", e.target.value)
                    }
                    value={formData.status || "pendente"}
                  >
                    <option value="pendente">Pendente</option>
                    <option value="pago">Pago</option>
                    <option value="cancelado">Cancelado</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Retenção na Fonte
                  </label>
                  <select
                    disabled={isEdit}
                    className={`w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors ${isEdit ? "opacity-60 cursor-not-allowed bg-slate-100 dark:bg-slate-800/60" : ""}`}
                    onChange={(e) =>
                      handleFieldChange(
                        "hasRetention",
                        e.target.value === "true",
                      )
                    }
                    value={formData.hasRetention ? "true" : "false"}
                  >
                    <option value="false">Sem Retenção (0%)</option>
                    <option value="true">Retenção (6.5%)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="pt-2 pb-1 border-b border-slate-50 flex justify-between items-center">
              <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                Itens da Fatura
              </p>
              {!isEdit && (
                <button
                  type="button"
                  onClick={() => {
                    const items = formData.items || [];
                    setFormData({
                      ...formData,
                      items: [
                        ...items,
                        { description: "", quantity: 1, unitPrice: 0, total: 0 },
                      ],
                    });
                  }}
                  className="text-[10px] font-bold text-indigo-600 flex items-center gap-1"
                >
                  <Plus size={12} /> Adicionar Item
                </button>
              )}
            </div>

            <div className="space-y-3">
              {(formData.items || []).map((item: any, index: number) => (
                <div
                  key={index}
                  className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-3 relative group"
                >
                  {!isEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        const newItems = [...formData.items];
                        newItems.splice(index, 1);
                        setFormData({ ...formData, items: newItems });
                      }}
                      className="absolute -top-2 -right-2 w-6 h-6 bg-red-50 text-red-500 rounded-full flex items-center justify-center opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                  <InputField
                    label="Descrição"
                    disabled={isEdit}
                    value={item.description}
                    onChange={(v) => {
                      const newItems = [...formData.items];
                      newItems[index].description = v;
                      handleFieldChange("items", newItems);
                    }}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <InputField
                      label="Qtd"
                      type="text"
                      disabled={isEdit}
                      value={item.quantity}
                      onChange={(v) => {
                        const newItems = [...formData.items];
                        newItems[index].quantity = parseInputNumber(v) || 0;
                        newItems[index].total =
                          newItems[index].quantity * newItems[index].unitPrice;
                        handleFieldChange("items", newItems);
                      }}
                    />
                    <InputField
                      label="Preço Unit."
                      type="text"
                      disabled={isEdit}
                      value={item.unitPrice}
                      onChange={(v) => {
                        const newItems = [...formData.items];
                        newItems[index].unitPrice = parseInputNumber(v) || 0;
                        newItems[index].total =
                          newItems[index].quantity * newItems[index].unitPrice;
                        handleFieldChange("items", newItems);
                      }}
                    />
                  </div>
                </div>
              ))}
              {errors.items && (
                <p className="text-[10px] text-red-500 font-bold">
                  {errors.items}
                </p>
              )}
            </div>
          </div>
        );
      case "technicalReports":
        return (
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">
                Cliente
              </label>
              <select
                className={`w-full bg-slate-50 border ${getFieldError("clientId") ? "border-red-500" : "border-slate-100"} rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors`}
                onChange={(e) => {
                  const client = clients.find((c) => c.id === e.target.value);
                  handleFieldChange("clientId", e.target.value);
                  if (client) handleFieldChange("clientName", client.name);
                }}
                onBlur={() => handleBlur("clientId")}
                value={formData.clientId || ""}
              >
                <option value="">Selecionar Cliente...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {getFieldError("clientId") && (
                <p className="text-[10px] text-red-500 font-bold">
                  {getFieldError("clientId")}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="Data"
                type="date"
                value={formData.date}
                error={getFieldError("date")}
                onChange={(v) => handleFieldChange("date", v)}
                onBlur={() => handleBlur("date")}
              />
              <div className="space-y-1">
                <div className="flex justify-between items-end">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Técnico
                  </label>
                  <button type="button" onClick={() => {
                    const activeTechs = employees?.filter((e) => e.status !== "inactive" && (e.role?.toLowerCase()?.includes("tecnic") || e.role?.toLowerCase()?.includes("técnic")));
                    if (!activeTechs || activeTechs.length === 0) return;
                    
                    const orders = useAppStore.getState().orders || [];
                    const activeOrdersCount = activeTechs.map(t => {
                      const count = orders.filter(o => o.technician === t.name && ['pendente', 'em_orcamento', 'em_reparacao'].includes(o.status)).length;
                      return { name: t.name, count };
                    });
                    activeOrdersCount.sort((a, b) => a.count - b.count);
                    handleFieldChange("technician", activeOrdersCount[0].name);
                  }} className="text-[10px] font-bold text-brand-500 hover:text-brand-600 transition-colors">
                    + Auto-Atribuir (Round-Robin)
                  </button>
                </div>
                <select
                  className={`w-full bg-slate-50 dark:bg-slate-900 border ${getFieldError("technician") ? "border-red-300" : "border-slate-100 dark:border-slate-700"} rounded-xl p-3 text-sm text-slate-700 dark:text-white outline-none focus:border-brand-accent transition-colors`}
                  onChange={(e) =>
                    handleFieldChange("technician", e.target.value)
                  }
                  onBlur={() => handleBlur("technician")}
                  value={formData.technician || ""}
                >
                  <option value="">Selecionar Técnico...</option>
                  {employees
                    ?.filter((e) => e.status !== "inactive")
                    .map((e) => (
                      <option key={e.id} value={e.name}>
                        {e.name} ({e.function || e.role})
                      </option>
                    ))}
                </select>
                {getFieldError("technician") && (
                  <p className="text-[10px] text-red-500 font-bold">
                    {getFieldError("technician")}
                  </p>
                )}
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">
                Tipo de Equipamento
              </label>
              <input
                type="text"
                list="dynamicEquipmentTypes"
                placeholder="Ex: Televisor, Micro-ondas, Smartphone"
                className={`w-full bg-slate-50 border ${getFieldError("equipmentType") ? "border-red-500" : "border-slate-100"} rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors`}
                value={formData.equipmentType || ""}
                onChange={(e) =>
                  handleFieldChange("equipmentType", e.target.value)
                }
              />
              {getFieldError("equipmentType") && (
                <p className="text-[10px] text-red-500 font-bold">
                  {getFieldError("equipmentType")}
                </p>
              )}
            </div>
            <InputField
              label="Defeito Apresentado"
              placeholder="Ex: Não liga, Ecrã partido"
              value={formData.reportedDefect}
              error={getFieldError("reportedDefect")}
              onChange={(v) => handleFieldChange("reportedDefect", v)}
            />
            <InputField
              label="Diagnóstico Técnico"
              placeholder="Ex: Placa de alimentação queimada"
              value={formData.technicalDiagnosis}
              error={getFieldError("technicalDiagnosis")}
              onChange={(v) => handleFieldChange("technicalDiagnosis", v)}
            />
            <InputField
              label="Causa"
              placeholder="Ex: Pico de tensão na rede"
              value={formData.cause}
              error={getFieldError("cause")}
              onChange={(v) => handleFieldChange("cause", v)}
            />
            <InputField
              label="Solução"
              placeholder="Ex: Substituição da placa e condensadores"
              value={formData.solution}
              error={getFieldError("solution")}
              onChange={(v) => handleFieldChange("solution", v)}
            />
          </div>
        );
      case "users":
        return (
          <div className="space-y-6">
            <div className="space-y-4">
              <div className="pt-2 pb-1 border-b border-slate-50 dark:border-slate-700">
                <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                  Dados do Utilizador
                </p>
              </div>
              <InputField
                label="Nome"
                value={formData.name}
                error={getFieldError("name")}
                onChange={(v) => handleFieldChange("name", v)}
                required
              />
              <InputField
                label="E-mail"
                type="email"
                value={formData.email}
                error={getFieldError("email")}
                onChange={(v) => handleFieldChange("email", v)}
                required
              />

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                    Nível de Acesso (Cargo)
                  </label>
                  <select
                    className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-indigo-600 transition-all"
                    onChange={(e) => handleFieldChange("role", e.target.value)}
                    value={formData.role || "tecnico"}
                  >
                    <option value="admin">Administrador</option>
                    <option value="gerente">Gerente</option>
                    <option value="gestor">Gestor</option>
                    <option value="tecnico">Técnico</option>
                    <option value="vendedor">Vendedor</option>
                    <option value="caixa">Caixa</option>
                    <option value="atendente">Atendente</option>
                    <option value="financeiro">Financeiro</option>
                    <option value="rh">Recursos Humanos</option>
                    <option value="pending">Pendente (Sem Acesso)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                    Estado
                  </label>
                  <select
                    className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-indigo-600 transition-all"
                    onChange={(e) =>
                      handleFieldChange("status", e.target.value)
                    }
                    value={formData.status || "active"}
                  >
                    <option value="active">Activo</option>
                    <option value="pending">Pendente de Aprovação</option>
                    <option value="inactive">Inativo</option>
                  </select>
                </div>
              </div>

              <InputField
                label="Palavra-passe Inicial (Acesso ao Sistema)"
                type="text"
                placeholder="Exemplo: senha123 (Se preenchido, será criado login para o utilizador)"
                value={formData.password}
                onChange={(v) => handleFieldChange("password", v)}
              />
            </div>
          </div>
        );
      case "employees":
        return (
          <div className="space-y-6">
            <div className="space-y-4">
              <div className="pt-2 pb-1 border-b border-slate-50 dark:border-slate-700">
                <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                  Informações Pessoais
                </p>
              </div>
              <InputField
                label="Nome Completo"
                value={formData.name}
                error={getFieldError("name")}
                onChange={(v) => handleFieldChange("name", v)}
                onBlur={() => handleBlur("name")}
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="BI / Identificação"
                  value={formData.biNumber}
                  onChange={(v) => handleFieldChange("biNumber", v)}
                />
                <InputField
                  label="Nº INSS"
                  value={formData.inssNumber}
                  onChange={(v) => handleFieldChange("inssNumber", v)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                  Estado Civil
                </label>
                <select
                  className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-indigo-600 transition-all"
                  onChange={(e) =>
                    handleFieldChange("maritalStatus", e.target.value)
                  }
                  value={formData.maritalStatus || ""}
                >
                  <option value="">Selecionar...</option>
                  <option value="Solteiro(a)">Solteiro(a)</option>
                  <option value="Casado(a)">Casado(a)</option>
                  <option value="Divorciado(a)">Divorciado(a)</option>
                  <option value="Viúvo(a)">Viúvo(a)</option>
                </select>
              </div>
              <InputField
                label="Endereço"
                value={formData.address}
                onChange={(v) => handleFieldChange("address", v)}
              />
            </div>

            <div className="space-y-4">
              <div className="pt-2 pb-1 border-b border-slate-50 dark:border-slate-700">
                <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                  Contacto
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Telefone"
                  placeholder="Ex: +244 924 509 164 ou 922018397"
                  value={formData.phone}
                  error={getFieldError("phone")}
                  onChange={(v) => handleFieldChange("phone", v)}
                  onBlur={() => handleBlur("phone")}
                />
                <InputField
                  label="E-mail"
                  type="email"
                  value={formData.email}
                  onChange={(v) => handleFieldChange("email", v)}
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="pt-2 pb-1 border-b border-slate-50 dark:border-slate-700">
                <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                  Dados Profissionais
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Cargo"
                  value={formData.role}
                  error={getFieldError("role")}
                  onChange={(v) => handleFieldChange("role", v)}
                  onBlur={() => handleBlur("role")}
                  required
                />
                <InputField
                  label="Função"
                  value={formData.function}
                  error={getFieldError("function")}
                  onChange={(v) => handleFieldChange("function", v)}
                  onBlur={() => handleBlur("function")}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Data de Admissão"
                  type="date"
                  value={formData.admissionDate}
                  onChange={(v) => handleFieldChange("admissionDate", v)}
                />
                <InputField
                  label="Expiração de Contrato"
                  type="date"
                  value={formData.contractExpirationDate}
                  onChange={(v) =>
                    handleFieldChange("contractExpirationDate", v)
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                    Status
                  </label>
                  <select
                    className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-indigo-600 transition-all"
                    onChange={(e) =>
                      handleFieldChange("status", e.target.value)
                    }
                    value={formData.status || "active"}
                  >
                    <option value="active">Ativo</option>
                    <option value="inactive">Inativo</option>
                    <option value="on_leave">Licença</option>
                  </select>
                </div>
                <InputField
                  label="URL do Contrato (Digitalizado)"
                  value={formData.contractUrl}
                  onChange={(v) => handleFieldChange("contractUrl", v)}
                />
              </div>
              <InputField
                label="Conta Bancária / IBAN"
                value={formData.bankAccount}
                onChange={(v) => handleFieldChange("bankAccount", v)}
              />
            </div>

            <div className="space-y-4">
              <div className="pt-2 pb-1 border-b border-slate-50 dark:border-slate-700">
                <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                  Salário e Subsídios (Kz)
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Salário Base"
                  type="number"
                  value={formData.baseSalary}
                  onChange={(v) =>
                    handleFieldChange("baseSalary", v === "" ? "" : parseInputNumber(v))
                  }
                />
                <InputField
                  label="Taxa de Comissão (%)"
                  type="number"
                  value={formData.commissionRate}
                  onChange={(v) =>
                    handleFieldChange(
                      "commissionRate",
                      v === "" ? "" : parseInputNumber(v),
                    )
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Subsídio de Alimentação"
                  type="number"
                  value={formData.foodSubsidy}
                  onChange={(v) =>
                    handleFieldChange("foodSubsidy", v === "" ? "" : parseInputNumber(v))
                  }
                />
                <InputField
                  label="Subsídio de Transporte"
                  type="number"
                  value={formData.transportSubsidy}
                  onChange={(v) =>
                    handleFieldChange(
                      "transportSubsidy",
                      v === "" ? "" : parseInputNumber(v),
                    )
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Outros Subsídios"
                  type="number"
                  value={formData.otherSubsidies}
                  onChange={(v) =>
                    handleFieldChange(
                      "otherSubsidies",
                      v === "" ? "" : parseInputNumber(v),
                    )
                  }
                />
              </div>
            </div>
          </div>
        );
      case "payroll":
        return (
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">
                Funcionário
              </label>
              <select
                className={`w-full bg-slate-50 border ${getFieldError("employeeId") ? "border-red-500" : "border-slate-100"} rounded-xl p-3 text-sm text-slate-700 outline-none focus:border-indigo-300 transition-colors`}
                onChange={(e) =>
                  handleFieldChange("employeeId", e.target.value)
                }
                onBlur={() => handleBlur("employeeId")}
                value={formData.employeeId || ""}
              >
                <option value="">Selecionar Funcionário...</option>
                {employees?.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </div>
            <InputField
              label="Mês"
              type="month"
              value={formData.month}
              error={getFieldError("month")}
              onChange={(v) => handleFieldChange("month", v)}
              onBlur={() => handleBlur("month")}
            />
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <InputField
                label="Mão de Obra Faturada"
                type="number"
                value={formData.revenueGenerated}
                error={getFieldError("revenueGenerated")}
                onChange={(v) =>
                  handleFieldChange(
                    "revenueGenerated",
                    v === "" ? "" : parseInputNumber(v),
                  )
                }
              />
              <InputField
                label="Taxa de Comissão (%)"
                type="number"
                value={formData.commissionRate}
                onChange={(v) =>
                  handleFieldChange(
                    "commissionRate",
                    v === "" ? "" : parseInputNumber(v),
                  )
                }
              />
              <InputField
                label="Comissão a Receber"
                type="number"
                value={formData.commissionAmount}
                onChange={(v) =>
                  handleFieldChange(
                    "commissionAmount",
                    v === "" ? "" : parseInputNumber(v),
                  )
                }
              />
            </div>
            <InputField
              label="Faltas"
              type="number"
              value={formData.absences}
              error={getFieldError("absences")}
              onChange={(v) =>
                handleFieldChange("absences", v === "" ? "" : parseInputNumber(v))
              }
            />
            <InputField
              label="Outros Descontos"
              type="number"
              value={formData.otherDiscounts}
              onChange={(v) =>
                handleFieldChange("otherDiscounts", v === "" ? "" : parseInputNumber(v))
              }
            />
            <InputField
              label="Qualidade do Relatório (0 a 5)"
              type="number"
              min="0"
              max="5"
              value={
                formData.reportQuality !== undefined
                  ? formData.reportQuality
                  : 0
              }
              error={getFieldError("reportQuality")}
              onChange={(v) =>
                handleFieldChange("reportQuality", v === "" ? "" : parseInputNumber(v))
              }
            />

            <div className="flex gap-4 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isPunctual || false}
                  onChange={(e) =>
                    handleFieldChange("isPunctual", e.target.checked)
                  }
                  className="w-4 h-4 text-brand-accent rounded border-slate-300 focus:ring-brand-accent"
                />
                <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
                  Pontualidade (2% Bónus)
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isParticipative || false}
                  onChange={(e) =>
                    handleFieldChange("isParticipative", e.target.checked)
                  }
                  className="w-4 h-4 text-brand-accent rounded border-slate-300 focus:ring-brand-accent"
                />
                <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
                  Participação (2% Bónus)
                </span>
              </label>
            </div>
          </div>
        );
      case "notifications":
        return (
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase transition-colors">
                Tipo
              </label>
              <select
                className={`w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-indigo-600 transition-all`}
                value={formData.type || "whatsapp"}
                onChange={(e) => handleFieldChange("type", e.target.value)}
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="sms">SMS</option>
                <option value="email">Email</option>
              </select>
            </div>
            
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase transition-colors">
                Gatilho
              </label>
              <select
                className={`w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-indigo-600 transition-all`}
                value={formData.trigger || "os_created"}
                onChange={(e) => handleFieldChange("trigger", e.target.value)}
              >
                <option value="os_created">OS Criada</option>
                <option value="os_status_change">Alteração de Status da OS</option>
                <option value="invoice_created">Fatura Criada</option>
                <option value="payment_received">Pagamento Recebido</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase transition-colors">
                Template da Mensagem
              </label>
              <textarea
                value={formData.template || ""}
                onChange={(e) => handleFieldChange("template", e.target.value)}
                rows={4}
                placeholder="Olá {{cliente_nome}}, a sua OS {{os_id}} está em status {{os_status}}..."
                className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-indigo-600 transition-all resize-none"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Variáveis permitidas: {"{{cliente_nome}}"}, {"{{os_id}}"}, {"{{os_status}}"}, {"{{fatura_id}}"}
              </p>
            </div>

            <div className="flex items-center gap-2 mt-4">
              <input
                type="checkbox"
                id="enabled"
                checked={formData.enabled !== false}
                onChange={(e) => handleFieldChange("enabled", e.target.checked)}
                className="w-4 h-4 text-brand-accent rounded border-slate-300 focus:ring-brand-accent"
              />
              <label htmlFor="enabled" className="text-sm font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                Ativar Gatilho
              </label>
            </div>
          </div>
        );

      case "hr":
        if (formData.hrType === "leave") {
          return (
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase transition-colors">
                  Funcionário
                </label>
                <select
                  className={`w-full bg-slate-50 dark:bg-slate-900/50 border ${getFieldError("employeeId") ? "border-red-500" : "border-slate-100 dark:border-slate-700"} rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-indigo-600 transition-all`}
                  onChange={(e) => {
                    const emp = employees?.find(
                      (emp) => emp.id === e.target.value,
                    );
                    setFormData({
                      ...formData,
                      employeeId: e.target.value,
                      employeeName: emp?.name,
                    });
                  }}
                  onBlur={() => handleBlur("employeeId")}
                  value={formData.employeeId || ""}
                >
                  <option value="">Selecionar Funcionário...</option>
                  {employees?.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
                {getFieldError("employeeId") && (
                  <p className="text-[10px] text-red-500 font-bold">
                    {getFieldError("employeeId")}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Data de Início"
                  type="date"
                  value={formData.startDate}
                  error={getFieldError("startDate")}
                  onChange={(v) => handleFieldChange("startDate", v)}
                  onBlur={() => handleBlur("startDate")}
                />
                <InputField
                  label="Data de Fim"
                  type="date"
                  value={formData.endDate}
                  error={getFieldError("endDate")}
                  onChange={(v) => handleFieldChange("endDate", v)}
                  onBlur={() => handleBlur("endDate")}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
                  Tipo de Ausência
                </label>
                <select
                  className={`w-full bg-slate-50 dark:bg-slate-900/50 border ${getFieldError("type") ? "border-red-500" : "border-slate-100 dark:border-slate-700"} rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-indigo-600 transition-all`}
                  onChange={(e) => handleFieldChange("type", e.target.value)}
                  onBlur={() => handleBlur("type")}
                  value={formData.type || ""}
                >
                  <option value="">Selecionar Tipo...</option>
                  <option value="vacation">Férias</option>
                  <option value="sick">Doença</option>
                  <option value="personal">Pessoal</option>
                  <option value="maternity">Maternidade/Paternidade</option>
                  <option value="other">Outro</option>
                </select>
                {getFieldError("type") && (
                  <p className="text-[10px] text-red-500 font-bold">
                    {getFieldError("type")}
                  </p>
                )}
              </div>
              <TextAreaField
                label="Motivo / Observações"
                placeholder="Ex: Motivo da ausência..."
                value={formData.reason}
                onChange={(v) => handleFieldChange("reason", v)}
              />
            </div>
          );
        }
        if (formData.hrType === "performance") {
          return (
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
                  Funcionário
                </label>
                <select
                  className={`w-full bg-slate-50 dark:bg-slate-900/50 border ${getFieldError("employeeId") ? "border-red-500" : "border-slate-100 dark:border-slate-700"} rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-indigo-600 transition-all`}
                  onChange={(e) => {
                    const emp = employees?.find(
                      (emp) => emp.id === e.target.value,
                    );
                    setFormData({
                      ...formData,
                      employeeId: e.target.value,
                      employeeName: emp?.name,
                    });
                  }}
                  onBlur={() => handleBlur("employeeId")}
                  value={formData.employeeId || ""}
                >
                  <option value="">Selecionar Funcionário...</option>
                  {employees?.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
                {getFieldError("employeeId") && (
                  <p className="text-[10px] text-red-500 font-bold">
                    {getFieldError("employeeId")}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Data da Avaliação"
                  type="date"
                  value={formData.reviewDate}
                  error={getFieldError("reviewDate")}
                  onChange={(v) => handleFieldChange("reviewDate", v)}
                  onBlur={() => handleBlur("reviewDate")}
                />
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
                    Avaliação (1-5)
                  </label>
                  <select
                    className={`w-full bg-slate-50 dark:bg-slate-900/50 border ${getFieldError("rating") ? "border-red-500" : "border-slate-100 dark:border-slate-700"} rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-indigo-600 transition-all`}
                    onChange={(e) =>
                      handleFieldChange("rating", parseInt(e.target.value))
                    }
                    onBlur={() => handleBlur("rating")}
                    value={formData.rating || ""}
                  >
                    <option value="">Selecionar...</option>
                    <option value="1">1 - Insatisfatório</option>
                    <option value="2">2 - Regular</option>
                    <option value="3">3 - Bom</option>
                    <option value="4">4 - Muito Bom</option>
                    <option value="5">5 - Excelente</option>
                  </select>
                  {getFieldError("rating") && (
                    <p className="text-[10px] text-red-500 font-bold">
                      {getFieldError("rating")}
                    </p>
                  )}
                </div>
              </div>
              <TextAreaField
                label="Feedback / Comentários"
                placeholder="Ex: Pontos fortes e áreas de melhoria..."
                value={formData.feedback}
                onChange={(v) => handleFieldChange("feedback", v)}
              />
              <TextAreaField
                label="Objetivos"
                placeholder="Ex: Próximos objetivos para o funcionário..."
                value={formData.goals}
                onChange={(v) => handleFieldChange("goals", v)}
              />
            </div>
          );
        }
        if (formData.hrType === "recruitment") {
          return (
            <div className="space-y-4">
              <InputField
                label="Nome do Candidato"
                placeholder="Ex: João Silva"
                value={formData.name}
                error={getFieldError("name")}
                onChange={(v) => handleFieldChange("name", v)}
                onBlur={() => handleBlur("name")}
              />
              <InputField
                label="Cargo Pretendido"
                placeholder="Ex: Técnico de Eletrónica"
                value={formData.position}
                error={getFieldError("position")}
                onChange={(v) => handleFieldChange("position", v)}
                onBlur={() => handleBlur("position")}
              />
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="E-mail"
                  type="email"
                  placeholder="Ex: joao@email.com"
                  value={formData.email}
                  onChange={(v) => handleFieldChange("email", v)}
                />
                <InputField
                  label="Telefone"
                  placeholder="Ex: +244 924 509 164 ou 922018397"
                  value={formData.phone}
                  error={getFieldError("phone")}
                  onChange={(v) => handleFieldChange("phone", v)}
                  onBlur={() => handleBlur("phone")}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
                  Estado do Candidato
                </label>
                <select
                  className={`w-full bg-slate-50 dark:bg-slate-900/50 border ${getFieldError("status") ? "border-red-500" : "border-slate-100 dark:border-slate-700"} rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-indigo-600 transition-all`}
                  onChange={(e) => handleFieldChange("status", e.target.value)}
                  onBlur={() => handleBlur("status")}
                  value={formData.status || "applied"}
                >
                  <option value="applied">Candidatura Recebida</option>
                  <option value="interviewing">Em Entrevista</option>
                  <option value="offered">Proposta Enviada</option>
                  <option value="hired">Contratado</option>
                  <option value="rejected">Rejeitado</option>
                </select>
                {getFieldError("status") && (
                  <p className="text-[10px] text-red-500 font-bold">
                    {getFieldError("status")}
                  </p>
                )}
              </div>
              <TextAreaField
                label="Notas / Observações"
                placeholder="Ex: Perfil técnico forte..."
                value={formData.notes}
                onChange={(v) => handleFieldChange("notes", v)}
              />
            </div>
          );
        }
        return null;
      default:
        return (
          <p className="text-center text-slate-400 py-10">
            Selecione uma categoria para adicionar.
          </p>
        );
    }
  };

  return (
    <div className="space-y-6">
      <datalist id="dynamicEquipmentBrands">
        {equipmentBrands.map(b => <option key={b} value={b} />)}
      </datalist>
      <datalist id="dynamicEquipmentTypes">
        {dynamicEquipmentTypes.map(t => <option key={t} value={t} />)}
      </datalist>

      <div className="flex items-center gap-4">
        <button
          onClick={onBack}
          className="p-2 bg-white dark:bg-slate-800 rounded-lg border border-slate-100 dark:border-slate-700 text-slate-600 dark:text-slate-400 transition-colors"
        >
          <X size={20} />
        </button>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white transition-colors">
          {isEdit ? "Editar" : "Adicionar"} {tab}
        </h2>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-6 transition-colors"
      >
        {renderFormFields()}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onBack}
            disabled={isSaving}
            className="flex-1 py-4 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-2xl font-bold disabled:opacity-50 transition-all"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="flex-[2] bg-brand-accent text-white py-4 rounded-2xl font-black text-sm flex items-center justify-center gap-2 disabled:opacity-70 transition-all shadow-lg shadow-brand-accent/20"
          >
            {isSaving ? (
              <>
                <Loader2 size={18} className="animate-spin" />A guardar...
              </>
            ) : (
              <>
                <Save size={18} />
                Salvar Registo
              </>
            )}
          </button>
        </div>
      </form>

      {showDuplicateModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-800 rounded-3xl p-6 max-w-md w-full border border-slate-100 dark:border-slate-700 shadow-2xl space-y-4"
          >
            <div className="flex items-center gap-3 text-amber-500">
              <span className="p-2 bg-amber-50 dark:bg-amber-900/20 rounded-xl">
                <Save size={24} className="stroke-amber-600 dark:stroke-amber-400" />
              </span>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Possível Duplicação de Transação
              </h3>
            </div>
            
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Já existe uma fatura paga de{" "}
              <span className="font-bold text-slate-900 dark:text-white">
                Kz {(duplicateInvoice?.totalAmount || duplicateInvoice?.netTotal || 0).toLocaleString()}
              </span>{" "}
              para{" "}
              <span className="font-bold text-slate-900 dark:text-white">
                {duplicateInvoice?.clientName}
              </span>{" "}
              em{" "}
              <span className="font-bold text-slate-900 dark:text-white">
                {duplicateInvoice?.date}
              </span>
              .
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Confirma que quer lançar esta transação mesmo assim? Isto pode causar dupla contagem de receitas no DRE.
            </p>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowDuplicateModal(false)}
                className="flex-1 py-3 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold text-sm transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDuplicate}
                className="flex-1 py-3 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-sm transition-colors shadow-lg shadow-amber-500/20"
              >
                Confirmar mesmo assim
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

export function TextAreaField({
  label,
  placeholder = "",
  value,
  error,
  onChange,
  onBlur,
  rows = 3,
  required,
}: {
  label: string;
  placeholder?: string;
  value?: any;
  error?: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  rows?: number;
  required?: boolean;
}) {
  return (
    <div className="space-y-1">
      <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <textarea
        placeholder={placeholder}
        value={value !== undefined ? value : ""}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        rows={rows}
        className={`w-full bg-slate-50 dark:bg-slate-900/50 border ${error ? "border-red-500" : "border-slate-100 dark:border-slate-700"} rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-indigo-600 transition-all resize-none`}
      />
      {error && <p className="text-[10px] text-red-500 font-bold">{error}</p>}
    </div>
  );
}

export function InputField({
  label,
  placeholder = "",
  type = "text",
  value,
  error,
  onChange,
  onBlur,
  required,
  disabled,
  min,
  max,
  list,
  maxLength,
}: {
  label: string;
  placeholder?: string;
  type?: string;
  value?: any;
  error?: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  required?: boolean;
  disabled?: boolean;
  min?: string | number;
  max?: string | number;
  list?: string;
  maxLength?: number;
}) {
  return (
    <div className="space-y-1">
      <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        type={type}
        placeholder={placeholder}
        value={
          value !== undefined && value !== null && !Number.isNaN(value)
            ? value
            : ""
        }
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        disabled={disabled}
        min={min}
        max={max}
        list={list}
        maxLength={maxLength}
        className={`w-full bg-slate-50 dark:bg-slate-900/50 border ${error ? "border-red-500" : "border-slate-100 dark:border-slate-700"} rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-indigo-600 transition-all ${disabled ? "opacity-60 cursor-not-allowed bg-slate-100 dark:bg-slate-800/60" : ""}`}
      />
      {error && <p className="text-[10px] text-red-500 font-bold">{error}</p>}
    </div>
  );
}
