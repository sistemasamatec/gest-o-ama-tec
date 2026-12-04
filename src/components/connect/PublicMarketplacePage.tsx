import React, { useState, useEffect, useMemo } from "react";
import {
  Search,
  Filter,
  ShoppingBag,
  ShoppingCart,
  MapPin,
  Tag,
  Phone,
  MessageCircle,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Building2,
  Sparkles,
  ArrowLeft,
  X,
  ChevronLeft,
  ChevronDown,
  Info,
  Clock,
  Layers,
  CheckCircle2,
  Package,
  Wrench,
  Crown,
  Star,
  Share2,
  Copy,
  Check,
  Facebook,
  Share,
  Plus,
  Minus,
  Trash2,
  AlertCircle,
  Send,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db } from "../../firebase";
import {
  ConnectListing,
  ConnectListingCategory,
  CONNECT_LISTING_CATEGORIES,
  ConnectPartner,
} from "../../types";
import {
  WHATSAPP_VENDAS,
  WHATSAPP_VENDAS_DISPLAY,
  WHATSAPP_SERVICOS,
  WHATSAPP_SERVICOS_DISPLAY,
  getWhatsAppVendasLink,
} from "../../config/whatsapp";

interface PublicMarketplacePageProps {
  onBack?: () => void;
  darkMode?: boolean;
}

export interface MarketplaceCartItem {
  listing: ConnectListing;
  quantity: number;
}

/**
 * Utilitário de formatação de valores em Kwanzas
 */
export function formatKzHelper(val: number): string {
  return new Intl.NumberFormat("pt-AO", {
    style: "currency",
    currency: "AOA",
    maximumFractionDigits: 0,
  })
    .format(val || 0)
    .replace("AOA", "Kz");
}

/**
 * Utilitário para extrair ID de artigo a partir do hash, pathname ou query string
 */
export function getInitialListingIdFromUrl(): string | null {
  try {
    const hash = window.location.hash || "";
    const path = window.location.pathname || "";
    const search = window.location.search || "";

    // 1. Query param: ?artigo=xxx ou ?id=xxx
    const searchParams = new URLSearchParams(search);
    if (searchParams.get("artigo")) return searchParams.get("artigo");
    if (searchParams.get("id")) return searchParams.get("id");

    // 2. Hash routing: #/mercado/artigo/xxx ou #/mercado/xxx ou #/artigo/xxx
    if (hash) {
      const cleanHash = hash.replace(/^#\/?/, "");
      const parts = cleanHash.split("/").filter(Boolean);
      if (parts.length >= 2 && (parts[0] === "mercado" || parts[0] === "marketplace" || parts[0] === "pracinha")) {
        if (parts[1] === "artigo" && parts[2]) return parts[2];
        if (parts[1] && parts[1] !== "artigo") return parts[1];
      }
      if (parts.length === 2 && parts[0] === "artigo" && parts[1]) {
        return parts[1];
      }
      if (parts.length === 1 && parts[0] !== "mercado" && parts[0] !== "marketplace" && parts[0] !== "pracinha") {
        return parts[0];
      }
    }

    // 3. Pathname: /mercado/artigo/xxx ou /mercado/xxx
    const pathParts = path.split("/").filter(Boolean);
    if (pathParts.length >= 2 && (pathParts[0] === "mercado" || pathParts[0] === "marketplace" || pathParts[0] === "pracinha")) {
      if (pathParts[1] === "artigo" && pathParts[2]) return pathParts[2];
      if (pathParts[1] && pathParts[1] !== "artigo") return pathParts[1];
    }
  } catch (e) {
    console.warn("Aviso ao extrair ID de artigo da URL:", e);
  }
  return null;
}

/**
 * Gera URL canónica e partilhável de um artigo na Pracinha
 */
export function getListingShareUrl(listingId: string): string {
  const origin = window.location.origin || "";
  return `${origin}/#/mercado/${listingId}`;
}

/**
 * Gera mensagem estruturada de WhatsApp para compra de artigo individual (Canal de Vendas)
 */
export function generateListingWhatsAppMessage(
  listing: ConnectListing,
  partner?: ConnectPartner | null,
  categoryLabel?: string
): string {
  const isDirect = !listing.partnerId;
  const originText = isDirect
    ? "Ama Tec 365 (Venda Direta)"
    : partner?.planTier === "pro"
      ? `Parceiro Pro Credenciado (${listing.partnerName || partner?.companyName || "Parceiro Ama Tec"})`
      : `Parceiro Credenciado (${listing.partnerName || partner?.companyName || "Parceiro Ama Tec"})`;

  const shareUrl = getListingShareUrl(listing.id);

  return `Olá! Vi o anúncio na Pracinha Ama Tec 365:
📌 *${listing.title}*
💰 *Preço:* ${formatKzHelper(listing.price)}
🏷️ *Categoria:* ${categoryLabel || listing.category}
🏢 *Origem:* ${originText}
${listing.location ? `📍 *Localização:* ${listing.location}\n` : ""}🔗 *Link:* ${shareUrl}

Gostaria de obter mais informações sobre a disponibilidade e condições de aquisição.`;
}

/**
 * Gera mensagem consolidada de WhatsApp para checkout do Carrinho de Compras (Canal de Vendas)
 */
export function generateCartWhatsAppMessage(
  cartItems: MarketplaceCartItem[],
  totalValue: number
): string {
  const totalItemsCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);

  const itemsList = cartItems
    .map((item, index) => {
      const subtotal = item.listing.price * item.quantity;
      const shareUrl = getListingShareUrl(item.listing.id);
      return `${index + 1}️⃣ *${item.listing.title}*
   • Quantidade: ${item.quantity}x
   • Preço Unitário: ${formatKzHelper(item.listing.price)}
   • Subtotal: ${formatKzHelper(subtotal)}
   • Artigo: ${shareUrl}`;
    })
    .join("\n\n");

  return `Olá! Gostaria de finalizar a encomenda dos seguintes artigos da Pracinha Ama Tec 365:

🛒 *RESUMO DO PEDIDO NO CARRINHO:*
------------------------------------------------
${itemsList}
------------------------------------------------
📦 *Total de Itens:* ${totalItemsCount} unidade(s) (${cartItems.length} produto(s))
💰 *VALOR TOTAL CONSOLIDADO:* ${formatKzHelper(totalValue)}
------------------------------------------------

Por favor, confirmem a disponibilidade dos equipamentos e as opções de pagamento e entrega em Luanda.`;
}

export function PublicMarketplacePage({
  onBack,
  darkMode = false,
}: PublicMarketplacePageProps) {
  const [listings, setListings] = useState<ConnectListing[]>([]);
  const [partnersMap, setPartnersMap] = useState<Record<string, ConnectPartner>>({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("todas");
  const [selectedListing, setSelectedListing] = useState<ConnectListing | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  // Cart state
  const [cart, setCart] = useState<MarketplaceCartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartToast, setCartToast] = useState<string | null>(null);

  // Share state
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Toast feedback helper
  const showToast = (msg: string) => {
    setCartToast(msg);
    setTimeout(() => setCartToast(null), 3000);
  };

  // Cart Helpers
  const addToCart = (listing: ConnectListing, quantity = 1) => {
    setCart((prev) => {
      const existingIndex = prev.findIndex((item) => item.listing.id === listing.id);
      if (existingIndex > -1) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + quantity,
        };
        return updated;
      }
      return [...prev, { listing, quantity }];
    });
    showToast(`"${listing.title}" adicionado ao carrinho!`);
  };

  const updateCartQuantity = (listingId: string, delta: number) => {
    setCart((prev) => {
      return prev
        .map((item) => {
          if (item.listing.id === listingId) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as MarketplaceCartItem[];
    });
  };

  const removeFromCart = (listingId: string) => {
    setCart((prev) => prev.filter((item) => item.listing.id !== listingId));
    showToast("Artigo removido do carrinho.");
  };

  const clearCart = () => {
    setCart([]);
  };

  // Computed Cart metrics
  const totalCartCount = useMemo(() => {
    return cart.reduce((acc, item) => acc + item.quantity, 0);
  }, [cart]);

  const totalCartValue = useMemo(() => {
    return cart.reduce((acc, item) => acc + item.listing.price * item.quantity, 0);
  }, [cart]);

  // Finalize Cart on WhatsApp
  const handleFinalizeCartWhatsApp = () => {
    if (cart.length === 0) return;
    const msg = generateCartWhatsAppMessage(cart, totalCartValue);
    const waUrl = getWhatsAppVendasLink(msg);
    const popup = window.open(waUrl, "_blank", "noopener,noreferrer");
    if (!popup) {
      window.location.href = waUrl;
    }
    clearCart();
    setIsCartOpen(false);
    showToast("Pedido enviado para o WhatsApp de Vendas!");
  };

  // Firestore listener for partners (to resolve plan tiers: Pro vs Básico)
  useEffect(() => {
    const qPartners = query(collection(db, "connect_partners"), where("status", "==", "ativo"));
    const unsubPartners = onSnapshot(
      qPartners,
      (snapshot) => {
        const map: Record<string, ConnectPartner> = {};
        snapshot.forEach((docSnap) => {
          map[docSnap.id] = { id: docSnap.id, ...docSnap.data() } as ConnectPartner;
        });
        setPartnersMap(map);
      },
      (err) => {
        console.warn("Aviso ao carregar parceiros na Pracinha pública:", err);
      }
    );
    return () => unsubPartners();
  }, []);

  // Firestore real-time listener for active listings (public read permitted by firestore.rules)
  useEffect(() => {
    setLoading(true);
    const q = query(
      collection(db, "connect_listings"),
      where("status", "==", "ativo")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: ConnectListing[] = [];
        snapshot.forEach((docSnap) => {
          items.push({ id: docSnap.id, ...docSnap.data() } as ConnectListing);
        });
        // Sort newest first
        items.sort((a, b) => {
          const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
          const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
          return tB - tA;
        });
        setListings(items);
        setLoading(false);
      },
      (error) => {
        console.error("Erro ao carregar anúncios da Pracinha:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // Check URL on load or listings update to open targeted listing
  useEffect(() => {
    if (listings.length > 0) {
      const targetId = getInitialListingIdFromUrl();
      if (targetId) {
        const found = listings.find((l) => l.id === targetId);
        if (found) {
          setSelectedListing(found);
          setActivePhotoIndex(0);
        }
      }
    }
  }, [listings]);

  // Listen to popstate and hashchange events
  useEffect(() => {
    const handleUrlChange = () => {
      const targetId = getInitialListingIdFromUrl();
      if (targetId && listings.length > 0) {
        const found = listings.find((l) => l.id === targetId);
        if (found) {
          setSelectedListing(found);
          setActivePhotoIndex(0);
        }
      } else if (!targetId) {
        setSelectedListing(null);
      }
    };

    window.addEventListener("hashchange", handleUrlChange);
    window.addEventListener("popstate", handleUrlChange);
    return () => {
      window.removeEventListener("hashchange", handleUrlChange);
      window.removeEventListener("popstate", handleUrlChange);
    };
  }, [listings]);

  // Open Listing modal and update URL
  const handleOpenListing = (item: ConnectListing) => {
    setSelectedListing(item);
    setActivePhotoIndex(0);
    setShowShareMenu(false);
    setCopiedLink(false);
    try {
      const targetHash = `#/mercado/${item.id}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, "", targetHash);
      }
    } catch (e) {
      console.warn("Aviso ao atualizar histórico de navegação:", e);
    }
  };

  // Close Listing modal and restore URL
  const handleCloseListing = () => {
    setSelectedListing(null);
    setShowShareMenu(false);
    setCopiedLink(false);
    try {
      const isPathMercado = window.location.pathname.startsWith("/mercado");
      const targetUrl = isPathMercado ? "/mercado" : "#/mercado";
      window.history.pushState(null, "", targetUrl);
    } catch (e) {
      console.warn("Aviso ao restaurar URL:", e);
    }
  };

  // Filter listings by search, category, and partner payment status
  const filteredListings = useMemo(() => {
    return listings.filter((item) => {
      // Regra de Pagamento / Visibilidade:
      // Artigos de parceiros só aparecem se o parceiro estiver em dia
      if (item.partnerId) {
        if (item.partnerPaymentStatus === "atrasado" || item.partnerPaymentStatus === "suspenso") {
          return false;
        }
        const partner = partnersMap[item.partnerId];
        if (partner && (partner.currentPaymentStatus === "atrasado" || partner.currentPaymentStatus === "suspenso" || partner.status === "suspended")) {
          return false;
        }
      }

      const matchesCategory =
        selectedCategory === "todas" || item.category === selectedCategory;

      const q = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.title?.toLowerCase().includes(q) ||
        item.description?.toLowerCase().includes(q) ||
        item.location?.toLowerCase().includes(q) ||
        item.partnerName?.toLowerCase().includes(q);

      return matchesCategory && matchesSearch;
    });
  }, [listings, partnersMap, selectedCategory, searchTerm]);

  // WhatsApp Contact Generator for single listing (Vendas: 244951158866)
  const generateSingleWhatsAppLink = (listing: ConnectListing) => {
    const partner = listing.partnerId ? partnersMap[listing.partnerId] : null;
    const catLabel = CONNECT_LISTING_CATEGORIES.find((c) => c.id === listing.category)?.label;
    const message = generateListingWhatsAppMessage(listing, partner, catLabel);
    return getWhatsAppVendasLink(message);
  };

  // Share handlers
  const handleCopyShareLink = (listingId: string) => {
    const url = getListingShareUrl(listingId);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url);
    } else {
      const el = document.createElement("textarea");
      el.value = url;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleShareWhatsApp = (listing: ConnectListing) => {
    const shareUrl = getListingShareUrl(listing.id);
    const text = `🛍️ Olha este artigo na Pracinha Ama Tec 365:\n📌 *${listing.title}*\n💰 *Preço:* ${formatKzHelper(listing.price)}\n📍 *Local:* ${listing.location || "Luanda"}\n\n👉 *Ver detalhes:* ${shareUrl}`;
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleShareFacebook = (listing: ConnectListing) => {
    const shareUrl = getListingShareUrl(listing.id);
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
    window.open(fbUrl, "_blank", "width=600,height=500,noopener,noreferrer");
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-6 px-4 sm:px-6 lg:px-8 relative">
      {/* Toast Notification */}
      <AnimatePresence>
        {cartToast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-4 right-4 z-[99999] px-4 py-3 rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xl border border-slate-700/40 dark:border-slate-300 flex items-center gap-2 text-xs font-bold"
          >
            <CheckCircle2 size={16} className="text-emerald-500" />
            <span>{cartToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Header Navigation */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <button
            id="btn-back-main"
            onClick={onBack || (() => (window.location.href = "/"))}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 shadow-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft size={16} />
            <span>Voltar ao Início</span>
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            <a
              id="link-services-connect"
              href="/connect-public"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors border border-slate-200 dark:border-slate-700"
            >
              <Wrench size={14} className="text-blue-600 dark:text-blue-400" />
              <span>Serviços & Soluções</span>
            </a>

            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-600 text-white shadow-xs">
              <ShoppingBag size={14} />
              <span>Pracinha Ama Tec 365</span>
            </span>

            {/* Cart Header Button */}
            <button
              id="btn-open-cart-header"
              onClick={() => setIsCartOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition-all active:scale-95"
            >
              <ShoppingCart size={15} />
              <span>Carrinho ({totalCartCount})</span>
              {totalCartValue > 0 && (
                <span className="hidden sm:inline bg-emerald-800/60 px-2 py-0.5 rounded-lg text-[11px]">
                  {formatKzHelper(totalCartValue)}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Hero Section */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 p-6 sm:p-10 text-white shadow-xl border border-slate-800">
          <div className="absolute top-0 right-0 -translate-y-12 translate-x-12 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-blue-500/20 text-blue-300 border border-blue-400/30">
              <Sparkles size={14} />
              <span>Pracinha Ama Tec 365 — Catálogo Oficial</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              Equipamentos, Tecnologia & Oportunidades
            </h1>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
              Encontre computadores, servidores, componentes, eletrodomésticos, ferramentas e utilidades com garantia de qualidade{" "}
              <strong className="text-white">Ama Tec Direto</strong> ou da nossa rede de parceiros credenciados.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
              <span className="text-blue-300 font-medium">Uma necessidade. Uma solução.</span>
              <span className="text-slate-500">•</span>
              <span className="text-emerald-400 font-bold flex items-center gap-1">
                <MessageCircle size={13} />
                <span>Canal de Vendas WhatsApp: {WHATSAPP_VENDAS_DISPLAY}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Search & Filters Bar */}
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search
                size={18}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="marketplace-search-input"
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Pesquisar por produto, marca, categoria ou localização..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-sm outline-none focus:border-blue-600 focus:bg-white dark:focus:bg-slate-800 transition-all"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600"
                >
                  Limpar
                </button>
              )}
            </div>

            {/* Category Filter Select */}
            <div className="w-full md:w-72">
              <select
                id="marketplace-category-select"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-sm outline-none focus:border-blue-600 focus:bg-white dark:focus:bg-slate-800 font-medium transition-all"
              >
                <option value="todas">Todas as Categorias ({listings.length})</option>
                {CONNECT_LISTING_CATEGORIES.map((cat) => {
                  const count = listings.filter((l) => l.category === cat.id).length;
                  return (
                    <option key={cat.id} value={cat.id}>
                      {cat.label} ({count})
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {/* Category Quick Tags */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 custom-scrollbar">
            <button
              onClick={() => setSelectedCategory("todas")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                selectedCategory === "todas"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              Todos ({listings.length})
            </button>
            {CONNECT_LISTING_CATEGORIES.map((cat) => {
              const count = listings.filter((l) => l.category === cat.id).length;
              if (count === 0 && selectedCategory !== cat.id) return null;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                    selectedCategory === cat.id
                      ? "bg-blue-600 text-white shadow-xs"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  {cat.label} {count > 0 && `(${count})`}
                </button>
              );
            })}
          </div>
        </div>

        {/* Listings Grid or Empty State */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div
                key={n}
                className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 animate-pulse"
              >
                <div className="aspect-16/10 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
                <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded-md w-3/4" />
                <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded-md w-1/2" />
                <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded-xl w-1/3 pt-2" />
              </div>
            ))}
          </div>
        ) : filteredListings.length === 0 ? (
          <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="w-16 h-16 bg-blue-500/10 text-blue-600 rounded-2xl flex items-center justify-center mx-auto">
              <ShoppingBag size={28} />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Nenhum artigo encontrado
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Não encontramos nenhum artigo disponível com os filtros selecionados. Tente ajustar os termos de pesquisa ou selecionar outra categoria.
            </p>
            <button
              onClick={() => {
                setSearchTerm("");
                setSelectedCategory("todas");
              }}
              className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-colors"
            >
              Ver Todos os Artigos
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
            {filteredListings.map((item) => {
              const partner = item.partnerId ? partnersMap[item.partnerId] : null;
              const isDirect = !item.partnerId;
              const isProPartner = partner?.planTier === "pro";
              const catLabel =
                CONNECT_LISTING_CATEGORIES.find((c) => c.id === item.category)?.label ||
                item.category;
              const inCartItem = cart.find((c) => c.listing.id === item.id);

              return (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="group bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {/* Image Area */}
                    <div
                      onClick={() => handleOpenListing(item)}
                      className="relative aspect-16/10 bg-slate-100 dark:bg-slate-800 overflow-hidden cursor-pointer"
                    >
                      {item.photos && item.photos.length > 0 ? (
                        <img
                          src={item.photos[0]}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-1">
                          <ShoppingBag size={28} className="opacity-40" />
                          <span className="text-[10px] font-semibold">Sem fotografia</span>
                        </div>
                      )}

                      {/* Top Badges */}
                      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5 pointer-events-none">
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-slate-950/80 backdrop-blur-xs text-white shadow-xs">
                          {catLabel}
                        </span>

                        {isDirect ? (
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-blue-600 text-white shadow-xs flex items-center gap-1">
                            <ShieldCheck size={11} />
                            <span>Ama Tec Direto</span>
                          </span>
                        ) : isProPartner ? (
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-amber-500 text-slate-950 shadow-xs flex items-center gap-1">
                            <Crown size={11} />
                            <span>Parceiro Pro</span>
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-slate-900/80 backdrop-blur-xs text-slate-200 border border-slate-700/50 flex items-center gap-1">
                            <Building2 size={11} />
                            <span>Parceiro</span>
                          </span>
                        )}
                      </div>

                      {item.photos && item.photos.length > 1 && (
                        <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-black/60 text-white backdrop-blur-xs">
                          +{item.photos.length - 1} fotos
                        </div>
                      )}
                    </div>

                    {/* Content Box */}
                    <div className="p-4 space-y-2.5">
                      {/* Origin and Location */}
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        <span className="truncate max-w-[140px]">
                          {isDirect
                            ? "Venda Direta Ama Tec"
                            : item.partnerName || partner?.companyName || "Parceiro Credenciado"}
                        </span>
                        {item.location && (
                          <span className="flex items-center gap-1 shrink-0">
                            <MapPin size={11} className="text-slate-400" />
                            <span className="truncate max-w-[100px]">{item.location}</span>
                          </span>
                        )}
                      </div>

                      {/* Title */}
                      <h3
                        onClick={() => handleOpenListing(item)}
                        className="font-bold text-sm text-slate-900 dark:text-white line-clamp-2 cursor-pointer hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                      >
                        {item.title}
                      </h3>

                      {/* Description Preview */}
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  {/* Price & Action Footer */}
                  <div className="p-4 pt-0 space-y-3">
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-baseline justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Preço
                      </span>
                      <span className="text-base font-extrabold text-blue-600 dark:text-blue-400">
                        {formatKzHelper(item.price)}
                      </span>
                    </div>

                    {/* Action Buttons: Add to Cart & Details */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => addToCart(item)}
                        className={`w-full py-2.5 px-2 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5 shadow-xs ${
                          inCartItem
                            ? "bg-emerald-600 text-white hover:bg-emerald-700"
                            : "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white border border-emerald-500/30"
                        }`}
                      >
                        <ShoppingCart size={13} />
                        <span>{inCartItem ? `(${inCartItem.quantity}) +1` : "Carrinho"}</span>
                      </button>

                      <button
                        onClick={() => handleOpenListing(item)}
                        className="w-full py-2.5 px-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-bold text-xs transition-colors flex items-center justify-center gap-1"
                      >
                        <Info size={13} />
                        <span>Detalhes</span>
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Modal: Full Article Detail & WhatsApp Contact & Share */}
        <AnimatePresence>
          {selectedListing && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={handleCloseListing}
                className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
              />

              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                className="relative w-full max-w-3xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-10 my-8 max-h-[92vh] flex flex-col"
              >
                {/* Modal Header */}
                <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/50 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-600 text-white shadow-xs">
                      {CONNECT_LISTING_CATEGORIES.find((c) => c.id === selectedListing.category)?.label ||
                        selectedListing.category}
                    </span>

                    {!selectedListing.partnerId ? (
                      <span className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center gap-1">
                        <ShieldCheck size={13} />
                        <span>Ama Tec Direto</span>
                      </span>
                    ) : partnersMap[selectedListing.partnerId]?.planTier === "pro" ? (
                      <span className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-300 border border-amber-300 dark:border-amber-700 flex items-center gap-1">
                        <Crown size={13} />
                        <span>Parceiro Pro</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200 flex items-center gap-1">
                        <Building2 size={13} />
                        <span>Parceiro Credenciado</span>
                      </span>
                    )}
                  </div>

                  <button
                    onClick={handleCloseListing}
                    className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>

                {/* Modal Body */}
                <div className="p-4 sm:p-6 overflow-y-auto space-y-6">
                  {/* Photo Gallery */}
                  {selectedListing.photos && selectedListing.photos.length > 0 ? (
                    <div className="space-y-3">
                      <div className="relative aspect-16/9 bg-slate-950 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
                        <img
                          src={selectedListing.photos[activePhotoIndex] || selectedListing.photos[0]}
                          alt={selectedListing.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain bg-black/5 dark:bg-black/40"
                        />

                        {selectedListing.photos.length > 1 && (
                          <>
                            <button
                              onClick={() =>
                                setActivePhotoIndex((prev) =>
                                  prev === 0 ? selectedListing.photos.length - 1 : prev - 1
                                )
                              }
                              className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 hover:bg-black/70 text-white backdrop-blur-xs transition-colors"
                            >
                              <ChevronLeft size={18} />
                            </button>
                            <button
                              onClick={() =>
                                setActivePhotoIndex((prev) =>
                                  prev === selectedListing.photos.length - 1 ? 0 : prev + 1
                                )
                              }
                              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 hover:bg-black/70 text-white backdrop-blur-xs transition-colors"
                            >
                              <ChevronRight size={18} />
                            </button>
                          </>
                        )}
                      </div>

                      {/* Thumbnails */}
                      {selectedListing.photos.length > 1 && (
                        <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
                          {selectedListing.photos.map((photoUrl, idx) => (
                            <button
                              key={idx}
                              onClick={() => setActivePhotoIndex(idx)}
                              className={`relative w-16 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-all ${
                                activePhotoIndex === idx
                                    ? "border-blue-600 ring-2 ring-blue-500/20"
                                  : "border-slate-200 dark:border-slate-800 opacity-60 hover:opacity-100"
                              }`}
                            >
                              <img
                                src={photoUrl}
                                alt={`Miniatura ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="aspect-16/9 bg-slate-100 dark:bg-slate-800 rounded-2xl flex flex-col items-center justify-center text-slate-400 gap-2 border border-slate-200 dark:border-slate-800">
                      <ShoppingBag size={40} className="opacity-40" />
                      <span className="text-xs font-semibold">Sem fotos associadas</span>
                    </div>
                  )}

                  {/* Title & Price Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="space-y-1">
                      <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                        {selectedListing.title}
                      </h2>
                      {selectedListing.location && (
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                          <MapPin size={14} className="text-blue-600 dark:text-blue-400" />
                          <span>{selectedListing.location}</span>
                        </p>
                      )}
                    </div>

                    <div className="shrink-0 bg-blue-50 dark:bg-blue-950/40 p-3.5 rounded-2xl border border-blue-100 dark:border-blue-900/30 text-right sm:text-right">
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                        Valor de Aquisição
                      </span>
                      <span className="text-xl sm:text-2xl font-black text-blue-600 dark:text-blue-400">
                        {formatKzHelper(selectedListing.price)}
                      </span>
                    </div>
                  </div>

                  {/* Link Partilha Rápida Box */}
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700/60 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <Share2 size={16} className="text-blue-600 dark:text-blue-400 shrink-0" />
                      <div className="text-xs">
                        <p className="font-bold text-slate-800 dark:text-slate-200">Link direto deste artigo</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs sm:max-w-md font-mono">
                          {getListingShareUrl(selectedListing.id)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                      <button
                        onClick={() => handleCopyShareLink(selectedListing.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                          copiedLink
                            ? "bg-emerald-600 text-white"
                            : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {copiedLink ? <Check size={13} /> : <Copy size={13} />}
                        <span>{copiedLink ? "Link Copiado!" : "Copiar Link"}</span>
                      </button>

                      <button
                        onClick={() => handleShareWhatsApp(selectedListing)}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 transition-colors"
                      >
                        <MessageCircle size={13} />
                        <span>WhatsApp</span>
                      </button>
                    </div>
                  </div>

                  {/* Description Section */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Descrição & Especificações Técnicas
                    </h3>
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {selectedListing.description}
                    </div>
                  </div>

                  {/* Trust & Guarantee Info */}
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border border-blue-100 dark:border-blue-900/30 flex items-start gap-3">
                    <ShieldCheck size={20} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                    <div className="text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
                      <p className="font-bold text-slate-900 dark:text-white">
                        Garantia e Suporte Ama Tec 365
                      </p>
                      <p>
                        Todos os artigos da Pracinha Ama Tec 365 passam por validação técnica para garantir a conformidade dos equipamentos e suporte na faturação.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Modal Footer / Cart & WhatsApp Actions */}
                <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400 text-center sm:text-left">
                    Canal Comercial de Vendas: <strong className="text-slate-700 dark:text-slate-200">{WHATSAPP_VENDAS_DISPLAY}</strong>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
                    <button
                      onClick={() => {
                        addToCart(selectedListing);
                        setIsCartOpen(true);
                      }}
                      className="w-full sm:w-auto px-5 py-3.5 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 rounded-2xl font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
                    >
                      <ShoppingCart size={18} />
                      <span>Adicionar ao Carrinho</span>
                    </button>

                    <a
                      id="btn-whatsapp-contact"
                      href={generateSingleWhatsAppLink(selectedListing)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full sm:w-auto px-6 py-3.5 bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white rounded-2xl font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
                    >
                      <MessageCircle size={18} />
                      <span>Comprar no WhatsApp</span>
                    </a>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Floating Cart Button (when items exist in cart) */}
        {totalCartCount > 0 && (
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="fixed bottom-6 right-6 z-40"
          >
            <button
              id="btn-floating-cart"
              onClick={() => setIsCartOpen(true)}
              className="flex items-center gap-3 px-5 py-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xl border-2 border-white/20 transition-all transform hover:scale-105 active:scale-95"
            >
              <div className="relative">
                <ShoppingCart size={22} />
                <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-white text-emerald-800 text-[11px] font-black flex items-center justify-center shadow-xs">
                  {totalCartCount}
                </span>
              </div>
              <div className="text-left font-sans">
                <p className="text-[10px] uppercase font-bold text-emerald-200 leading-none">Meu Carrinho</p>
                <p className="text-sm font-black leading-none mt-0.5">{formatKzHelper(totalCartValue)}</p>
              </div>
            </button>
          </motion.div>
        )}

        {/* Cart Drawer / Slide-Over Modal */}
        <AnimatePresence>
          {isCartOpen && (
            <div className="fixed inset-0 z-50 flex justify-end">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsCartOpen(false)}
                className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
              />

              <motion.div
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring", damping: 25, stiffness: 200 }}
                className="relative w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl z-10 flex flex-col justify-between border-l border-slate-200 dark:border-slate-800"
              >
                {/* Cart Header */}
                <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60 shrink-0">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                      <ShoppingCart size={18} />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                        Carrinho de Compras
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {totalCartCount} item(s) selecionado(s)
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {cart.length > 0 && (
                      <button
                        onClick={clearCart}
                        title="Esvaziar carrinho"
                        className="p-2 text-xs font-bold text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition-colors"
                      >
                        Limpar
                      </button>
                    )}
                    <button
                      onClick={() => setIsCartOpen(false)}
                      className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <X size={20} />
                    </button>
                  </div>
                </div>

                {/* Cart Items List */}
                <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3">
                  {cart.length === 0 ? (
                    <div className="py-16 text-center space-y-4">
                      <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 text-slate-400 rounded-full flex items-center justify-center mx-auto">
                        <ShoppingBag size={28} />
                      </div>
                      <div className="space-y-1">
                        <p className="font-bold text-slate-800 dark:text-slate-200">
                          O seu carrinho está vazio
                        </p>
                        <p className="text-xs text-slate-500 max-w-xs mx-auto">
                          Explore os artigos da Pracinha Ama Tec 365 e adicione produtos para encomendar.
                        </p>
                      </div>
                      <button
                        onClick={() => setIsCartOpen(false)}
                        className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition-colors"
                      >
                        Explorar Artigos
                      </button>
                    </div>
                  ) : (
                    cart.map((item) => {
                      const itemSubtotal = item.listing.price * item.quantity;
                      return (
                        <div
                          key={item.listing.id}
                          className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800 flex gap-3 items-center justify-between"
                        >
                          {/* Thumbnail */}
                          <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-700 shrink-0">
                            {item.listing.photos && item.listing.photos[0] ? (
                              <img
                                src={item.listing.photos[0]}
                                alt={item.listing.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-slate-400">
                                <ShoppingBag size={18} />
                              </div>
                            )}
                          </div>

                          {/* Info */}
                          <div className="flex-1 min-w-0 space-y-1">
                            <h4 className="font-bold text-xs text-slate-900 dark:text-white truncate">
                              {item.listing.title}
                            </h4>
                            <p className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 font-mono">
                              {formatKzHelper(item.listing.price)} / un
                            </p>

                            {/* Quantity Controls */}
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                onClick={() => updateCartQuantity(item.listing.id, -1)}
                                className="w-6 h-6 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 flex items-center justify-center text-slate-600 dark:text-slate-200 hover:bg-slate-100"
                              >
                                <Minus size={12} />
                              </button>
                              <span className="font-bold text-xs text-slate-800 dark:text-slate-200 min-w-4 text-center">
                                {item.quantity}
                              </span>
                              <button
                                onClick={() => updateCartQuantity(item.listing.id, 1)}
                                className="w-6 h-6 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 flex items-center justify-center text-slate-600 dark:text-slate-200 hover:bg-slate-100"
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                          </div>

                          {/* Subtotal & Delete */}
                          <div className="text-right space-y-2 shrink-0">
                            <p className="font-black text-xs text-slate-900 dark:text-white font-mono">
                              {formatKzHelper(itemSubtotal)}
                            </p>
                            <button
                              onClick={() => removeFromCart(item.listing.id)}
                              className="text-slate-400 hover:text-red-500 transition-colors p-1"
                              title="Remover"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Cart Footer */}
                {cart.length > 0 && (
                  <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 space-y-4 shrink-0">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>Total de unidades</span>
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                          {totalCartCount} item(s)
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm font-black text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-700">
                        <span>Valor Total</span>
                        <span className="text-lg text-emerald-600 dark:text-emerald-400 font-mono">
                          {formatKzHelper(totalCartValue)}
                        </span>
                      </div>
                    </div>

                    <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-500/20 text-[11px] text-emerald-800 dark:text-emerald-300 space-y-1">
                      <p className="font-bold flex items-center gap-1.5">
                        <ShieldCheck size={14} className="text-emerald-600" />
                        <span>Canal de Vendas Oficial: {WHATSAPP_VENDAS_DISPLAY}</span>
                      </p>
                      <p className="text-slate-600 dark:text-slate-400">
                        A finalização abre o WhatsApp com a lista de todos os artigos consolidados.
                      </p>
                    </div>

                    <button
                      id="btn-finalize-cart-whatsapp"
                      onClick={handleFinalizeCartWhatsApp}
                      className="w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-extrabold text-sm shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2"
                    >
                      <MessageCircle size={18} />
                      <span>Finalizar no WhatsApp ({WHATSAPP_VENDAS_DISPLAY})</span>
                    </button>
                  </div>
                )}
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
