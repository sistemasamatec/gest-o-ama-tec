import React, { useState, useMemo, useEffect } from "react";
import { StockItem, Client, CompanyInfo, Invoice, POSShift, ServiceOrder } from "../types";
import { safeFmt } from "../lib/utils";
import { getDefaultVatRate } from "../lib/taxRegime";
import { 
  Search, 
  ShoppingCart, 
  Plus, 
  Minus, 
  Trash2, 
  CreditCard,
  User,
  Tag,
  Package,
  Receipt,
  Play,
  Square,
  Wrench,
  Clock,
  CheckCircle2
} from "lucide-react";

interface POSViewProps {
  stock: StockItem[];
  clients: Client[];
  orders: ServiceOrder[];
  companyInfo: CompanyInfo;
  currentUser: any;
  posShifts: POSShift[];
  onCheckout: (invoiceData: any, cartItems: any[]) => Promise<boolean | void> | void;
  onCheckoutOS: (invoiceData: any, osId: string) => Promise<boolean | void> | void;
  onOpenShift: (data: any) => void;
  onCloseShift: (id: string, data: any) => void;
  loading?: boolean;
}

export function POSSkeleton() {
  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] gap-4 animate-pulse">
      {/* Shift Banner Skeleton */}
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-slate-200 dark:bg-slate-700 rounded-full shrink-0" />
          <div className="space-y-2">
            <div className="h-4 w-44 bg-slate-200 dark:bg-slate-700 rounded" />
            <div className="h-3 w-28 bg-slate-100 dark:bg-slate-700/60 rounded" />
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
            <div className="h-8 w-28 bg-slate-200 dark:bg-slate-700 rounded-md" />
            <div className="h-8 w-36 bg-slate-100 dark:bg-slate-700/60 rounded-md" />
          </div>
          <div className="h-9 w-28 bg-slate-200 dark:bg-slate-700 rounded-lg" />
        </div>
      </div>

      <div className="flex gap-6 flex-1 min-h-0">
        {/* Selection Area Skeleton */}
        <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden min-h-0">
          {/* Search bar skeleton */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
            <div className="h-11 w-full bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200/60 dark:border-slate-700/60" />
          </div>

          {/* Products Grid Skeleton */}
          <div className="flex-1 p-4 overflow-y-auto custom-scrollbar">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div
                  key={i}
                  className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3 shrink-0"
                >
                  <div className="flex justify-between items-start">
                    <div className="w-9 h-9 bg-slate-200 dark:bg-slate-700 rounded-lg" />
                    <div className="h-5 w-20 bg-slate-200 dark:bg-slate-700 rounded-full" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-4 w-3/4 bg-slate-200 dark:bg-slate-700 rounded" />
                    <div className="h-3 w-1/2 bg-slate-100 dark:bg-slate-700/60 rounded" />
                  </div>
                  <div className="h-6 w-24 bg-slate-200 dark:bg-slate-700 rounded-md pt-2" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Cart/Checkout Summary Skeleton */}
        <div className="w-[400px] flex flex-col bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden shrink-0">
          <div className="p-4 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
            <div className="h-5 w-28 bg-slate-200 dark:bg-slate-700 rounded" />
            <div className="h-5 w-16 bg-slate-200 dark:bg-slate-700 rounded-full" />
          </div>

          {/* Cart items list skeleton */}
          <div className="flex-1 p-4 overflow-y-auto custom-scrollbar space-y-3 min-h-[150px]">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex flex-col gap-2 p-3 bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800 rounded-xl"
              >
                <div className="flex justify-between items-start pt-1">
                  <div className="h-4 w-40 bg-slate-200 dark:bg-slate-700 rounded" />
                  <div className="w-4 h-4 bg-slate-200 dark:bg-slate-700 rounded" />
                </div>
                <div className="flex justify-between items-center mt-2">
                  <div className="h-7 w-20 bg-slate-200 dark:bg-slate-700 rounded-lg" />
                  <div className="h-4 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
                </div>
              </div>
            ))}
          </div>

          {/* Checkout controls skeleton */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 space-y-4 shrink-0">
            <div className="space-y-2">
              <div className="h-3 w-16 bg-slate-100 dark:bg-slate-700/60 rounded" />
              <div className="h-10 w-full bg-slate-200 dark:bg-slate-700 rounded-xl" />
            </div>
            <div className="space-y-2">
              <div className="h-3 w-28 bg-slate-100 dark:bg-slate-700/60 rounded" />
              <div className="grid grid-cols-3 gap-2">
                <div className="h-9 bg-slate-200 dark:bg-slate-700 rounded-lg" />
                <div className="h-9 bg-slate-100 dark:bg-slate-700/60 rounded-lg" />
                <div className="h-9 bg-slate-100 dark:bg-slate-700/60 rounded-lg" />
              </div>
            </div>
            <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex justify-between">
                <div className="h-3 w-16 bg-slate-100 dark:bg-slate-700/60 rounded" />
                <div className="h-3 w-20 bg-slate-100 dark:bg-slate-700/60 rounded" />
              </div>
              <div className="flex justify-between">
                <div className="h-5 w-12 bg-slate-200 dark:bg-slate-700 rounded" />
                <div className="h-6 w-28 bg-slate-200 dark:bg-slate-700 rounded" />
              </div>
            </div>
            <div className="h-12 w-full bg-slate-200 dark:bg-slate-700 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

interface CartItem extends StockItem {
  cartQuantity: number;
  discount: number;
}

export function POSView({ stock, clients, orders, companyInfo, currentUser, posShifts, onCheckout, onCheckoutOS, onOpenShift, onCloseShift, loading: propsLoading }: POSViewProps & { loading?: boolean }) {
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Monitor arrival of real Firestore data to transition smoothly from skeleton
  useEffect(() => {
    const hasData = (stock && stock.length > 0) || (orders && orders.length > 0) || (posShifts && posShifts.length > 0);

    if (hasData) {
      setIsInitialLoading(false);
      return;
    }

    // Fast fallback: dismiss skeleton after 250ms if collections are legitimately empty
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [stock, orders, posShifts]);

  const isLoading = propsLoading !== undefined ? propsLoading : isInitialLoading;

  const [searchTerm, setSearchTerm] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedClient, setSelectedClient] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Transferência");
  const [discountRate, setDiscountRate] = useState(0);

  const [posMode, setPosMode] = useState<"products" | "os">("products");
  const [selectedOS, setSelectedOS] = useState<ServiceOrder | null>(null);

  // Shift Management State
  const [openingBalance, setOpeningBalance] = useState<number>(0);
  const [closingBalance, setClosingBalance] = useState<number>(0);
  const [showCloseShift, setShowCloseShift] = useState(false);

  // Computed Shift
  const activeShift = useMemo(() => {
    return posShifts.find(s => s.status === 'open' && s.operatorId === currentUser?.uid);
  }, [posShifts, currentUser]);

  const availableStock = useMemo(() => {
    return stock.filter(item => 
      item.quantity > 0 && 
      (item.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
       item.brand.toLowerCase().includes(searchTerm.toLowerCase()) ||
       item.type.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  }, [stock, searchTerm]);

  const availableOS = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return orders.filter(o => 
      o.paymentStatus !== "paid" &&
      (o.status === "concluido" || o.status === "pronto" || o.status === "entrega") &&
      (!q ||
       (o.osNumber || "").toLowerCase().includes(q) ||
       (o.equipmentName || "").toLowerCase().includes(q) ||
       (o.equipmentType || "").toLowerCase().includes(q) ||
       ((o as any).device || "").toLowerCase().includes(q) ||
       (o.brand || "").toLowerCase().includes(q) ||
       (o.model || "").toLowerCase().includes(q) ||
       (o.clientName || "").toLowerCase().includes(q) ||
       o.id.toLowerCase().includes(q))
    );
  }, [orders, searchTerm]);

  // Cart Functions
  const addToCart = (item: StockItem) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        if (existing.cartQuantity >= item.quantity) return prev;
        return prev.map(i => i.id === item.id ? { ...i, cartQuantity: i.cartQuantity + 1 } : i);
      }
      return [...prev, { ...item, cartQuantity: 1, discount: 0 }];
    });
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQty = Math.max(1, Math.min(item.cartQuantity + delta, item.quantity));
        return { ...item, cartQuantity: newQty };
      }
      return item;
    }));
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const calculateSubtotal = () => {
    if (posMode === "os" && selectedOS) {
      return Number(selectedOS.priceCharged || selectedOS.total || 0);
    }
    return cart.reduce((sum, item) => sum + (item.sellingPrice * item.cartQuantity), 0);
  };

  const calculateTotal = () => {
    const sub = calculateSubtotal();
    const discountAmount = (sub * discountRate) / 100;
    return sub - discountAmount;
  };

  const handleCheckoutSubmit = async () => {
    if (posMode === "products" && cart.length === 0) return;
    if (posMode === "os" && !selectedOS) return;
    
    let clientId = selectedClient;
    let clientName = "Consumidor Final";

    if (posMode === "os" && selectedOS) {
      clientId = selectedOS.clientId;
      clientName = selectedOS.clientName || "Consumidor Final";
    } else if (clientId) {
      const c = clients.find(cl => cl.id === clientId);
      if (c) clientName = c.name;
    }

    const subtotal = calculateSubtotal();
    const total = calculateTotal();
    const discountAmount = (subtotal * discountRate) / 100;

    let items = [];
    if (posMode === "os" && selectedOS) {
      items = [{
        description: `Serviço de Reparação OS #${selectedOS.osNumber || selectedOS.id} - ${selectedOS.equipmentName || ""}`.trim(),
        quantity: 1,
        unitPrice: subtotal,
        taxRate: getDefaultVatRate(companyInfo),
        discount: 0,
        total: subtotal,
        exemptionCode: "M02",
        exemptionReason: "Transmissão de bens e serviços não sujeita a IVA"
      }];
    } else {
      items = cart.map(item => ({
        description: item.name,
        quantity: item.cartQuantity,
        unitPrice: item.sellingPrice,
        taxRate: getDefaultVatRate(companyInfo),
        discount: 0,
        total: item.sellingPrice * item.cartQuantity,
        stockItemId: item.id,
        exemptionCode: "M02",
        exemptionReason: "Transmissão de bens e serviços não sujeita a IVA"
      }));
    }

    const invoiceData = {
      clientId: clientId || "final_consumer",
      clientName,
      type: "Fatura Recibo",
      invoiceType: "Fatura Recibo",
      category: posMode === "os" ? "SRV" : "COM",
      subtotal,
      discount: discountRate,
      discountAmount,
      taxRate: 0,
      taxAmount: 0,
      retentionAmount: 0,
      stampTaxAmount: 0,
      total,
      totalAmount: total,
      netTotal: total,
      exemptionCode: "M02",
      exemptionReason: "Transmissão de bens e serviços não sujeita a IVA",
      paymentMethod,
      items,
      ...(posMode === "os" && selectedOS ? { orderId: selectedOS.id } : {})
    };

    if (posMode === "os" && selectedOS) {
      const result = await onCheckoutOS(invoiceData, selectedOS.id);
      if (result !== false) {
        setSelectedOS(null);
        setSelectedClient("");
        setDiscountRate(0);
      }
    } else {
      const result = await onCheckout(invoiceData, cart);
      if (result !== false) {
        setCart([]);
        setSelectedClient("");
        setDiscountRate(0);
      }
    }
  };

  const handleOpenShiftSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    onOpenShift({
      operatorId: currentUser.uid,
      operatorName: currentUser.name || currentUser.email,
      openingDate: new Date().toISOString(),
      openingBalance,
      status: "open",
      totalSalesCash: 0,
      totalSalesTPA: 0,
      totalSalesTransfer: 0,
      totalSalesCredit: 0
    });
  };

  const handleCloseShiftSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShift) return;
    onCloseShift(activeShift.id, {
      closingDate: new Date().toISOString(),
      closingBalance,
      status: "closed"
    });
    setShowCloseShift(false);
  };

  // Views
  if (isLoading) {
    return <POSSkeleton />;
  }

  if (!activeShift) {
    return (
      <div className="flex h-[calc(100vh-8rem)] items-center justify-center bg-slate-50 dark:bg-[#0B1120] rounded-2xl">
        <form onSubmit={handleOpenShiftSubmit} className="bg-white dark:bg-slate-900 p-8 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 w-full max-w-md text-center">
          <div className="w-16 h-16 bg-brand-accent/10 rounded-full flex items-center justify-center text-brand-accent mx-auto mb-6">
            <Play size={32} className="ml-1" />
          </div>
          <h2 className="text-2xl font-black mb-2">Abrir Caixa</h2>
          <p className="text-slate-500 mb-6 text-sm">Insira o saldo inicial em dinheiro para iniciar as vendas.</p>
          
          <div className="text-left mb-6">
            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Saldo Inicial (Kz)</label>
            <input 
              type="number"
              required
              min="0"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(Number(e.target.value))}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 focus:ring-2 focus:ring-brand-accent outline-none font-medium"
            />
          </div>

          <button type="submit" className="w-full py-3 bg-brand-accent text-white rounded-xl font-bold hover:bg-brand-secondary transition-colors flex items-center justify-center gap-2">
            Iniciar Turno
          </button>
        </form>
      </div>
    );
  }

  if (showCloseShift) {
    return (
      <div className="flex h-[calc(100vh-8rem)] items-center justify-center bg-slate-50 dark:bg-[#0B1120] rounded-2xl">
        <form onSubmit={handleCloseShiftSubmit} className="bg-white dark:bg-slate-900 p-8 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 w-full max-w-md text-center">
          <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center text-red-500 mx-auto mb-6">
            <Square size={24} />
          </div>
          <h2 className="text-2xl font-black mb-2">Fechar Caixa</h2>
          <p className="text-slate-500 mb-6 text-sm">Insira o saldo final em dinheiro (gaveta) para o fecho.</p>
          
          <div className="text-left mb-6">
            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Saldo Final em Gaveta (Kz)</label>
            <input 
              type="number"
              required
              min="0"
              value={closingBalance}
              onChange={(e) => setClosingBalance(Number(e.target.value))}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 focus:ring-2 focus:ring-brand-accent outline-none font-medium"
            />
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={() => setShowCloseShift(false)} className="flex-1 py-3 bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 rounded-xl font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
              Cancelar
            </button>
            <button type="submit" className="flex-1 py-3 bg-red-500 text-white rounded-xl font-bold hover:bg-red-600 transition-colors flex items-center justify-center gap-2">
              Confirmar Fecho
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] gap-4">
      {/* Shift Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-brand-accent/10 rounded-full flex items-center justify-center text-brand-accent">
            <Clock size={20} />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-800 dark:text-white">Turno Aberto: {activeShift.operatorName}</p>
            <p className="text-xs text-slate-500">Iniciado às {new Date(activeShift.openingDate).toLocaleTimeString()}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
            <button 
              onClick={() => { setPosMode("products"); setSelectedOS(null); }}
              className={`px-4 py-2 text-sm font-bold rounded-md transition-all ${posMode === 'products' ? 'bg-white dark:bg-slate-700 text-brand-accent shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
            >
              Venda Direta
            </button>
            <button 
              onClick={() => setPosMode("os")}
              className={`px-4 py-2 text-sm font-bold rounded-md transition-all ${posMode === 'os' ? 'bg-white dark:bg-slate-700 text-brand-accent shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
            >
              Cobrar Serviço (OS)
            </button>
          </div>
          <button 
            onClick={() => setShowCloseShift(true)}
            className="px-4 py-2 bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400 font-bold rounded-lg hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors text-sm"
          >
            Fechar Caixa
          </button>
        </div>
      </div>

      <div className="flex gap-6 flex-1 min-h-0">
        {/* Selection Area */}
        <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden min-h-0">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
              <input
                type="text"
                placeholder={posMode === "products" ? "Pesquisar produtos (nome, marca, tipo)..." : "Pesquisar OS (ID, Cliente, Equipamento)..."}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-brand-accent outline-none text-sm"
              />
            </div>
          </div>

          <div className="flex-1 p-4 overflow-y-auto custom-scrollbar">
            {posMode === "products" ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {availableStock.map(item => (
                  <div 
                    key={item.id}
                    onClick={() => addToCart(item)}
                    className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-brand-accent hover:shadow-md transition-all group shrink-0"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className="p-2 bg-white dark:bg-slate-800 rounded-lg text-brand-accent group-hover:bg-brand-accent group-hover:text-white transition-colors">
                        <Package size={20} />
                      </span>
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-200 dark:bg-slate-700 px-2 py-1 rounded-full">
                        {item.quantity} em stock
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-800 dark:text-slate-200 line-clamp-2 min-h-[40px] mb-1">
                      {item.name}
                    </h3>
                    <p className="text-xs text-slate-500 mb-3">{item.brand} • {item.type}</p>
                    <div className="text-lg font-black text-brand-accent">
                      Kz {safeFmt(item.sellingPrice)}
                    </div>
                  </div>
                ))}
                
                {availableStock.length === 0 && (
                  <div className="col-span-full py-12 text-center text-slate-500">
                    <Package size={48} className="mx-auto mb-4 opacity-50" />
                    <p>Nenhum produto encontrado em stock.</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {availableOS.map(os => (
                  <div 
                    key={os.id}
                    onClick={() => setSelectedOS(os)}
                    className={`p-4 rounded-xl border cursor-pointer transition-all ${selectedOS?.id === os.id ? 'bg-brand-accent/5 border-brand-accent' : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-brand-accent hover:shadow-md'}`}
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex items-center gap-2">
                        <span className="p-2 bg-white dark:bg-slate-800 rounded-lg text-brand-accent">
                          <Wrench size={16} />
                        </span>
                        <div>
                          <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">#{os.id.slice(0, 8)}</p>
                          <h3 className="font-bold text-slate-800 dark:text-slate-200 line-clamp-1">{os.clientName}</h3>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-emerald-600 bg-emerald-100 px-2 py-1 rounded-full flex items-center gap-1">
                        <CheckCircle2 size={12} />
                        Concluído
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mb-3 line-clamp-1">
                      {os.equipmentName} - {os.serialNumber}
                    </p>
                    <div className="text-lg font-black text-brand-accent">
                      Kz {safeFmt(os.priceCharged || os.total || 0)}
                    </div>
                  </div>
                ))}
                {availableOS.length === 0 && (
                  <div className="col-span-full py-12 text-center text-slate-500">
                    <Wrench size={48} className="mx-auto mb-4 opacity-50" />
                    <p>Nenhuma OS concluída pendente de pagamento.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Cart/Checkout Summary */}
        <div className="w-[400px] flex flex-col bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden shrink-0">
          <div className="p-4 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
            <h2 className="font-bold text-lg flex items-center gap-2">
              <ShoppingCart size={20} className="text-brand-accent" />
              {posMode === "products" ? "Carrinho" : "Ordem de Serviço"}
            </h2>
            {posMode === "products" && (
              <span className="bg-brand-accent text-white px-2 py-1 rounded-full text-xs font-bold">
                {cart.reduce((s, i) => s + i.cartQuantity, 0)} itens
              </span>
            )}
          </div>

          <div className="flex-1 p-4 overflow-y-auto custom-scrollbar space-y-3 min-h-[150px]">
            {posMode === "products" ? (
              cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-500">
                  <ShoppingCart size={48} className="mb-4 opacity-20" />
                  <p>Carrinho vazio</p>
                </div>
              ) : (
                cart.map(item => (
                  <div key={item.id} className="flex flex-col gap-2 p-3 bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800 rounded-xl">
                    <div className="flex justify-between items-start pt-1">
                      <span className="font-semibold text-sm line-clamp-2 pr-2">{item.name}</span>
                      <button onClick={() => removeFromCart(item.id)} className="text-red-400 hover:text-red-500 p-1">
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <div className="flex justify-between items-center mt-2">
                      <div className="flex items-center gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-1">
                        <button 
                          onClick={() => updateQuantity(item.id, -1)}
                          className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
                        >
                          <Minus size={14} />
                        </button>
                        <span className="font-bold text-sm w-4 text-center">{item.cartQuantity}</span>
                        <button 
                          onClick={() => updateQuantity(item.id, 1)}
                          className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      <span className="font-bold text-brand-accent">
                        Kz {safeFmt(item.sellingPrice * item.cartQuantity)}
                      </span>
                    </div>
                  </div>
                ))
              )
            ) : (
              // OS Detail View
              !selectedOS ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-500 text-center p-6">
                  <Wrench size={48} className="mb-4 opacity-20 mx-auto" />
                  <p>Selecione uma ordem de serviço para cobrar.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-4 p-4 bg-slate-50 dark:bg-slate-800/30 border border-brand-accent/20 rounded-xl h-full">
                  <div>
                    <h3 className="font-bold text-slate-800 dark:text-white mb-1">OS #{selectedOS.id.slice(0, 8)}</h3>
                    <p className="text-sm text-slate-500">{selectedOS.equipmentName}</p>
                  </div>
                  <div className="space-y-2 text-sm bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                    <p className="flex justify-between"><span className="text-slate-500">Cliente:</span> <span className="font-bold text-slate-700 dark:text-slate-200">{selectedOS.clientName}</span></p>
                    <p className="flex justify-between"><span className="text-slate-500">Técnico:</span> <span>{selectedOS.technicalName || "N/A"}</span></p>
                  </div>
                  <div className="mt-auto pt-4 flex justify-between items-center text-lg font-black border-t border-slate-200 dark:border-slate-700">
                    <span>Custo do Serviço:</span>
                    <span className="text-brand-accent">Kz {safeFmt(selectedOS.priceCharged || selectedOS.total || 0)}</span>
                  </div>
                </div>
              )
            )}
          </div>

          <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 space-y-4 shrink-0">
            {posMode === "products" && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <User size={16} className="text-slate-500" />
                  <select
                    value={selectedClient}
                    onChange={(e) => setSelectedClient(e.target.value)}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-sm outline-none focus:ring-2 focus:ring-brand-accent"
                  >
                    <option value="">Consumidor Final</option>
                    {clients.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <CreditCard size={16} className="text-slate-500" />
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-sm outline-none focus:ring-2 focus:ring-brand-accent"
              >
                <option value="Transferência">Transferência Bancária</option>
                <option value="Numerário">Numerário / Cash</option>
                <option value="TPA">TPA</option>
                <option value="Depósito">Depósito</option>
              </select>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex justify-between text-sm text-slate-500">
                <span>Subtotal</span>
                <span>Kz {safeFmt(calculateSubtotal())}</span>
              </div>
              <div className="flex justify-between items-center text-sm text-slate-500">
                <span className="flex items-center gap-1">
                  <Tag size={14} /> Desconto (%)
                </span>
                <input 
                  type="number" 
                  min="0" 
                  max="100"
                  value={discountRate}
                  onChange={(e) => setDiscountRate(Number(e.target.value))}
                  className="w-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded pt-1 pb-1 px-2 text-right outline-none"
                  disabled={posMode === "os"} // Prevent discount overriding OS price unless intended
                />
              </div>
              <div className="flex justify-between items-center pt-2 text-lg font-black text-slate-800 dark:text-white">
                <span>Total</span>
                <span className="text-brand-accent">Kz {safeFmt(calculateTotal())}</span>
              </div>
            </div>

            <button
              onClick={handleCheckoutSubmit}
              disabled={(posMode === "products" && cart.length === 0) || (posMode === "os" && !selectedOS)}
              className="w-full flex justify-center items-center gap-2 py-4 bg-brand-primary hover:bg-brand-secondary text-white rounded-xl font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Receipt size={20} />
              {posMode === "products" ? "Finalizar Venda" : "Cobrar Serviço"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

