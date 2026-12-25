import { Timestamp } from 'firebase/firestore';

export interface AssignedTechnician {
  id?: string;
  name: string;
  role: string;
  percentage: number;
  photoUrl?: string;
}

export type OSStatus = 'aberto' | 'diagnostico' | 'aprovacao' | 'orcamento' | 'aguardando_aprovacao' | 'aprovado' | 'concluido' | 'entrada' | 'reparacao' | 'teste' | 'restrito' | 'entrega' | 'aguardando_peca' | 'irreparavel' | 'pronto' | 'entregue' | 'sem_reparacao' | 'garantia';

export interface Branch {
  id: string;
  idempotencyKey?: string;
  name: string;
  code: string;
  province?: string;
  city?: string;
  address?: string;
  phone?: string;
  manager?: string;
  status: 'active' | 'inactive';
  isMain?: boolean;
  createdAt: string;
}

export interface StockTransfer {
  id: string;
  fromBranchId: string;
  toBranchId: string;
  productId: string;
  quantity: number;
  status: 'pending' | 'completed' | 'cancelled';
  createdAt: string;
  createdBy: string;
}

export type FunnelStage = 'prospeccao' | 'qualificacao' | 'proposta' | 'negociacao' | 'fechado_ganho' | 'fechado_perdido';

export interface LeadInteraction {
  id: string;
  type: 'note' | 'call' | 'email' | 'meeting';
  content: string;
  date: string;
  createdBy: string;
}

export interface LeadTask {
  id: string;
  title: string;
  dueDate: string;
  completed: boolean;
}

export interface Lead {
  id: string;
  name: string;
  company?: string;
  email: string;
  phone: string;
  stage: FunnelStage;
  value?: number;
  expectedCloseDate?: string;
  source?: string;
  notes?: string;
  interactions?: LeadInteraction[];
  tasks?: LeadTask[];
  assignedTo?: string;
  createdAt: string;
}

export interface TermsAcceptance {
  id: string;
  clientId: string;
  version: string;
  acceptedAt: string;
  ipAddress: string;
  userAgent: string;
}

export interface Client {
  id: string;
  branchId?: string;
  name: string;
  email: string;
  phone: string;
  whatsapp: string;
  nif: string;
  clientType: 'singular' | 'empresa' | 'empresarial';
  responsibleName?: string;
  province: string;
  neighborhood: string;
  city?: string;
  address: string;
  location?: { lat: number; lng: number };
  observations?: string;
  notes?: string;
  phoneNormalized?: string;
  accessPin?: string;
  has_accepted_terms?: boolean;
  last_terms_version?: string;
  isTestData?: boolean;
  isSimulated?: boolean;
  createdAt: string;
}

export interface Equipment {
  id: string;
  clientId: string;
  clienteId?: string; // Support alternative naming for client relation
  type: string;
  brand: string;
  model: string;
  serialNumber: string;
  condition: string;
  observations?: string;
  repairHistory: string[];
  imageUrl?: string;
  photos?: string[];
  preventiveMaintenanceEnabled?: boolean;
  maintenanceIntervalMonths?: number;
  lastMaintenanceDate?: string;
  nextMaintenanceDate?: string;
  createdAt?: any; // Creation timestamp
  dataEntrada?: any; // Alternative entry date
}

export interface ServiceLog {
  id: string;
  serviceOrderId: string;
  action: string;
  details?: string;
  diagnosis?: string;
  photos?: string[];
  partsUsed?: string[];
  fromStatus?: string;
  toStatus?: string;
  timeSpentInPreviousStatusMs?: number;
  materialsUsed?: { name: string; quantity: number }[];
  userId: string;
  userName?: string;
  createdAt: any;
}

export interface ServiceImage {
  id: string;
  serviceOrderId: string;
  url: string;
  type: 'before' | 'after';
  createdAt: string;
}

export interface TechActivity {
  id: string;
  technicianName: string;
  technicianId?: string;
  date: string; // ISO string
  type: 'observation' | 'diagnosis' | 'test' | 'part_replacement' | 'other';
  description: string;
  photos?: string[];
}

export interface AdditionalEquipmentItem {
  id?: string;
  equipmentId?: string;
  equipmentName?: string;
  equipmentType?: string;
  brand?: string;
  model?: string;
  serialNumber?: string;
  equipmentCondition?: string;
  reportedDefect?: string;
  accessories?: string;
  notes?: string;
}

export type NegotiationState = 
  | 'sem_negociacao'
  | 'proposta_enviada'
  | 'em_analise'
  | 'contraproposta'
  | 'aceite_cliente'
  | 'aceite_empresa'
  | 'recusada'
  | 'cancelada'
  | 'expirada'
  | 'pagamento_comprovativo_enviado';

export interface NegotiationHistoryEntry {
  date: string;
  type: 'client_proposal' | 'company_proposal' | 'approval' | 'rejection' | 'aceite_cliente' | 'aceite_empresa' | 'recusa' | 'payment_proof_submitted';
  value?: number;
  previousValue?: number;
  newValue?: number;
  reason?: string;
  by: string;
  negotiationState?: NegotiationState;
}

export type StockConditionClass =
  | 'novo'
  | 'usado'
  | 'recuperado'
  | 'recondicionado'
  | 'danificado'
  | 'inutilizado';

export interface OSCostBreakdown {
  laborCost?: number;
  partsCostNew?: number;
  partsCostUsed?: number;
  partsCostRecovered?: number;
  transportCost?: number;
  travelCost?: number;
  consumablesCost?: number;
  externalServicesCost?: number;
  otherDirectCost?: number;
}

export interface OSIndirectCostBreakdown {
  energy?: number;
  rent?: number;
  equipmentDepreciation?: number;
  administrative?: number;
  other?: number;
}

export interface OSRevenueBreakdown {
  diagnosisRevenue?: number;
  repairRevenue?: number;
  maintenanceRevenue?: number;
  installationRevenue?: number;
  partsSaleRevenue?: number;
  additionalServicesRevenue?: number;
}

export interface OSCostHistoryEntry {
  id?: string;
  date: string;
  by: string;
  byUserId?: string;
  category?: string;
  previousTotalCost: number;
  newTotalCost: number;
  reason: string;
}

export interface ServiceOrder {
  id: string;
  companyId?: string;
  osNumber?: string;
  secureToken?: string;
  accessCode?: string;
  budgetStatus?: 'pending' | 'approved' | 'rejected' | 'negotiating' | 'proposta_enviada' | 'contraproposta' | 'aceite_cliente' | 'aceite_empresa' | 'recusada' | 'sem_negociacao';
  negotiationState?: NegotiationState;
  suggestedBudget?: number;
  originalBudget?: number;
  counterAmount?: number;
  finalApprovedAmount?: number;
  negotiationReason?: string;
  negotiationHistory?: NegotiationHistoryEntry[];
  phoneLast4?: string;
  branchId?: string;
  clientId: string;
  clientName?: string;
  equipmentId?: string;
  equipmentName?: string;
  paymentStatus?: string;
  proofOfPaymentUrl?: string;
  paymentProofSubmittedAt?: string;
  paymentMethod?: string;
  paymentAmount?: number;
  paymentDate?: string;
  transactionReference?: string;
  paymentNotes?: string;
  technicalName?: string;
  equipmentType: string;
  brand: string;
  model: string;
  serialNumber: string;
  problem?: string;
  diagnosis?: string;
  total?: number;
  equipmentCondition: string;
  reportedDefect: string; // "problem"
  accessories?: string; // Acessórios deixados (e.g. carregador, cabo, capa)
  password?: string; // Senha/PIN de desbloqueio do ecrã/sistema
  isWarrantyReturn?: boolean; // Se é uma devolução de garantia de reparação anterior
  qcPassed?: boolean; // Se o dispositivo passou no controle de qualidade final
  technicalDiagnosis?: string; // "diagnosis"
  solution?: string;
  observations?: string;
  priority?: string;
  serviceType?: string;
  serviceLocation?: 'sede' | 'externo' | 'domicilio';
  serviceCategory?: 'diagnostico' | 'reparacao' | 'manutencao' | 'instalacao' | 'garantia' | 'outro';
  partsUsed: {
    partId: string;
    name?: string;
    quantity: number;
    price: number;
    acquisitionCost?: number;
    conditionClass?: StockConditionClass;
    requisitionId?: string;
  }[];
  technician: string;
  secondaryTechnician?: string;
  team?: AssignedTechnician[];
  cost: number;
  priceCharged: number; // "total"
  estimatedCost?: number;
  finalCost?: number;
  estimatedInternalCost?: number;
  costBreakdown?: OSCostBreakdown;
  indirectCostAllocated?: number;
  indirectBreakdown?: OSIndirectCostBreakdown;
  revenueBreakdown?: OSRevenueBreakdown;
  costHistory?: OSCostHistoryEntry[];
  invoiced?: boolean;
  invoiceId?: string;
  invoiceNumber?: string;
  invoicedAt?: string;
  status: OSStatus;
  warrantyStatus?: 'in_warranty' | 'out_of_warranty' | 'voided';
  warrantyDays?: number;
  imageUrl?: string;
  photos?: string[];
  createdAt: string;
  updatedAt: string;
  technicalReportId?: string;
  additionalEquipments?: AdditionalEquipmentItem[];
  checkInAt?: string;
  checkOutAt?: string;
  diagnosisCompletedAt?: string;
  delayJustification?: string;
  procedureComplianceScore?: number;
  reportOrganizationScore?: number;
  clientRating?: number;
  expectedCompletionDate?: string;
  isTestData?: boolean;
  isSimulated?: boolean;
}

export interface TechnicalReport {
  id: string;
  orderId: string;
  clientId: string;
  clientName: string;
  date: string;
  equipmentType: string;
  brand: string;
  model: string;
  serialNumber?: string;
  reportedDefect: string;
  technicalDiagnosis: string;
  cause?: string;
  solution: string;
  status: 'reparado' | 'pendente' | 'irreparavel' | 'finalizado';
  budgetStatus?: 'pending' | 'approved' | 'rejected';
  recommendation?: string;
  budget?: number;
  technician: string;
  attendant?: string;
  partsPurchased?: { name: string; cost: number; supplier: string }[];
  progressNotes?: string;
  activities?: TechActivity[];
  clientVisible?: boolean;
  createdAt: string;
}

export type StockMovementType =
  | 'in'
  | 'out'
  | 'adjustment'
  | 'requisition'
  | 'return'
  | 'transfer'
  | 'damage_writeoff'
  | 'inventory_audit';

export interface StockMovement {
  id: string;
  branchId?: string;
  itemId: string;
  itemName: string;
  type: StockMovementType;
  quantity: number;
  previousQuantity: number;
  newQuantity: number;
  reason: string;
  serviceOrderId?: string;
  requisitionId?: string;
  conditionClass?: StockConditionClass;
  isOverride?: boolean;
  overrideReason?: string;
  createdAt: string;
  createdBy: string;
}

export interface StockCompatibilityRule {
  equipmentType?: string;
  brand: string;
  model?: string;
  serialPattern?: string;
}

export interface StockItem {
  id: string;
  branchId?: string;
  internalCode?: string;
  name: string;
  brand: string;
  manufacturer?: string;
  model?: string;
  referenceCode?: string;
  type: string;
  category?: string;
  quantity: number;
  minQuantity: number;
  maxQuantity?: number;
  purchasePrice: number;
  sellingPrice: number;
  resalePrice?: number;
  itemType: 'part' | 'scrap' | 'material_empresa' | 'componente';
  conditionClass?: StockConditionClass;
  compatibleEquipments?: StockCompatibilityRule[];
  supplierId?: string;
  supplierName?: string;
  supplierNif?: string;
  location?: string;
  warrantyMonths?: number;
  itemState?: 'ativo' | 'inativo' | 'obsoleto';
  lastMovementAt?: string;
  imageUrl?: string;
  imagePath?: string;
  isTestData?: boolean;
  isSimulated?: boolean;
}

export type StockRequisitionStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'dispatched'
  | 'returned'
  | 'partially_returned';

export interface StockRequisition {
  id: string;
  companyId?: string;
  branchId?: string;
  requisitionNumber: string;
  serviceOrderId: string;
  osNumber?: string;
  partId: string;
  partName: string;
  conditionClass?: StockConditionClass;
  quantityRequested: number;
  quantityApproved?: number;
  quantityReturned?: number;
  requestedByUid: string;
  requestedByName: string;
  approvedByUid?: string;
  approvedByName?: string;
  approvedAt?: string;
  dispatchedAt?: string;
  returnedAt?: string;
  returnCondition?: StockConditionClass;
  status: StockRequisitionStatus;
  notes?: string;
  rejectionReason?: string;
  unitAcquisitionCost?: number;
  unitSellingPrice?: number;
  createdAt: string;
  updatedAt: string;
  isTestData?: boolean;
  isSimulated?: boolean;
}

export type CostCenter =
  | 'Assistência Técnica'
  | 'Oficina'
  | 'Administrativo'
  | 'Comercial'
  | 'Logística'
  | 'Stock'
  | 'RH'
  | 'Filial'
  | 'Projeto';

export interface Transaction {
  id: string;
  branchId?: string;
  type: 'income' | 'expense' | 'receita' | 'despesa' | 'transfer_in' | 'transfer_out';
  description: string;
  originalDescription?: string;
  amount: number;
  date: string;
  time?: string;
  category: string;
  subcategory?: string;
  costCenter?: CostCenter | string;
  paymentMethod?: string;
  stockItemId?: string;
  source?: 'venda' | 'servico' | 'outros';
  expenseType?: 'transporte' | 'combustivel' | 'alimentacao' | 'aluguel' | 'salario' | 'stock' | 'outros' | string;
  marketType?: 'formal' | 'informal' | 'online';
  clientId?: string;
  clientName?: string;
  supplierId?: string;
  supplierName?: string;
  serviceOrderId?: string;
  reference?: string;
  attachmentUrl?: string;
  notes?: string;
  responsibleUserId?: string;
  responsibleUserName?: string;
  sourceType?: 'serviceOrder' | 'pos' | 'receivable' | 'payable' | 'supplier_invoice' | 'invoice' | 'customer_advance' | 'manual';
  sourceId?: string;
  supplierInvoiceId?: string;
  fromAccountId?: string;
  toAccountId?: string;
  documentNumber?: string;
  status?: 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled' | 'estornado' | 'anulado' | 'cancelado';
  isIvaDeductible?: boolean;
  attachment?: string;
  attachmentName?: string;
  isRetentionApplied?: boolean;
  retentionAmount?: number;
  invoiceId?: string;
  invoiceIdSource?: 'checkout' | 'backfill-auto' | string;
  // Account & Idempotency Integration
  accountId?: string; // e.g., 'conta_empresarial', 'conta_gestao_operacional'
  destinationAccountId?: string;
  paymentId?: string; // Unique payment identifier to ensure idempotency (1 Sale -> 1 Invoice -> 1 Payment -> 1 Transaction)
  saleId?: string; // Link to Sale / POS / CRM
  saleRef?: string;
  transferId?: string; // Link to AccountTransfer
  direction?: 'in' | 'out';
  isInternalTransfer?: boolean; // When true, excluded from DRE/Revenue/Expense calculations to prevent artificial inflation
  isLockedForAudit?: boolean; // When true after daily cash reconciliation, locked against direct mutations
  reconciledSessionId?: string;
  reconciledAt?: string;
  isTestData?: boolean;
  isSimulated?: boolean;
  approvalStatus?: 'pending_approval' | 'approved' | 'rejected';
  approvedBy?: string;
  approvedAt?: string;
  companyId?: string;
  isReversal?: boolean;
  reversesTransactionId?: string;
  originalTransactionId?: string;
  reversalTransactionId?: string;
  reversalReason?: string;
  reversed?: boolean;
  reversedAt?: any;
  reversedBy?: string;
  // Account correction audit fields
  accountPreviousValue?: string;
  accountCorrectedBy?: string;
  accountCorrectedAt?: string;
  accountCorrectionReason?: string;
}

export interface FinancialAccount {
  id: string;
  name: string;
  type: 'empresarial' | 'gestao_operacional' | 'caixa_pdv' | 'banco' | 'outra';
  accountNumber?: string;
  bankName?: string;
  currency: string; // 'AOA'
  status: 'active' | 'inactive';
  openingBalance: number;
  currentBalance: number;
  isInternal: boolean;
  isDefaultCashAccount?: boolean;
  isDefaultExpressAccount?: boolean;
  isDefaultBankTransferAccount?: boolean;
  branchId?: string;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
}

export interface AccountTransfer {
  id: string;
  sourceAccountId: string;
  sourceAccountName: string;
  destinationAccountId: string;
  destinationAccountName: string;
  amount: number;
  date: string;
  reason: string;
  observations?: string;
  attachment?: string;
  sourceTransactionId?: string;
  destinationTransactionId?: string;
  status: 'completed' | 'cancelled';
  createdBy?: string;
  createdByName?: string;
  createdAt: string;
  branchId?: string;
  isTestData?: boolean;
}

export interface CashReconciliationSession {
  companyId?: string;
  id: string;
  accountId: string;
  accountName: string;
  sessionCode: string;
  openedBy?: string;
  openedByName?: string;
  openingDate: string;
  closingDate: string;
  closedBy?: string;
  closedByName?: string;
  openingBalance: number;
  totalCashIncome: number;
  totalCashExpenses: number;
  totalTransfersIn: number;
  totalTransfersOut: number;
  expectedCashBalance: number;
  countedCashBalance: number;
  difference: number;
  differenceReason?: string;
  adjustmentTransactionId?: string;
  totalExpressIn?: number;
  totalBankTransferIn?: number;
  totalCardIn?: number;
  status: 'open' | 'closed' | 'adjusted';
  requestedFinalStatus?: 'closed' | 'adjusted';
  recoveredAt?: string;
  recoveredBy?: string;
  recoveredByUid?: string | null;
  recoveredTransactions?: number;
  notes?: string;
  branchId?: string;
  isTestData?: boolean;
  createdAt: string;
}

export interface OnlinePurchase {
  id: string;
  description: string;
  amount: number;
  date: string;
  status: 'pendente' | 'enviado' | 'recebido' | 'cancelado';
  trackingNumber?: string;
  storeName: string;
  estimatedArrival?: string;
  createdAt: string;
  marketType?: 'online' | 'formal' | 'informal';
}

export interface Booking {
  id: string;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  clientWhatsapp?: string;
  clientCompany?: string;
  clientNif?: string;
  clientId?: string;
  serviceType?: string;
  description?: string;
  deviceType?: string;
  deviceBrand?: string;
  deviceModel?: string;
  deviceSerial?: string;
  deviceProblem?: string;
  devicePhotos?: string[];
  locationType?: 'workshop' | 'residence' | 'company' | string;
  address?: string;
  gpsCoordinates?: { lat: number; lng: number } | string;
  preferredTime?: string;
  scheduledDate?: string;
  date?: string;
  status: 'pendente' | 'confirmado' | 'em_andamento' | 'concluído' | 'cancelado' | 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
  price?: number;
  source?: 'web' | 'portal' | 'manual' | 'whatsapp' | 'woocommerce' | 'facebook' | 'instagram' | 'google' | 'qr_code' | 'reception' | 'phone' | 'direct';
  channel?: string;
  relatedScheduleId?: string;
  convertedScheduleId?: string;
  createdAt: string;
  updatedAt?: string;
  branchId?: string | null;
}

export type PaymentMethod = 'Dinheiro em espécie' | 'Transferência bancária' | 'Pagamento por multicaixa Express' | 'Multicaixa' | 'Cash' | 'TPA';
export type InvoiceStatus = 'pendente' | 'pago' | 'cancelado' | 'rascunho' | 'emitido' | 'anulado' | 'convertida' | 'parcialmente_paga' | 'paid';
export type InvoiceType = 'Fatura final' | 'Fatura Recibo' | 'Pro forma' | 'Recibo' | 'Nota de Crédito' | 'Nota de Débito' | 'Nota de Cancelamento' | 'Proforma' | 'FP';
export type InvoiceCategory = 'SRV' | 'COM';

export interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate?: number;
  discount?: number;
  total: number;
  exemptionReason?: string;
  exemptionCode?: string;
}

export interface Invoice {
  id: string;
  companyId?: string;
  branchId?: string;
  invoiceNumber?: string;
  type?: string;
  clientId: string;
  clientName: string;
  date: string;
  dueDate: string;
  status: InvoiceStatus;
  paymentMethod?: PaymentMethod;
  subtotal: number;
  convertedInvoiceId?: string;
  convertedInvoiceNumber?: string;
  cancellationNoteId?: string;
  cancellationNumber?: string;
  proformaOriginId?: string;
  isLockedForAudit?: boolean;
  locked?: boolean;
  paidAmount?: number;
  remainingBalance?: number;
  taxAmount: number;
  discountAmount: number;
  retentionAmount: number;
  retentionRate?: number;
  stampTaxAmount: number;
  totalAmount: number;
  netTotal: number;
  change?: number;
  items: InvoiceItem[];
  companyName?: string;
  companyNif?: string;
  companyAddress?: string;
  companyPhone?: string;
  companyEmail?: string;
  companyIban?: string;
  companyBankName?: string;
  observations?: string;
  createdAt: string;
  updatedAt: string;
  attendant?: string;
  hideAttendantName?: boolean;
  invoiceType: InvoiceType;
  hasRetention?: boolean;
  hasStampTax?: boolean;
  exemptionReason?: string;
  exemptionCode?: 'M10' | 'M15' | 'M00' | 'M02' | 'M04'; // AGT Exemption Codes
  discount?: number;
  taxRate?: number;
  // SAF-T (AO) Compliance fields
  invoiceNo: string; // e.g., FT 2024/1
  hash?: string; // Digital signature
  hashAnterior?: string;
  hashControl?: string; // Signature control
  assinaturaDigital?: string;
  softwareCertificateNo?: string; // AGT Software Certificate No (ex: 294/AGT/2026)
  keyVersion?: string;
  numeroSerie?: string;
  emissionDate?: string;
  cancellationReason?: string;
  systemEntryDate: string;
  clientNif?: string;
  clientAddress?: string;
  clientPhone?: string;
  relatedInvoiceId?: string;
  refInvoiceId?: string;
  refInvoiceNumber?: string;
  serviceOrderId?: string;
  osId?: string;
  osNumber?: string;
  reason?: string;
  category?: InvoiceCategory;
  isTestData?: boolean;
  isSimulated?: boolean;
}

export type EmployeeStatus =
  | 'active'
  | 'inactive'
  | 'on_leave'
  | 'activo'
  | 'suspenso'
  | 'ferias'
  | 'licenca'
  | 'desligado';

export interface EmployeeSalaryChange {
  date: string;
  previousBaseSalary: number;
  newBaseSalary: number;
  reason?: string;
  changedBy?: string;
}

export interface EmploymentHistoryEvent {
  date: string;
  type: 'admissao' | 'promocao' | 'transferencia' | 'renovacao' | 'suspensao' | 'desligamento' | 'outro';
  title: string;
  details?: string;
  by?: string;
}

export interface Employee {
  id: string;
  companyId?: string;
  branchId?: string;
  userId?: string;
  name: string;
  role: string;
  function: string;
  phone?: string;
  email?: string;
  nif?: string;
  biNumber?: string;
  inssNumber?: string;
  address?: string;
  birthDate?: string;
  gender?: string;
  maritalStatus?: string;
  department?: string;
  departmentId?: string;
  jobRoleId?: string;
  workScheduleId?: string;
  specialty?: string;
  specialties?: string[];
  contractType?: string;
  allowances?: number;
  supervisorId?: string;
  supervisorName?: string;
  biUrl?: string;
  cvUrl?: string;
  otherDocuments?: string[];
  bankName?: string;
  bankAccount?: string;
  iban?: string;
  admissionDate?: string;
  contractExpirationDate?: string;
  contractUrl?: string;
  terminationDate?: string;
  terminationReason?: string;
  status: EmployeeStatus;
  photoUrl?: string;
  createdAt: string;
  updatedAt?: string;
  baseSalary?: number;
  foodSubsidy?: number;
  transportSubsidy?: number;
  housingSubsidy?: number;
  otherSubsidies?: number;
  commissionRate?: number; // % sobre a mão de obra faturada (fallback legado)
  workDays?: number; // Expected work days per month
  annualVacationDays?: number; // Dias úteis anuais (LGT padrão: 22)
  performanceRating?: number; // 1-5
  documents?: { name: string; url: string; type: string; uploadedAt?: string }[];
  training?: { name: string; date: string; status: 'completed' | 'in_progress' }[];
  salaryHistory?: EmployeeSalaryChange[];
  employmentHistory?: EmploymentHistoryEvent[];
}

export type LeaveNegotiationState =
  | 'sem_negociacao'
  | 'pedido_enviado'
  | 'em_analise'
  | 'contraproposta'
  | 'aceite_funcionario'
  | 'aceite_empresa'
  | 'recusada'
  | 'cancelada'
  | 'expirada';

export interface LeaveNegotiationHistoryEntry {
  date: string; // ISO String
  type: 'employee_request' | 'company_counter' | 'approval' | 'rejection' | 'aceite_funcionario' | 'aceite_empresa' | 'recusa';
  proposedStartDate?: string;
  proposedEndDate?: string;
  reason?: string;
  by: string; // nome do autor
  negotiationState?: LeaveNegotiationState;
}

export interface LeaveRequest {
  id: string;
  companyId?: string;
  employeeId: string;
  employeeName: string;
  startDate: string;
  endDate: string;
  type: 'vacation' | 'sick' | 'personal' | 'maternity' | 'paternity' | 'other';
  status: 'pending' | 'approved' | 'rejected';
  reason?: string;
  createdAt: string;
  updatedAt?: string;
  createdBy?: 'rh' | 'employee';
  negotiationState?: LeaveNegotiationState;
  negotiationHistory?: LeaveNegotiationHistoryEntry[];
}

export interface PerformanceReview {
  id: string;
  companyId?: string;
  employeeId: string;
  employeeName?: string;
  reviewerId: string;
  reviewerName?: string;
  period?: string;
  date: string;
  rating: number; // 1-5
  technicalQualityScore?: number;
  punctualityScore?: number;
  slaScore?: number;
  customerCareScore?: number;
  teamworkScore?: number;
  objectiveMetricsSnapshot?: {
    osCompleted?: number;
    firstTimeFixRatePct?: number;
    punctualityRatePct?: number | null;
    avgClientRating?: number | null;
    attendanceRatePct?: number | null;
  };
  comments: string;
  strengths: string[];
  improvements: string[];
  actionPlan?: string;
  employeeAcknowledged?: boolean;
  createdAt: string;
}

export type RecruitmentSource =
  | 'amatec_carreiras'
  | 'whatsapp'
  | 'facebook'
  | 'instagram'
  | 'linkedin'
  | 'tiktok'
  | 'telegram'
  | 'indicacao'
  | 'espontanea'
  | 'manual';

export interface CandidateDocument {
  id: string;
  type: 'cv' | 'bi' | 'certificado' | 'portfolio' | 'carta_recomendacao' | 'outro';
  name: string;
  storagePath?: string;
  url?: string;
  contentType?: string;
  sizeBytes?: number;
  uploadedAt: string;
}

export interface CandidateAIAnalysis {
  summary: string;
  compatibilityScore: number; // 0-100 orientativo
  strengths: string[];
  gaps: string[];
  suggestedQuestions: string[];
  humanDisclaimer: string;
  analyzedAt: string;
  model?: string;
}

export interface Candidate {
  id: string;
  companyId?: string;
  branchId?: string;
  code?: string;
  name: string;
  email: string;
  emailNormalized?: string;
  phone: string;
  phoneNormalized?: string;
  biNumber?: string;
  biNormalized?: string;
  nif?: string;
  location?: string;
  province?: string;
  address?: string;
  position: string;
  department?: string;
  status: 'applied' | 'interviewing' | 'offered' | 'hired' | 'rejected';
  educationLevel?: string;
  educationDetails?: string;
  experienceYears?: number;
  experienceSummary?: string;
  skills?: string[];
  areasOfInterest?: string[];
  resumeUrl?: string;
  resumePath?: string;
  documents?: CandidateDocument[];
  source?: RecruitmentSource;
  notes?: string;
  internalNotes?: string;
  talentPool?: {
    active: boolean;
    addedAt?: string;
    addedBy?: string;
    category?: string;
    availability?: string;
    notes?: string;
  };
  consent?: {
    accepted: boolean;
    acceptedAt?: string;
    retentionUntil?: string;
    policyVersion?: string;
  };
  aiProfileSummary?: CandidateAIAnalysis;
  convertedEmployeeId?: string;
  convertedInternshipId?: string;
  createdAt: string;
  updatedAt?: string;
  isTestData?: boolean;
}

export type AttendanceWorkMode =
  | 'sede'
  | 'campo_os'
  | 'externo'
  | 'justificada'
  | 'ferias'
  | 'formacao'
  | 'folga';

export interface Attendance {
  id: string;
  companyId?: string;
  branchId?: string;
  employeeId: string;
  employeeName: string;
  userId?: string;
  date: string; // ISO date string (YYYY-MM-DD)
  status: 'present' | 'absent' | 'late' | 'half_day';
  workMode?: AttendanceWorkMode;
  source?: 'manual' | 'geo' | 'auto_os';
  serviceOrderId?: string;
  osNumber?: string;
  scheduleId?: string;
  checkIn?: string;
  checkOut?: string;
  workedMinutes?: number;
  overtimeMinutes?: number;
  lateMinutes?: number;
  isJustified?: boolean;
  justificationDocUrl?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export type PayrollStatus = 'rascunho' | 'revisao' | 'aprovado' | 'pago' | 'paid';

export interface PayrollCalculationBreakdown {
  baseSalary: number;
  dailyRate: number;
  hourlyRate: number;
  foodSubsidyTotal: number;
  foodSubsidyExempt: number;
  foodSubsidyTaxable: number;
  transportSubsidyTotal: number;
  transportSubsidyExempt: number;
  transportSubsidyTaxable: number;
  otherSubsidies: number;
  overtimeHours: number;
  overtimeAmount: number;
  bonusPercentage: number;
  bonusAmount: number;
  commissionAmount: number;
  otherBonuses: number;
  grossSalary: number;
  inssBase: number;
  inssEmployeeRate: number;
  inssEmployee: number;
  inssEmployerRate: number;
  inssEmployer: number;
  taxableSalary: number;
  irt: number;
  absenceDeduction: number;
  lateDeduction: number;
  advanceDeduction: number;
  otherDiscounts: number;
  totalDiscounts: number;
  netSalary: number;
  totalEmployerCost: number;
  formulaSummary: string;
}

export interface Payroll {
  id: string;
  companyId?: string;
  branchId?: string;
  employeeId: string;
  employeeName: string;
  employeeNif?: string;
  employeeInssNumber?: string;
  employeeIban?: string;
  department?: string;
  jobTitle?: string;
  baseSalary: number;
  foodSubsidy: number;
  transportSubsidy: number;
  housingSubsidy?: number;
  otherSubsidies: number;
  revenueGenerated: number;
  workedDays?: number;
  absences: number;
  justifiedAbsences?: number;
  unjustifiedAbsences?: number;
  lateMinutes?: number;
  overtimeHours?: number;
  overtimeAmount?: number;
  otherBonuses?: number;
  isPunctual: boolean;
  isParticipative: boolean;
  reportQuality: number; // 1-5%
  bonusPercentage: number;
  grossSalary: number;
  commissionAmount?: number;
  commissionEntryIds?: string[];
  inssEmployee: number;
  taxableSalary: number;
  irt: number;
  netSalary: number;
  inssEmployer: number;
  otherDiscounts?: number;
  absenceDeduction?: number;
  lateDeduction?: number;
  advanceDeduction?: number;
  advanceIds?: string[];
  calculationBreakdown?: PayrollCalculationBreakdown;
  status?: PayrollStatus;
  month: string; // e.g. "2023-10"
  transactionId?: string;
  feeTransactionId?: string;
  paymentMethod?: string;
  approvedBy?: string;
  approvedAt?: string;
  paidAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export type DashboardWidget = 'motivational' | 'stats' | 'chart' | 'annual_chart' | 'alerts' | 'health';

// Remove "superadmin" from UserRole
export type UserRole = 'admin' | 'gerente' | 'caixa' | 'tecnico' | 'vendedor' | 'financeiro' | 'rh' | 'atendente' | 'gestor' | 'pending';
export type UserStatus = 'active' | 'inactive' | 'pending';

export interface Invite {
  id: string;
  email: string;
  phone?: string;
  role: UserRole;
  token: string;
  status: 'pending' | 'accepted' | 'expired';
  createdBy: string;
  createdAt: string;
  expiresAt: string;
}

export interface AppUser {
  id: string;
  branchId?: string;
  uid: string;
  name: string;
  companyId?: string;
  companyName?: string;
  email: string;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  isSuperAdmin?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  supplierType?: 'formal' | 'informal' | 'online';
  nif?: string; // Optional for informal
  bi?: string; // Bilhete de Identidade for informal
  marketLocation?: string; // e.g., Mercado do Kikolo, Roque Santeiro
  email: string;
  phone: string;
  address: string;
  category: string;
  status: 'active' | 'inactive';
  contractDate?: string; // ISO date string
  createdAt: string;
}

export interface PurchaseOrder {
  id: string;
  supplierId: string;
  supplierName: string;
  marketType?: 'formal' | 'informal' | 'online';
  items: {
    description: string;
    quantity: number;
    unitPrice: number;
    total: number;
    stockItemId?: string;
  }[];
  totalAmount: number;
  status: 'pending' | 'received' | 'cancelled';
  date: string;
  receivedAt?: string;
  createdAt: string;
}

export interface FinancialGoal {
  id: string;
  title: string;
  costCenter: string;
  category?: string;
  currentAmount: number;
  targetAmount: number;
  deadline?: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CompanyInfo {
  companyId?: string;
  name: string;
  brandName?: string;
  responsibleName?: string;
  nif: string;
  address: string;
  operationalAddress?: string;
  phone: string;
  phoneSecondary?: string;
  email: string;
  website?: string;
  iban: string;
  bankName: string;
  bank?: string;
  accountNumber?: string;
  logo?: string;
  logoUrl?: string;
  allowNegotiation?: boolean;
  taxRegime?: 'geral' | 'simplificado' | 'exclusao';
  /** Taxa de Imposto Industrial validada pelo contabilista; independente do regime de IVA. */
  industrialTaxRate?: number;
  defaultExemptionCode?: string; // código de isenção por defeito (ex.: M02, M10)
  defaultExemptionReason?: string; // motivo de isenção por defeito
  taxProvisionPercentage?: number;
  expenseApprovalThreshold?: number;
  targetExpensePercentage?: number;
  financialGoals?: FinancialGoal[];
  negotiationSettings?: {
    enabled?: boolean;
    maxDiscountPercentage?: number; // e.g. 15
    autoApproveLevel1?: number; // e.g. 5
    requireManagerLevel2?: number; // e.g. 10
  };
  webIntegration?: {
    enabled?: boolean;
    secretToken?: string;
    syncPurchases?: boolean;
    syncBookings?: boolean;
    syncClients?: boolean;
    syncTransactions?: boolean;
  };
  careersIntegration?: {
    enabled?: boolean;
    websiteBaseUrl?: string;
    autoPublishApprovedJobs?: boolean;
    allowSpontaneousApplications?: boolean;
    requireConsentCheckbox?: boolean;
    retentionMonths?: number;
    notifyRolesOnNewApplication?: string[];
    whatsappPublicNumber?: string;
  };
}

// Remove superadmin
export type Tab = 'dashboard' | 'clients' | 'equipment' | 'maintenance' | 'os' | 'stock' | 'internal_inventory' | 'finance' | 'invoices' | 'technicalReports' | 'users' | 'employees' | 'payroll' | 'attendance' | 'geo_attendance' | 'zone_intelligence' | 'online_purchases' | 'procurement' | 'suppliers' | 'audit' | 'analytics' | 'notifications' | 'settings' | 'hr' | 'schedules' | 'crm' | 'sync' | 'pos' | 'official_documents' | 'bookings' | 'occupational_health' | 'my_leaves' | 'portal_management' | 'connect' | 'internal_documents' | 'employee_portal';

export type MaintenanceFrequency = 'monthly' | 'quarterly' | 'semiannual' | 'annual' | 'custom';
export type MaintenanceContractStatus = 'active' | 'pending' | 'suspended' | 'expired' | 'cancelled';

export interface MaintenanceContract {
  id: string;
  companyId?: string;
  branchId?: string;
  contractNumber: string;
  title: string;
  clientId: string;
  clientName: string;
  equipmentIds: string[];
  equipmentSummary?: string;
  frequency: MaintenanceFrequency;
  customIntervalDays?: number;
  startDate: string;
  endDate: string;
  monthlyValue: number;
  annualValue?: number;
  slaHours?: number;
  checklistTemplate: string[];
  defaultTechnicianId?: string;
  defaultTechnicianName?: string;
  status: MaintenanceContractStatus;
  autoGenerateOS?: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  isTestData?: boolean;
  isSimulated?: boolean;
}

export interface PreventiveChecklistItem {
  item: string;
  checked: boolean;
  notes?: string;
}

export interface PreventiveMaintenanceTask {
  id: string;
  companyId?: string;
  branchId?: string;
  idempotencyKey: string;
  contractId: string;
  contractNumber?: string;
  clientId: string;
  clientName: string;
  equipmentId: string;
  equipmentName: string;
  equipmentType?: string;
  serialNumber?: string;
  scheduledDate: string;
  periodKey: string;
  status: 'scheduled' | 'in_progress' | 'completed' | 'overdue' | 'cancelled';
  checklist: PreventiveChecklistItem[];
  partsReplaced?: { partId?: string; name: string; quantity: number; cost?: number }[];
  postMaintenanceTests?: string;
  technicalNotes?: string;
  technicianId?: string;
  technicianName?: string;
  serviceOrderId?: string;
  serviceScheduleId?: string;
  cost?: number;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
  isTestData?: boolean;
  isSimulated?: boolean;
}

export interface InternalDocument {
  id: string;
  code: string;            // e.g. "NI-OFC-001"
  title: string;           // e.g. "Normas Internas da Oficina"
  category?: string;       // e.g. "Oficina", "Segurança", "RH"
  description?: string;
  fileUrl?: string;        // URL no Storage ou vazia se for norma de texto
  filePath?: string;       // Storage path: internal-documents/{companyId}/{docId}_v{version}.pdf
  version: number;         // e.g. 1, 2
  versionLabel?: string;   // e.g. "v1.0"
  active: boolean;         // true = ativo
  companyId?: string;
  createdBy: string;       // uid
  createdByName?: string;
  createdAt: any;
  updatedAt?: any;
}

export interface InternalDocumentAcknowledgement {
  id: string;              // composite key: `${documentId}_${userId}_v${version}`
  documentId: string;
  documentVersion: number;
  userId: string;
  userName: string;
  userRole: UserRole;
  companyId?: string;
  acknowledgedAt: any;
}
export interface POSShift {
  id: string;
  branchId?: string;
  operatorId: string;
  operatorName: string;
  openingDate: string;
  closingDate?: string;
  openingBalance: number;
  closingBalance?: number;
  expectedClosingBalance?: number;
  totalSalesCash: number;
  totalSalesTPA: number;
  totalSalesTransfer: number;
  totalSalesCredit: number; // Deposit/Others
  status: 'open' | 'closed';
  notes?: string;
  createdAt: any;
}


export type ScheduleLifecycleStatus =
  | 'rascunho'
  | 'pending'
  | 'pendente_confirmacao'
  | 'confirmado'
  | 'tecnico_atribuido'
  | 'em_deslocacao'
  | 'em_atendimento'
  | 'concluido'
  | 'converted'
  | 'reagendado'
  | 'cancelled'
  | 'cancelado'
  | 'cliente_ausente';

export type ScheduleOrigin =
  | 'agendamentos'
  | 'clientes'
  | 'ordem_servico'
  | 'atendente'
  | 'portal_cliente'
  | 'bookings';

export type ScheduleLocationType =
  | 'domicilio'
  | 'instalacoes_amatec'
  | 'instalacoes_cliente'
  | 'recolha_entrega';

export interface ScheduleTeamMember extends AssignedTechnician {
  isResponsible?: boolean;
  specialty?: string;
  assignmentRole?: 'responsavel' | 'membro';
}

export interface ScheduleAddressDetails {
  address?: string;
  fullAddress?: string;
  neighborhood?: string;
  municipality?: string;
  province?: string;
  landmark?: string;
  coordinates?: { lat: number; lng: number } | string | null;
  arrivalInstructions?: string;
}

export interface ScheduleStatusHistoryEntry {
  fromStatus?: string | null;
  toStatus: string;
  changedAt: string;
  timestamp?: string;
  changedByUid: string;
  changedByName: string;
  changedByRole?: string;
  reason?: string;
  notes?: string;
}

export interface SchedulePortalChangeRequest {
  requestedDate?: string;
  requestedTime?: string;
  reason: string;
  requestedAt: string;
  requestedByUid?: string;
  requestedBy?: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedByUid?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  reviewNotes?: string;
}

export interface ScheduleServiceTypeConfig {
  id: string;
  name: string;
  category: string;
  defaultDurationMinutes: number;
  allowDurationOverride?: boolean;
  active?: boolean;
  companyId?: string;
}

export interface AppNotification {
  id: string;
  companyId?: string;
  title: string;
  message: string;
  type?: string;
  category?: string;
  source?: string;
  read?: boolean;
  targetRoles?: string[];
  targetUserIds?: string[];
  clientId?: string | null;
  scheduleId?: string | null;
  createdAt: string;
}

export interface TechnicianWorkBlock {
  id: string;
  companyId?: string;
  technicianId: string;
  technicianName?: string;
  employeeId?: string;
  employeeName?: string;
  type: 'folga' | 'bloqueio' | 'feriado' | 'ausencia' | 'horario_indisponivel' | 'formacao';
  startDate: string; // ISO string
  endDate: string;   // ISO string
  reason: string;
  active?: boolean;
  createdByUid?: string;
  createdByName?: string;
  createdAt: string;
}

export interface ServiceSchedule {
  id: string;
  scheduleNumber?: string; // e.g., AG-2026/0001
  osNumber?: string;
  secureToken?: string;
  accessCode?: string;
  clientId: string;
  clientName: string;
  clientPhone?: string;
  clientAltPhone?: string;
  clientEmail?: string;
  scheduledDate: string; // ISO String (start time)
  endDate?: string;      // ISO String (end time)
  durationMinutes?: number;
  timezone?: string;     // Default: Africa/Luanda
  device: string;
  equipmentType?: string;
  equipmentBrand?: string;
  equipmentModel?: string;
  equipmentSerial?: string;
  equipmentId?: string;
  defect: string;
  desiredService?: string;
  serviceCategory?: string;
  observations: string;
  specialInstructions?: string;
  photos?: string[];
  status: ScheduleLifecycleStatus;
  createdAt: string;
  createdByUid?: string;
  createdByName?: string;
  origin?: ScheduleOrigin;
  technicianId?: string;
  technicianName?: string;
  technicianIds?: string[];
  technicianNames?: string[];
  team?: ScheduleTeamMember[];
  vehicleId?: string;
  color?: string;        // Hex color for calendar
  priority?: 'baixa' | 'normal' | 'alta' | 'urgente' | string;
  serviceType?: string;
  locationType?: ScheduleLocationType;
  location?: string;
  address?: string;
  addressDetails?: ScheduleAddressDetails;
  originBookingId?: string;
  serviceOrderId?: string;
  serviceOrderNumber?: string;
  technicianAssignmentStatus?: 'provisional' | 'confirmed';
  statusHistory?: ScheduleStatusHistoryEntry[];
  slotLockKeys?: string[];
  rescheduleCount?: number;
  rescheduledCount?: number;
  rescheduleReason?: string;
  lastRescheduledReason?: string;
  cancelReason?: string;
  cancellationReason?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  cancelledByUid?: string;
  lastRescheduledAt?: string;
  rescheduleRequest?: SchedulePortalChangeRequest | null;
  cancelRequest?: SchedulePortalChangeRequest | null;
  notificationEvents?: string[];
  availabilityOverrideReason?: string;
  availabilityConfirmedByUid?: string;
  companyId?: string;
  branchId?: string | null;
  updatedAt?: string;
  updatedByUid?: string;
  updatedByName?: string;
}
export type ViewState = 
  | { type: 'list', tab?: Tab, initialData?: any } 
  | { type: 'detail', id: string, tab?: Tab } 
  | { type: 'add', initialData?: any, tab?: Tab } 
  | { type: 'edit', id: string, tab?: Tab, initialData?: any };

export interface OfficialDocument {
  id: string;
  type: string;
  title: string;
  clientId?: string;
  osNumber?: string;
  content: string;
  createdAt: string;
  generatedBy: string;
  branchId?: string;
  pdfUrl?: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  action: string; // e.g., 'CREATE_INVOICE', 'UPDATE_OS_STATUS'
  module: 'finance' | 'inventory' | 'sales' | 'technical' | 'rh' | 'auth' | 'procurement' | 'suppliers' | 'users' | 'employees' | 'payroll' | 'attendance' | 'online_purchases' | 'notifications' | 'os' | 'clients' | 'equipment' | 'stock' | 'invoices' | 'bookings' | 'schedules' | 'settings';
  details: string;
  oldValue?: any;
  newValue?: any;
  device?: 'PC' | 'Mobile' | 'Tablet';
  timestamp: string;
}

export interface NotificationConfig {
  id: string;
  type: 'whatsapp' | 'sms' | 'email';
  trigger: 'os_status_change' | 'invoice_created' | 'payment_received' | 'os_created';
  template: string;
  enabled: boolean;
}

export type AttendanceAction = 'entrada' | 'inicio_pausa' | 'fim_pausa' | 'saida';

export interface AttendanceRecord {
  id: string;
  userId: string;
  userName: string;
  action: AttendanceAction;
  timestamp: string; // ISO String
  latitude: number;
  longitude: number;
  address: string;
  accuracy: number;
  city?: string;
  county?: string; // Município
  province?: string;
  country?: string;
  device: string;
  browser: string;
  os: string;
  isWithinGeofence: boolean;
  distanceToGeofence: number;
  expectedGeofenceId?: string;
  photoUrl?: string; // S3 or Firebase Storage URL
  justification?: string;
  status: 'valid' | 'pending_review' | 'rejected';
  createdAt: string;
}

export interface GeofenceConfig {
  id: string;
  name: string; // Escritório, Obra X
  latitude: number;
  longitude: number;
  radius: number; // in meters
  isEnabled: boolean;
}

export interface AttendanceDaySummary {
  userId: string;
  date: string; // YYYY-MM-DD
  entrada?: string;
  inicio_pausa?: string;
  fim_pausa?: string;
  saida?: string;
  totalWorkedMinutes: number;
  totalPauseMinutes: number;
  status: 'present' | 'absent' | 'incomplete';
}

// Saúde Ocupacional types
export interface OccupationalHealthRecord {
  id?: string;
  companyId?: string;
  employeeId: string;
  employeeName: string;
  bloodType?: string;
  allergies?: string;
  chronicConditions?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  workStatus: 'apto' | 'apto_restricoes' | 'inapto';
  lastEvaluationDate?: string;
  nextEvaluationDate?: string;
  updatedAt: string;
  updatedBy: string;
}

export type ASOExamType = 'admissional' | 'periodico' | 'demissional' | 'mudanca_funcao' | 'retorno_trabalho';

export interface OccupationalHealthASO {
  id?: string;
  companyId?: string;
  employeeId: string;
  employeeName: string;
  examType: ASOExamType;
  examDate: string;
  validUntil: string;
  result: 'apto' | 'apto_restricoes' | 'inapto';
  restrictions?: string;
  doctorName?: string;
  doctorRegistration?: string;
  certificateUrl?: string; // Firebase Storage URI
  createdAt: string;
  createdBy: string;
}

export interface OccupationalHealthEPI {
  id?: string;
  companyId?: string;
  employeeId: string;
  employeeName: string;
  epiName: string;
  epiType: string; // Capacete, Luvas, Óculos, Botas, etc.
  caNumber?: string;
  quantity: number;
  deliveryDate: string;
  expiryMonths: number;
  replacementDate: string;
  status: 'entregue' | 'substituido' | 'vencido';
  deliveryProofUrl?: string; // Firebase Storage URI
  confirmedByEmployee: boolean;
  confirmationDate?: string;
  createdAt: string;
  createdBy: string;
}

// Smart Health Station & Biometric Types
export type HealthMetricType = 'blood_pressure' | 'glucose' | 'oximetry' | 'temperature' | 'weight_bmi' | 'ecg';

export interface HealthReading {
  id?: string;
  companyId?: string;
  employeeId: string;
  employeeName: string;
  stationId?: string;
  stationName?: string;
  deviceId?: string;
  deviceName?: string;
  systolicBP?: number; // mmHg (e.g. 120)
  diastolicBP?: number; // mmHg (e.g. 80)
  heartRate?: number; // bpm (e.g. 72)
  glucose?: number; // mg/dL (e.g. 95)
  spo2?: number; // % (e.g. 98)
  temperature?: number; // °C (e.g. 36.6)
  weight?: number; // kg (e.g. 75.5)
  height?: number; // cm (e.g. 175)
  bmi?: number; // kg/m² (e.g. 24.6)
  ecgStatus?: 'normal' | 'arrhythmia' | 'tachycardia' | 'bradycardia' | 'inconclusive';
  riskLevel: 'normal' | 'atenção' | 'crítico';
  isTestData?: boolean;
  isSimulated?: boolean;
  notes?: string;
  timestamp: string;
  createdAt?: string;
}

export interface HealthDevice {
  id?: string;
  companyId?: string;
  name: string;
  type: HealthMetricType | 'multi_parameter';
  model: string;
  serialNumber: string;
  macAddress?: string;
  status: 'online' | 'offline' | 'calibrating' | 'error';
  batteryLevel: number;
  stationId: string;
  stationName: string;
  isSimulated: boolean;
  lastSync: string;
}

export interface HealthStation {
  id?: string;
  companyId?: string;
  name: string;
  location: string;
  branchId?: string;
  ipAddress?: string;
  activeDevicesCount: number;
  totalReadingsToday: number;
  status: 'active' | 'maintenance' | 'offline';
  lastActivity: string;
}

export interface HealthAlert {
  id?: string;
  companyId?: string;
  employeeId: string;
  employeeName: string;
  alertType: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  metricValue: string;
  thresholdValue: string;
  timestamp: string;
  resolved: boolean;
  resolvedBy?: string;
  resolvedAt?: string;
  actionTaken?: string;
  isTestData?: boolean;
  isSimulated?: boolean;
}

export interface HealthFollowUp {
  id?: string;
  companyId?: string;
  employeeId: string;
  employeeName: string;
  conditionName: string;
  protocol: string;
  doctorName: string;
  startDate: string;
  nextCheckDate: string;
  status: 'em_andamento' | 'concluido' | 'suspenso';
  notes?: string;
  createdAt: string;
}

export interface MedicalAppointment {
  id?: string;
  companyId?: string;
  employeeId: string;
  employeeName: string;
  doctorName: string;
  specialty: string;
  appointmentDate: string;
  appointmentTime: string;
  type: ASOExamType | 'consulta_geral' | 'retorno';
  status: 'agendado' | 'realizado' | 'cancelado' | 'ausente';
  location: string;
  notes?: string;
}

export interface MedicalReport {
  id?: string;
  companyId?: string;
  employeeId: string;
  employeeName: string;
  reportTitle: string;
  doctorName: string;
  issueDate: string;
  summary: string;
  recommendations: string;
  fitForWork: 'apto' | 'apto_restricoes' | 'inapto';
  documentUrl?: string;
}

export interface WellBeingScore {
  id?: string;
  companyId?: string;
  employeeId: string;
  employeeName: string;
  physicalScore: number; // 0 - 100
  mentalScore: number; // 0 - 100
  stressIndex: number; // 0 - 100
  overallScore: number; // 0 - 100
  evaluatedAt: string;
}

// Inventário Interno & Património Types
export type InventoryType = 'COMERCIAL' | 'TECNICO' | 'INTERNO' | 'PATRIMONIO' | 'CONSUMIVEL_INTERNO';

export type InventoryItemState = 
  | 'disponivel' 
  | 'em_uso' 
  | 'atribuido' 
  | 'em_manutencao' 
  | 'em_reparacao' 
  | 'danificado' 
  | 'perdido' 
  | 'extraviado' 
  | 'baixado' 
  | 'fora_de_servico' 
  | 'em_transferencia';

export interface InventoryItem {
  id: string;
  code: string; // e.g. FERR-00025, PAT-0010, CONS-0005, INV-0012
  name: string;
  category: string;
  subcategory?: string;
  inventoryType: InventoryType; // COMERCIAL | TECNICO | INTERNO | PATRIMONIO | CONSUMIVEL_INTERNO
  brand?: string;
  model?: string;
  serialNumber?: string;
  barcode?: string;
  qrCode?: string;
  acquisitionDate?: string;
  supplier?: string;
  acquisitionDoc?: string; // Documento de aquisição / nº fatura
  quantity: number;
  unitOfMeasure: string; // un, caixa, jogo, m, kg, etc.
  unitValue: number;
  totalValue: number;
  location: string; // Prateleira, Edifício, Oficina, Sala X, Viatura Y
  department?: string;
  state: InventoryItemState;
  conservationState?: 'novo' | 'bom' | 'regular' | 'mau' | 'reparacao_necessaria';
  observations?: string;
  photoUrl?: string;
  imagePath?: string;
  createdAt: string;
  updatedAt?: string;
  branchId?: string;

  // Specific for Ferramentas (INTERNO) & Património (PATRIMONIO)
  estimatedLifespanMonths?: number;
  warrantyEndDate?: string;
  useStartDate?: string;
  acquisitionValue?: number;
  currentResponsibleId?: string;
  currentResponsibleName?: string;
  currentResponsibleType?: 'funcionario' | 'tecnico' | 'departamento' | 'oficina' | 'viatura' | 'localizacao';
  
  // Specific for Consumo Interno (CONSUMIVEL_INTERNO)
  minQuantity?: number;
  maxQuantity?: number;

  // Maintenance tracking
  lastMaintenanceDate?: string;
  nextMaintenanceDate?: string;
  maintenanceIntervalMonths?: number;
}

export interface ToolAssignment {
  id: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  
  assignedToId: string; // Employee / Tech / Dept / Viatura ID
  assignedToName: string; // e.g. "Técnico João", "Oficina Técnica", "Viatura LD-00-00-AA"
  assignedToType: 'funcionario' | 'tecnico' | 'departamento' | 'oficina' | 'viatura' | 'localizacao';
  
  quantity: number;
  deliveryDate: string;
  deliveredBy: string; // User who handed it over
  deliveredByName: string;
  
  previousResponsibleName?: string;
  
  returnDate?: string;
  returnedToName?: string;
  returnReason?: string;
  returnState?: InventoryItemState;
  returnObservations?: string;
  
  status: 'active' | 'returned' | 'transferred';
  notes?: string;
  createdAt: string;
  branchId?: string;
}

export type InventoryMovementType = 
  | 'entrada'
  | 'saida'
  | 'atribuicao'
  | 'transferencia'
  | 'devolucao'
  | 'recolha'
  | 'manutencao'
  | 'reparacao'
  | 'baixa'
  | 'perda'
  | 'danificado'
  | 'furto_extravio'
  | 'ajuste';

export interface InventoryMovement {
  id: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  inventoryType: InventoryType;
  type: InventoryMovementType;
  quantity: number;
  previousQuantity: number;
  newQuantity: number;
  
  originLocation?: string;
  destinationLocation?: string;
  responsibleName?: string;
  department?: string;
  reason: string;
  observations?: string;
  
  createdAt: string;
  createdBy: string;
  createdByName: string;
  branchId?: string;
}

export interface ItemMaintenanceRecord {
  id: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  maintenanceDate: string;
  nextMaintenanceDate?: string;
  type: 'preventiva' | 'corretiva';
  responsibleTechnicianOrCompany: string;
  cost: number;
  description: string;
  statusOnCompletion: InventoryItemState;
  createdAt: string;
  createdBy: string;
  branchId?: string;
}

export interface PhysicalInventoryItemResult {
  itemId: string;
  itemCode: string;
  itemName: string;
  expectedQuantity: number;
  foundQuantity: number;
  difference: number;
  scannedQrCode?: string;
  status: 'confirmado' | 'divergente' | 'nao_encontrado' | 'em_manutencao' | 'desconhecido';
  notes?: string;
}

export interface PhysicalInventorySession {
  id: string;
  sessionCode: string;
  title: string;
  locationFilter?: string;
  departmentFilter?: string;
  categoryFilter?: string;
  inventoryTypeFilter?: InventoryType | 'TODOS';
  
  totalExpectedItems: number;
  totalFoundItems: number;
  totalMissingItems: number;
  totalUnregisteredItems: number;
  hasDivergences: boolean;
  
  itemsResults: PhysicalInventoryItemResult[];
  
  status: 'em_andamento' | 'concluido' | 'cancelado';
  startedAt: string;
  completedAt?: string;
  createdBy: string;
  createdByName: string;
  notes?: string;
  branchId?: string;
}

export interface Zone {
  id: string;
  name: string;
  center: { lat: number; lng: number };
  radiusKm: number;
  centerSource: 'public_geocode' | 'manual_pin';
  comunaId: string;
  companyId?: string;
  branchId?: string;
  createdAt: string;
  createdByUid?: string;
  createdByName?: string;
  updatedAt?: string;
  updatedByUid?: string;
  updatedByName?: string;
}

export interface ZoneAnalytics {
  id: string;
  zoneId: string;
  companyId?: string;
  branchId?: string;
  totalServiceOrders: number;
  totalUniqueClients: number;
  equipmentTypeCounts: Record<string, number>;
  brandCounts: Record<string, number>;
  budgetStatusCounts: Record<string, number>;
  averageServiceValue: number;
  isEligibleForReport: boolean;
  lastCalculatedAt: string;
  matchedByGpsCount?: number;
  matchedByTextCount?: number;
  excludedOrdersCount?: number;
  serviceOrdersCount?: number;
  bookingsCount?: number;
  schedulesCount?: number;
  channelCounts?: Record<string, number>;
}

export interface IneCommuneData {
  id: string;
  communeName: string;
  municipalityName?: string;
  provinceName?: string;
  socioEconomicClass?: 'Alta' | 'Média-Alta' | 'Média' | 'Média-Baixa' | 'Baixa';
  estimatedPopulation?: number;
  avgMonthlyIncomeKz?: number;
  housingTypePredominance?: string;
  notes?: string;
}

export type ClientRequestType = 'servico' | 'compra';
export type ClientRequestStatus = 'novo' | 'em_analise' | 'em_andamento' | 'concluido' | 'cancelado';

export interface ClientRequestHistory {
  data: string;
  estadoAnterior: string;
  estadoNovo: string;
  responsavel: string;
}

export interface ClientRequestServiceData {
  tipoServico: string;
  equipamento: {
    categoria: string;
    tipo?: string;
    marca: string;
    modelo: string;
    numeroSerie?: string;
  };
  descricaoProblema: string;
  fotos?: string[];
  video?: string;
  localizacao?: string | { lat: number; lng: number; endereco?: string };
}

export interface ClientRequestPurchaseData {
  produtoDesejado: string;
  orcamento?: number | string;
  orcamentoEstimado?: number | string;
  marca?: string;
  marcaPreferida?: string;
  novoOuUsado?: 'novo' | 'usado' | 'indiferente';
  finalidade?: string;
  localizacao?: string;
}

export interface ClientRequest {
  id: string;
  type: ClientRequestType;
  clientId?: string | null;
  contactInfo: {
    nome: string;
    telefone: string;
    email?: string;
  };
  status: ClientRequestStatus;
  origin: 'portal' | 'site_publico';
  dadosServico?: ClientRequestServiceData;
  dadosCompra?: ClientRequestPurchaseData;
  history?: ClientRequestHistory[];
  sourceCampaignId?: string | null;
  createdAt: string;
  updatedAt?: string;
  branchId?: string;
  companyId?: string;
}

export type SupportTicketCategory = 'problema_reparacao' | 'garantia' | 'reclamacao' | 'duvida_orcamento' | 'duvida_pagamento' | 'sugestao' | 'duvida' | 'suporte';
export type SupportTicketStatus = 'aberto' | 'em_analise' | 'em_tratamento' | 'resolvido' | 'encerrado';

export interface SupportTicketMessage {
  id?: string;
  autor?: string;
  senderId?: string;
  senderName?: string;
  senderRole?: 'client' | 'staff' | 'admin' | 'cliente';
  texto?: string;
  content?: string;
  data?: string;
  timestamp?: string;
  isStaff?: boolean;
}

export interface SupportTicket {
  id: string;
  ticketNumber?: string; // Formato SUP-2026/000X
  number?: string;
  subject?: string;
  priority?: string;
  clientId: string;
  clientName?: string;
  clientPhone?: string;
  category: SupportTicketCategory;
  status: SupportTicketStatus;
  descricao?: string;
  messages: SupportTicketMessage[];
  createdAt: string;
  updatedAt?: string;
  branchId?: string;
  companyId?: string;
}

// ─────────────────────────────────────────────
// AmaTec 365 — Schema & Types
// ─────────────────────────────────────────────

export type ConnectServiceCategory =
  | 'solar'
  | 'cctv'
  | 'canalizacao'
  | 'construcao_civil'
  | 'eletricidade'
  | 'outros';

// ── Parceiro ──────────────────────────────────
export type ConnectPartnerStatus = 'pending' | 'active' | 'suspended';
export type ConnectPlanTier = 'basico' | 'pro';

export interface ConnectPlanConfig {
  id: ConnectPlanTier;
  name: string;
  tagline: string;
  defaultMonthlyFee: number;
  maxActiveListings: number;
  featuredInMarketplace: boolean;
  priorityListing: boolean;
  features: string[];
}

export const CONNECT_PLAN_CONFIGS: Record<ConnectPlanTier, ConnectPlanConfig> = {
  basico: {
    id: 'basico',
    name: 'Básico',
    tagline: 'Ideal para prestadores de serviços e pequenos fornecedores',
    defaultMonthlyFee: 0,
    maxActiveListings: 5,
    featuredInMarketplace: false,
    priorityListing: false,
    features: [
      'Até 5 anúncios ativos simultâneos na Pracinha',
      'Encaminhamento padrão de leads de serviços',
      'Perfil de parceiro credenciado',
      'Suporte técnico padrão',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Profissional (PRO)',
    tagline: 'Para fornecedores que exigem alta capacidade e máxima visibilidade',
    defaultMonthlyFee: 5000,
    maxActiveListings: 30,
    featuredInMarketplace: true,
    priorityListing: true,
    features: [
      'Até 30 anúncios ativos simultâneos na Pracinha',
      'Destaque e prioridade de ordenação na Pracinha',
      'Selo exclusivo PRO de Parceiro Verificado',
      'Prioridade na atribuição de leads corporativos',
      'Suporte técnico e consultoria comercial prioritária',
    ],
  },
};

export function getPartnerPlanConfig(planTier?: ConnectPlanTier | null): ConnectPlanConfig {
  if (planTier === 'pro') return CONNECT_PLAN_CONFIGS.pro;
  return CONNECT_PLAN_CONFIGS.basico;
}

export function getPartnerMonthlyFee(partner?: Partial<ConnectPartner> | null): number {
  if (!partner) return CONNECT_PLAN_CONFIGS.basico.defaultMonthlyFee;
  if (typeof partner.monthlyFee === 'number' && partner.monthlyFee >= 0) {
    return partner.monthlyFee;
  }
  return getPartnerPlanConfig(partner.planTier).defaultMonthlyFee;
}

export interface ConnectPartner {
  id: string;
  name: string;
  companyName: string;
  nif: string;
  email: string;
  phone: string;
  categories: ConnectServiceCategory[];
  location: string;
  authUid?: string | null; // UID do utilizador Firebase Auth associado ao parceiro
  invitedAt?: Timestamp | any; // Data em que o convite de acesso foi emitido
  leadCommissionRate?: number; // percentagem de comissão sobre leads, ex: 10 = 10%
  commissionRate?: number; // retrocompatibilidade para registos existentes
  listingCommissionRate?: number; // percentagem de comissão sobre artigos (0-100)
  planTier?: ConnectPlanTier; // 'basico' | 'pro'
  monthlyFee?: number; // valor da mensalidade
  status: ConnectPartnerStatus;
  currentPaymentStatus?: ConnectPartnerPaymentStatusType; // 'em_dia' | 'atrasado' | 'suspenso'
  lastPaymentPeriod?: string; // ex: '2026-08'
  lastPaymentDate?: Timestamp | any;
  paymentDueDate?: Timestamp | any;
  rating?: number;
  createdAt: Timestamp;
  updatedAt?: Timestamp;
}

/**
 * Função utilitária centralizada para ler a taxa de comissão de lead do parceiro,
 * usando 'leadCommissionRate' com fallback para o campo legado 'commissionRate' e default seguro.
 */
export function getLeadCommissionRate(
  partner?: Partial<ConnectPartner> | null,
  defaultRate = 10
): number {
  if (!partner) return defaultRate;
  return partner.leadCommissionRate ?? partner.commissionRate ?? defaultRate;
}

/**
 * Função utilitária centralizada para ler a taxa de comissão de artigos/listings do parceiro,
 * usando 'listingCommissionRate' com fallback para default seguro (5%).
 */
export function getListingCommissionRate(
  partner?: Partial<ConnectPartner> | null,
  defaultRate = 5
): number {
  if (!partner) return defaultRate;
  return partner.listingCommissionRate ?? defaultRate;
}

// ── Lead ──────────────────────────────────────
export type ConnectLeadType = 'compra' | 'servico_terceiro';
export type ConnectLeadStatus =
  | 'novo'
  | 'encaminhado'
  | 'em_negociacao'
  | 'ganho'
  | 'perdido'
  | 'concluido';
export type ConnectLeadOrigin = 'site_publico' | 'erp_manual' | 'portal_cliente';

export interface ConnectLeadClientInfo {
  nome: string;
  telefone: string;
  email?: string;
  localizacao: string;
}

export interface ConnectLead {
  id: string;
  title: string;
  type: ConnectLeadType;
  category: ConnectServiceCategory;
  clientInfo: ConnectLeadClientInfo;
  assignedPartnerId?: string;
  status: ConnectLeadStatus;
  estimatedValue?: number;
  commissionAmount?: number;
  origin: ConnectLeadOrigin;
  sourceCampaignId?: string | null;
  description?: string;
  createdAt: Timestamp;
  updatedAt?: Timestamp;
}

// ── Comissão ──────────────────────────────────
export type ConnectCommissionStatus = 'pendente' | 'pago' | 'cancelado';
export type ConnectCommissionType = 'lead' | 'listing';

export interface ConnectCommission {
  id: string;
  type?: ConnectCommissionType; // 'lead' | 'listing' (default: 'lead')
  leadId?: string; // id do lead associado quando type === 'lead'
  listingId?: string; // id do artigo associado quando type === 'listing'
  partnerId: string;
  partnerName: string;
  dealValue: number;
  commissionRate: number;
  amountDue: number;
  status: ConnectCommissionStatus;
  payoutId?: string | null; // Id do lote de payout no qual esta comissão foi incluída/liquidada
  // Liga a comissão à Fatura/Recibo oficial emitida no módulo AGT —
  // só definido depois do pagamento, fecha o gap de segregação financeira (risco Prioridade Alta)
  invoiceId?: string;
  paidAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt?: Timestamp;
}

// ── Pagamentos de Mensalidade / Adesão de Parceiros (Fase 9) ───
export type ConnectPartnerPaymentPlan = 'basico' | 'pro';
export type ConnectPartnerPaymentStatus = 'pendente' | 'pago' | 'atrasado';
export type ConnectPartnerPaymentMethod = 'transferencia' | 'multicaixa' | 'dinheiro' | 'outro';
export type ConnectPartnerPaymentStatusType = 'em_dia' | 'atrasado' | 'suspenso';

export interface ConnectPartnerPayment {
  id?: string;
  companyId?: string;
  partnerId: string;
  partnerName: string;
  plano: ConnectPartnerPaymentPlan; // 'basico' | 'pro'
  periodo: string; // Ex: '2026-08'
  valor: number; // Kz
  method: ConnectPartnerPaymentMethod;
  proofUrl?: string; // Comprovativo de pagamento
  status: ConnectPartnerPaymentStatus; // 'pendente' | 'pago' | 'atrasado'
  paidBy?: string; // staff que confirmou
  paidAt?: Timestamp | any;
  dueDate: Timestamp | any; // Data de vencimento
  createdAt: Timestamp | any;
  updatedAt: Timestamp | any;
  notes?: string;
}

// ── Payouts de Comissões a Parceiros ───────────
export type ConnectPayoutStatus = 'pendente' | 'pago';
export type ConnectPayoutMethod = 'transferencia' | 'multicaixa' | 'dinheiro' | 'outro';

export interface ConnectPayout {
  id?: string;
  companyId?: string;
  partnerId: string;
  partnerName: string;
  commissionIds: string[];
  amount: number; // soma das comissões incluídas
  method: ConnectPayoutMethod;
  proofUrl?: string; // URL do comprovativo no Storage
  status: ConnectPayoutStatus; // 'pendente' | 'pago'
  paidBy?: string; // uid ou email do staff
  paidAt?: Timestamp | any;
  createdAt: Timestamp | any;
  updatedAt?: Timestamp | any;
  notes?: string;
}

// ── Artigos / Serviços & Soluções (Marketplace) ─
export type ConnectListingStatus = 'ativo' | 'pausado' | 'vendido';

export type ConnectListingCategory =
  | 'laptops'
  | 'desktops'
  | 'impressoras'
  | 'redes_cablagem'
  | 'perifericos'
  | 'servidores_storage'
  | 'seguranca_cctv'
  | 'energia_solar'
  | 'outros_tech'
  | 'eletrodomesticos'
  | 'veiculos_pecas'
  | 'ferramentas_bricolage'
  | 'casa_escritorio'
  | 'outros_diversos'
  | 'outros';

export const CONNECT_LISTING_CATEGORIES: {
  id: ConnectListingCategory;
  label: string;
  description: string;
}[] = [
  { id: 'laptops', label: 'Laptops & Portáteis', description: 'Notebooks, MacBooks e ultrabooks' },
  { id: 'desktops', label: 'Desktops & All-in-One', description: 'Computadores de secretária e estações de trabalho' },
  { id: 'impressoras', label: 'Impressoras & Consumíveis', description: 'Impressoras térmicas, multifunções e toners' },
  { id: 'redes_cablagem', label: 'Redes & Cablagem', description: 'Routers, switches, cabos de rede e patch panels' },
  { id: 'perifericos', label: 'Periféricos & Acessórios', description: 'Monitores, teclados, ratos, adaptadores e cabos' },
  { id: 'servidores_storage', label: 'Servidores & Storage', description: 'Racks, servidores, NAS e discos rígidos/SSDs' },
  { id: 'seguranca_cctv', label: 'CCTV & Segurança', description: 'Câmaras IP, DVR/NVR e alarmes' },
  { id: 'energia_solar', label: 'Energia Solar & Inversores', description: 'Painéis, baterias, inversores e UPS' },
  { id: 'outros_tech', label: 'Outros Equipamentos & Soluções TI', description: 'Outros equipamentos de TI, telecomunicações e eletrónica' },
  { id: 'eletrodomesticos', label: 'Eletrodomésticos', description: 'Frigoríficos, ar condicionado, micro-ondas e pequenos aparelhos' },
  { id: 'veiculos_pecas', label: 'Veículos & Peças', description: 'Automóveis, motas, peças auto e acessórios' },
  { id: 'ferramentas_bricolage', label: 'Ferramentas & Bricolage', description: 'Ferramentas manuais, elétricas e material de oficina' },
  { id: 'casa_escritorio', label: 'Casa & Escritório', description: 'Mobiliário, iluminação, decoração e utilidades de escritório' },
  { id: 'outros_diversos', label: 'Diversos / Outros', description: 'Outros artigos gerais, utilidades e diversos' },
];

export interface ConnectListing {
  id: string;
  companyId: string;
  partnerId?: string | null; // opcional, null se for Ama Tec direto
  partnerName?: string;
  partnerPaymentStatus?: ConnectPartnerPaymentStatusType; // 'em_dia' | 'atrasado' | 'suspenso' (desnormalizado para performance de regras)
  title: string;
  description: string;
  category: ConnectListingCategory | string;
  price: number;
  photos: string[];
  status: ConnectListingStatus;
  location?: string;
  createdAt: Timestamp | any;
  updatedAt?: Timestamp | any;
  // Campos em memória para staff (persistidos isoladamente em connect_listings_costs/{id})
  costPrice?: number;
  desiredMargin?: number;
  profitAmount?: number;
}

/**
 * Informações confidenciais de custo e lucro de artigos AmaTec Direto.
 * Coleção isolada no Firestore: `connect_listings_costs/{listingId}`.
 * Acesso estritamente restrito a utilizadores Staff via firestore.rules.
 */
export interface ConnectListingCost {
  id?: string; // listingId
  listingId: string;
  costPrice?: number; // Preço de custo (Kz)
  desiredMargin?: number; // Margem desejada (%)
  profitAmount?: number; // Lucro apurado (price - costPrice)
  createdAt?: Timestamp | any;
  updatedAt?: Timestamp | any;
}

/**
 * Calcula o preço de venda sugerido com base no preço de custo e na margem de lucro desejada.
 * Fórmula de margem sobre a venda: preço = custo / (1 - margem/100)
 */
export function calculateSuggestedListingPrice(costPrice: number, marginPercent: number): number {
  if (costPrice <= 0 || marginPercent <= 0) return Math.max(0, costPrice);
  if (marginPercent >= 100) return costPrice; // Proteção contra divisão por zero / negativa
  const multiplier = 1 - marginPercent / 100;
  return Math.round(costPrice / multiplier);
}

/**
 * Calcula o lucro e a margem realizada com base no preço de venda e preço de custo.
 */
export function calculateListingProfitMetrics(price: number, costPrice?: number) {
  const cost = Number(costPrice) || 0;
  const sellingPrice = Number(price) || 0;
  const profitAmount = sellingPrice - cost;
  const marginPercent = sellingPrice > 0 ? (profitAmount / sellingPrice) * 100 : 0;
  return {
    cost,
    sellingPrice,
    profitAmount,
    marginPercent: Math.round(marginPercent * 10) / 10,
  };
}

// ── Campanha (preparação Fase 5) ─────────────
export type ConnectCampaignStatus = 'rascunho' | 'ativa' | 'expirada';

export interface ConnectCampaign {
  id: string;
  partnerId: string;
  partnerPaymentStatus?: ConnectPartnerPaymentStatusType; // 'em_dia' | 'atrasado' | 'suspenso' (desnormalizado para performance de regras)
  bannerUrl: string;
  title: string;
  targetCategory: ConnectServiceCategory;
  startDate: Timestamp;
  endDate: Timestamp;
  impressionsCount: number;
  clicksCount: number;
  status: ConnectCampaignStatus;
  createdAt: Timestamp;
}

// ── Pedidos de Opinião / Consultoria de Compra (Fase 11) ─
export type ConnectAdviceStatus = 'pendente' | 'respondido' | 'fechado';

export interface ConnectAdviceRequest {
  id: string;
  companyId: string;
  clientId?: string | null;
  clientName?: string;
  clientPhone?: string;
  equipmentOfInterest: string; // Equipamento que pondera comprar
  intendedUse: string; // Para que vai usar
  budget?: number | null; // Orçamento aproximado
  preferredBrand?: string; // Marca de preferência
  status: ConnectAdviceStatus;
  staffResponse?: string | null; // Parecer / Resposta técnica da equipa
  staffId?: string | null;
  staffName?: string | null;
  createdAt: Timestamp | any;
  respondedAt?: Timestamp | any | null;
}

export interface ExpenseBudget {
  id: string;
  companyId?: string;
  branchId?: string;
  period: string; // YYYY-MM
  costCenter: CostCenter | string;
  category?: string;
  budgetAmount: number;
  approvalThreshold?: number;
  notes?: string;
  isTestData?: boolean;
  isSimulated?: boolean;
  createdBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export type CommissionRuleType =
  | 'per_service'
  | 'participation'
  | 'productivity_bonus'
  | 'quality_bonus'
  | 'target_bonus';

export type CommissionCalculationBase =
  | 'net_revenue'
  | 'operating_profit'
  | 'labor_cost';

export interface CommissionRule {
  id: string;
  companyId?: string;
  branchId?: string;
  name: string;
  type: CommissionRuleType;
  calculationBase: CommissionCalculationBase;
  percentage?: number;
  fixedAmount?: number;
  serviceCategory?: string;
  minFirstTimeFixRate?: number;
  minRating?: number;
  monthlyOrderTarget?: number;
  active: boolean;
  isTestData?: boolean;
  isSimulated?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CommissionEntry {
  id: string;
  companyId?: string;
  branchId?: string;
  technicianId: string;
  technicianName: string;
  serviceOrderId: string;
  osNumber?: string;
  ruleId: string;
  ruleName: string;
  period: string; // YYYY-MM
  participationPercentage: number;
  baseAmount: number;
  commissionAmount: number;
  status: 'pending' | 'approved' | 'paid' | 'cancelled';
  payrollId?: string;
  isTestData?: boolean;
  isSimulated?: boolean;
  createdAt: string;
  approvedBy?: string;
  approvedAt?: string;
}

export interface HRSettings {
  id: string;
  companyId?: string;
  inssEmployeeRate: number;
  inssEmployerRate: number;
  foodSubsidyExemption: number;
  transportSubsidyExemption: number;
  defaultFoodSubsidyDaily: number;
  defaultTransportSubsidyDaily: number;
  defaultFoodSubsidy?: number;
  defaultTransportSubsidy?: number;
  standardMonthlyWorkDays: number;
  standardDailyWorkHours: number;
  overtimeMultiplierWeekday: number;
  overtimeMultiplierHoliday: number;
  lateToleranceMinutes: number;
  defaultAnnualVacationDays: number;
  enableAutoFieldPresenceFromOS: boolean;
  fiscalDisclaimerNote?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface Department {
  id: string;
  companyId?: string;
  branchId?: string;
  name: string;
  code?: string;
  managerId?: string;
  managerName?: string;
  costCenter?: string;
  description?: string;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface JobRole {
  id: string;
  companyId?: string;
  departmentId?: string;
  departmentName?: string;
  title: string;
  code?: string;
  level?: 'junior' | 'pleno' | 'senior' | 'coordenacao' | 'direcao' | 'apoio';
  suggestedBaseSalary?: number;
  minSalary?: number;
  maxSalary?: number;
  responsibilities?: string;
  requirements?: string;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface WorkSchedule {
  id: string;
  companyId?: string;
  branchId?: string;
  name: string;
  type: 'fixo' | 'turnos' | 'campo' | 'flexivel';
  startTime: string;
  endTime: string;
  breakMinutes: number;
  dailyHours: number;
  weeklyDays: number[];
  toleranceMinutes: number;
  isDefault?: boolean;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface EmployeeContract {
  id: string;
  companyId?: string;
  employeeId: string;
  employeeName: string;
  contractType: 'efetivo' | 'temporario' | 'prestacao' | 'estagio';
  startDate: string;
  endDate?: string;
  baseSalary: number;
  department?: string;
  jobTitle?: string;
  status: 'vigente' | 'renovado' | 'expirado' | 'rescindido';
  documentUrl?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface HRTraining {
  id: string;
  companyId?: string;
  employeeId: string;
  employeeName: string;
  title: string;
  category: 'tecnica' | 'seguranca' | 'atendimento' | 'gestao' | 'certificacao';
  provider?: string;
  hours: number;
  completionDate?: string;
  expiryDate?: string;
  status: 'planeada' | 'em_curso' | 'concluida' | 'expirada';
  score?: number;
  certificateUrl?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface HRDisciplinaryRecord {
  id: string;
  companyId?: string;
  employeeId: string;
  employeeName: string;
  type: 'elogio' | 'advertencia_verbal' | 'advertencia_escrita' | 'suspensao' | 'inquerito' | 'ocorrencia';
  severity: 'baixa' | 'media' | 'alta';
  date: string;
  title: string;
  description: string;
  actionTaken?: string;
  witnesses?: string;
  documentUrl?: string;
  employeeAcknowledged?: boolean;
  employeeAcknowledgedAt?: string;
  issuedBy?: string;
  issuedByName?: string;
  createdAt: string;
}

export interface PayrollAdvance {
  id: string;
  companyId?: string;
  employeeId: string;
  employeeName: string;
  month: string;
  amount: number;
  reason?: string;
  status: 'pendente' | 'aprovado' | 'descontado' | 'rejeitado';
  payrollId?: string;
  transactionId?: string;
  approvedBy?: string;
  createdAt: string;
  updatedAt?: string;
}

// ============================================================================
// MÓDULO DE RECRUTAMENTO & SELEÇÃO ESTRATÉGICA (AMA TEC 365)
// ============================================================================

export type JobPostingStatus =
  | 'rascunho'
  | 'em_aprovacao'
  | 'aprovada'
  | 'publicada'
  | 'suspensa'
  | 'encerrada'
  | 'arquivada';

export type JobContractMode =
  | 'efetivo'
  | 'tempo_determinado'
  | 'estagio_academico'
  | 'estagio_profissional'
  | 'prestacao_servicos';

export type TechnicalTestArea =
  | 'eletronica'
  | 'informatica'
  | 'administracao'
  | 'atendimento'
  | 'logistica';

export type SocialPlatform =
  | 'facebook'
  | 'instagram'
  | 'linkedin'
  | 'tiktok'
  | 'whatsapp'
  | 'telegram'
  | 'website';

export interface JobPosting {
  id: string;
  companyId?: string;
  branchId?: string;
  code: string; // Ex: VAG-2026/0001
  title: string;
  slug?: string;
  departmentId?: string;
  departmentName: string;
  jobRoleId?: string;
  jobRoleTitle?: string;
  area: TechnicalTestArea | 'outro';
  workMode: 'presencial' | 'hibrido' | 'campo_externo';
  location: string;
  contractType: JobContractMode;
  positionsCount: number;
  filledPositionsCount?: number;
  salaryMin?: number;
  salaryMax?: number;
  stipendAmount?: number; // Bolsa de estágio
  salaryVisible?: boolean;
  deadline?: string;
  description: string;
  requirementsMandatory: string[];
  requirementsDesirable: string[];
  benefits: string[];
  status: JobPostingStatus;
  careersSiteSync?: {
    published: boolean;
    publishedAt?: string;
    slug?: string;
    externalUrl?: string;
    lastSyncedAt?: string;
    syncError?: string;
  };
  approval?: {
    requestedBy?: string;
    requestedByName?: string;
    approvedBy?: string;
    approvedByName?: string;
    approvedAt?: string;
    notes?: string;
  };
  createdBy: string;
  createdByName?: string;
  createdAt: string;
  updatedAt?: string;
  isTestData?: boolean;
}

export type ApplicationStage =
  | 'recebida'
  | 'em_triagem'
  | 'pre_selecionada'
  | 'entrevista'
  | 'avaliacao_tecnica'
  | 'proposta'
  | 'contratada'
  | 'nao_selecionada'
  | 'banco_talentos';

export interface ApplicationHistoryEntry {
  id: string;
  fromStage?: ApplicationStage;
  toStage: ApplicationStage;
  changedAt: string;
  changedById: string;
  changedByName: string;
  reason?: string;
  notes?: string;
}

export interface JobApplication {
  id: string;
  companyId?: string;
  branchId?: string;
  code: string; // Ex: CAND-2026/0001
  candidateId: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone: string;
  jobPostingId?: string;
  jobTitle: string;
  departmentId?: string;
  departmentName?: string;
  stage: ApplicationStage;
  source: RecruitmentSource;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  campaignId?: string;
  referrerName?: string;
  assignedToId?: string;
  assignedToName?: string;
  resumePath?: string;
  resumeUrl?: string;
  documentPaths?: string[];
  coverLetter?: string;
  history: ApplicationHistoryEntry[];
  rejectionReason?: string;
  proposalDetails?: {
    salaryOffered?: number;
    stipendOffered?: number;
    startDate?: string;
    contractType?: JobContractMode;
    sentAt?: string;
    status?: 'pendente' | 'aceite' | 'recusada';
    notes?: string;
  };
  aiAnalysis?: CandidateAIAnalysis;
  convertedEmployeeId?: string;
  convertedInternshipId?: string;
  consentAccepted?: boolean;
  isLegacyCandidate?: boolean;
  createdAt: string;
  updatedAt?: string;
  closedAt?: string;
  isTestData?: boolean;
}

export interface InterviewEvaluation {
  technicalKnowledge: number; // 1-5
  experience: number;
  communication: number;
  problemSolving: number;
  responsibility: number;
  organization: number;
  learningAbility: number;
  jobFit: number;
  averageScore: number;
  recommendation: 'recomendar' | 'reserva' | 'nao_recomendar';
  decisionById: string;
  decisionByName: string;
  decisionAt: string;
  justification: string;
  strengths?: string;
  concerns?: string;
}

export interface InterviewRecord {
  id: string;
  companyId?: string;
  branchId?: string;
  applicationId: string;
  candidateId: string;
  candidateName: string;
  jobPostingId?: string;
  jobTitle: string;
  departmentName?: string;
  scheduledAt: string; // ISO datetime
  durationMinutes: number;
  modality: 'presencial' | 'online' | 'telefonica';
  locationOrLink?: string;
  interviewerId: string;
  interviewerName: string;
  status: 'agendada' | 'confirmada' | 'reagendada' | 'realizada' | 'cancelada' | 'falta_candidato';
  notes?: string;
  rescheduleHistory?: {
    previousAt: string;
    newAt: string;
    reason: string;
    by: string;
    at: string;
  }[];
  cancelReason?: string;
  evaluation?: InterviewEvaluation;
  createdBy: string;
  createdAt: string;
  updatedAt?: string;
}

export interface TechnicalTestCriterion {
  id: string;
  label: string;
  description?: string;
  maxScore: number; // e.g., 20 or 10
  weight: number;
}

export interface TechnicalTestTemplate {
  id: string;
  companyId?: string;
  name: string;
  area: TechnicalTestArea;
  description: string;
  durationMinutes: number;
  passingPercentage: number;
  criteria: TechnicalTestCriterion[];
  isDefault?: boolean;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface TechnicalAssessment {
  id: string;
  companyId?: string;
  applicationId: string;
  candidateId: string;
  candidateName: string;
  jobPostingId?: string;
  jobTitle: string;
  templateId: string;
  templateName: string;
  area: TechnicalTestArea;
  evaluatorId: string;
  evaluatorName: string;
  appliedAt: string;
  status: 'pendente' | 'em_curso' | 'avaliado';
  scores: {
    criterionId: string;
    label: string;
    score: number;
    maxScore: number;
    notes?: string;
  }[];
  totalScore: number;
  maxPossibleScore: number;
  percentage: number;
  passed: boolean;
  practicalObservations?: string;
  safetyCompliance?: boolean;
  decisionJustification: string;
  createdAt: string;
  updatedAt?: string;
}

export interface InternshipEvaluationEntry {
  id: string;
  date: string;
  evaluatorId?: string;
  evaluatorName: string;
  punctuality: number; // 1-5
  technicalProgress: number; // 1-5
  posture: number; // 1-5
  comments: string;
}

export interface InternshipRecord {
  id: string;
  companyId?: string;
  branchId?: string;
  code: string; // Ex: EST-2026/0001
  candidateId?: string;
  applicationId?: string;
  convertedEmployeeId?: string;
  fullName: string;
  email: string;
  phone: string;
  biNumber?: string;
  photoUrl?: string;
  internshipType: 'academico' | 'profissional';
  institutionName?: string;
  courseName?: string;
  departmentId?: string;
  departmentName: string;
  supervisorId?: string;
  supervisorName?: string;
  startDate: string;
  endDate: string;
  activityPlan: string;
  stipendAmount?: number;
  status: 'ativo' | 'concluido' | 'convertido' | 'interrompido';
  evaluations: InternshipEvaluationEntry[];
  attendanceNotes?: string;
  certificateIssuedAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface RecruitmentCampaign {
  id: string;
  companyId?: string;
  name: string;
  jobPostingId?: string;
  jobTitle?: string;
  channel: SocialPlatform;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  trackingUrl: string;
  budgetAmount?: number;
  clicksCount: number;
  applicationsCount: number;
  hiresCount: number;
  status: 'ativa' | 'pausada' | 'encerrada';
  notes?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SocialPublication {
  id: string;
  companyId?: string;
  jobPostingId: string;
  jobTitle: string;
  campaignId?: string;
  platform: SocialPlatform;
  caption: string;
  ctaText: string;
  trackingUrl: string;
  mode: 'api_oficial' | 'assistida';
  status: 'rascunho' | 'publicada' | 'aguardando_acao' | 'erro';
  externalPostId?: string;
  externalPostUrl?: string;
  errorMessage?: string;
  publishedBy?: string;
  publishedByName?: string;
  publishedAt?: string;
  createdAt: string;
}

export type RecruitmentNotificationEventKey =
  | 'candidatura_recebida'
  | 'convite_entrevista'
  | 'confirmacao_entrevista'
  | 'teste_tecnico'
  | 'proposta_emprego'
  | 'nao_selecao'
  | 'banco_talentos'
  | 'boas_vindas_admissao';

export interface RecruitmentNotificationTemplate {
  id: string;
  companyId?: string;
  eventKey: RecruitmentNotificationEventKey;
  name: string;
  channel: 'email' | 'whatsapp' | 'ambos';
  subject: string;
  bodyTemplate: string;
  active: boolean;
  updatedAt?: string;
}

export interface RecruitmentCommunication {
  id: string;
  companyId?: string;
  applicationId?: string;
  candidateId?: string;
  candidateName: string;
  eventKey: RecruitmentNotificationEventKey;
  channel: 'email' | 'whatsapp' | 'ambos';
  recipientEmail?: string;
  recipientPhone?: string;
  subject: string;
  message: string;
  status: 'enviada' | 'parcial' | 'nao_configurado' | 'falha';
  details?: string;
  sentById?: string;
  sentByName?: string;
  createdAt: string;
}

export interface RecruitmentAuditLog {
  id: string;
  companyId?: string;
  entityType:
    | 'job_posting'
    | 'candidate'
    | 'job_application'
    | 'interview'
    | 'technical_assessment'
    | 'internship'
    | 'social_publication'
    | 'communication'
    | 'careers_sync';
  entityId: string;
  action: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  details?: string;
  timestamp: string;
}

export type SystemAppearanceMode = 'light' | 'dark' | 'system';

export type SystemAccentColor = 'blue' | 'cyan' | 'emerald' | 'amber' | 'slate';

export type SystemSurfaceStyle = 'glass' | 'solid';

export type SystemFooterEffect =
  | 'liquid-glass'
  | 'dark-neon-lens'
  | 'bounce'
  | 'neon-wave'
  | 'spotlight'
  | 'floating-button'
  | 'classic';

export interface SystemThemeConfig {
  loginBackgroundUrl: string;
  loginBackgroundPresetId: string;
  overlayOpacity: number;
  backdropBlur: number;
  appearanceMode: SystemAppearanceMode;
  accentColor: SystemAccentColor;
  surfaceStyle: SystemSurfaceStyle;
  applyToPortalHub: boolean;
  applyToWorkspace: boolean;
  animateBackground?: boolean;
  footerEffect?: SystemFooterEffect;
  portalFooterEffect?: SystemFooterEffect;
  showDesktopFooterDock?: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export type SupplierInvoiceStatus = 'pendente' | 'pago_parcial' | 'pago' | 'anulado';

export type SupplierExpenseNature = 'servico' | 'mercadoria' | 'consumivel' | 'imobilizado';

export interface SupplierInvoice {
  id: string;
  companyId?: string;
  branchId?: string;
  supplierId?: string;
  supplierName: string;
  supplierNif?: string;
  invoiceNumber: string;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  category: string;
  costCenter?: string;
  description?: string;
  expenseNature?: SupplierExpenseNature;
  baseAmount: number;
  vatRate: number;
  vatDeductibleAmount: number;
  isVatDeductible?: boolean;
  hasRetention: boolean;
  retentionRate: number;
  retentionAmount: number;
  totalAmount: number;
  netPayableToSupplier: number;
  paidAmount: number;
  remainingBalance: number;
  status: SupplierInvoiceStatus;
  paymentTransactionIds?: string[];
  lastPaymentMethod?: string;
  lastPaidAt?: string;
  annulledAt?: string;
  annulledBy?: string;
  annulReason?: string;
  createdBy?: string;
  createdByUid?: string;
  createdAt?: string;
  updatedAt?: string;
  isTestData?: boolean;
}

export type AccountingPeriodStatus = 'open' | 'closed';

export interface AccountingPeriodLock {
  id: string; // e.g. `${companyId}_${period}` or period
  companyId?: string;
  branchId?: string;
  period: string; // YYYY-MM
  status: AccountingPeriodStatus;
  agtSubmitted?: boolean;
  closedAt?: string;
  closedBy?: string;
  closedByUid?: string;
  notes?: string;
  reopenedAt?: string;
  reopenedBy?: string;
  reopenedByUid?: string;
  reopenReason?: string;
  updatedAt?: string;
  isTestData?: boolean;
}

export type PGCAccountNature =
  | 'activo'
  | 'passivo'
  | 'capital_proprio'
  | 'gasto'
  | 'rendimento'
  | 'resultado';

export interface PGCAccount {
  id: string;
  companyId?: string;
  code: string;
  name: string;
  classNumber: number; // 1..8
  nature: PGCAccountNature;
  balanceType: 'devedor' | 'credor';
  parentCode?: string;
  isSystem?: boolean;
  active: boolean;
  description?: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
  isTestData?: boolean;
}

export type JournalEntrySourceType =
  | 'manual'
  | 'invoice'
  | 'supplier_invoice'
  | 'transaction'
  | 'payroll'
  | 'year_end_closing'
  | 'reversal';

export interface JournalEntryLine {
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
  description?: string;
}

export interface JournalEntry {
  id: string;
  companyId?: string;
  branchId?: string;
  entryNumber: string;
  date: string; // YYYY-MM-DD
  period: string; // YYYY-MM
  description: string;
  documentRef?: string;
  sourceType: JournalEntrySourceType;
  sourceId?: string;
  reversalOfId?: string;
  status: 'posted' | 'anulado';
  lines: JournalEntryLine[];
  totalDebit: number;
  totalCredit: number;
  createdBy?: string;
  createdByUid?: string;
  createdAt?: string;
  annulledAt?: string;
  annulledBy?: string;
  annulledByUid?: string;
  annulReason?: string;
  isAutomatic?: boolean;
  isTestData?: boolean;
}

export interface FiscalYearClosing {
  id: string; // `${companyId}_${year}`
  companyId?: string;
  branchId?: string;
  year: string; // YYYY
  status: 'closed' | 'reverted';
  closedAt?: string;
  closedBy?: string;
  closedByUid?: string;
  totalRevenue: number;
  totalExpenses: number;
  grossResult: number;
  industrialTaxRate: number;
  industrialTaxAmount: number;
  netResult: number;
  closingJournalEntryId?: string;
  revertedAt?: string;
  revertedBy?: string;
  revertedByUid?: string;
  revertReason?: string;
  updatedAt?: string;
  isTestData?: boolean;
}


