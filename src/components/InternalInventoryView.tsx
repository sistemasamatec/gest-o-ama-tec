import React, { useState, useMemo, useEffect } from 'react';
import { escapeHtml } from '../lib/htmlEscape';
import {
  Boxes,
  Package,
  Wrench,
  Building2,
  QrCode,
  ClipboardCheck,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Plus,
  Search,
  Filter,
  Download,
  Printer,
  ArrowUpRight,
  ArrowDownLeft,
  UserCheck,
  RotateCcw,
  FileText,
  ShieldAlert,
  Trash2,
  Edit2,
  Eye,
  Truck,
  Calendar,
  DollarSign,
  Layers,
  X,
  Sparkles,
  BarChart3,
  User,
  MapPin,
  Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import * as XLSX from "../lib/xlsxCompat";
import {
  InventoryItem,
  InventoryType,
  InventoryItemState,
  ToolAssignment,
  InventoryMovement,
  ItemMaintenanceRecord,
  PhysicalInventorySession,
  PhysicalInventoryItemResult,
  Employee,
  CompanyInfo,
  AppUser
} from '../types';
import { generateQRCode } from '../lib/pdfUtils';
import { safeOpen } from '../lib/utils';
import { mergeWithOfficialCompanyInfo } from '../config/company';

export function InternalInventorySkeleton() {
  return (
    <div className="space-y-6 pb-12 animate-pulse">
      {/* Top Banner & Title Skeleton */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-slate-200 dark:bg-slate-800 shrink-0" />
          <div className="space-y-2">
            <div className="h-7 w-72 sm:w-96 bg-slate-200 dark:bg-slate-700 rounded-xl" />
            <div className="h-4 w-60 sm:w-80 bg-slate-100 dark:bg-slate-800 rounded-md" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="h-9 w-24 bg-slate-100 dark:bg-slate-800 rounded-xl" />
          <div className="h-9 w-32 bg-slate-100 dark:bg-slate-800 rounded-xl" />
          <div className="h-9 w-36 bg-slate-200 dark:bg-slate-700 rounded-xl" />
        </div>
      </div>

      {/* KPI Cards Grid Skeleton (4 cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-4 w-28 bg-slate-100 dark:bg-slate-800 rounded" />
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800" />
            </div>
            <div className="h-8 w-24 bg-slate-200 dark:bg-slate-700 rounded-lg" />
            <div className="h-3 w-36 bg-slate-100 dark:bg-slate-800 rounded" />
          </div>
        ))}
      </div>

      {/* Navigation SubTabs Skeleton */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="h-10 w-36 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0"
          />
        ))}
      </div>

      {/* Filter and Search Bar Skeleton */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-xl md:col-span-2" />
          <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-xl" />
          <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-xl" />
        </div>
      </div>

      {/* Content Table / Grid Skeleton */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="h-5 w-40 bg-slate-200 dark:bg-slate-700 rounded" />
          <div className="h-4 w-24 bg-slate-100 dark:bg-slate-800 rounded" />
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0" />
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-20 bg-slate-200 dark:bg-slate-700 rounded" />
                    <div className="h-4 w-48 bg-slate-200 dark:bg-slate-700 rounded" />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-24 bg-slate-100 dark:bg-slate-800 rounded" />
                    <div className="h-3 w-32 bg-slate-100 dark:bg-slate-800 rounded" />
                  </div>
                </div>
              </div>
              <div className="hidden sm:flex items-center gap-3 shrink-0">
                <div className="h-6 w-20 bg-slate-100 dark:bg-slate-800 rounded-full" />
                <div className="h-6 w-24 bg-slate-100 dark:bg-slate-800 rounded-full" />
                <div className="h-8 w-20 bg-slate-100 dark:bg-slate-800 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export const InventorySkeleton = InternalInventorySkeleton;
export const PatrimonioSkeleton = InternalInventorySkeleton;

interface InternalInventoryViewProps {
  inventoryItems: InventoryItem[];
  toolAssignments: ToolAssignment[];
  inventoryMovements: InventoryMovement[];
  itemMaintenances: ItemMaintenanceRecord[];
  physicalInventorySessions: PhysicalInventorySession[];
  employees: Employee[];
  users: AppUser[];
  companyInfo: CompanyInfo;
  currentUser: AppUser | null;
  loading?: boolean;
  onSaveItem: (item: Partial<InventoryItem>) => Promise<void>;
  onUpdateItem: (id: string, updates: Partial<InventoryItem>) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onAssignTool: (assignment: Partial<ToolAssignment>) => Promise<void>;
  onReturnTool: (assignmentId: string, returnData: any) => Promise<void>;
  onRecordMovement: (movement: Partial<InventoryMovement>) => Promise<void>;
  onRecordMaintenance: (maintenance: Partial<ItemMaintenanceRecord>) => Promise<void>;
  onSavePhysicalSession: (session: Partial<PhysicalInventorySession>) => Promise<void>;
  onDownloadPDFReport: (type: string, data: any) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const InternalInventoryView: React.FC<InternalInventoryViewProps> = ({
  inventoryItems = [],
  toolAssignments = [],
  inventoryMovements = [],
  itemMaintenances = [],
  physicalInventorySessions = [],
  employees = [],
  users = [],
  companyInfo,
  currentUser,
  loading,
  onSaveItem,
  onUpdateItem,
  onDeleteItem,
  onAssignTool,
  onReturnTool,
  onRecordMovement,
  onRecordMaintenance,
  onSavePhysicalSession,
  onDownloadPDFReport,
  showToast,
}) => {
  const isTecnico = currentUser?.role === 'tecnico';

  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Monitor arrival of real Firestore data to transition smoothly from skeleton
  useEffect(() => {
    const hasData =
      (inventoryItems && inventoryItems.length > 0) ||
      (toolAssignments && toolAssignments.length > 0) ||
      (inventoryMovements && inventoryMovements.length > 0);

    if (hasData) {
      setIsInitialLoading(false);
      return;
    }

    // Fast fallback: dismiss skeleton after 250ms if Firestore collection is legitimately empty
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [inventoryItems, toolAssignments, inventoryMovements]);

  // Navigation Tabs
  const [activeSubTab, setActiveSubTab] = useState<
    'catalog' | 'tools' | 'movements' | 'consumables' | 'physical_audit' | 'maintenance'
  >('catalog');

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('TODOS');
  const [stateFilter, setStateFilter] = useState<string>('TODOS');
  const [locationFilter, setLocationFilter] = useState<string>('TODOS');
  const [departmentFilter, setDepartmentFilter] = useState<string>('TODOS');

  // Modals
  const [showAddEditModal, setShowAddEditModal] = useState(false);
  const [selectedItemForEdit, setSelectedItemForEdit] = useState<InventoryItem | null>(null);

  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedItemForDetail, setSelectedItemForDetail] = useState<InventoryItem | null>(null);

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedItemForAssign, setSelectedItemForAssign] = useState<InventoryItem | null>(null);

  const [showReturnModal, setShowReturnModal] = useState(false);
  const [selectedAssignmentForReturn, setSelectedAssignmentForReturn] = useState<ToolAssignment | null>(null);

  const [showQrModal, setShowQrModal] = useState(false);
  const [selectedItemForQr, setSelectedItemForQr] = useState<InventoryItem | null>(null);
  const [generatedQrCodeUrl, setGeneratedQrCodeUrl] = useState<string | null>(null);

  const [showMovementModal, setShowMovementModal] = useState(false);
  const [showMaintenanceModal, setShowMaintenanceModal] = useState(false);
  const [selectedItemForMaintenance, setSelectedItemForMaintenance] = useState<InventoryItem | null>(null);

  const [showPhysicalAuditModal, setShowPhysicalAuditModal] = useState(false);
  const [showWriteOffModal, setShowWriteOffModal] = useState(false);
  const [selectedItemForWriteOff, setSelectedItemForWriteOff] = useState<InventoryItem | null>(null);

  // Form states
  const [itemFormData, setItemFormData] = useState<Partial<InventoryItem>>({
    code: '',
    name: '',
    category: 'Ferramentas Gerais',
    subcategory: '',
    inventoryType: 'INTERNO',
    brand: '',
    model: '',
    serialNumber: '',
    barcode: '',
    quantity: 1,
    unitOfMeasure: 'un',
    unitValue: 0,
    totalValue: 0,
    location: 'Oficina Central',
    department: 'Manutenção / Técnica',
    state: 'disponivel',
    conservationState: 'bom',
    observations: '',
    estimatedLifespanMonths: 24,
    minQuantity: 2,
    maxQuantity: 20,
  });

  const [assignFormData, setAssignFormData] = useState({
    assignedToId: '',
    assignedToType: 'tecnico' as 'funcionario' | 'tecnico' | 'departamento' | 'oficina' | 'viatura' | 'localizacao',
    assignedToName: '',
    quantity: 1,
    deliveryDate: new Date().toISOString().split('T')[0],
    notes: '',
  });

  const [returnFormData, setReturnFormData] = useState({
    returnDate: new Date().toISOString().split('T')[0],
    returnReason: 'Conclusão de Serviço / Devolução Normal',
    returnState: 'disponivel' as InventoryItemState,
    returnObservations: '',
  });

  const [movementFormData, setMovementFormData] = useState({
    itemId: '',
    type: 'saida' as any,
    quantity: 1,
    originLocation: 'Oficina Central',
    destinationLocation: 'Departamento Operacional',
    responsibleName: '',
    department: '',
    reason: 'Consumo interno / Utilização de trabalho',
    observations: '',
  });

  const [maintenanceFormData, setMaintenanceFormData] = useState({
    itemId: '',
    type: 'preventiva' as 'preventiva' | 'corretiva',
    maintenanceDate: new Date().toISOString().split('T')[0],
    nextMaintenanceDate: new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString().split('T')[0],
    responsibleTechnicianOrCompany: 'Técnico Interno Ama Tec',
    cost: 0,
    description: '',
    statusOnCompletion: 'disponivel' as InventoryItemState,
  });

  const [writeOffFormData, setWriteOffFormData] = useState({
    reason: 'Inutilização / Danificado sem reparação',
    observations: '',
    authorization: 'Autorizado por Gerência Técnica',
  });

  // Physical Session State
  const [auditSessionTitle, setAuditSessionTitle] = useState('Auditoria de Inventário - ' + new Date().toLocaleDateString('pt-PT'));
  const [auditScannedCode, setAuditScannedCode] = useState('');
  const [auditCounts, setAuditCounts] = useState<{ [itemId: string]: number }>({});

  // Unique lists for filtering
  const locationsList = useMemo(() => {
    const locs = new Set<string>();
    inventoryItems.forEach((i) => i.location && locs.add(i.location));
    return Array.from(locs);
  }, [inventoryItems]);

  const departmentsList = useMemo(() => {
    const depts = new Set<string>();
    inventoryItems.forEach((i) => i.department && depts.add(i.department));
    return Array.from(depts);
  }, [inventoryItems]);

  // Statistics calculation
  const stats = useMemo(() => {
    const totalCount = inventoryItems.length;
    const totalAssetsValue = inventoryItems.reduce((acc, curr) => acc + (curr.totalValue || (curr.quantity * curr.unitValue) || 0), 0);
    
    const countPatrimonio = inventoryItems.filter((i) => i.inventoryType === 'PATRIMONIO').length;
    const countTools = inventoryItems.filter((i) => i.inventoryType === 'INTERNO').length;
    const countConsumables = inventoryItems.filter((i) => i.inventoryType === 'CONSUMIVEL_INTERNO').length;
    const countCommercial = inventoryItems.filter((i) => i.inventoryType === 'COMERCIAL').length;
    const countTechnical = inventoryItems.filter((i) => i.inventoryType === 'TECNICO').length;

    const assignedCount = inventoryItems.filter((i) => i.state === 'atribuido' || i.state === 'em_uso').length;
    const availableCount = inventoryItems.filter((i) => i.state === 'disponivel').length;
    const maintenanceCount = inventoryItems.filter((i) => i.state === 'em_manutencao' || i.state === 'em_reparacao').length;
    const damagedOrLostCount = inventoryItems.filter((i) => i.state === 'danificado' || i.state === 'perdido' || i.state === 'extraviado' || i.state === 'baixado').length;

    const lowConsumables = inventoryItems.filter((i) => i.inventoryType === 'CONSUMIVEL_INTERNO' && i.quantity <= (i.minQuantity || 2));

    return {
      totalCount,
      totalAssetsValue,
      countPatrimonio,
      countTools,
      countConsumables,
      countCommercial,
      countTechnical,
      assignedCount,
      availableCount,
      maintenanceCount,
      damagedOrLostCount,
      lowConsumablesCount: lowConsumables.length,
      lowConsumables,
    };
  }, [inventoryItems]);

  // Filtered Inventory List
  const filteredItems = useMemo(() => {
    return inventoryItems.filter((item) => {
      const matchSearch =
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.brand || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.model || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.serialNumber || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.currentResponsibleName || '').toLowerCase().includes(searchTerm.toLowerCase());

      const matchType = typeFilter === 'TODOS' || item.inventoryType === typeFilter;
      const matchState = stateFilter === 'TODOS' || item.state === stateFilter;
      const matchLocation = locationFilter === 'TODOS' || item.location === locationFilter;
      const matchDept = departmentFilter === 'TODOS' || item.department === departmentFilter;

      return matchSearch && matchType && matchState && matchLocation && matchDept;
    });
  }, [inventoryItems, searchTerm, typeFilter, stateFilter, locationFilter, departmentFilter]);

  // Active Tool Assignments
  const activeAssignments = useMemo(() => {
    return toolAssignments.filter((a) => a.status === 'active');
  }, [toolAssignments]);

  // Consumable Items
  const consumableItems = useMemo(() => {
    return inventoryItems.filter((i) => i.inventoryType === 'CONSUMIVEL_INTERNO');
  }, [inventoryItems]);

  // Handlers
  const handleOpenAddModal = () => {
    setSelectedItemForEdit(null);
    const autoCode = 'INV-' + Math.floor(1000 + Math.random() * 9000);
    setItemFormData({
      code: autoCode,
      name: '',
      category: 'Ferramentas Gerais',
      subcategory: 'Equipamento Interno',
      inventoryType: 'INTERNO',
      brand: 'Ama Tec',
      model: '',
      serialNumber: '',
      barcode: autoCode,
      quantity: 1,
      unitOfMeasure: 'un',
      unitValue: 0,
      totalValue: 0,
      location: 'Oficina Central',
      department: 'Manutenção / Técnica',
      state: 'disponivel',
      conservationState: 'bom',
      observations: '',
      estimatedLifespanMonths: 24,
      minQuantity: 2,
      maxQuantity: 20,
    });
    setShowAddEditModal(true);
  };

  const handleOpenEditModal = (item: InventoryItem) => {
    setSelectedItemForEdit(item);
    setItemFormData({ ...item });
    setShowAddEditModal(true);
  };

  const handleSaveItemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemFormData.name || !itemFormData.code) {
      showToast('Por favor, preencha o código e o nome do bem/item.', 'error');
      return;
    }

    try {
      const computedTotalValue = (itemFormData.quantity || 1) * (itemFormData.unitValue || 0);
      const payload: Partial<InventoryItem> = {
        ...itemFormData,
        totalValue: computedTotalValue,
        updatedAt: new Date().toISOString(),
      };

      if (selectedItemForEdit) {
        await onUpdateItem(selectedItemForEdit.id, payload);
        showToast('Item de inventário atualizado com sucesso!');
      } else {
        payload.createdAt = new Date().toISOString();
        await onSaveItem(payload);
        showToast('Novo bem/item registado com sucesso no inventário!');
      }
      setShowAddEditModal(false);
    } catch (err) {
      console.error(err);
      showToast('Erro ao guardar item no inventário.', 'error');
    }
  };

  const handleOpenAssignModal = (item: InventoryItem) => {
    setSelectedItemForAssign(item);
    setAssignFormData({
      assignedToId: '',
      assignedToType: 'tecnico',
      assignedToName: '',
      quantity: 1,
      deliveryDate: new Date().toISOString().split('T')[0],
      notes: '',
    });
    setShowAssignModal(true);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItemForAssign) return;
    if (!assignFormData.assignedToName) {
      showToast('Selecione ou indique o nome do responsável.', 'error');
      return;
    }

    try {
      const newAssignment: Partial<ToolAssignment> = {
        itemId: selectedItemForAssign.id,
        itemCode: selectedItemForAssign.code,
        itemName: selectedItemForAssign.name,
        assignedToId: assignFormData.assignedToId || 'ASSIGN-' + Date.now(),
        assignedToName: assignFormData.assignedToName,
        assignedToType: assignFormData.assignedToType,
        quantity: assignFormData.quantity || 1,
        deliveryDate: assignFormData.deliveryDate,
        deliveredBy: currentUser?.uid || 'system',
        deliveredByName: currentUser?.name || 'Administrador',
        previousResponsibleName: selectedItemForAssign.currentResponsibleName || 'Nenhum / Armazém',
        status: 'active',
        notes: assignFormData.notes,
        createdAt: new Date().toISOString(),
      };

      await onAssignTool(newAssignment);

      // Update item status and current responsible
      await onUpdateItem(selectedItemForAssign.id, {
        state: 'atribuido',
        currentResponsibleId: assignFormData.assignedToId,
        currentResponsibleName: assignFormData.assignedToName,
        currentResponsibleType: assignFormData.assignedToType,
        updatedAt: new Date().toISOString(),
      });

      // Record internal movement log
      await onRecordMovement({
        itemId: selectedItemForAssign.id,
        itemCode: selectedItemForAssign.code,
        itemName: selectedItemForAssign.name,
        inventoryType: selectedItemForAssign.inventoryType,
        type: 'atribuicao',
        quantity: assignFormData.quantity || 1,
        previousQuantity: selectedItemForAssign.quantity,
        newQuantity: selectedItemForAssign.quantity,
        originLocation: selectedItemForAssign.location,
        destinationLocation: `Atribuído a ${assignFormData.assignedToName}`,
        responsibleName: assignFormData.assignedToName,
        department: selectedItemForAssign.department,
        reason: `Atribuição oficial de equipamento/ferramenta: ${assignFormData.notes || 'Sem observações'}`,
        createdAt: new Date().toISOString(),
        createdBy: currentUser?.uid || 'system',
        createdByName: currentUser?.name || 'Administrador',
      });

      showToast(`Equipamento ${selectedItemForAssign.name} atribuído a ${assignFormData.assignedToName}!`);
      setShowAssignModal(false);
    } catch (err) {
      console.error(err);
      showToast('Erro ao atribuir responsabilidade do item.', 'error');
    }
  };

  const handleOpenReturnModal = (assignment: ToolAssignment) => {
    setSelectedAssignmentForReturn(assignment);
    setReturnFormData({
      returnDate: new Date().toISOString().split('T')[0],
      returnReason: 'Conclusão de Serviço / Devolução Normal',
      returnState: 'disponivel',
      returnObservations: '',
    });
    setShowReturnModal(true);
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssignmentForReturn) return;

    try {
      await onReturnTool(selectedAssignmentForReturn.id, {
        returnDate: returnFormData.returnDate,
        returnReason: returnFormData.returnReason,
        returnState: returnFormData.returnState,
        returnedToName: currentUser?.name || 'Administrador',
        returnObservations: returnFormData.returnObservations,
        status: 'returned',
      });

      const item = inventoryItems.find((i) => i.id === selectedAssignmentForReturn.itemId);
      if (item) {
        await onUpdateItem(item.id, {
          state: returnFormData.returnState,
          currentResponsibleId: '',
          currentResponsibleName: '',
          updatedAt: new Date().toISOString(),
        });

        await onRecordMovement({
          itemId: item.id,
          itemCode: item.code,
          itemName: item.name,
          inventoryType: item.inventoryType,
          type: 'devolucao',
          quantity: selectedAssignmentForReturn.quantity,
          previousQuantity: item.quantity,
          newQuantity: item.quantity,
          originLocation: `Posse de ${selectedAssignmentForReturn.assignedToName}`,
          destinationLocation: item.location || 'Armazém / Oficina',
          responsibleName: selectedAssignmentForReturn.assignedToName,
          reason: `Devolução de equipamento/ferramenta: ${returnFormData.returnReason}`,
          observations: returnFormData.returnObservations,
          createdAt: new Date().toISOString(),
          createdBy: currentUser?.uid || 'system',
          createdByName: currentUser?.name || 'Administrador',
        });
      }

      showToast(`Devolução de ${selectedAssignmentForReturn.itemName} registada com sucesso!`);
      setShowReturnModal(false);
    } catch (err) {
      console.error(err);
      showToast('Erro ao registar devolução.', 'error');
    }
  };

  const handleShowQrModal = async (item: InventoryItem) => {
    setSelectedItemForQr(item);
    const comp = mergeWithOfficialCompanyInfo(companyInfo);
    const qrData = JSON.stringify({
      empresa: comp.name,
      marca: comp.brandName || 'Ama Tec',
      nif: comp.nif,
      codigo: item.code,
      nome: item.name,
      tipo: item.inventoryType,
      serie: item.serialNumber || 'N/A',
      local: item.location,
      responsavel: item.currentResponsibleName || 'Armazém',
      estado: item.state,
    });
    const url = await generateQRCode(qrData);
    setGeneratedQrCodeUrl(url);
    setShowQrModal(true);
  };

  const handlePrintQrTag = () => {
    if (!selectedItemForQr || !generatedQrCodeUrl) return;
    const comp = mergeWithOfficialCompanyInfo(companyInfo);
    const printWindow = window.open('', '_blank', 'width=600,height=600');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>Etiqueta de Património - ${escapeHtml(selectedItemForQr.code)}</title>
          <style>
            body { font-family: sans-serif; text-align: center; padding: 20px; }
            .tag-card { border: 2px solid #1e3a8a; border-radius: 8px; padding: 15px; width: 280px; margin: auto; background: #fff; }
            .company-title { font-weight: bold; font-size: 13px; color: #1e3a8a; margin-bottom: 2px; }
            .company-nif { font-size: 10px; color: #64748b; margin-bottom: 5px; }
            .item-code { font-size: 18px; font-weight: bold; color: #0f172a; margin: 8px 0; letter-spacing: 1px; }
            .item-name { font-size: 13px; color: #334155; font-weight: 600; margin-bottom: 8px; }
            .qr-img { width: 130px; height: 130px; margin: 8px 0; }
            .details { font-size: 10px; color: #64748b; text-align: left; line-height: 1.4; border-top: 1px solid #e2e8f0; pt: 5px; }
          </style>
        </head>
        <body>
          <div class="tag-card">
            <div class="company-title">${escapeHtml(comp.name)}</div>
            <div class="company-nif">NIF: ${escapeHtml(comp.nif)} | ${escapeHtml(comp.brandName || 'Ama Tec')}</div>
            <div style="font-size:10px; color:#64748b; font-weight:600;">ETIQUETA DE PATRIMÓNIO / INVENTÁRIO</div>
            <img src="${escapeHtml(generatedQrCodeUrl)}" class="qr-img" />
            <div class="item-code">${escapeHtml(selectedItemForQr.code)}</div>
            <div class="item-name">${escapeHtml(selectedItemForQr.name)}</div>
            <div class="details">
              <div><strong>Tipo:</strong> ${escapeHtml(selectedItemForQr.inventoryType)}</div>
              <div><strong>Nº Série:</strong> ${escapeHtml(selectedItemForQr.serialNumber || 'N/A')}</div>
              <div><strong>Localização:</strong> ${escapeHtml(selectedItemForQr.location)}</div>
              <div><strong>Responsável:</strong> ${escapeHtml(selectedItemForQr.currentResponsibleName || 'Armazém')}</div>
            </div>
          </div>
          <script>
            window.onload = function() { window.print(); window.close(); }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleOpenMaintenanceModal = (item?: InventoryItem) => {
    if (item) {
      setSelectedItemForMaintenance(item);
      setMaintenanceFormData({
        itemId: item.id,
        type: 'preventiva',
        maintenanceDate: new Date().toISOString().split('T')[0],
        nextMaintenanceDate: new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString().split('T')[0],
        responsibleTechnicianOrCompany: 'Técnico Especialista Ama Tec',
        cost: 0,
        description: `Manutenção preventiva periódica do equipamento ${item.name}`,
        statusOnCompletion: 'disponivel',
      });
    }
    setShowMaintenanceModal(true);
  };

  const handleMaintenanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetItem = selectedItemForMaintenance || inventoryItems.find((i) => i.id === maintenanceFormData.itemId);
    if (!targetItem) {
      showToast('Selecione o equipamento/item para manutenção.', 'error');
      return;
    }

    try {
      await onRecordMaintenance({
        itemId: targetItem.id,
        itemCode: targetItem.code,
        itemName: targetItem.name,
        maintenanceDate: maintenanceFormData.maintenanceDate,
        nextMaintenanceDate: maintenanceFormData.nextMaintenanceDate,
        type: maintenanceFormData.type,
        responsibleTechnicianOrCompany: maintenanceFormData.responsibleTechnicianOrCompany,
        cost: Number(maintenanceFormData.cost || 0),
        description: maintenanceFormData.description,
        statusOnCompletion: maintenanceFormData.statusOnCompletion,
        createdAt: new Date().toISOString(),
        createdBy: currentUser?.uid || 'system',
      });

      await onUpdateItem(targetItem.id, {
        state: maintenanceFormData.statusOnCompletion,
        lastMaintenanceDate: maintenanceFormData.maintenanceDate,
        nextMaintenanceDate: maintenanceFormData.nextMaintenanceDate,
        updatedAt: new Date().toISOString(),
      });

      await onRecordMovement({
        itemId: targetItem.id,
        itemCode: targetItem.code,
        itemName: targetItem.name,
        inventoryType: targetItem.inventoryType,
        type: 'manutencao',
        quantity: 1,
        previousQuantity: targetItem.quantity,
        newQuantity: targetItem.quantity,
        originLocation: targetItem.location,
        destinationLocation: 'Oficina de Manutenção',
        reason: `Manutenção ${maintenanceFormData.type}: ${maintenanceFormData.description}`,
        createdAt: new Date().toISOString(),
        createdBy: currentUser?.uid || 'system',
        createdByName: currentUser?.name || 'Administrador',
      });

      showToast(`Registo de manutenção de ${targetItem.name} guardado com sucesso!`);
      setShowMaintenanceModal(false);
    } catch (err) {
      console.error(err);
      showToast('Erro ao registar manutenção.', 'error');
    }
  };

  const handleOpenWriteOffModal = (item: InventoryItem) => {
    setSelectedItemForWriteOff(item);
    setWriteOffFormData({
      reason: 'Inutilização por avaria/danificado irreversível',
      observations: '',
      authorization: 'Aprovado pelo Responsável de Património',
    });
    setShowWriteOffModal(true);
  };

  const handleWriteOffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItemForWriteOff) return;

    try {
      await onUpdateItem(selectedItemForWriteOff.id, {
        state: 'baixado',
        quantity: 0,
        observations: `${selectedItemForWriteOff.observations || ''}\n[BAIXA/EXTRAVIO em ${new Date().toLocaleDateString()}]: ${writeOffFormData.reason}. ${writeOffFormData.observations}`,
        updatedAt: new Date().toISOString(),
      });

      await onRecordMovement({
        itemId: selectedItemForWriteOff.id,
        itemCode: selectedItemForWriteOff.code,
        itemName: selectedItemForWriteOff.name,
        inventoryType: selectedItemForWriteOff.inventoryType,
        type: 'baixa',
        quantity: selectedItemForWriteOff.quantity,
        previousQuantity: selectedItemForWriteOff.quantity,
        newQuantity: 0,
        originLocation: selectedItemForWriteOff.location,
        destinationLocation: 'Fora de Serviço / Baixa',
        reason: writeOffFormData.reason,
        observations: writeOffFormData.observations,
        createdAt: new Date().toISOString(),
        createdBy: currentUser?.uid || 'system',
        createdByName: currentUser?.name || 'Administrador',
      });

      showToast(`Baixa do item ${selectedItemForWriteOff.name} processada com sucesso.`, 'warning');
      setShowWriteOffModal(false);
    } catch (err) {
      console.error(err);
      showToast('Erro ao processar baixa do item.', 'error');
    }
  };

  const handleQuickConsumableOut = async (item: InventoryItem) => {
    const qtyStr = prompt(`Registar Saída de Consumo Interno para: "${item.name}"\nQuantidade atual em stock: ${item.quantity} ${item.unitOfMeasure}\nIndique a quantidade a retirar:`, '1');
    if (!qtyStr) return;
    const qty = parseInt(qtyStr, 10);
    if (isNaN(qty) || qty <= 0) {
      showToast('Quantidade inválida.', 'error');
      return;
    }
    if (qty > item.quantity) {
      showToast('Quantidade solicitada excede o stock disponível.', 'error');
      return;
    }

    const deptStr = prompt('Indique o Departamento ou Solicitante:', item.department || 'Administração');
    const newQty = item.quantity - qty;

    try {
      await onUpdateItem(item.id, {
        quantity: newQty,
        updatedAt: new Date().toISOString(),
      });

      await onRecordMovement({
        itemId: item.id,
        itemCode: item.code,
        itemName: item.name,
        inventoryType: item.inventoryType,
        type: 'saida',
        quantity: qty,
        previousQuantity: item.quantity,
        newQuantity: newQty,
        originLocation: item.location,
        destinationLocation: `Consumo Interno - ${deptStr}`,
        department: deptStr || 'Geral',
        reason: 'Consumo interno directo de oficina/escritório',
        createdAt: new Date().toISOString(),
        createdBy: currentUser?.uid || 'system',
        createdByName: currentUser?.name || 'Administrador',
      });

      showToast(`Registo de saída de ${qty} ${item.unitOfMeasure} de ${item.name} efetuado!`);
    } catch (err) {
      console.error(err);
      showToast('Erro ao registar saída de consumível.', 'error');
    }
  };

  const handleExportExcel = () => {
    const dataToExport = filteredItems.map((i) => ({
      'Código Interno': i.code,
      'Nome do Bem / Material': i.name,
      'Tipo de Inventário': i.inventoryType,
      Categoria: i.category,
      Marca: i.brand || '---',
      Modelo: i.model || '---',
      'Nº de Série': i.serialNumber || '---',
      Quantidade: i.quantity,
      Unidade: i.unitOfMeasure,
      'Valor Unitário (Kz)': i.unitValue,
      'Valor Total (Kz)': i.totalValue || i.quantity * i.unitValue,
      Localização: i.location,
      Departamento: i.department || '---',
      Estado: i.state.toUpperCase(),
      Conservação: i.conservationState || '---',
      'Responsável Atual': i.currentResponsibleName || 'Armazém / Sem atribuição',
      'Data Cadastro': i.createdAt ? new Date(i.createdAt).toLocaleDateString() : '---',
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Inventario_Patrimonio');
    XLSX.writeFile(workbook, `Inventario_Patrimonio_AmaTec_${new Date().toISOString().split('T')[0]}.xlsx`);
    showToast('Exportação Excel concluída com sucesso!');
  };

  const getStateBadgeClass = (state: InventoryItemState) => {
    switch (state) {
      case 'disponivel':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-300';
      case 'em_uso':
      case 'atribuido':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border-blue-300';
      case 'em_manutencao':
      case 'em_reparacao':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-300';
      case 'danificado':
      case 'perdido':
      case 'extraviado':
        return 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border-rose-300';
      case 'baixado':
      case 'fora_de_servico':
        return 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-400 border-slate-300';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300 border-gray-300';
    }
  };

  const getInventoryTypeBadge = (type: InventoryType) => {
    switch (type) {
      case 'PATRIMONIO':
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300 border border-purple-300">🏛️ Património</span>;
      case 'INTERNO':
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300 border border-indigo-300">🛠️ Ferramenta Interna</span>;
      case 'CONSUMIVEL_INTERNO':
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-300">📦 Consumo Interno</span>;
      case 'TECNICO':
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300 border border-teal-300">🔬 Peça Técnica</span>;
      case 'COMERCIAL':
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-300">🏷️ Comercial Venda</span>;
      default:
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-gray-100 text-gray-800">Item</span>;
    }
  };

  const isLoading = loading !== undefined ? loading : isInitialLoading;

  if (isLoading) {
    return <InternalInventorySkeleton />;
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner & Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-xl">
              <Boxes size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                Gestão de Inventário Interno & Património
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Controlo completo de bens, ativos duradouros, ferramentas de trabalho, consumíveis administrativos e auditoria de QR Code.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportExcel}
            className="flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition"
          >
            <Download size={16} />
            Excel
          </button>
          <button
            onClick={() => onDownloadPDFReport('inventory', filteredItems)}
            className="flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition"
          >
            <Printer size={16} />
            Relatório PDF
          </button>
          {!isTecnico && (
            <button
              onClick={handleOpenAddModal}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md shadow-blue-500/20 transition"
            >
              <Plus size={18} />
              Novo Bem / Item
            </button>
          )}
        </div>
      </div>

      {/* Metric KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Total Bens & Activos</span>
            <Building2 size={18} className="text-purple-500" />
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {stats.totalCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 block mt-1">
              {stats.countPatrimonio} Patrimónios | {stats.countTools} Ferramentas
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Valor do Património</span>
            <DollarSign size={18} className="text-emerald-500" />
          </div>
          <div className="mt-3">
            <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
              Kz {stats.totalAssetsValue.toLocaleString()}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 block mt-1">
              Valor acumulado total
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Ferramentas Atribuídas</span>
            <UserCheck size={18} className="text-blue-500" />
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">
              {stats.assignedCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 block mt-1">
              {stats.availableCount} disponíveis para uso
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Em Manutenção</span>
            <Wrench size={18} className="text-amber-500" />
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold text-amber-600 dark:text-amber-400">
              {stats.maintenanceCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 block mt-1">
              {stats.damagedOrLostCount} danificados/baixas
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Consumo Interno Crítico</span>
            <AlertTriangle size={18} className="text-rose-500" />
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold text-rose-600 dark:text-rose-400">
              {stats.lowConsumablesCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 block mt-1">
              Itens em alerta de stock mínimo
            </span>
          </div>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 overflow-x-auto pb-1">
        <button
          onClick={() => setActiveSubTab('catalog')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-t-xl transition whitespace-nowrap border-b-2 ${
            activeSubTab === 'catalog'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Boxes size={18} />
          Catálogo Geral de Bens ({filteredItems.length})
        </button>

        <button
          onClick={() => setActiveSubTab('tools')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-t-xl transition whitespace-nowrap border-b-2 ${
            activeSubTab === 'tools'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Wrench size={18} />
          Ferramentas & Responsáveis ({activeAssignments.length})
        </button>

        <button
          onClick={() => setActiveSubTab('consumables')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-t-xl transition whitespace-nowrap border-b-2 ${
            activeSubTab === 'consumables'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Package size={18} />
          Consumo Interno ({consumableItems.length})
        </button>

        <button
          onClick={() => setActiveSubTab('movements')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-t-xl transition whitespace-nowrap border-b-2 ${
            activeSubTab === 'movements'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <RotateCcw size={18} />
          Movimentações Internas ({inventoryMovements.length})
        </button>

        <button
          onClick={() => setActiveSubTab('maintenance')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-t-xl transition whitespace-nowrap border-b-2 ${
            activeSubTab === 'maintenance'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <ClipboardCheck size={18} />
          Manutenção de Ativos ({itemMaintenances.length})
        </button>

        <button
          onClick={() => setActiveSubTab('physical_audit')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-t-xl transition whitespace-nowrap border-b-2 ${
            activeSubTab === 'physical_audit'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <QrCode size={18} />
          Inventário Físico & QR Code
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Pesquisar por nome, código, série, responsável..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Classification Filter */}
          <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
            <Filter size={14} className="text-slate-400" />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="TODOS">Todos os Tipos de Inventário</option>
              <option value="PATRIMONIO">🏛️ Património</option>
              <option value="INTERNO">🛠️ Ferramenta Interna</option>
              <option value="CONSUMIVEL_INTERNO">📦 Consumo Interno</option>
              <option value="TECNICO">🔬 Peça Técnica</option>
              <option value="COMERCIAL">🏷️ Comercial Venda</option>
            </select>
          </div>

          {/* State Filter */}
          <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="TODOS">Todos os Estados</option>
              <option value="disponivel">Disponível</option>
              <option value="atribuido">Atribuído / Em uso</option>
              <option value="em_manutencao">Em Manutenção</option>
              <option value="danificado">Danificado</option>
              <option value="baixado">Baixado / Fora de serviço</option>
            </select>
          </div>

          {/* Location Filter */}
          {locationsList.length > 0 && (
            <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
              <MapPin size={14} className="text-slate-400" />
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="TODOS">Todas as Localizações</option>
                {locationsList.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* MAIN VIEW CONTENT ACCORDING TO SUB TAB */}

      {/* 1. CATALOG VIEW */}
      {activeSubTab === 'catalog' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Código / Item</th>
                  <th className="py-3.5 px-4">Tipo Inventário</th>
                  <th className="py-3.5 px-4">Qtd / Unidade</th>
                  <th className="py-3.5 px-4">Valor Unit. (Kz)</th>
                  <th className="py-3.5 px-4">Localização & Dept.</th>
                  <th className="py-3.5 px-4">Estado</th>
                  <th className="py-3.5 px-4">Responsável Atual</th>
                  <th className="py-3.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm text-slate-700 dark:text-slate-300">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500 dark:text-slate-400">
                      <Boxes size={36} className="mx-auto mb-2 opacity-40" />
                      Nenhum bem ou item encontrado com os filtros selecionados.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                      <td className="py-3.5 px-4 font-medium">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-600 dark:text-blue-400 font-mono text-xs font-bold border border-blue-200 dark:border-blue-800 shrink-0">
                            {item.code.slice(-4)}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                              {item.name}
                            </div>
                            <div className="text-xs text-slate-500 font-mono">
                              Código: {item.code} {item.serialNumber ? `| S/N: ${item.serialNumber}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {getInventoryTypeBadge(item.inventoryType)}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {item.quantity}
                        </span>{' '}
                        <span className="text-xs text-slate-500">{item.unitOfMeasure}</span>
                      </td>

                      <td className="py-3.5 px-4 font-mono font-medium">
                        Kz {(item.unitValue || 0).toLocaleString()}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1">
                          <MapPin size={12} className="text-slate-400" />
                          {item.location || 'Sem localização'}
                        </div>
                        {item.department && (
                          <div className="text-[11px] text-slate-500">{item.department}</div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${getStateBadgeClass(item.state)}`}>
                          {item.state.replace('_', ' ').toUpperCase()}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        {item.currentResponsibleName ? (
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                            <User size={14} />
                            {item.currentResponsibleName}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Armazém / Sem atribuição</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            title="Ver Ficha / Detalhes"
                            onClick={() => {
                              setSelectedItemForDetail(item);
                              setShowDetailModal(true);
                            }}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                          >
                            <Eye size={16} />
                          </button>

                          <button
                            title="Ver QR Code / Etiqueta"
                            onClick={() => handleShowQrModal(item)}
                            className="p-1.5 text-slate-500 hover:text-purple-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                          >
                            <QrCode size={16} />
                          </button>

                          {(item.inventoryType === 'INTERNO' || item.inventoryType === 'PATRIMONIO') && (
                            <button
                              title="Atribuir Responsável"
                              onClick={() => handleOpenAssignModal(item)}
                              className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                            >
                              <UserCheck size={16} />
                            </button>
                          )}

                          <button
                            title="Registar Manutenção"
                            onClick={() => handleOpenMaintenanceModal(item)}
                            className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                          >
                            <Wrench size={16} />
                          </button>

                          {!isTecnico && (
                            <button
                              title="Editar Dados"
                              onClick={() => handleOpenEditModal(item)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                            >
                              <Edit2 size={16} />
                            </button>
                          )}

                          {!isTecnico && (
                            <button
                              title="Dar Baixa / Inutilização"
                              onClick={() => handleOpenWriteOffModal(item)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. TOOLS & ASSIGNMENTS VIEW */}
      {activeSubTab === 'tools' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Atribuição de Ferramentas & Activos a Responsáveis
              </h2>
              <p className="text-xs text-slate-500">
                Termo de responsabilidade, equipamentos sob guarda de colaboradores, técnicos ou departamentos.
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 font-semibold text-sm text-slate-800 dark:text-slate-200 flex items-center justify-between">
              <span>Atribuições Ativas ({activeAssignments.length})</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/50 dark:bg-slate-800/30 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Item / Equipamento</th>
                    <th className="py-3 px-4">Responsável Atual</th>
                    <th className="py-3 px-4">Tipo Responsável</th>
                    <th className="py-3 px-4">Quantidade</th>
                    <th className="py-3 px-4">Data de Entrega</th>
                    <th className="py-3 px-4">Entregue Por</th>
                    <th className="py-3 px-4 text-right">Ação Devolução</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {activeAssignments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        Nenhuma atribuição de ferramenta ou ativo ativa de momento.
                      </td>
                    </tr>
                  ) : (
                    activeAssignments.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                          <div className="font-mono text-xs text-blue-600 dark:text-blue-400">{a.itemCode}</div>
                          <div>{a.itemName}</div>
                        </td>

                        <td className="py-3.5 px-4 font-medium text-slate-800 dark:text-slate-200">
                          <div className="flex items-center gap-1.5">
                            <User size={15} className="text-blue-500" />
                            {a.assignedToName}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-xs">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 font-medium">
                            {a.assignedToType.toUpperCase()}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 font-semibold">{a.quantity}</td>

                        <td className="py-3.5 px-4 text-xs font-mono">
                          {new Date(a.deliveryDate).toLocaleDateString()}
                        </td>

                        <td className="py-3.5 px-4 text-xs text-slate-500">
                          {a.deliveredByName || 'Sistema'}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={() => handleOpenReturnModal(a)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300 rounded-lg transition border border-amber-300"
                          >
                            <RotateCcw size={14} />
                            Devolver / Recolher
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. CONSUMABLES VIEW */}
      {activeSubTab === 'consumables' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Materiais de Consumo Interno
              </h2>
              <p className="text-xs text-slate-500">
                Resmas de papel, canetas, toners, álcool isopropílico, pilhas e consumíveis administrativos da empresa.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {consumableItems.length === 0 ? (
              <div className="col-span-full py-12 text-center text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                Nenhum consumível interno registado. Clique em "Novo Bem/Item" e selecione o tipo "Consumo Interno".
              </div>
            ) : (
              consumableItems.map((item) => {
                const isLow = item.quantity <= (item.minQuantity || 2);
                return (
                  <div
                    key={item.id}
                    className={`bg-white dark:bg-slate-900 p-5 rounded-2xl border shadow-sm flex flex-col justify-between ${
                      isLow ? 'border-rose-300 bg-rose-50/20 dark:border-rose-800/60' : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-mono text-xs text-slate-400">{item.code}</span>
                        {isLow && (
                          <span className="px-2 py-0.5 text-xs font-bold rounded bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 animate-pulse">
                            ⚠️ Stock Mínimo
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-slate-900 dark:text-white text-base">
                        {item.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">
                        Local: {item.location} | Dept: {item.department || 'Geral'}
                      </p>

                      <div className="mt-4 flex items-baseline justify-between border-t border-slate-100 dark:border-slate-800 pt-3">
                        <div>
                          <span className="text-xs text-slate-400 block">Quantidade Atual</span>
                          <span className={`text-2xl font-bold ${isLow ? 'text-rose-600' : 'text-slate-900 dark:text-white'}`}>
                            {item.quantity} {item.unitOfMeasure}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-xs text-slate-400 block">Mín. Alerta</span>
                          <span className="text-sm font-semibold text-slate-600 dark:text-slate-400">
                            {item.minQuantity || 2} {item.unitOfMeasure}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                      <button
                        onClick={() => handleQuickConsumableOut(item)}
                        className="w-full py-2 px-3 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition flex items-center justify-center gap-1.5"
                      >
                        <ArrowUpRight size={14} />
                        Registar Saída de Consumo
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 4. MOVEMENTS VIEW */}
      {activeSubTab === 'movements' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 font-semibold text-sm text-slate-800 dark:text-slate-200">
              Histórico Completo de Movimentações Internas Auditadas ({inventoryMovements.length})
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/50 dark:bg-slate-800/30 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Data / Hora</th>
                    <th className="py-3 px-4">Item</th>
                    <th className="py-3 px-4">Tipo Movimento</th>
                    <th className="py-3 px-4">Qtd</th>
                    <th className="py-3 px-4">Origem / Destino</th>
                    <th className="py-3 px-4">Responsável / Motivo</th>
                    <th className="py-3 px-4">Registado Por</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {inventoryMovements.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        Nenhuma movimentação interna registada no histórico.
                      </td>
                    </tr>
                  ) : (
                    inventoryMovements.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3 px-4 text-xs font-mono text-slate-500">
                          {new Date(m.createdAt).toLocaleString('pt-PT')}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                          <span className="font-mono text-xs text-blue-600 dark:text-blue-400 block">{m.itemCode}</span>
                          {m.itemName}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 text-xs font-semibold rounded bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border border-slate-300">
                            {m.type.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-semibold">{m.quantity}</td>
                        <td className="py-3 px-4 text-xs">
                          <div><strong>Origem:</strong> {m.originLocation || '---'}</div>
                          <div><strong>Destino:</strong> {m.destinationLocation || '---'}</div>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <div className="font-medium text-slate-800 dark:text-slate-200">{m.responsibleName || '---'}</div>
                          <div className="text-slate-500">{m.reason}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500">
                          {m.createdByName || 'Sistema'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. MAINTENANCE VIEW */}
      {activeSubTab === 'maintenance' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Plano e Histórico de Manutenção de Equipamentos
              </h2>
              <p className="text-xs text-slate-500">
                Acompanhamento de revisões preventivas e reparações corretivas com registo de custos e próximas datas.
              </p>
            </div>
            <button
              onClick={() => handleOpenMaintenanceModal()}
              className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-xl transition"
            >
              <Wrench size={16} />
              Registar Manutenção
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Equipamento</th>
                    <th className="py-3 px-4">Tipo</th>
                    <th className="py-3 px-4">Data Manutenção</th>
                    <th className="py-3 px-4">Próxima Revisão</th>
                    <th className="py-3 px-4">Executor / Empresa</th>
                    <th className="py-3 px-4">Custo (Kz)</th>
                    <th className="py-3 px-4">Descrição</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {itemMaintenances.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        Nenhum registo de manutenção efetuado até ao momento.
                      </td>
                    </tr>
                  ) : (
                    itemMaintenances.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                          <span className="font-mono text-xs text-blue-600 block">{m.itemCode}</span>
                          {m.itemName}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 text-xs font-semibold rounded ${
                            m.type === 'preventiva' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {m.type.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs">
                          {new Date(m.maintenanceDate).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-blue-600">
                          {m.nextMaintenanceDate ? new Date(m.nextMaintenanceDate).toLocaleDateString() : '---'}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium">{m.responsibleTechnicianOrCompany}</td>
                        <td className="py-3 px-4 font-mono font-semibold">Kz {(m.cost || 0).toLocaleString()}</td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">{m.description}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. PHYSICAL AUDIT VIEW */}
      {activeSubTab === 'physical_audit' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <QrCode className="text-purple-600" />
                Sessão de Inventário Físico & Auditoria por QR Code
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Realize contagens físicas no armazém e compare automaticamente com os valores teóricos no ERP Ama Tec.
              </p>
            </div>

            <button
              onClick={() => setShowPhysicalAuditModal(true)}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-xl transition shadow-md shadow-purple-500/20"
            >
              <Plus size={18} />
              Iniciar Sessão de Contagem
            </button>
          </div>

          {/* Past sessions list */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              Histórico de Sessões de Auditoria Física
            </h3>

            {physicalInventorySessions.length === 0 ? (
              <div className="py-12 text-center text-slate-500 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                Nenhuma sessão de contagem física registada. Clique em "Iniciar Sessão de Contagem" para auditoria.
              </div>
            ) : (
              physicalInventorySessions.map((s) => (
                <div key={s.id} className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{s.title}</div>
                    <div className="text-xs text-slate-500 font-mono mt-1">
                      Código: {s.sessionCode} | Início: {new Date(s.startedAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-800">
                      {s.status.toUpperCase()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* MODAL 1: ADD / EDIT INVENTORY ITEM */}
      <AnimatePresence>
        {showAddEditModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-8"
            >
              <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                <h3 className="font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                  <Boxes className="text-blue-600" />
                  {selectedItemForEdit ? 'Editar Item de Inventário' : 'Novo Bem / Item no Inventário'}
                </h3>
                <button
                  onClick={() => setShowAddEditModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSaveItemSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Código do Bem / Item *
                    </label>
                    <input
                      type="text"
                      required
                      value={itemFormData.code || ''}
                      onChange={(e) => setItemFormData({ ...itemFormData, code: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-white"
                      placeholder="Ex: FERR-0012, PAT-004"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Tipo de Inventário / Classificação *
                    </label>
                    <select
                      value={itemFormData.inventoryType || 'INTERNO'}
                      onChange={(e) => setItemFormData({ ...itemFormData, inventoryType: e.target.value as InventoryType })}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold text-slate-900 dark:text-white"
                    >
                      <option value="INTERNO">🛠️ Ferramenta / Material de Trabalho Interno</option>
                      <option value="PATRIMONIO">🏛️ Património / Activo da Empresa</option>
                      <option value="CONSUMIVEL_INTERNO">📦 Material de Consumo Interno</option>
                      <option value="TECNICO">🔬 Peça Técnica para Serviços</option>
                      <option value="COMERCIAL">🏷️ Produto Comercial para Venda</option>
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Nome / Descrição do Bem ou Artigo *
                    </label>
                    <input
                      type="text"
                      required
                      value={itemFormData.name || ''}
                      onChange={(e) => setItemFormData({ ...itemFormData, name: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-900 dark:text-white"
                      placeholder="Ex: Multímetro Digital Fluke 87V / Cadeira de Escritório Ergonómica"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Categoria
                    </label>
                    <input
                      type="text"
                      value={itemFormData.category || ''}
                      onChange={(e) => setItemFormData({ ...itemFormData, category: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      placeholder="Ex: Ferramentas / Informática / Mobiliário"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Marca / Fabricante
                    </label>
                    <input
                      type="text"
                      value={itemFormData.brand || ''}
                      onChange={(e) => setItemFormData({ ...itemFormData, brand: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Modelo
                    </label>
                    <input
                      type="text"
                      value={itemFormData.model || ''}
                      onChange={(e) => setItemFormData({ ...itemFormData, model: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Número de Série (S/N)
                    </label>
                    <input
                      type="text"
                      value={itemFormData.serialNumber || ''}
                      onChange={(e) => setItemFormData({ ...itemFormData, serialNumber: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Quantidade
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={itemFormData.quantity || 1}
                      onChange={(e) => setItemFormData({ ...itemFormData, quantity: parseInt(e.target.value, 10) || 1 })}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Unidade de Medida
                    </label>
                    <select
                      value={itemFormData.unitOfMeasure || 'un'}
                      onChange={(e) => setItemFormData({ ...itemFormData, unitOfMeasure: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    >
                      <option value="un">un (Unidade)</option>
                      <option value="caixa">caixa (Caixa)</option>
                      <option value="jogo">jogo (Conjunto/Jogo)</option>
                      <option value="m">m (Metro)</option>
                      <option value="kg">kg (Quilograma)</option>
                      <option value="litro">litro (Litro)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Valor Unitário de Aquisição (Kz)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={itemFormData.unitValue || 0}
                      onChange={(e) => setItemFormData({ ...itemFormData, unitValue: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Localização Física *
                    </label>
                    <input
                      type="text"
                      required
                      value={itemFormData.location || ''}
                      onChange={(e) => setItemFormData({ ...itemFormData, location: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      placeholder="Ex: Oficina Central, Sala 02, Viatura LD-12-34-AA"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Departamento
                    </label>
                    <input
                      type="text"
                      value={itemFormData.department || ''}
                      onChange={(e) => setItemFormData({ ...itemFormData, department: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      placeholder="Ex: Manutenção Técnica / Administração"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Estado Atual do Item
                    </label>
                    <select
                      value={itemFormData.state || 'disponivel'}
                      onChange={(e) => setItemFormData({ ...itemFormData, state: e.target.value as InventoryItemState })}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-900 dark:text-white"
                    >
                      <option value="disponivel">Disponível</option>
                      <option value="em_uso">Em Uso</option>
                      <option value="atribuido">Atribuído a Funcionário</option>
                      <option value="em_manutencao">Em Manutenção</option>
                      <option value="danificado">Danificado</option>
                    </select>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAddEditModal(false)}
                    className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md transition"
                  >
                    Guardar no Inventário
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 2: ASSIGN TOOL/EQUIPMENT */}
      <AnimatePresence>
        {showAssignModal && selectedItemForAssign && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-8"
            >
              <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                <h3 className="font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                  <UserCheck className="text-emerald-600" />
                  Atribuir Responsável por Bem / Ferramenta
                </h3>
                <button
                  onClick={() => setShowAssignModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleAssignSubmit} className="p-6 space-y-4">
                <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-xl border border-blue-200 dark:border-blue-900">
                  <div className="font-mono text-xs text-blue-600 font-bold">{selectedItemForAssign.code}</div>
                  <div className="font-bold text-slate-900 dark:text-white">{selectedItemForAssign.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">Local Atual: {selectedItemForAssign.location}</div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo de Responsável *
                  </label>
                  <select
                    value={assignFormData.assignedToType}
                    onChange={(e) => setAssignFormData({ ...assignFormData, assignedToType: e.target.value as any })}
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-semibold"
                  >
                    <option value="tecnico">Técnico / Colaborador Individual</option>
                    <option value="departamento">Departamento / Área Interna</option>
                    <option value="viatura">Viatura da Empresa</option>
                    <option value="oficina">Oficina / Posto de Trabalho</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nome do Responsável / Colaborador *
                  </label>
                  {employees.length > 0 ? (
                    <select
                      value={assignFormData.assignedToName}
                      onChange={(e) => {
                        const emp = employees.find((x) => x.name === e.target.value);
                        setAssignFormData({
                          ...assignFormData,
                          assignedToName: e.target.value,
                          assignedToId: emp?.id || '',
                        });
                      }}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-medium"
                    >
                      <option value="">-- Selecione o Colaborador da Lista --</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.name}>
                          {emp.name} ({emp.role || 'Colaborador'})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      required
                      placeholder="Nome do responsável"
                      value={assignFormData.assignedToName}
                      onChange={(e) => setAssignFormData({ ...assignFormData, assignedToName: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Data de Entrega / Início de Guarda
                  </label>
                  <input
                    type="date"
                    required
                    value={assignFormData.deliveryDate}
                    onChange={(e) => setAssignFormData({ ...assignFormData, deliveryDate: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Observações do Termo de Responsabilidade
                  </label>
                  <textarea
                    rows={2}
                    value={assignFormData.notes}
                    onChange={(e) => setAssignFormData({ ...assignFormData, notes: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    placeholder="Ex: Entregue com mala de transporte e acessórios completos em bom estado."
                  />
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAssignModal(false)}
                    className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-400"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md transition"
                  >
                    Confirmar Atribuição
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 3: RETURN TOOL */}
      <AnimatePresence>
        {showReturnModal && selectedAssignmentForReturn && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-8"
            >
              <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                <h3 className="font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                  <RotateCcw className="text-amber-600" />
                  Devolução / Recolha de Ferramenta
                </h3>
                <button
                  onClick={() => setShowReturnModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleReturnSubmit} className="p-6 space-y-4">
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-900">
                  <div className="font-mono text-xs text-amber-700 font-bold">{selectedAssignmentForReturn.itemCode}</div>
                  <div className="font-bold text-slate-900 dark:text-white">{selectedAssignmentForReturn.itemName}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    Atribuído a: <strong>{selectedAssignmentForReturn.assignedToName}</strong> em {new Date(selectedAssignmentForReturn.deliveryDate).toLocaleDateString()}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Data de Devolução
                  </label>
                  <input
                    type="date"
                    required
                    value={returnFormData.returnDate}
                    onChange={(e) => setReturnFormData({ ...returnFormData, returnDate: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Estado do Bem na Devolução
                  </label>
                  <select
                    value={returnFormData.returnState}
                    onChange={(e) => setReturnFormData({ ...returnFormData, returnState: e.target.value as any })}
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-medium"
                  >
                    <option value="disponivel">Disponível (Em Bom Estado)</option>
                    <option value="em_manutencao">Necessita de Manutenção / Revisão</option>
                    <option value="danificado">Danificado</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Observações de Devolução
                  </label>
                  <textarea
                    rows={2}
                    value={returnFormData.returnObservations}
                    onChange={(e) => setReturnFormData({ ...returnFormData, returnObservations: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    placeholder="Registe condições físicas ou notas de verificação na devolução..."
                  />
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowReturnModal(false)}
                    className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-400"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-md transition"
                  >
                    Confirmar Devolução
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 4: QR CODE ETIQUETA */}
      <AnimatePresence>
        {showQrModal && selectedItemForQr && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 text-center space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <QrCode size={18} className="text-purple-600" />
                  Etiqueta QR Code de Património
                </h3>
                <button
                  onClick={() => setShowQrModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                <div className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider mb-1">
                  {mergeWithOfficialCompanyInfo(companyInfo).name}
                </div>
                {generatedQrCodeUrl ? (
                  <img src={generatedQrCodeUrl} alt="QR Code" className="w-36 h-36 mx-auto my-2 rounded-lg shadow-sm" />
                ) : (
                  <div className="w-36 h-36 mx-auto my-2 bg-slate-200 flex items-center justify-center text-xs">
                    Gerando QR...
                  </div>
                )}
                <div className="font-mono text-lg font-bold text-slate-900 dark:text-white">
                  {selectedItemForQr.code}
                </div>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                  {selectedItemForQr.name}
                </div>
                <div className="text-xs text-slate-500 mt-2 text-left space-y-0.5 border-t border-slate-200 dark:border-slate-700 pt-2">
                  <div><strong>Local:</strong> {selectedItemForQr.location}</div>
                  <div><strong>Responsável:</strong> {selectedItemForQr.currentResponsibleName || 'Armazém'}</div>
                  <div><strong>S/N:</strong> {selectedItemForQr.serialNumber || 'N/A'}</div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  onClick={handlePrintQrTag}
                  className="w-full py-2 px-4 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-xl transition flex items-center justify-center gap-1.5 shadow"
                >
                  <Printer size={16} />
                  Imprimir Etiqueta
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 5: REGISTAR MANUTENÇÃO */}
      <AnimatePresence>
        {showMaintenanceModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-8"
            >
              <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                <h3 className="font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                  <Wrench className="text-amber-600" />
                  Registar Manutenção de Equipamento
                </h3>
                <button
                  onClick={() => setShowMaintenanceModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleMaintenanceSubmit} className="p-6 space-y-4">
                {!selectedItemForMaintenance && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Selecione o Equipamento *
                    </label>
                    <select
                      value={maintenanceFormData.itemId}
                      onChange={(e) => setMaintenanceFormData({ ...maintenanceFormData, itemId: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-medium"
                    >
                      <option value="">-- Selecione do Inventário --</option>
                      {inventoryItems.map((i) => (
                        <option key={i.id} value={i.id}>
                          [{i.code}] {i.name} ({i.location})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Tipo de Manutenção
                    </label>
                    <select
                      value={maintenanceFormData.type}
                      onChange={(e) => setMaintenanceFormData({ ...maintenanceFormData, type: e.target.value as any })}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    >
                      <option value="preventiva">Preventiva</option>
                      <option value="corretiva">Corretiva</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Custo da Manutenção (Kz)
                    </label>
                    <input
                      type="number"
                      value={maintenanceFormData.cost}
                      onChange={(e) => setMaintenanceFormData({ ...maintenanceFormData, cost: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Técnico ou Empresa Responsável
                  </label>
                  <input
                    type="text"
                    required
                    value={maintenanceFormData.responsibleTechnicianOrCompany}
                    onChange={(e) => setMaintenanceFormData({ ...maintenanceFormData, responsibleTechnicianOrCompany: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Descrição dos Serviços Realizados
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={maintenanceFormData.description}
                    onChange={(e) => setMaintenanceFormData({ ...maintenanceFormData, description: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    placeholder="Especifique a substituição de peças, calibração ou testes efetuados..."
                  />
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowMaintenanceModal(false)}
                    className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-400"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-md transition"
                  >
                    Guardar Manutenção
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
