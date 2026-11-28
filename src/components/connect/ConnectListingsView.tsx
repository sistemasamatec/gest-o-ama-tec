import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  ShoppingBag,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Building2,
  DollarSign,
  ShieldAlert,
  RefreshCw,
  XCircle,
  Edit2,
  Trash2,
  Tag,
  MapPin,
  Image as ImageIcon,
  Camera,
  Upload,
  Eye,
  Pause,
  Play,
  Check,
  Filter,
  ExternalLink,
  Layers,
  ChevronLeft,
  ChevronRight,
  Share2,
  Copy,
  MessageSquare,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  doc,
  where,
  deleteDoc,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { db, auth, storage } from "../../firebase";
import {
  syncAddDoc as addDoc,
  syncUpdateDoc as updateDoc,
  syncSetDoc as setDoc,
} from "../../lib/syncOperations";
import { cleanForFirestore } from "../../firebaseUtils";
import { Timestamp } from "firebase/firestore";
import {
  ConnectListing,
  ConnectListingCost,
  ConnectListingStatus,
  ConnectListingCategory,
  CONNECT_LISTING_CATEGORIES,
  ConnectPartner,
  ConnectCommissionType,
  ConnectCommissionStatus,
  getListingCommissionRate,
  getPartnerPlanConfig,
  calculateSuggestedListingPrice,
  calculateListingProfitMetrics,
  AppUser,
} from "../../types";

interface ConnectListingsViewProps {
  currentUserData?: AppUser | null;
  loading?: boolean;
}

export function ConnectListingsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header Banner Skeleton */}
      <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-slate-800 rounded-2xl shrink-0" />
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="h-6 w-64 bg-slate-800 rounded-xl" />
              <div className="h-5 w-28 bg-slate-800/80 rounded-full" />
            </div>
            <div className="h-3.5 w-80 sm:w-96 bg-slate-800/60 rounded-md" />
          </div>
        </div>
        <div className="h-11 w-40 bg-slate-800 rounded-2xl shrink-0" />
      </div>

      {/* Stats Cards Skeleton (6 cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between"
          >
            <div className="space-y-2">
              <div className="h-2.5 w-16 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-6 w-12 bg-slate-200 dark:bg-slate-800 rounded-lg" />
            </div>
            <div className="w-10 h-10 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0" />
          </div>
        ))}
      </div>

      {/* Search and Filters Bar Skeleton */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="h-10 flex-1 bg-slate-100 dark:bg-slate-800 rounded-xl" />
          <div className="flex items-center gap-2">
            <div className="h-10 w-44 bg-slate-100 dark:bg-slate-800 rounded-xl" />
            <div className="h-10 w-44 bg-slate-100 dark:bg-slate-800 rounded-xl" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-7 w-24 bg-slate-100 dark:bg-slate-800 rounded-lg" />
          ))}
        </div>
      </div>

      {/* Listings Grid Skeleton (6 cards) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm flex flex-col justify-between"
          >
            {/* Photo Thumbnail Skeleton */}
            <div className="h-48 bg-slate-100 dark:bg-slate-800 relative">
              <div className="absolute top-3 left-3 h-5 w-16 bg-slate-200 dark:bg-slate-700 rounded-full" />
              <div className="absolute top-3 right-3 h-5 w-24 bg-slate-200 dark:bg-slate-700 rounded-xl" />
            </div>

            {/* Content Body Skeleton */}
            <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="h-3 w-20 bg-slate-200 dark:bg-slate-800 rounded" />
                  <div className="h-3 w-16 bg-slate-100 dark:bg-slate-800 rounded" />
                </div>
                <div className="h-5 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-3 w-full bg-slate-100 dark:bg-slate-800 rounded" />
                <div className="h-3 w-2/3 bg-slate-100 dark:bg-slate-800 rounded" />
              </div>

              {/* Price and Actions Row Skeleton */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="space-y-1">
                  <div className="h-2.5 w-10 bg-slate-100 dark:bg-slate-800 rounded" />
                  <div className="h-5 w-28 bg-slate-200 dark:bg-slate-800 rounded-lg" />
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-8 h-8 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                  <div className="w-8 h-8 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                  <div className="w-8 h-8 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export const AmaTec365Skeleton = ConnectListingsSkeleton;
export const MarketplaceSkeleton = ConnectListingsSkeleton;
export const CatalogoSkeleton = ConnectListingsSkeleton;

const STATUS_CONFIG: Record<
  ConnectListingStatus,
  { label: string; color: string; icon: React.ReactNode; bgLight: string }
> = {
  ativo: {
    label: "Ativo",
    color: "text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
    bgLight: "bg-emerald-50 dark:bg-emerald-950/40",
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
  },
  pausado: {
    label: "Pausado",
    color: "text-amber-700 dark:text-amber-400 bg-amber-500/10 border-amber-500/30",
    bgLight: "bg-amber-50 dark:bg-amber-950/40",
    icon: <Pause className="w-3.5 h-3.5" />,
  },
  vendido: {
    label: "Vendido",
    color: "text-blue-700 dark:text-blue-400 bg-blue-500/10 border-blue-500/30",
    bgLight: "bg-blue-50 dark:bg-blue-950/40",
    icon: <Check className="w-3.5 h-3.5" />,
  },
};

/**
 * Utilitário de compressão de imagem no browser antes do upload.
 * Retorna tanto o Blob comprimido como a dataUrl para fallback imediato e à prova de falhas.
 */
interface CompressedImageResult {
  blob: Blob;
  dataUrl: string;
}

async function compressListingImage(
  file: File,
  maxWidth = 1400,
  maxHeight = 1400,
  quality = 0.82
): Promise<CompressedImageResult> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("Tempo limite ao processar a imagem localmente."));
    }, 6000);

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (e) => {
      const resultDataUrl = e.target?.result as string;
      if (!resultDataUrl) {
        clearTimeout(timeout);
        reject(new Error("Não foi possível ler o ficheiro da imagem."));
        return;
      }

      const img = new Image();
      img.onload = () => {
        try {
          let width = img.width || 800;
          let height = img.height || 600;

          if (width > maxWidth || height > maxHeight) {
            if (width / height > maxWidth / maxHeight) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            } else {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);

          const ctx = canvas.getContext("2d");
          if (!ctx) {
            clearTimeout(timeout);
            resolve({ blob: file, dataUrl: resultDataUrl });
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL("image/jpeg", quality);

          canvas.toBlob(
            (blob) => {
              clearTimeout(timeout);
              if (blob) {
                resolve({ blob, dataUrl: compressedDataUrl });
              } else {
                resolve({ blob: file, dataUrl: compressedDataUrl });
              }
            },
            "image/jpeg",
            quality
          );
        } catch {
          clearTimeout(timeout);
          resolve({ blob: file, dataUrl: resultDataUrl });
        }
      };

      img.onerror = () => {
        clearTimeout(timeout);
        reject(new Error("Formato de imagem inválido ou ficheiro ilegível."));
      };

      img.src = resultDataUrl;
    };

    reader.onerror = () => {
      clearTimeout(timeout);
      reject(new Error("Erro ao ler o ficheiro local."));
    };
  });
}

export function ConnectListingsView({ currentUserData, loading: externalLoading }: ConnectListingsViewProps) {
  const currentUid = auth.currentUser?.uid || currentUserData?.uid || "";
  const role = (
    currentUserData?.role ||
    (currentUserData as any)?.perfil ||
    (currentUserData as any)?.funcao ||
    ""
  ).toLowerCase();

  // Permissões: isStaff vê todos os anúncios do tenant. Parceiros vêem os seus próprios.
  const isStaffUser =
    ["admin", "gerente", "vendedor", "tecnico", "financeiro", "rh", "caixa"].includes(role) ||
    (auth.currentUser?.email &&
      ["josuefranciscojaime@gmail.com", "amatec.electronica@gmail.com"].includes(
        auth.currentUser.email
      ));

  // Resolved tenant / companyId (sempre automático)
  const userCompanyId =
    currentUserData?.companyId ||
    (currentUserData as any)?.empresaId ||
    (auth.currentUser?.email &&
    ["josuefranciscojaime@gmail.com", "amatec.electronica@gmail.com"].includes(
      auth.currentUser.email
    )
      ? "amatec"
      : "amatec");

  const [listings, setListings] = useState<ConnectListing[]>([]);
  const [partners, setPartners] = useState<ConnectPartner[]>([]);
  const [listingCosts, setListingCosts] = useState<Record<string, ConnectListingCost>>({});
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [categoryFilter, setCategoryFilter] = useState<string>("todas");
  const [partnerFilter, setPartnerFilter] = useState<string>("todos"); // "todos" | "amatec_direto" | "todos_parceiros" | partnerId

  // Modals & Feedback
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingListing, setEditingListing] = useState<ConnectListing | null>(null);
  const [deletingListing, setDeletingListing] = useState<ConnectListing | null>(null);
  const [photoPreviewList, setPhotoPreviewList] = useState<string[] | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Share Modal State
  const [shareModalListing, setShareModalListing] = useState<ConnectListing | null>(null);
  const [copiedChannelText, setCopiedChannelText] = useState(false);
  const [copiedLinkOnly, setCopiedLinkOnly] = useState(false);

  const getPublicShareUrl = (listingId: string) => {
    const origin = window.location.origin || "";
    return `${origin}/#/mercado/${listingId}`;
  };

  const generateWhatsAppChannelMessage = (listing: ConnectListing) => {
    const publicUrl = getPublicShareUrl(listing.id);
    const catLabel =
      CONNECT_LISTING_CATEGORIES.find((c) => c.id === listing.category)?.label ||
      listing.category;
    const isDirect = !listing.partnerId;
    const partner = listing.partnerId ? partners.find((p) => p.id === listing.partnerId) : null;
    const partnerName = listing.partnerName || partner?.companyName || "Parceiro";
    const originText = isDirect
      ? "🛡️ *Origem:* Ama Tec Direto"
      : `🏢 *Origem:* Parceiro Credenciado (${partnerName})`;
    const formattedPrice = Number(listing.price || 0).toLocaleString("pt-AO") + " Kz";

    return `🛍️ *NOVIDADE NA PRACINHA AMA TEC 365* 🛍️\n\n📌 *${listing.title}*\n💰 *Preço:* ${formattedPrice}\n🏷️ *Categoria:* ${catLabel}\n📍 *Localização:* ${listing.location || "Luanda"}\n${originText}\n\n👉 *Veja fotos e detalhes completos:* \n${publicUrl}\n\n📲 Para comprar ou obter informações, contacte a nossa equipa comercial!`;
  };

  const handleCopyChannelText = (listing: ConnectListing) => {
    const text = generateWhatsAppChannelMessage(listing);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text);
    } else {
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopiedChannelText(true);
    setTimeout(() => setCopiedChannelText(false), 2500);
  };

  const handleCopyDirectLink = (listingId: string) => {
    const url = getPublicShareUrl(listingId);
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
    setCopiedLinkOnly(true);
    setTimeout(() => setCopiedLinkOnly(false), 2500);
  };

  // Form State
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formCategory, setFormCategory] = useState<ConnectListingCategory>("laptops");
  const [formPrice, setFormPrice] = useState("");
  const [formCostPrice, setFormCostPrice] = useState(""); // Preço de custo (apenas Ama Tec Direto)
  const [formDesiredMargin, setFormDesiredMargin] = useState("30"); // Margem desejada % (apenas Ama Tec Direto)
  const [formLocation, setFormLocation] = useState("Luanda");
  const [formStatus, setFormStatus] = useState<ConnectListingStatus>("ativo");
  const [formListingType, setFormListingType] = useState<"amatec" | "partner">("amatec"); // Distinção clara
  const [formPartnerId, setFormPartnerId] = useState<string>(""); // partnerId quando formListingType === "partner"
  const [formPhotos, setFormPhotos] = useState<string[]>([]);
  const [formExternalPhotoUrl, setFormExternalPhotoUrl] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoUploadError, setPhotoUploadError] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const handleCostPriceChange = (val: string) => {
    setFormCostPrice(val);
    const cost = Number(val);
    const margin = Number(formDesiredMargin);
    if (!isNaN(cost) && cost > 0 && !isNaN(margin) && margin > 0 && margin < 100) {
      const suggested = calculateSuggestedListingPrice(cost, margin);
      setFormPrice(String(suggested));
    }
  };

  const handleDesiredMarginChange = (val: string) => {
    setFormDesiredMargin(val);
    const cost = Number(formCostPrice);
    const margin = Number(val);
    if (!isNaN(cost) && cost > 0 && !isNaN(margin) && margin > 0 && margin < 100) {
      const suggested = calculateSuggestedListingPrice(cost, margin);
      setFormPrice(String(suggested));
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 4000);
  };

  // 1. Carregar Parceiros (para Staff poder atribuir anúncios a parceiros)
  useEffect(() => {
    if (!isStaffUser) return;
    const q = query(collection(db, "connect_partners"), orderBy("companyName", "asc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as ConnectPartner[];
        setPartners(list);
      },
      (err) => {
        console.warn("Aviso ao carregar parceiros para listagem:", err);
      }
    );
    return () => unsubscribe();
  }, [isStaffUser]);

  // 2. Carregar Anúncios (connect_listings)
  useEffect(() => {
    const colRef = collection(db, "connect_listings");
    let q;

    if (isStaffUser) {
      q = query(colRef, orderBy("createdAt", "desc"));
    } else {
      // Parceiro vê apenas os seus próprios anúncios
      q = query(colRef, where("partnerId", "==", currentUid), orderBy("createdAt", "desc"));
    }

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as ConnectListing[];
        setListings(list);
        setLoading(false);
      },
      (err) => {
        console.error("Erro ao carregar anúncios:", err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [isStaffUser, currentUid]);

  // 3. Carregar Custos e Lucro Confidenciais (Apenas para Staff)
  useEffect(() => {
    if (!isStaffUser) {
      setListingCosts({});
      return;
    }
    const unsub = onSnapshot(
      collection(db, "connect_listings_costs"),
      (snapshot) => {
        const map: Record<string, ConnectListingCost> = {};
        snapshot.docs.forEach((docSnap) => {
          map[docSnap.id] = {
            id: docSnap.id,
            listingId: docSnap.data().listingId || docSnap.id,
            ...docSnap.data(),
          } as ConnectListingCost;
        });
        setListingCosts(map);
      },
      (err) => {
        console.warn("Aviso ao carregar custos confidenciais de anúncios:", err);
      }
    );
    return () => unsub();
  }, [isStaffUser]);

  // Open Create Modal
  const handleOpenCreateModal = () => {
    setEditingListing(null);
    setFormTitle("");
    setFormDescription("");
    setFormCategory("laptops");
    setFormPrice("");
    setFormCostPrice("");
    setFormDesiredMargin("30");
    setFormLocation("Luanda");
    setFormStatus("ativo");
    setFormListingType(isStaffUser ? "amatec" : "partner");
    setFormPartnerId(isStaffUser ? "" : currentUid);
    setFormPhotos([]);
    setFormExternalPhotoUrl("");
    setPhotoUploadError(null);
    setFormErrors({});
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (listing: ConnectListing) => {
    setEditingListing(listing);
    setFormTitle(listing.title || "");
    setFormDescription(listing.description || "");
    setFormCategory((listing.category as ConnectListingCategory) || "laptops");
    setFormPrice(listing.price ? String(listing.price) : "");
    const costDoc = listingCosts[listing.id];
    setFormCostPrice(
      costDoc?.costPrice !== undefined && costDoc.costPrice !== null
        ? String(costDoc.costPrice)
        : ""
    );
    setFormDesiredMargin(
      costDoc?.desiredMargin !== undefined && costDoc.desiredMargin !== null
        ? String(costDoc.desiredMargin)
        : "30"
    );
    setFormLocation(listing.location || "Luanda");
    setFormStatus(listing.status || "ativo");
    if (listing.partnerId && listing.partnerId.trim() !== "") {
      setFormListingType("partner");
      setFormPartnerId(listing.partnerId);
    } else {
      setFormListingType("amatec");
      setFormPartnerId("");
    }
    setFormPhotos(listing.photos ? [...listing.photos] : []);
    setFormExternalPhotoUrl("");
    setPhotoUploadError(null);
    setFormErrors({});
    setIsModalOpen(true);
  };

  // Handle Photo Upload with Timeout & Fallback (Zero Hanging)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingPhoto(true);
    setPhotoUploadError(null);
    let successCount = 0;

    try {
      const uploadedUrls: string[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file.type.startsWith("image/") && !file.name.match(/\.(jpg|jpeg|png|webp|heic|bmp)$/i)) {
          showToast(`O ficheiro "${file.name}" não é uma imagem suportada.`, "error");
          continue;
        }

        if (file.size > 12 * 1024 * 1024) {
          showToast(`A imagem "${file.name}" excede 12MB. Escolha uma imagem menor.`, "error");
          continue;
        }

        // Comprime no cliente
        const { blob: compressedBlob, dataUrl } = await compressListingImage(file);
        const tempId = editingListing?.id || `new_${Date.now()}`;
        const filename = `${Date.now()}_${i}_${Math.random().toString(36).substring(2, 6)}.jpg`;
        const storagePath = `connect_listings/${userCompanyId}/${tempId}/${filename}`;

        let finalUrl = dataUrl;

        // Tentar enviar para Firebase Storage com timeout estrito de 6s
        try {
          const storageRef = ref(storage, storagePath);
          const uploadPromise = uploadBytes(storageRef, compressedBlob, { contentType: "image/jpeg" });
          const timeoutPromise = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("Storage timeout")), 6000)
          );

          await Promise.race([uploadPromise, timeoutPromise]);
          const downloadUrl = await getDownloadURL(storageRef);
          if (downloadUrl) {
            finalUrl = downloadUrl;
          }
        } catch (storageErr: any) {
          console.warn(
            "[ConnectListingsView] Storage remoto não disponível ou CORS/timeout. A utilizar imagem processada localmente:",
            storageErr?.message || storageErr
          );
          // Fallback gracioso imediato para dataUrl comprimida (nunca fica preso em loop!)
          finalUrl = dataUrl;
        }

        uploadedUrls.push(finalUrl);
        successCount++;
      }

      if (uploadedUrls.length > 0) {
        setFormPhotos((prev) => [...prev, ...uploadedUrls]);
        showToast(`${successCount} fotografia(s) adicionada(s) com sucesso!`);
      }
    } catch (err: any) {
      console.error("Erro no processamento de fotos:", err);
      const msg = err?.message || "Erro ao processar fotografia";
      setPhotoUploadError(msg);
      showToast(msg, "error");
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (cameraInputRef.current) cameraInputRef.current.value = "";
    }
  };

  // Add External Photo URL
  const handleAddExternalPhoto = () => {
    const url = formExternalPhotoUrl.trim();
    if (!url) return;
    if (!url.startsWith("http://") && !url.startsWith("https://") && !url.startsWith("data:image/")) {
      showToast("Insira um URL válido começando por http:// ou https://", "error");
      return;
    }
    setFormPhotos((prev) => [...prev, url]);
    setFormExternalPhotoUrl("");
  };

  // Remove Photo
  const handleRemovePhoto = (index: number) => {
    setFormPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  // Move Photo to Cover (Index 0)
  const handleSetCoverPhoto = (index: number) => {
    if (index === 0) return;
    setFormPhotos((prev) => {
      const newPhotos = [...prev];
      const [chosen] = newPhotos.splice(index, 1);
      newPhotos.unshift(chosen);
      return newPhotos;
    });
    showToast("Fotografia definida como capa!");
  };

  // Validate Form
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formTitle.trim()) errors.title = "O título do anúncio é obrigatório";
    if (!formDescription.trim()) errors.description = "A descrição do anúncio é obrigatória";

    const priceNum = Number(formPrice);
    if (isNaN(priceNum) || priceNum <= 0) {
      errors.price = "O preço deve ser um valor numérico superior a 0 Kz";
    }

    if (!formLocation.trim()) errors.location = "A localização é obrigatória";

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Save Listing (Create or Update)
  const handleSaveListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      let resolvedPartnerId: string | null = null;
      let resolvedPartnerName: string | undefined = undefined;

      if (isStaffUser) {
        if (formListingType === "partner" && formPartnerId && formPartnerId !== "") {
          const matchedPartner = partners.find((p) => p.id === formPartnerId);
          resolvedPartnerId = formPartnerId;
          resolvedPartnerName = matchedPartner ? matchedPartner.companyName : "Parceiro";
        } else {
          // Anúncio direto da AmaTec
          resolvedPartnerId = null;
          resolvedPartnerName = "Ama Tec Direto";
        }
      } else {
        // Para utilizador parceiro: estritamente o seu próprio UID
        resolvedPartnerId = currentUid;
        resolvedPartnerName = currentUserData?.name || (currentUserData as any)?.companyName || "Parceiro";
      }

      // Verificação de limite de anúncios ativos do Plano (ex: Máx 5 no Básico)
      if (formStatus === "ativo" && resolvedPartnerId && resolvedPartnerId.trim() !== "") {
        const matchedPartner = partners.find((p) => p.id === resolvedPartnerId) || (currentUserData as any);
        const planConfig = getPartnerPlanConfig(matchedPartner?.planTier);
        const currentActiveCount = listings.filter(
          (l) => l.partnerId === resolvedPartnerId && l.status === "ativo" && (!editingListing || l.id !== editingListing.id)
        ).length;

        if (currentActiveCount >= planConfig.maxActiveListings) {
          showToast(
            `Limite atingido! O plano ${planConfig.name} permite no máximo ${planConfig.maxActiveListings} anúncios ativos. Faça upgrade para o Plano Pro (até 30 anúncios) para continuar a publicar.`,
            "error"
          );
          return;
        }
      }

      const isDirectAmaTec = !resolvedPartnerId || resolvedPartnerId.trim() === "";
      const priceNum = Number(formPrice) || 0;
      const costNum = isDirectAmaTec && formCostPrice.trim() !== "" ? Number(formCostPrice) : undefined;
      const desiredMarginNum = isDirectAmaTec && formDesiredMargin.trim() !== "" ? Number(formDesiredMargin) : undefined;
      const computedProfit = isDirectAmaTec && costNum !== undefined ? (priceNum - costNum) : undefined;

      const isPartnerListing = resolvedPartnerId && resolvedPartnerId.trim() !== "";
      const matchedPartnerObj = isPartnerListing ? partners.find((p) => p.id === resolvedPartnerId) : null;
      // Falha fechada (Fail-closed): Se for de parceiro e não houver status comprovado, marca como 'atrasado'
      const listingPaymentStatus = isPartnerListing
        ? (matchedPartnerObj?.currentPaymentStatus || "atrasado")
        : undefined;

      // ATENÇÃO: connect_listings é público — NUNCA grava costPrice nem profitAmount aqui!
      const listingData: Partial<ConnectListing> = {
        companyId: userCompanyId, // Garantido e obrigatório pelo sistema
        partnerId: resolvedPartnerId,
        partnerName: resolvedPartnerName,
        ...(listingPaymentStatus ? { partnerPaymentStatus: listingPaymentStatus } : {}),
        title: formTitle.trim(),
        description: formDescription.trim(),
        category: formCategory,
        price: priceNum,
        photos: formPhotos,
        status: formStatus,
        location: formLocation.trim(),
        updatedAt: Timestamp.now(),
      };

      let targetListingId = "";

      if (editingListing) {
        targetListingId = editingListing.id;
        const docRef = doc(db, "connect_listings", editingListing.id);
        await updateDoc(docRef, cleanForFirestore(listingData));
        showToast(`Anúncio "${formTitle}" atualizado com sucesso!`);

        // Se alterou para vendido agora:
        if (formStatus === "vendido" && editingListing.status !== "vendido") {
          if (resolvedPartnerId && resolvedPartnerId.trim() !== "") {
            const matchedPartner = partners.find((p) => p.id === resolvedPartnerId);
            const commRate = getListingCommissionRate(matchedPartner);
            const dealVal = Number(formPrice) || 0;
            const commAmount = Math.round((dealVal * commRate) / 100);

            const commissionData = {
              type: "listing" as ConnectCommissionType,
              listingId: editingListing.id,
              partnerId: resolvedPartnerId,
              partnerName: matchedPartner?.companyName || matchedPartner?.name || resolvedPartnerName || "Parceiro",
              dealValue: dealVal,
              commissionRate: commRate,
              amountDue: commAmount,
              status: "pendente" as ConnectCommissionStatus,
              createdAt: Timestamp.now(),
            };

            await addDoc(collection(db, "connect_commissions"), cleanForFirestore(commissionData));
            showToast(`Comissão de venda de ${commAmount.toLocaleString("pt-AO")} Kz registada para ${commissionData.partnerName}!`);
          } else {
            const profitStr = computedProfit !== undefined ? ` (Lucro apurado: ${computedProfit.toLocaleString("pt-AO")} Kz)` : "";
            showToast(`Anúncio Ama Tec Direto marcado como vendido${profitStr}.`);
          }
        }
      } else {
        const newListingData = {
          ...listingData,
          createdAt: Timestamp.now(),
        };
        const createdDocRef = await addDoc(collection(db, "connect_listings"), cleanForFirestore(newListingData));
        targetListingId = createdDocRef.id;
        showToast(`Anúncio "${formTitle}" publicado na Pracinha com sucesso!`);

        const createdListingObj: ConnectListing = {
          id: createdDocRef.id,
          ...newListingData,
        } as ConnectListing;

        // Abrir automaticamente modal de partilha pronto para Canal de WhatsApp
        setShareModalListing(createdListingObj);

        // Se criado diretamente como vendido:
        if (formStatus === "vendido") {
          if (resolvedPartnerId && resolvedPartnerId.trim() !== "") {
            const matchedPartner = partners.find((p) => p.id === resolvedPartnerId);
            const commRate = getListingCommissionRate(matchedPartner);
            const dealVal = Number(formPrice) || 0;
            const commAmount = Math.round((dealVal * commRate) / 100);

            const commissionData = {
              type: "listing" as ConnectCommissionType,
              listingId: createdDocRef.id,
              partnerId: resolvedPartnerId,
              partnerName: matchedPartner?.companyName || matchedPartner?.name || resolvedPartnerName || "Parceiro",
              dealValue: dealVal,
              commissionRate: commRate,
              amountDue: commAmount,
              status: "pendente" as ConnectCommissionStatus,
              createdAt: Timestamp.now(),
            };

            await addDoc(collection(db, "connect_commissions"), cleanForFirestore(commissionData));
            showToast(`Comissão de venda de ${commAmount.toLocaleString("pt-AO")} Kz registada para ${commissionData.partnerName}!`);
          } else {
            const profitStr = computedProfit !== undefined ? ` (Lucro apurado: ${computedProfit.toLocaleString("pt-AO")} Kz)` : "";
            showToast(`Anúncio Ama Tec Direto registado como vendido${profitStr}.`);
          }
        }
      }

      // GRAVAÇÃO ISOLADA: connect_listings_costs/{listingId} (Restrito apenas a Staff)
      if (isStaffUser && isDirectAmaTec && targetListingId) {
        const existingCostDoc = listingCosts[targetListingId];
        const costData: ConnectListingCost = {
          listingId: targetListingId,
          ...(costNum !== undefined ? { costPrice: costNum } : {}),
          ...(desiredMarginNum !== undefined ? { desiredMargin: desiredMarginNum } : {}),
          profitAmount:
            formStatus === "vendido" || editingListing?.status === "vendido"
              ? computedProfit
              : (existingCostDoc?.profitAmount ?? computedProfit),
          updatedAt: Timestamp.now(),
          ...(!existingCostDoc ? { createdAt: Timestamp.now() } : {}),
        };
        await setDoc(doc(db, "connect_listings_costs", targetListingId), cleanForFirestore(costData), { merge: true });
      }

      setIsModalOpen(false);
    } catch (err: any) {
      console.error("Erro ao guardar anúncio:", err);
      showToast(err.message || "Erro ao guardar anúncio", "error");
    }
  };

  // Quick Action: Update Status (Pausar / Ativar / Vendido)
  const handleQuickStatusChange = async (
    listing: ConnectListing,
    newStatus: ConnectListingStatus
  ) => {
    try {
      // Verificação de limite de anúncios ativos ao reativar anúncio de parceiro
      if (newStatus === "ativo" && listing.status !== "ativo" && listing.partnerId && listing.partnerId.trim() !== "") {
        const matchedPartner = partners.find((p) => p.id === listing.partnerId) || (currentUserData as any);
        const planConfig = getPartnerPlanConfig(matchedPartner?.planTier);
        const currentActiveCount = listings.filter(
          (l) => l.partnerId === listing.partnerId && l.status === "ativo" && l.id !== listing.id
        ).length;

        if (currentActiveCount >= planConfig.maxActiveListings) {
          showToast(
            `Limite atingido! O plano ${planConfig.name} permite no máximo ${planConfig.maxActiveListings} anúncios ativos. Faça upgrade para o Plano Pro para ativar mais anúncios.`,
            "error"
          );
          return;
        }
      }

      const docRef = doc(db, "connect_listings", listing.id);
      const isDirect = !listing.partnerId || listing.partnerId.trim() === "";

      // Ao marcar como 'vendido':
      if (newStatus === "vendido" && listing.status !== "vendido") {
        if (!isDirect) {
          await updateDoc(docRef, {
            status: newStatus,
            updatedAt: Timestamp.now(),
          });

          const partner = partners.find((p) => p.id === listing.partnerId);
          const commRate = getListingCommissionRate(partner);
          const dealVal = Number(listing.price) || 0;
          const commAmount = Math.round((dealVal * commRate) / 100);

          const commissionData = {
            type: "listing" as ConnectCommissionType,
            listingId: listing.id,
            partnerId: listing.partnerId!,
            partnerName: partner?.companyName || partner?.name || listing.partnerName || "Parceiro",
            dealValue: dealVal,
            commissionRate: commRate,
            amountDue: commAmount,
            status: "pendente" as ConnectCommissionStatus,
            createdAt: Timestamp.now(),
          };

          await addDoc(collection(db, "connect_commissions"), cleanForFirestore(commissionData));
          showToast(`Anúncio marcado como vendido! Comissão de ${commAmount.toLocaleString("pt-AO")} Kz registada para ${commissionData.partnerName}.`);
        } else {
          // AmaTec Direto: atualizar status na coleção pública e lucro na coleção connect_listings_costs
          const costDoc = listingCosts[listing.id];
          const cost = Number(costDoc?.costPrice) || 0;
          const price = Number(listing.price) || 0;
          const profitAmount = price - cost;

          await updateDoc(docRef, {
            status: "vendido",
            updatedAt: Timestamp.now(),
          });

          if (isStaffUser) {
            await setDoc(
              doc(db, "connect_listings_costs", listing.id),
              cleanForFirestore({
                listingId: listing.id,
                ...(cost > 0 ? { costPrice: cost } : {}),
                desiredMargin: costDoc?.desiredMargin,
                profitAmount,
                updatedAt: Timestamp.now(),
              }),
              { merge: true }
            );
          }

          showToast(`Anúncio Ama Tec Direto marcado como vendido! Lucro apurado: ${profitAmount.toLocaleString("pt-AO")} Kz.`);
        }
      } else {
        await updateDoc(docRef, {
          status: newStatus,
          updatedAt: Timestamp.now(),
        });
        const statusLabel = STATUS_CONFIG[newStatus]?.label || newStatus;
        showToast(`Estado do anúncio "${listing.title}" alterado para "${statusLabel}".`);
      }
    } catch (err: any) {
      console.error("Erro ao alterar estado do anúncio:", err);
      showToast("Erro ao alterar estado", "error");
    }
  };

  // Delete Listing
  const handleConfirmDelete = async () => {
    if (!deletingListing) return;

    try {
      const docRef = doc(db, "connect_listings", deletingListing.id);
      await deleteDoc(docRef);

      if (isStaffUser) {
        try {
          await deleteDoc(doc(db, "connect_listings_costs", deletingListing.id));
        } catch (e) {
          // Ignora se não existir custo gravado
        }
      }

      showToast(`Anúncio "${deletingListing.title}" removido com sucesso.`);
      setDeletingListing(null);
    } catch (err: any) {
      console.error("Erro ao apagar anúncio:", err);
      showToast(err.message || "Erro ao apagar anúncio", "error");
    }
  };

  // Filtered Listings
  const filteredListings = useMemo(() => {
    return listings.filter((l) => {
      // Search
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch =
        !searchQuery ||
        (l.title && l.title.toLowerCase().includes(searchLower)) ||
        (l.description && l.description.toLowerCase().includes(searchLower)) ||
        (l.location && l.location.toLowerCase().includes(searchLower)) ||
        (l.partnerName && l.partnerName.toLowerCase().includes(searchLower)) ||
        (l.category && l.category.toLowerCase().includes(searchLower));

      // Status
      const matchesStatus = statusFilter === "todos" || l.status === statusFilter;

      // Category
      const matchesCategory = categoryFilter === "todas" || l.category === categoryFilter;

      // Partner (only for staff)
      const matchesPartner =
        partnerFilter === "todos" ||
        (partnerFilter === "amatec_direto" && (!l.partnerId || l.partnerId === null || l.partnerId === "")) ||
        (partnerFilter === "todos_parceiros" && l.partnerId && l.partnerId !== null && l.partnerId !== "") ||
        l.partnerId === partnerFilter;

      return matchesSearch && matchesStatus && matchesCategory && matchesPartner;
    });
  }, [listings, searchQuery, statusFilter, categoryFilter, partnerFilter]);

  // Statistics com segregação de Vendas Diretas AmaTec vs Artigos de Parceiros
  const stats = useMemo(() => {
    const total = listings.length;
    const active = listings.filter((l) => l.status === "ativo").length;
    const paused = listings.filter((l) => l.status === "pausado").length;
    const sold = listings.filter((l) => l.status === "vendido").length;
    const totalValue = listings.reduce((acc, curr) => acc + (curr.price || 0), 0);

    const amatecListings = listings.filter((l) => !l.partnerId || l.partnerId === "");
    const amatecCount = amatecListings.length;
    const amatecValue = amatecListings.reduce((acc, curr) => acc + (curr.price || 0), 0);

    const partnerListings = listings.filter((l) => !!l.partnerId && l.partnerId !== "");
    const partnerCount = partnerListings.length;
    const partnerValue = partnerListings.reduce((acc, curr) => acc + (curr.price || 0), 0);

    return {
      total,
      active,
      paused,
      sold,
      totalValue,
      amatecCount,
      amatecValue,
      partnerCount,
      partnerValue,
    };
  }, [listings]);

  const isLoading = externalLoading !== undefined ? externalLoading : loading;

  if (isLoading) {
    return <ConnectListingsSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Toast Feedback */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 text-xs font-bold border backdrop-blur-md ${
              feedback.type === "success"
                ? "bg-emerald-500/90 text-white border-emerald-400"
                : "bg-red-500/90 text-white border-red-400"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-950 p-6 rounded-3xl text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-slate-700/50">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-cyan-500/20 text-cyan-400 rounded-2xl border border-cyan-500/30 shrink-0">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-black tracking-tight">Catálogo de Anúncios & Soluções</h2>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 uppercase">
                {isStaffUser ? "Modo Gestão Geral" : "Painel do Parceiro"}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1 max-w-xl leading-relaxed">
              Gestão de equipamentos de informática, hardware, redes, sistemas solares e artigos
              comercializados no ecossistema Ama Tec 365.
            </p>
          </div>
        </div>

        <button
          onClick={handleOpenCreateModal}
          className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs transition-all shadow-lg hover:shadow-cyan-500/20 active:scale-95 shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>Publicar Anúncio</span>
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Anúncios</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{stats.total}</p>
          </div>
          <div className="p-2.5 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 rounded-xl">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Ativos Catálogo</p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{stats.active}</p>
          </div>
          <div className="p-2.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pausados / Vendidos</p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-black text-amber-500">{stats.paused}p</span>
              <span className="text-xs text-slate-400 font-bold">/</span>
              <span className="text-xl font-black text-blue-500">{stats.sold}v</span>
            </div>
          </div>
          <div className="p-2.5 bg-amber-500/10 text-amber-500 rounded-xl">
            <Pause className="w-5 h-5" />
          </div>
        </div>

        {/* Card: Venda Direta Ama Tec */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <p className="text-[10px] font-bold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">Ama Tec Direto</p>
              <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 font-extrabold">{stats.amatecCount}</span>
            </div>
            <p className="text-sm font-black text-slate-900 dark:text-white mt-1 truncate max-w-[130px]">
              {stats.amatecValue.toLocaleString("pt-AO")} <span className="text-[10px] text-cyan-600">Kz</span>
            </p>
          </div>
          <div className="p-2.5 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 rounded-xl">
            <Building2 className="w-5 h-5" />
          </div>
        </div>

        {/* Card: Stock de Parceiros */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <p className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">De Parceiros</p>
              <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-extrabold">{stats.partnerCount}</span>
            </div>
            <p className="text-sm font-black text-slate-900 dark:text-white mt-1 truncate max-w-[130px]">
              {stats.partnerValue.toLocaleString("pt-AO")} <span className="text-[10px] text-indigo-600">Kz</span>
            </p>
          </div>
          <div className="p-2.5 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-xl">
            <Tag className="w-5 h-5" />
          </div>
        </div>

        {/* Card: Total Global Listado */}
        <div className="col-span-2 sm:col-span-1 bg-gradient-to-br from-slate-900 to-slate-800 text-white p-4 rounded-2xl border border-slate-700 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total em Catálogo</p>
            <p className="text-sm font-black text-cyan-400 mt-1 truncate max-w-[130px]">
              {stats.totalValue.toLocaleString("pt-AO")} Kz
            </p>
          </div>
          <div className="p-2.5 bg-cyan-500/20 text-cyan-400 rounded-xl">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar por título, especificações, categoria, localização ou fornecedor..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            />
          </div>

          {/* Select Category Filter */}
          <div className="flex items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-bold focus:outline-none"
            >
              <option value="todas">Todas as Categorias</option>
              {CONNECT_LISTING_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>

            {/* Select Partner Filter (Staff Only) */}
            {isStaffUser && (
              <select
                value={partnerFilter}
                onChange={(e) => setPartnerFilter(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-bold focus:outline-none max-w-[210px] truncate"
              >
                <option value="todos">Todos os Fornecedores</option>
                <option value="amatec_direto">🏪 Vendas Diretas Ama Tec (Sem parceiro)</option>
                <option value="todos_parceiros">🤝 Apenas Artigos de Parceiros</option>
                {partners.length > 0 && (
                  <optgroup label="Parceiros Específicos">
                    {partners.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.companyName}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            )}
          </div>
        </div>

        {/* Status Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800 text-xs">
          <button
            onClick={() => setStatusFilter("todos")}
            className={`px-3 py-1.5 rounded-lg font-bold text-[11px] transition-all ${
              statusFilter === "todos"
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            Todos ({listings.length})
          </button>
          <button
            onClick={() => setStatusFilter("ativo")}
            className={`px-3 py-1.5 rounded-lg font-bold text-[11px] transition-all flex items-center gap-1 ${
              statusFilter === "ativo"
                ? "bg-emerald-500 text-white shadow-sm"
                : "text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Ativos ({stats.active})</span>
          </button>
          <button
            onClick={() => setStatusFilter("pausado")}
            className={`px-3 py-1.5 rounded-lg font-bold text-[11px] transition-all flex items-center gap-1 ${
              statusFilter === "pausado"
                ? "bg-amber-500 text-white shadow-sm"
                : "text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
            }`}
          >
            <Pause className="w-3.5 h-3.5" />
            <span>Pausados ({stats.paused})</span>
          </button>
          <button
            onClick={() => setStatusFilter("vendido")}
            className={`px-3 py-1.5 rounded-lg font-bold text-[11px] transition-all flex items-center gap-1 ${
              statusFilter === "vendido"
                ? "bg-blue-500 text-white shadow-sm"
                : "text-blue-600 dark:text-blue-400 hover:bg-blue-500/10"
            }`}
          >
            <Check className="w-3.5 h-3.5" />
            <span>Vendidos ({stats.sold})</span>
          </button>
        </div>
      </div>

      {/* Listings Grid */}
      {loading ? (
        <div className="p-16 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800">
          <RefreshCw className="w-8 h-8 text-cyan-500 animate-spin mx-auto mb-3" />
          <p className="text-xs font-bold text-slate-500">A carregar catálogo de anúncios...</p>
        </div>
      ) : filteredListings.length === 0 ? (
        <div className="p-16 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="w-14 h-14 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto text-slate-400">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Nenhum anúncio encontrado</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            {searchQuery || statusFilter !== "todos" || categoryFilter !== "todas"
              ? "Tente ajustar os termos de pesquisa ou filtros aplicados."
              : "Ainda não existem anúncios publicados. Publique o primeiro artigo para o catálogo da Pracinha."}
          </p>
          <button
            onClick={handleOpenCreateModal}
            className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow transition-all mt-2"
          >
            + Publicar Novo Anúncio
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredListings.map((listing) => {
            const catInfo = CONNECT_LISTING_CATEGORIES.find((c) => c.id === listing.category) || {
              label: listing.category || "Artigo",
            };
            const statusConfig = STATUS_CONFIG[listing.status] || STATUS_CONFIG.ativo;
            const coverPhoto = listing.photos && listing.photos.length > 0 ? listing.photos[0] : null;

            return (
              <motion.div
                key={listing.id}
                layout
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col justify-between group"
              >
                {/* Photo & Top Badges */}
                <div className="relative h-48 bg-slate-100 dark:bg-slate-950 overflow-hidden">
                  {coverPhoto ? (
                    <img
                      src={coverPhoto}
                      alt={listing.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                      <ImageIcon className="w-10 h-10 stroke-[1.5] mb-1" />
                      <span className="text-[11px] font-bold">Sem Fotografia</span>
                    </div>
                  )}

                  {/* Status Badge */}
                  <div className="absolute top-3 left-3">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-extrabold text-[10px] border shadow-sm backdrop-blur-md ${statusConfig.color}`}
                    >
                      {statusConfig.icon}
                      <span>{statusConfig.label}</span>
                    </span>
                  </div>

                  {/* Photos count preview */}
                  {listing.photos && listing.photos.length > 1 && (
                    <button
                      onClick={() => setPhotoPreviewList(listing.photos)}
                      className="absolute bottom-3 right-3 px-2.5 py-1 rounded-xl bg-slate-950/70 text-white text-[10px] font-bold backdrop-blur-md flex items-center gap-1 hover:bg-slate-950 transition-colors"
                    >
                      <Camera className="w-3 h-3" />
                      <span>{listing.photos.length} fotos</span>
                    </button>
                  )}

                  {/* Partner Badge */}
                  <div className="absolute top-3 right-3">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900/80 text-cyan-300 border border-cyan-500/30 text-[10px] font-black backdrop-blur-md">
                      <Building2 className="w-3 h-3" />
                      <span className="truncate max-w-[120px]">
                        {listing.partnerName || (listing.partnerId ? "Parceiro" : "Ama Tec")}
                      </span>
                    </span>
                  </div>
                </div>

                {/* Body Content */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    {/* Category & Location */}
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      <span className="font-bold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
                        {catInfo.label}
                      </span>
                      {listing.location && (
                        <span className="flex items-center gap-1 truncate max-w-[130px]">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{listing.location}</span>
                        </span>
                      )}
                    </div>

                    {/* Title */}
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-sm line-clamp-1 leading-snug">
                      {listing.title}
                    </h3>

                    {/* Description */}
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                      {listing.description}
                    </p>

                    {/* Staff Badge: Lucro & Custo para Ama Tec Direto (Lido da coleção isolada connect_listings_costs) */}
                    {isStaffUser && (!listing.partnerId || listing.partnerId.trim() === "") && (() => {
                      const costDoc = listingCosts[listing.id];
                      const cost = costDoc?.costPrice;
                      const profit = costDoc?.profitAmount ?? (cost !== undefined ? listing.price - cost : undefined);

                      return (
                        <div className="mt-2.5 p-2 rounded-xl bg-cyan-500/5 dark:bg-cyan-950/30 border border-cyan-500/20 text-[10px] flex items-center justify-between">
                          <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                            <span className="font-bold uppercase text-cyan-600 dark:text-cyan-400">Custo:</span>
                            <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                              {cost !== undefined
                                ? `${Number(cost).toLocaleString("pt-AO")} Kz`
                                : "N/D"}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 font-bold">
                            <span className="text-slate-400">
                              {listing.status === "vendido" ? "Lucro:" : "Lucro Est.:"}
                            </span>
                            <span className="font-mono text-emerald-600 dark:text-emerald-400">
                              +{Number(profit ?? 0).toLocaleString("pt-AO")} Kz
                            </span>
                            {listing.price > 0 && cost !== undefined && (
                              <span className="px-1 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono text-[9px]">
                                {(((listing.price - cost) / listing.price) * 100).toFixed(0)}%
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Price */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Preço</span>
                      <p className="text-lg font-black text-slate-900 dark:text-white">
                        {Number(listing.price || 0).toLocaleString("pt-AO")}{" "}
                        <span className="text-xs font-bold text-cyan-600 dark:text-cyan-400">Kz</span>
                      </p>
                    </div>

                    {/* Quick Status Pill Actions */}
                    <div className="flex items-center gap-1">
                      {listing.status === "ativo" && (
                        <button
                          onClick={() => handleQuickStatusChange(listing, "pausado")}
                          title="Pausar Anúncio"
                          className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
                        >
                          <Pause className="w-4 h-4" />
                        </button>
                      )}

                      {listing.status === "pausado" && (
                        <button
                          onClick={() => handleQuickStatusChange(listing, "ativo")}
                          title="Reativar Anúncio"
                          className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition-colors"
                        >
                          <Play className="w-4 h-4" />
                        </button>
                      )}

                      {listing.status !== "vendido" && (
                        <button
                          onClick={() => handleQuickStatusChange(listing, "vendido")}
                          title="Marcar como Vendido"
                          className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 transition-colors"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      )}

                      {/* Partilhar Link / WhatsApp */}
                      <button
                        onClick={() => setShareModalListing(listing)}
                        title="Partilhar no Canal de WhatsApp / Copiar Link"
                        className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>

                      {/* Editar */}
                      <button
                        onClick={() => handleOpenEditModal(listing)}
                        title="Editar Anúncio"
                        className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>

                      {/* Apagar */}
                      <button
                        onClick={() => setDeletingListing(listing)}
                        title="Remover Anúncio"
                        className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-red-600 hover:bg-red-500/10 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* MODAL: Criar / Editar Anúncio */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-10 max-h-[92vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="bg-slate-900 text-white px-6 py-5 flex items-center justify-between border-b border-slate-800 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-cyan-500/20 text-cyan-400 rounded-xl border border-cyan-500/30">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base">
                      {editingListing ? "Editar Anúncio / Artigo" : "Publicar Novo Anúncio"}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {editingListing
                        ? `A atualizar especificações de "${editingListing.title}"`
                        : "Preencha os dados e fotografias do equipamento para o catálogo."}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  <XCircle className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Form Content */}
              <form onSubmit={handleSaveListing} className="p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1 text-xs">
                {/* Título do Anúncio */}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Título do Anúncio / Produto *
                  </label>
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="Ex: Laptop Dell Latitude 5420 i7 16GB 512GB SSD"
                    className={`w-full px-3.5 py-2.5 rounded-xl border ${
                      formErrors.title ? "border-red-500" : "border-slate-200 dark:border-slate-800"
                    } bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/30 font-medium`}
                  />
                  {formErrors.title && <p className="text-red-500 text-[11px] mt-1">{formErrors.title}</p>}
                </div>

                {/* Categoria & Preço */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Categoria de Produto *
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value as ConnectListingCategory)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-bold focus:outline-none"
                    >
                      {CONNECT_LISTING_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Preço de Venda (Kz) *
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        value={formPrice}
                        onChange={(e) => setFormPrice(e.target.value)}
                        placeholder="Ex: 450000"
                        className={`w-full px-3.5 py-2.5 pr-10 rounded-xl border ${
                          formErrors.price ? "border-red-500" : "border-slate-200 dark:border-slate-800"
                        } bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/30 font-mono font-bold`}
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-[11px]">
                        Kz
                      </span>
                    </div>
                    {formErrors.price && <p className="text-red-500 text-[11px] mt-1">{formErrors.price}</p>}
                  </div>
                </div>

                {/* Localização & Estado */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Localização / Província *
                    </label>
                    <input
                      type="text"
                      value={formLocation}
                      onChange={(e) => setFormLocation(e.target.value)}
                      placeholder="Ex: Luanda, Talatona"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Estado do Anúncio *
                    </label>
                    <select
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value as ConnectListingStatus)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-bold focus:outline-none"
                    >
                      <option value="ativo">Ativo (Visível no Catálogo)</option>
                      <option value="pausado">Pausado (Oculto temporariamente)</option>
                      <option value="vendido">Vendido</option>
                    </select>
                  </div>
                </div>

                {/* Atribuição / Origem do Anúncio (Staff ou Parceiro) */}
                {isStaffUser ? (
                  <div className="space-y-2 p-3.5 bg-slate-50 dark:bg-slate-950/60 rounded-2xl border border-slate-200 dark:border-slate-800">
                    <label className="block font-extrabold text-slate-900 dark:text-white text-xs">
                      Origem / Vendedor do Artigo *
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setFormListingType("amatec");
                          setFormPartnerId("");
                        }}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          formListingType === "amatec"
                            ? "bg-cyan-500/10 border-cyan-500/50 text-cyan-900 dark:text-cyan-200 shadow-sm"
                            : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-2 font-bold text-xs">
                          <Building2 className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                          <span>Anúncio Oficial Ama Tec</span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                          Venda direta de stock próprio (sem intermediação de comissão de parceiro).
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setFormListingType("partner");
                          if (!formPartnerId && partners.length > 0) {
                            setFormPartnerId(partners[0].id);
                          }
                        }}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          formListingType === "partner"
                            ? "bg-indigo-500/10 border-indigo-500/50 text-indigo-900 dark:text-indigo-200 shadow-sm"
                            : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-2 font-bold text-xs">
                          <Tag className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                          <span>Em Nome de Parceiro</span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                          Artigo fornecido por um parceiro registado no Ama Tec 365.
                        </p>
                      </button>
                    </div>

                    {formListingType === "partner" && (
                      <div className="pt-2">
                        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1 text-[11px]">
                          Selecione o Parceiro Credenciado *
                        </label>
                        {partners.length === 0 ? (
                          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs">
                            Nenhum parceiro registado encontrado. Crie primeiro um parceiro na aba Parceiros.
                          </div>
                        ) : (
                          <select
                            value={formPartnerId}
                            onChange={(e) => setFormPartnerId(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                          >
                            {partners.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.companyName} ({p.name}) — {p.location || "Angola"}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}

                    {/* Gestão de Custo & Margem (Exclusivo Ama Tec Direto) */}
                    {formListingType === "amatec" && (
                      <div className="pt-3 border-t border-cyan-500/20 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <DollarSign className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                            <span className="font-extrabold text-xs text-slate-900 dark:text-white">
                              Custo & Margem Ama Tec Direto
                            </span>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/20">
                            Interno • Oculto ao Público
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1 text-[11px]">
                              Preço de Custo (Kz)
                            </label>
                            <div className="relative">
                              <input
                                type="number"
                                value={formCostPrice}
                                onChange={(e) => handleCostPriceChange(e.target.value)}
                                placeholder="Ex: 350000"
                                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                              />
                              <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-[11px]">
                                Kz
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-1">Custo de compra / stock.</p>
                          </div>

                          <div>
                            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1 text-[11px]">
                              Margem Desejada (%)
                            </label>
                            <div className="relative">
                              <input
                                type="number"
                                value={formDesiredMargin}
                                onChange={(e) => handleDesiredMarginChange(e.target.value)}
                                placeholder="Ex: 30"
                                min="0"
                                max="99"
                                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                              />
                              <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-[11px]">
                                %
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-1">Calcula o Preço de Venda sugerido.</p>
                          </div>
                        </div>

                        {/* Indicadores em tempo real de Preço Sugerido, Lucro e Margem */}
                        {Number(formCostPrice) > 0 && (
                          <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-cyan-500/30 grid grid-cols-3 gap-2 text-center">
                            <div>
                              <span className="block text-[9px] uppercase font-bold text-slate-400">Preço Sugerido</span>
                              <span className="font-mono font-bold text-xs text-cyan-600 dark:text-cyan-400">
                                {calculateSuggestedListingPrice(
                                  Number(formCostPrice),
                                  Number(formDesiredMargin) || 30
                                ).toLocaleString("pt-AO")}{" "}
                                Kz
                              </span>
                            </div>
                            <div>
                              <span className="block text-[9px] uppercase font-bold text-slate-400">Lucro Bruto</span>
                              <span className="font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400">
                                {Math.max(0, (Number(formPrice) || 0) - Number(formCostPrice)).toLocaleString("pt-AO")}{" "}
                                Kz
                              </span>
                            </div>
                            <div>
                              <span className="block text-[9px] uppercase font-bold text-slate-400">Margem Efetiva</span>
                              <span className="font-mono font-bold text-xs text-indigo-600 dark:text-indigo-400">
                                {Number(formPrice) > 0
                                  ? (((Number(formPrice) - Number(formCostPrice)) / Number(formPrice)) * 100).toFixed(1)
                                  : 0}
                                %
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-3 bg-cyan-500/5 rounded-2xl border border-cyan-500/20 flex items-center gap-3">
                    <Building2 className="w-5 h-5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white text-xs">
                        Publicado em nome da sua conta de Parceiro
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {currentUserData?.name || (currentUserData as any)?.companyName || "Parceiro Autenticado"}
                      </p>
                    </div>
                  </div>
                )}

                {/* Descrição Detalhada */}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Descrição & Especificações Técnicas *
                  </label>
                  <textarea
                    rows={3}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Indique detalhes como processador, memória RAM, armazenamento, estado de conservação, garantia incluída e acessórios inclusos..."
                    className={`w-full px-3.5 py-2.5 rounded-xl border ${
                      formErrors.description ? "border-red-500" : "border-slate-200 dark:border-slate-800"
                    } bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/30 leading-relaxed`}
                  />
                  {formErrors.description && (
                    <p className="text-red-500 text-[11px] mt-1">{formErrors.description}</p>
                  )}
                </div>

                {/* Gestor de Fotografias */}
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-700 dark:text-slate-300">
                      Fotografias do Artigo ({formPhotos.length})
                    </label>
                    <span className="text-[11px] text-slate-400">A primeira foto será a capa principal</span>
                  </div>

                  {/* Upload Buttons & URL Input */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="file"
                      ref={fileInputRef}
                      multiple
                      accept="image/jpeg,image/png,image/webp,image/jpg"
                      onChange={handleFileUpload}
                      className="hidden"
                    />

                    <input
                      type="file"
                      ref={cameraInputRef}
                      accept="image/*"
                      capture="environment"
                      onChange={handleFileUpload}
                      className="hidden"
                    />

                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold transition-all border border-slate-200 dark:border-slate-700 shrink-0"
                      >
                        {uploadingPhoto ? (
                          <RefreshCw className="w-4 h-4 animate-spin text-cyan-500" />
                        ) : (
                          <Upload className="w-4 h-4 text-cyan-500" />
                        )}
                        <span>{uploadingPhoto ? "A processar..." : "Carregar Ficheiros"}</span>
                      </button>

                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={() => cameraInputRef.current?.click()}
                        title="Tirar fotografia com câmara"
                        className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-all border border-slate-200 dark:border-slate-700 shrink-0"
                      >
                        <Camera className="w-4 h-4 text-cyan-500" />
                      </button>
                    </div>

                    <div className="flex-1 flex gap-1.5">
                      <input
                        type="url"
                        value={formExternalPhotoUrl}
                        onChange={(e) => setFormExternalPhotoUrl(e.target.value)}
                        placeholder="Ou cole o URL direto de uma imagem (https://...)"
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddExternalPhoto}
                        className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white font-bold hover:bg-cyan-600 transition-colors shrink-0 text-xs"
                      >
                        Adicionar
                      </button>
                    </div>
                  </div>

                  {photoUploadError && (
                    <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{photoUploadError}</span>
                    </div>
                  )}

                  {/* Photos Grid Preview */}
                  {formPhotos.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 pt-2">
                      {formPhotos.map((photoUrl, idx) => (
                        <div
                          key={idx}
                          className="relative group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 aspect-video"
                        >
                          <img
                            src={photoUrl}
                            alt={`Foto ${idx + 1}`}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                          {idx === 0 && (
                            <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-cyan-600 text-white text-[9px] font-black uppercase">
                              Capa
                            </span>
                          )}

                          <div className="absolute inset-0 bg-slate-950/70 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                            {idx !== 0 && (
                              <button
                                type="button"
                                onClick={() => handleSetCoverPhoto(idx)}
                                title="Definir como Capa"
                                className="p-1 rounded-md bg-white/20 text-white hover:bg-cyan-600 transition-colors"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(idx)}
                              title="Remover Foto"
                              className="p-1 rounded-md bg-white/20 text-white hover:bg-red-600 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Footer Buttons */}
                <div className="pt-4 flex justify-end gap-2 border-t border-slate-200 dark:border-slate-800 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black shadow-md transition-all active:scale-95"
                  >
                    {editingListing ? "Guardar Alterações" : "Publicar Anúncio"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: Confirmação de Remoção */}
      <AnimatePresence>
        {deletingListing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div onClick={() => setDeletingListing(null)} className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm" />
            <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 z-10">
              <div className="w-12 h-12 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center mx-auto border border-red-500/20">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="text-center space-y-1">
                <h3 className="font-bold text-base text-slate-900 dark:text-white">Remover Anúncio?</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tem a certeza que deseja remover o anúncio{" "}
                  <strong className="text-slate-800 dark:text-slate-200">"{deletingListing.title}"</strong>? Esta
                  ação não pode ser anulada.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeletingListing(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-bold text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs shadow-md"
                >
                  Sim, Eliminar
                </button>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: Visualizador de Fotos em Zoom */}
      <AnimatePresence>
        {photoPreviewList && photoPreviewList.length > 0 && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md">
            <button
              onClick={() => setPhotoPreviewList(null)}
              className="absolute top-5 right-5 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
            >
              <XCircle className="w-6 h-6" />
            </button>
            <div className="max-w-4xl max-h-[85vh] w-full flex flex-col items-center justify-center p-2 space-y-3">
              <img
                src={photoPreviewList[0]}
                alt="Zoom"
                className="max-h-[75vh] max-w-full rounded-2xl object-contain shadow-2xl border border-slate-700"
                referrerPolicy="no-referrer"
              />
              <div className="flex gap-2 overflow-x-auto p-1 custom-scrollbar">
                {photoPreviewList.map((pUrl, idx) => (
                  <img
                    key={idx}
                    src={pUrl}
                    alt={`Thumb ${idx}`}
                    onClick={() => {
                      const newArr = [...photoPreviewList];
                      const [picked] = newArr.splice(idx, 1);
                      newArr.unshift(picked);
                      setPhotoPreviewList(newArr);
                    }}
                    className={`w-16 h-12 rounded-lg object-cover cursor-pointer border-2 transition-all ${
                      idx === 0 ? "border-cyan-400 scale-105" : "border-transparent opacity-60 hover:opacity-100"
                    }`}
                    referrerPolicy="no-referrer"
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>
      {/* MODAL: Partilhar no Canal de WhatsApp / Pracinha */}
      <AnimatePresence>
        {shareModalListing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShareModalListing(null)}
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-10 p-6 space-y-5"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl border border-emerald-500/20">
                    <Share2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                      Partilhar Anúncio na Pracinha
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Link público e texto formatado pronto a colar no Canal de WhatsApp da Ama Tec.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShareModalListing(null)}
                  className="p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <XCircle className="w-5 h-5" />
                </button>
              </div>

              {/* Info do Artigo */}
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    {CONNECT_LISTING_CATEGORIES.find((c) => c.id === shareModalListing.category)?.label || shareModalListing.category}
                  </span>
                  <span className="text-xs font-black text-cyan-600 dark:text-cyan-400">
                    {Number(shareModalListing.price || 0).toLocaleString("pt-AO")} Kz
                  </span>
                </div>
                <h4 className="font-extrabold text-sm text-slate-900 dark:text-white line-clamp-1">
                  {shareModalListing.title}
                </h4>
              </div>

              {/* Link Direto */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span>Link Público do Artigo (Pracinha)</span>
                  {copiedLinkOnly && (
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Copiado!
                    </span>
                  )}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={getPublicShareUrl(shareModalListing.id)}
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-300 outline-none"
                  />
                  <button
                    onClick={() => handleCopyDirectLink(shareModalListing.id)}
                    className="px-3.5 py-2 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar</span>
                  </button>
                </div>
              </div>

              {/* Texto Sugerido para o Canal de WhatsApp */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span>Mensagem Sugerida para Canal de WhatsApp</span>
                  {copiedChannelText && (
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Mensagem Copiada!
                    </span>
                  )}
                </label>
                <textarea
                  readOnly
                  rows={6}
                  value={generateWhatsAppChannelMessage(shareModalListing)}
                  className="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-slate-200 outline-none leading-relaxed resize-none"
                />
              </div>

              {/* Ações do Modal */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-2">
                <a
                  href={getPublicShareUrl(shareModalListing.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir na Pracinha</span>
                </a>

                <button
                  onClick={() => handleCopyChannelText(shareModalListing)}
                  className={`w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all ${
                    copiedChannelText
                      ? "bg-emerald-700 text-white"
                      : "bg-emerald-600 hover:bg-emerald-500 text-white"
                  }`}
                >
                  {copiedChannelText ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedChannelText ? "Texto Copiado!" : "Copiar para Canal de WhatsApp"}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
