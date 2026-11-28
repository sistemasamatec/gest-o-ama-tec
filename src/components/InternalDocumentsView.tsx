import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import {
  FileText,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Upload,
  Plus,
  Search,
  ShieldCheck,
  AlertCircle,
  X,
  FileCheck,
  Users,
  Filter,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  BookOpen,
  Sparkles,
  Award,
  Trash2
} from 'lucide-react';
import {
  collection,
  doc,
  setDoc,
  addDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  where
} from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../firebase';
import { InternalDocument, InternalDocumentAcknowledgement, AppUser, Employee, UserRole } from '../types';
import { canManageInternalDocuments } from '../utils/rbac';

export const SYSTEM_DEFAULT_DOCUMENTS: InternalDocument[] = [
  {
    id: 'default_ni_ofc_001',
    code: 'NI-OFC-001',
    title: 'Normas Internas do Serviço de Reparação — Oficina',
    category: 'Oficina / Procedimentos',
    version: 1,
    versionLabel: 'v1.0',
    description: 'Manual oficial de procedimentos técnicos, regras de bancada ESD, registo detalhado de Ordens de Serviço, integridade de equipamentos de clientes e checklist de testes pré/pós-reparação.',
    fileUrl: '',
    active: true,
    companyId: 'amatec',
    createdBy: 'system',
    createdByName: 'Direção Técnica Ama Tec',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z'
  },
  {
    id: 'default_ni_seg_002',
    code: 'NI-SEG-002',
    title: 'Manual de Segurança no Trabalho & Utilização de EPIs',
    category: 'Segurança & Saúde',
    version: 1,
    versionLabel: 'v1.0',
    description: 'Protocolos de segurança ocupacional: manuseamento e armazenamento de baterias de lítio, uso obrigatório de óculos de proteção na microsoldadura, ventilação de fumos e prevenção eletrostática.',
    fileUrl: '',
    active: true,
    companyId: 'amatec',
    createdBy: 'system',
    createdByName: 'Segurança & Saúde no Trabalho',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z'
  },
  {
    id: 'default_ni_cond_003',
    code: 'NI-COND-003',
    title: 'Código de Conduta, Sigilo & Proteção de Dados de Clientes',
    category: 'Conduta & Privacidade',
    version: 1,
    versionLabel: 'v1.0',
    description: 'Diretrizes éticas sobre sigilo profissional, confidencialidade total dos dados armazenados nos dispositivos dos clientes, pontualidade e preservação do património da empresa.',
    fileUrl: '',
    active: true,
    companyId: 'amatec',
    createdBy: 'system',
    createdByName: 'Administração Ama Tec',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z'
  }
];

export const DOCUMENT_CONTENT_TEMPLATES: Record<string, { sections: { title: string; items: string[] }[] }> = {
  'NI-OFC-001': {
    sections: [
      {
        title: 'Artigo 1.º — Entrada de Equipamento e Diagnóstico',
        items: [
          'Todo e qualquer equipamento recebido deve ter obrigatoriamente uma Ordem de Serviço (OS) aberta no sistema antes do início da intervenção técnica.',
          'O técnico deve realizar o checklist de entrada obrigatório: inspeção visual de mossas, riscos, humidade e testes funcionais preliminares (câmara, áudio, touch, carregamento e botões).',
          'Qualquer anomalia pré-existente não mencionada pelo cliente deve ser fotografada e registada na ficha do equipamento antes da abertura do chassis.'
        ]
      },
      {
        title: 'Artigo 2.º — Procedimentos em Bancada de Trabalho',
        items: [
          'A bancada de trabalho deve estar equipada com tapete anti-estático (ESD) e pulseira de aterramento conectada.',
          'É estritamente proibido o consumo de alimentos ou bebidas abertas na área das bancadas técnicas.',
          'Todos os parafusos e componentes desmontados devem ser organizados em mantas magnéticas numeradas por secção.'
        ]
      },
      {
        title: 'Artigo 3.º — Testes Finais e Validação de Qualidade (QC)',
        items: [
          'Nenhum equipamento pode ser marcado como "Concluído" sem aprovação em todos os pontos do checklist de saída pós-reparação.',
          'As peças substituídas devem ser guardadas em saco selado identificado com o número da OS para eventual devolução ou reciclagem.',
          'A limpeza externa final com álcool isopropílico apropriado e pano de microfibra é obrigatória antes da embalagem.'
        ]
      }
    ]
  },
  'NI-SEG-002': {
    sections: [
      {
        title: 'Artigo 1.º — Manuseamento de Baterias de Iões de Lítio',
        items: [
          'Nunca perfurar, dobrar ou aplicar calor excessivo em baterias de lítio.',
          'Baterias inchadas ou danificadas devem ser imediatamente isoladas no recipiente anti-chamas específico com areia/vermiculita.',
          'Utilizar sempre espátulas de plástico ou palhetas não metálicas na remoção de baterias coladas.'
        ]
      },
      {
        title: 'Artigo 2.º — Estações de Soldadura e Ar Quente',
        items: [
          'Utilizar óculos de proteção com filtro UV/laser durante procedimentos de microsoldadura.',
          'Manter os extratores de fumos de solda sempre ligados durante a fusão de estanho e fluxo.',
          'Desligar as fontes de alimentação e ferros de soldar ao ausentar-se da bancada por mais de 10 minutos.'
        ]
      }
    ]
  },
  'NI-COND-003': {
    sections: [
      {
        title: 'Artigo 1.º — Confidencialidade e Privacidade de Dados',
        items: [
          'É expressamente proibido aceder, copiar, partilhar ou visualizar ficheiros pessoais, fotografias, mensagens ou documentos dos clientes além do estritamente necessário para testes técnicos funcionais.',
          'Não é permitido alterar códigos de acesso ou contas de utilizador sem autorização prévia por escrito do cliente.'
        ]
      },
      {
        title: 'Artigo 2.º — Conduta Profissional e Pontualidade',
        items: [
          'O registo de assiduidade através do ponto biométrico/geolocalizado deve ser efetuado no início e fim de cada turno de trabalho.',
          'O atendimento ao cliente e a comunicação interna devem pautar-se pelo respeito, clareza e urbanidade.'
        ]
      }
    ]
  }
};

const LOCAL_STORAGE_DOCS_KEY = 'amatec_cached_internal_documents';
const LOCAL_STORAGE_ACKS_KEY = 'amatec_cached_internal_document_acks';

interface InternalDocumentsViewProps {
  currentUserData?: AppUser | null;
  users?: AppUser[];
  employees?: Employee[];
  loading?: boolean;
}

export function InternalDocumentsSkeleton() {
  return (
    <div className="space-y-6 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 animate-pulse">
      {/* Header Banner Skeleton */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 border border-slate-800 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-3 flex-1">
          <div className="flex items-center gap-2">
            <div className="h-6 w-52 bg-slate-800 rounded-full" />
            <div className="h-6 w-28 bg-slate-800 rounded-full" />
          </div>
          <div className="h-8 w-72 sm:w-96 bg-slate-800 rounded-xl" />
          <div className="h-4 w-full max-w-2xl bg-slate-800/80 rounded-md" />
          <div className="h-4 w-3/4 max-w-xl bg-slate-800/60 rounded-md" />
        </div>
        <div className="h-11 w-64 bg-slate-800 rounded-xl shrink-0" />
      </div>

      {/* Search and Filters Bar Skeleton */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white dark:bg-slate-900 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="h-10 w-full sm:w-80 bg-slate-100 dark:bg-slate-800 rounded-lg" />
        <div className="h-10 w-full sm:w-52 bg-slate-100 dark:bg-slate-800 rounded-lg" />
      </div>

      {/* Documents Grid Skeleton (4 cards) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 flex flex-col justify-between space-y-5"
          >
            {/* Top Badges */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-6 w-24 bg-slate-200 dark:bg-slate-800 rounded-md" />
                <div className="h-6 w-14 bg-slate-100 dark:bg-slate-800 rounded-md" />
                <div className="h-6 w-36 bg-slate-100 dark:bg-slate-800 rounded-md" />
              </div>
              <div className="h-6 w-20 bg-slate-100 dark:bg-slate-800 rounded-full" />
            </div>

            {/* Title & Description */}
            <div className="space-y-2">
              <div className="h-5 w-3/4 bg-slate-200 dark:bg-slate-800 rounded-lg" />
              <div className="h-4 w-full bg-slate-100 dark:bg-slate-800 rounded-md" />
              <div className="h-4 w-5/6 bg-slate-100 dark:bg-slate-800 rounded-md" />
            </div>

            {/* Meta Row */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="h-3.5 w-32 bg-slate-100 dark:bg-slate-800 rounded" />
              <div className="flex items-center gap-2">
                <div className="h-9 w-24 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                <div className="h-9 w-28 bg-slate-200 dark:bg-slate-800 rounded-xl" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export const NormasInternasSkeleton = InternalDocumentsSkeleton;

export function InternalDocumentsView({
  currentUserData,
  users = [],
  employees = [],
  loading: externalLoading
}: InternalDocumentsViewProps) {
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Fallback to transition smoothly from skeleton
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, []);

  const [documents, setDocuments] = useState<InternalDocument[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_DOCS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return SYSTEM_DEFAULT_DOCUMENTS;
  });

  const [acknowledgements, setAcknowledgements] = useState<InternalDocumentAcknowledgement[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_ACKS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Tabs & Filters
  const [activeTab, setActiveTab] = useState<'my_docs' | 'management'>('my_docs');
  const [mgmtSubTab, setMgmtSubTab] = useState<'matrix' | 'publish' | 'docs_list'>('matrix');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedDocIdForMatrix, setSelectedDocIdForMatrix] = useState<string>(() => documents[0]?.id || SYSTEM_DEFAULT_DOCUMENTS[0].id);
  const [matrixStatusFilter, setMatrixStatusFilter] = useState<'all' | 'accepted' | 'pending'>('all');

  // Preview Modal
  const [previewDoc, setPreviewDoc] = useState<InternalDocument | null>(null);

  // New / Version Document Form State
  const [docCode, setDocCode] = useState('NI-OFC-001');
  const [docTitle, setDocTitle] = useState('Normas Internas do Serviço de Reparação — Oficina');
  const [docCategory, setDocCategory] = useState('Oficina / Procedimentos');
  const [docDescription, setDocDescription] = useState('Manual oficial de procedimentos técnicos, regras de segurança, utilização obrigatória de EPIs, integridade de equipamentos e conduta profissional na oficina.');
  const [docVersion, setDocVersion] = useState<number>(1);
  const [docVersionLabel, setDocVersionLabel] = useState('v1.0');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [customFileUrl, setCustomFileUrl] = useState('');
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const canManage = canManageInternalDocuments(currentUserData?.role);
  const companyId = currentUserData?.companyId || 'amatec';
  const currentUserId = currentUserData?.uid || '';
  const currentUserName = currentUserData?.name || currentUserData?.email || 'Colaborador';
  const currentUserRole = (currentUserData?.role || 'tecnico') as UserRole;

  // 1. Fetch internal documents in real-time
  useEffect(() => {
    const qDocs = collection(db, 'internal_documents');
    const unsubDocs = onSnapshot(
      qDocs,
      (snapshot) => {
        const fetchedDocs: InternalDocument[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data()
        })) as InternalDocument[];

        // Sort in memory by createdAt to avoid server index requirement or timestamp mismatch
        fetchedDocs.sort((a, b) => {
          const getTime = (val: any) => {
            if (!val) return 0;
            if (typeof val === 'object' && typeof val.toDate === 'function') return val.toDate().getTime();
            if (typeof val === 'object' && typeof val.seconds === 'number') return val.seconds * 1000;
            if (typeof val === 'string') return new Date(val).getTime() || 0;
            if (typeof val === 'number') return val;
            return 0;
          };
          return getTime(b.createdAt) - getTime(a.createdAt);
        });

        if (fetchedDocs.length > 0) {
          setDocuments(fetchedDocs);
          try {
            localStorage.setItem(LOCAL_STORAGE_DOCS_KEY, JSON.stringify(fetchedDocs));
          } catch {
            // ignore
          }
          if (!selectedDocIdForMatrix) {
            setSelectedDocIdForMatrix(fetchedDocs[0].id);
          }
        } else {
          setDocuments(SYSTEM_DEFAULT_DOCUMENTS);
          if (!selectedDocIdForMatrix) {
            setSelectedDocIdForMatrix(SYSTEM_DEFAULT_DOCUMENTS[0].id);
          }
        }
        setLoading(false);
        setIsInitialLoading(false);
      },
      (error: any) => {
        const isQuota =
          error?.message?.includes('Quota') ||
          error?.message?.includes('quota') ||
          error?.code === 'resource-exhausted';
        if (isQuota) {
          console.warn('[InternalDocuments] Quota diária Firestore atingida. A usar modo offline/cache.');
        } else {
          console.warn('[InternalDocuments] Aviso ao carregar documentos:', error?.message || error);
        }
        setLoading(false);
        setIsInitialLoading(false);
      }
    );

    return () => unsubDocs();
  }, []);

  // 2. Fetch acknowledgements in real-time
  useEffect(() => {
    const qAcks = collection(db, 'internal_document_acknowledgements');

    const unsubAcks = onSnapshot(
      qAcks,
      (snapshot) => {
        const fetchedAcks: InternalDocumentAcknowledgement[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data()
        })) as InternalDocumentAcknowledgement[];
        setAcknowledgements(fetchedAcks);
        try {
          localStorage.setItem(LOCAL_STORAGE_ACKS_KEY, JSON.stringify(fetchedAcks));
        } catch {
          // ignore
        }
      },
      (error: any) => {
        const isQuota =
          error?.message?.includes('Quota') ||
          error?.message?.includes('quota') ||
          error?.code === 'resource-exhausted';
        if (isQuota) {
          console.warn('[InternalDocuments] Quota diária atingida ao ler confirmações. A usar histórico local.');
        } else {
          console.warn('[InternalDocuments] Aviso ao ler confirmações:', error?.message || error);
        }
      }
    );

    return () => unsubAcks();
  }, []);

  // Map user acknowledgements lookup for quick checks: key = `${docId}_${userId}_v${version}`
  const ackMap = useMemo(() => {
    const map = new Map<string, InternalDocumentAcknowledgement>();
    acknowledgements.forEach((ack) => {
      const key = `${ack.documentId}_${ack.userId}_v${ack.documentVersion}`;
      map.set(key, ack);
    });
    return map;
  }, [acknowledgements]);

  // Handle "Li e Aceito" button click
  const handleAcknowledge = async (document: InternalDocument) => {
    if (!currentUserId) {
      toast.error('Sessão inválida. Por favor, inicie sessão novamente.');
      return;
    }

    const ackKey = `${document.id}_${currentUserId}_v${document.version}`;
    setActionLoading(document.id);

    const localAck: InternalDocumentAcknowledgement = {
      id: ackKey,
      documentId: document.id,
      documentVersion: document.version,
      userId: currentUserId,
      userName: currentUserName,
      userRole: currentUserRole,
      companyId: companyId,
      acknowledgedAt: new Date().toISOString()
    };

    // Update state and localStorage immediately
    setAcknowledgements((prev) => {
      const exists = prev.some((a) => a.id === ackKey);
      const next = exists ? prev.map((a) => (a.id === ackKey ? localAck : a)) : [...prev, localAck];
      try {
        localStorage.setItem(LOCAL_STORAGE_ACKS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    try {
      const ackRef = doc(db, 'internal_document_acknowledgements', ackKey);
      await setDoc(ackRef, {
        documentId: document.id,
        documentVersion: document.version,
        userId: currentUserId,
        userName: currentUserName,
        userRole: currentUserRole,
        companyId: companyId,
        acknowledgedAt: serverTimestamp()
      });
    } catch (err: any) {
      console.warn('[InternalDocuments] Confirmação guardada localmente:', err?.message || err);
    } finally {
      setActionLoading(null);
    }
  };

  // Delete document (management function)
  const handleDeleteDocument = async (docId: string) => {
    if (!window.confirm('Tem a certeza de que pretende eliminar este documento? Esta ação não removerá o registo histórico de aceitações.')) {
      return;
    }
    setDocuments((prev) => {
      const updated = prev.filter((d) => d.id !== docId);
      try {
        localStorage.setItem(LOCAL_STORAGE_DOCS_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
    if (selectedDocIdForMatrix === docId) {
      setSelectedDocIdForMatrix('');
    }
    try {
      await deleteDoc(doc(db, 'internal_documents', docId));
    } catch (err: any) {
      console.warn('[InternalDocuments] Aviso ao eliminar remotamente:', err?.message || err);
    }
  };

  // Handle uploading PDF and creating new internal document or new version
  const handlePublishDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!docCode.trim() || !docTitle.trim()) {
      setFormError('Por favor, preencha o código e o título do documento.');
      return;
    }

    if (!selectedFile && !customFileUrl.trim()) {
      setFormError('Por favor, selecione um ficheiro PDF para fazer upload.');
      return;
    }

    setUploadingPdf(true);
    setUploadProgress(0);

    try {
      let finalFileUrl = customFileUrl.trim();
      let filePath = '';

      if (selectedFile) {
        const timestamp = Date.now();
        const safeCode = docCode.replace(/[^a-zA-Z0-9_-]/g, '_');
        filePath = `internal-documents/${companyId}/${safeCode}_v${docVersion}_${timestamp}.pdf`;
        console.log('[Storage Upload] Iniciando upload para:', filePath);

        // Convert file to Data URL as resilient fallback
        const readFileAsDataUrl = (file: File): Promise<string> => {
          return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = (err) => reject(err);
            reader.readAsDataURL(file);
          });
        };

        const fallbackDataUrl = await readFileAsDataUrl(selectedFile);

        try {
          const storageRef = ref(storage, filePath);
          const uploadTask = uploadBytesResumable(storageRef, selectedFile);

          const storagePromise = new Promise<string>((resolve, reject) => {
            const timeoutId = setTimeout(() => {
              uploadTask.cancel();
              reject(new Error('Timeout no Firebase Storage (servidor não respondeu em 5s)'));
            }, 5000);

            uploadTask.on(
              'state_changed',
              (snapshot) => {
                const progress = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
                console.log(`[Storage Upload Progress] ${progress}% (${snapshot.bytesTransferred}/${snapshot.totalBytes} bytes) - Estado: ${snapshot.state}`);
                setUploadProgress(progress);
              },
              (error) => {
                clearTimeout(timeoutId);
                console.warn('[Storage Upload Warning]', error);
                reject(error);
              },
              async () => {
                clearTimeout(timeoutId);
                try {
                  const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
                  console.log('[Storage Upload Success] URL obtido:', downloadUrl);
                  resolve(downloadUrl);
                } catch (err) {
                  reject(err);
                }
              }
            );
          });

          finalFileUrl = await storagePromise;
        } catch (storageErr) {
          console.warn('[Storage Fallback] Falha/Timeout no Firebase Storage. A guardar PDF diretamente como Data URL:', storageErr);
          finalFileUrl = fallbackDataUrl;
          setUploadProgress(100);
        }
      }

      // Create new document in internal_documents
      const newDocRef = doc(collection(db, 'internal_documents'));
      const newDocumentData: Omit<InternalDocument, 'id'> = {
        code: docCode.trim().toUpperCase(),
        title: docTitle.trim(),
        category: docCategory.trim() || 'Geral',
        description: docDescription.trim(),
        fileUrl: finalFileUrl,
        filePath: filePath,
        version: Number(docVersion) || 1,
        versionLabel: docVersionLabel.trim() || `v${docVersion}.0`,
        active: true,
        companyId: companyId,
        createdBy: currentUserId,
        createdByName: currentUserName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      try {
        await setDoc(newDocRef, newDocumentData);
      } catch (err: any) {
        console.warn('[InternalDocuments] Documento guardado localmente (Firestore offline/quota):', err?.message || err);
      }

      const publishedDoc: InternalDocument = {
        id: newDocRef.id,
        ...newDocumentData,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      } as any;

      setDocuments((prev) => {
        const next = [publishedDoc, ...prev];
        try {
          localStorage.setItem(LOCAL_STORAGE_DOCS_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });

      setFormSuccess(`Documento ${docCode} (${docVersionLabel}) publicado com sucesso!`);
      // Reset form
      setSelectedFile(null);
      setCustomFileUrl('');
      setSelectedDocIdForMatrix(newDocRef.id);
    } catch (err: any) {
      console.warn('Aviso ao publicar documento:', err?.message || err);
      setFormError(`Erro ao publicar o documento: ${err.message || 'Falha na ligação'}`);
    } finally {
      setUploadingPdf(false);
    }
  };

  // Filtered documents list for Colaborador view
  const activeDocuments = useMemo(() => {
    return documents.filter((docItem) => {
      if (!docItem.active) return false;
      const matchesSearch =
        docItem.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        docItem.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (docItem.description && docItem.description.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesCategory =
        categoryFilter === 'all' || docItem.category?.toLowerCase() === categoryFilter.toLowerCase();
      return matchesSearch && matchesCategory;
    });
  }, [documents, searchQuery, categoryFilter]);

  // Categories list for filter
  const categories = useMemo(() => {
    const set = new Set<string>();
    documents.forEach((d) => {
      if (d.category) set.add(d.category);
    });
    return Array.from(set);
  }, [documents]);

  // Pending count for currentUser
  const pendingCount = useMemo(() => {
    return activeDocuments.filter((d) => {
      const ackKey = `${d.id}_${currentUserId}_v${d.version}`;
      return !ackMap.has(ackKey);
    }).length;
  }, [activeDocuments, currentUserId, ackMap]);

  // Matrix calculation data for Admin/RH panel
  const selectedDocForMatrix = useMemo(() => {
    return documents.find((d) => d.id === selectedDocIdForMatrix) || documents[0] || null;
  }, [documents, selectedDocIdForMatrix]);

  // List of all active employees/users in company for matrix
  const staffList = useMemo(() => {
    const listMap = new Map<string, { id: string; name: string; email?: string; role: string }>();

    users.forEach((u) => {
      if (u.status !== 'inactive') {
        listMap.set(u.uid || u.id || u.email, {
          id: u.uid || u.id,
          name: u.name || u.email || 'Utilizador',
          email: u.email,
          role: u.role || 'tecnico'
        });
      }
    });

    employees.forEach((e) => {
      if (e.status === 'active' && e.id) {
        if (!listMap.has(e.id)) {
          listMap.set(e.id, {
            id: e.id,
            name: e.name,
            email: e.email,
            role: e.role || 'tecnico'
          });
        }
      }
    });

    return Array.from(listMap.values());
  }, [users, employees]);

  // Matrix rows calculation
  const matrixData = useMemo(() => {
    if (!selectedDocForMatrix) return { rows: [], stats: { total: 0, accepted: 0, pending: 0, rate: 0 } };

    const rows = staffList.map((member) => {
      const ackKey = `${selectedDocForMatrix.id}_${member.id}_v${selectedDocForMatrix.version}`;
      const ack = ackMap.get(ackKey);

      return {
        member,
        accepted: !!ack,
        acknowledgedAt: ack?.acknowledgedAt,
        acknowledgedRole: ack?.userRole
      };
    });

    const filteredRows = rows.filter((row) => {
      if (matrixStatusFilter === 'accepted') return row.accepted;
      if (matrixStatusFilter === 'pending') return !row.accepted;
      return true;
    });

    const total = rows.length;
    const accepted = rows.filter((r) => r.accepted).length;
    const pending = total - accepted;
    const rate = total > 0 ? Math.round((accepted / total) * 100) : 0;

    return {
      rows: filteredRows,
      stats: { total, accepted, pending, rate }
    };
  }, [selectedDocForMatrix, staffList, ackMap, matrixStatusFilter]);

  // Format date helper
  const formatDate = (timestamp: any) => {
    if (!timestamp) return '---';
    try {
      const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
      return new Intl.DateTimeFormat('pt-PT', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(date);
    } catch {
      return '---';
    }
  };

  const isLoading = externalLoading !== undefined ? externalLoading : isInitialLoading;

  if (isLoading) {
    return <InternalDocumentsSkeleton />;
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6">
      {/* Header Banner */}
      <div className="relative bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl p-6 sm:p-8 shadow-xl border border-slate-700/50 overflow-hidden">
        <div className="absolute top-0 right-0 transform translate-x-12 -translate-y-12 opacity-10 pointer-events-none">
          <BookOpen className="w-96 h-96 text-white" />
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="px-3 py-1 bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" /> Portal do Técnico & Empresa
              </span>
              {pendingCount > 0 && (
                <span className="px-3 py-1 bg-amber-500/20 text-amber-300 border border-amber-400/30 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 animate-pulse">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-400" /> {pendingCount} Pendente{pendingCount > 1 ? 's' : ''}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white flex items-center gap-3">
              Normas Internas & Políticas
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              Consulte as diretrizes oficiais de segurança, regulamento da oficina, manuais de conduta e normas técnicas da empresa. Acesso permanente para leitura e consulta.
            </p>
          </div>

          {/* Navigation Tab Switcher for Admin / Manager / RH */}
          {canManage && (
            <div className="flex bg-slate-900/80 p-1.5 rounded-xl border border-slate-700/80 self-start sm:self-center shadow-inner">
              <button
                onClick={() => setActiveTab('my_docs')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                  activeTab === 'my_docs'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                Minhas Normas
              </button>
              <button
                onClick={() => setActiveTab('management')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                  activeTab === 'management'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Users className="w-4 h-4" />
                Painel de Gestão
              </button>
            </div>
          )}
        </div>
      </div>

      {/* VIEW 1: MY DOCUMENTS (Colaborador / Technical View) */}
      {activeTab === 'my_docs' && (
        <div className="space-y-6">
          {/* Search & Filters */}
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white dark:bg-slate-900 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Pesquisar por norma ou código..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
              />
            </div>

            {categories.length > 0 && (
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Filter className="w-4 h-4 text-slate-400" />
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-full sm:w-auto"
                >
                  <option value="all">Todas as Categorias</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Loading state */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
              <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin mb-3" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                A carregar normas e políticas internas...
              </p>
            </div>
          ) : activeDocuments.length === 0 ? (
            <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 px-4">
              <FileCheck className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-800 dark:text-white">Nenhum documento encontrado</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                Não existem normas ou documentos públicos ativos que correspondam aos filtros selecionados.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {activeDocuments.map((docItem) => {
                const ackKey = `${docItem.id}_${currentUserId}_v${docItem.version}`;
                const userAck = ackMap.get(ackKey);
                const isAccepted = !!userAck;

                return (
                  <div
                    key={docItem.id}
                    className={`bg-white dark:bg-slate-900 rounded-2xl border transition-all duration-200 shadow-sm hover:shadow-md flex flex-col justify-between overflow-hidden ${
                      isAccepted
                        ? 'border-slate-200 dark:border-slate-800'
                        : 'border-amber-300 dark:border-amber-500/50 ring-1 ring-amber-400/20 dark:ring-amber-500/20'
                    }`}
                  >
                    <div className="p-6 space-y-4">
                      {/* Top Badges */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-black rounded-md tracking-wide font-mono">
                            {docItem.code}
                          </span>
                          <span className="px-2.5 py-0.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold rounded-md border border-indigo-200 dark:border-indigo-800">
                            {docItem.versionLabel || `v${docItem.version}.0`}
                          </span>
                          {docItem.category && (
                            <span className="px-2 py-0.5 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-medium rounded-md">
                              {docItem.category}
                            </span>
                          )}
                        </div>

                        {/* Confirmation Badge */}
                        {isAccepted ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80 rounded-full text-xs font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            Aceite
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80 rounded-full text-xs font-bold animate-pulse">
                            <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                            Pendente
                          </span>
                        )}
                      </div>

                      {/* Title and Description */}
                      <div className="space-y-2">
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                          {docItem.title}
                        </h2>
                        {docItem.description && (
                          <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                            {docItem.description}
                          </p>
                        )}
                      </div>

                      {/* Confirmation Status Details */}
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                        {isAccepted ? (
                          <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 font-medium">
                            <span>Confirmado em: {formatDate(userAck.acknowledgedAt)}</span>
                            <span className="font-mono text-[11px] uppercase">{userAck.userRole}</span>
                          </div>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" /> É obrigatória a leitura e confirmação deste documento.
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions Footer */}
                    <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                      <button
                        onClick={() => setPreviewDoc(docItem)}
                        className="w-full sm:w-auto px-4 py-2 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-sm"
                      >
                        <Eye className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                        Ler PDF / Documento
                      </button>

                      {isAccepted ? (
                        <button
                          disabled
                          className="w-full sm:w-auto px-4 py-2 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 rounded-lg text-xs font-bold flex items-center justify-center gap-2 opacity-90 cursor-default border border-emerald-200 dark:border-emerald-800"
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          Aceite em {formatDate(userAck.acknowledgedAt).split(',')[0]}
                        </button>
                      ) : (
                        <button
                          onClick={() => handleAcknowledge(docItem)}
                          disabled={actionLoading === docItem.id}
                          className="w-full sm:w-auto px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-all shadow-md hover:shadow-indigo-500/25 flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                          {actionLoading === docItem.id ? (
                            <>
                              <RefreshCw className="w-4 h-4 animate-spin" />
                              A guardar...
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-4 h-4" />
                              Li e aceito
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: MANAGEMENT PANEL (Admin / Gerente / RH) */}
      {activeTab === 'management' && canManage && (
        <div className="space-y-6">
          {/* Subtabs for Management */}
          <div className="flex items-center gap-4 border-b border-slate-200 dark:border-slate-800 pb-2">
            <button
              onClick={() => setMgmtSubTab('matrix')}
              className={`pb-2 text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
                mgmtSubTab === 'matrix'
                  ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
              }`}
            >
              <Users className="w-4 h-4" />
              Matriz de Aceitações & Conformidade
            </button>
            <button
              onClick={() => setMgmtSubTab('publish')}
              className={`pb-2 text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
                mgmtSubTab === 'publish'
                  ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
              }`}
            >
              <Plus className="w-4 h-4" />
              Publicar / Nova Versão
            </button>
            <button
              onClick={() => setMgmtSubTab('docs_list')}
              className={`pb-2 text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
                mgmtSubTab === 'docs_list'
                  ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
              }`}
            >
              <FileText className="w-4 h-4" />
              Documentos Publicados ({documents.length})
            </button>
          </div>

          {/* SUBTAB 1: MATRIX & COMPLIANCE REPORT */}
          {mgmtSubTab === 'matrix' && (
            <div className="space-y-6">
              {/* Document Selector Header */}
              <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      Relatório de Aceitação por Documento
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Selecione um documento para auditar a lista completa de colaboradores e estados de confirmação.
                    </p>
                  </div>

                  <div className="w-full md:w-80">
                    <select
                      value={selectedDocIdForMatrix}
                      onChange={(e) => setSelectedDocIdForMatrix(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-4 py-2.5 text-sm font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    >
                      {documents.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.code} - {d.title} ({d.versionLabel || `v${d.version}.0`})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Metrics Cards */}
                {selectedDocForMatrix && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Colaboradores</p>
                      <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                        {matrixData.stats.total}
                      </p>
                    </div>

                    <div className="bg-emerald-50/60 dark:bg-emerald-950/30 p-4 rounded-xl border border-emerald-200/60 dark:border-emerald-800/50">
                      <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">Aceites / Conformes</p>
                      <p className="text-2xl font-black text-emerald-700 dark:text-emerald-400 mt-1">
                        {matrixData.stats.accepted}
                      </p>
                    </div>

                    <div className="bg-amber-50/60 dark:bg-amber-950/30 p-4 rounded-xl border border-amber-200/60 dark:border-amber-800/50">
                      <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Pendentes</p>
                      <p className="text-2xl font-black text-amber-700 dark:text-amber-400 mt-1">
                        {matrixData.stats.pending}
                      </p>
                    </div>

                    <div className="bg-indigo-50/60 dark:bg-indigo-950/30 p-4 rounded-xl border border-indigo-200/60 dark:border-indigo-800/50">
                      <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300">Taxa de Conformidade</p>
                      <p className="text-2xl font-black text-indigo-700 dark:text-indigo-300 mt-1">
                        {matrixData.stats.rate}%
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Status Filter buttons */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold">
                  <button
                    onClick={() => setMatrixStatusFilter('all')}
                    className={`px-3 py-1.5 rounded-md transition-all ${
                      matrixStatusFilter === 'all'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Todos ({matrixData.stats.total})
                  </button>
                  <button
                    onClick={() => setMatrixStatusFilter('accepted')}
                    className={`px-3 py-1.5 rounded-md transition-all ${
                      matrixStatusFilter === 'accepted'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Aceites ({matrixData.stats.accepted})
                  </button>
                  <button
                    onClick={() => setMatrixStatusFilter('pending')}
                    className={`px-3 py-1.5 rounded-md transition-all ${
                      matrixStatusFilter === 'pending'
                        ? 'bg-amber-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Pendentes ({matrixData.stats.pending})
                  </button>
                </div>
              </div>

              {/* Staff Table */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        <th className="py-3.5 px-6">Colaborador</th>
                        <th className="py-3.5 px-6">Perfil / Função</th>
                        <th className="py-3.5 px-6">Estado de Conformidade</th>
                        <th className="py-3.5 px-6">Data & Hora da Aceitação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                      {matrixData.rows.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-12 text-center text-slate-500 dark:text-slate-400">
                            Nenhum registo encontrado para os filtros selecionados.
                          </td>
                        </tr>
                      ) : (
                        matrixData.rows.map(({ member, accepted, acknowledgedAt }) => (
                          <tr key={member.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="py-4 px-6 font-bold text-slate-900 dark:text-white">
                              <div>
                                <span>{member.name}</span>
                                {member.email && (
                                  <p className="text-xs font-normal text-slate-400">{member.email}</p>
                                )}
                              </div>
                            </td>
                            <td className="py-4 px-6">
                              <span className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-md text-xs font-mono uppercase">
                                {member.role}
                              </span>
                            </td>
                            <td className="py-4 px-6">
                              {accepted ? (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-full text-xs font-bold">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  Confirmado
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-full text-xs font-bold">
                                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                                  Pendente
                                </span>
                              )}
                            </td>
                            <td className="py-4 px-6 text-slate-600 dark:text-slate-400 font-mono text-xs">
                              {accepted ? formatDate(acknowledgedAt) : '---'}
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

          {/* SUBTAB 2: PUBLISH NEW DOCUMENT / NEW VERSION */}
          {mgmtSubTab === 'publish' && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 p-6 sm:p-8 max-w-3xl mx-auto space-y-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Upload className="w-5 h-5 text-indigo-600" />
                  Publicar Norma ou Nova Versão
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Ao publicar uma nova versão (ex.: v1.1 ou v2.0), a exigência de confirmação "Li e aceito" será automaticamente reaberta para todos os colaboradores, mantendo intacto o histórico anterior.
                </p>
              </div>

              {formError && (
                <div className="p-4 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl text-red-700 dark:text-red-300 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-500" />
                  {formError}
                </div>
              )}

              {formSuccess && (
                <div className="p-4 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  {formSuccess}
                </div>
              )}

              <form onSubmit={handlePublishDocument} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Código do Documento *
                    </label>
                    <input
                      type="text"
                      value={docCode}
                      onChange={(e) => setDocCode(e.target.value)}
                      placeholder="ex: NI-OFC-001"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white font-mono"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Categoria / Âmbito
                    </label>
                    <input
                      type="text"
                      value={docCategory}
                      onChange={(e) => setDocCategory(e.target.value)}
                      placeholder="ex: Oficina / Segurança / RH"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Título Oficial do Documento *
                  </label>
                  <input
                    type="text"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="ex: Normas Internas do Serviço de Reparação — Oficina"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white font-medium"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Número da Versão (Inteiro)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={docVersion}
                      onChange={(e) => {
                        const val = parseInt(e.target.value) || 1;
                        setDocVersion(val);
                        setDocVersionLabel(`v${val}.0`);
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Etiqueta da Versão
                    </label>
                    <input
                      type="text"
                      value={docVersionLabel}
                      onChange={(e) => setDocVersionLabel(e.target.value)}
                      placeholder="ex: v1.0, v1.1"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Descrição / Resumo das Normas
                  </label>
                  <textarea
                    rows={3}
                    value={docDescription}
                    onChange={(e) => setDocDescription(e.target.value)}
                    placeholder="Resumo dos pontos chave abordados neste regulamento..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                </div>

                {/* PDF Upload Field */}
                <div className="space-y-2 pt-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Ficheiro PDF do Documento
                  </label>
                  <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-4 text-center hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          setSelectedFile(e.target.files[0]);
                        }
                      }}
                      className="hidden"
                      id="pdf-upload-input"
                    />
                    <label htmlFor="pdf-upload-input" className="cursor-pointer block space-y-2">
                      <FileText className="w-8 h-8 text-indigo-500 mx-auto" />
                      {selectedFile ? (
                        <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          Ficheiro selecionado: {selectedFile.name} ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                        </p>
                      ) : (
                        <div>
                          <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                            Clique para selecionar o PDF oficial das normas
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5">Apenas formatos PDF até 10MB</p>
                        </div>
                      )}
                    </label>
                  </div>
                </div>

                <div className="pt-4">
                  <button
                    type="submit"
                    disabled={uploadingPdf}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-sm transition-all shadow-lg hover:shadow-indigo-500/25 flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {uploadingPdf ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        A carregar para Firebase Storage ({uploadProgress}%)...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" />
                        Publicar Documento / Versão
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* SUBTAB 3: PUBLISHED DOCUMENTS LIST & MANAGEMENT */}
          {mgmtSubTab === 'docs_list' && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Documentos Internos Registados
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Consulte os documentos ativos ou elimine registos antigos/obsoletos.
                  </p>
                </div>
                <button
                  onClick={() => setMgmtSubTab('publish')}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  Publicar Novo Documento
                </button>
              </div>

              {documents.length === 0 ? (
                <div className="text-center py-12 text-slate-500 dark:text-slate-400">
                  <FileText className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                  <p className="text-sm font-semibold">Nenhum documento registado no sistema.</p>
                  <p className="text-xs text-slate-400 mt-1">Utilize a opção "Publicar / Nova Versão" para carregar um ficheiro PDF.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {documents.map((docItem) => (
                    <div key={docItem.id} className="py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono font-bold rounded">
                            {docItem.code}
                          </span>
                          <span className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold rounded">
                            {docItem.versionLabel || `v${docItem.version}.0`}
                          </span>
                          {docItem.category && (
                            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                              • {docItem.category}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {docItem.title}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                          {docItem.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <button
                          onClick={() => setPreviewDoc(docItem)}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5 text-indigo-500" />
                          Visualizar
                        </button>
                        <button
                          onClick={() => handleDeleteDocument(docItem.id)}
                          className="px-3 py-1.5 bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5"
                          title="Eliminar este documento"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Eliminar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* PDF PREVIEW MODAL */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 sm:p-6 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-3">
                <span className="px-2.5 py-1 bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 rounded font-mono text-xs font-bold">
                  {previewDoc.code}
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white line-clamp-1">{previewDoc.title}</h3>
                  <p className="text-xs text-slate-400">Versão {previewDoc.versionLabel || `v${previewDoc.version}.0`}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={previewDoc.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Abrir / Descarregar
                </a>
                <button
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body / Embedded Frame */}
            <div className="flex-1 bg-slate-100 dark:bg-slate-950 p-2 sm:p-6 overflow-y-auto relative min-h-[450px]">
              {previewDoc.fileUrl ? (
                <object
                  data={previewDoc.fileUrl}
                  type="application/pdf"
                  className="w-full h-full min-h-[500px] rounded-xl border border-slate-200 dark:border-slate-800"
                >
                  <iframe
                    src={previewDoc.fileUrl}
                    title={previewDoc.title}
                    className="w-full h-full min-h-[500px] rounded-xl border border-slate-200 dark:border-slate-800"
                  />
                </object>
              ) : (
                <div className="max-w-3xl mx-auto bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 space-y-6 text-slate-800 dark:text-slate-200">
                  <div className="border-b border-slate-200 dark:border-slate-800 pb-4 text-center space-y-1">
                    <span className="text-xs font-black tracking-wider uppercase text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-3 py-1 rounded-full border border-indigo-200 dark:border-indigo-800">
                      Regulamento Interno de Serviço
                    </span>
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white pt-2">
                      {previewDoc.title}
                    </h2>
                    <p className="text-xs text-slate-500 font-mono">
                      Código: {previewDoc.code} • Versão: {previewDoc.versionLabel || `v${previewDoc.version}.0`} • Emissor: {previewDoc.createdByName || 'Ama Tec 365'}
                    </p>
                  </div>

                  {DOCUMENT_CONTENT_TEMPLATES[previewDoc.code] ? (
                    <div className="space-y-6">
                      {DOCUMENT_CONTENT_TEMPLATES[previewDoc.code].sections.map((sec, idx) => (
                        <div key={idx} className="space-y-2">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
                            {sec.title}
                          </h4>
                          <ul className="space-y-1.5 pl-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed list-disc">
                            {sec.items.map((item, iIdx) => (
                              <li key={iIdx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {previewDoc.description || 'Documento oficial homologado pela direção da empresa.'}
                    </div>
                  )}

                  <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/60 text-xs text-slate-500 dark:text-slate-400 flex items-start gap-3">
                    <ShieldCheck className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-slate-700 dark:text-slate-200">Declaração de Conformidade</p>
                      <p className="mt-0.5">
                        Ao clicar em "Li e aceito este documento", declara ter tomado conhecimento e concordar com o cumprimento estrito das presentes normas em todas as suas tarefas de serviço técnico.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer with "Li e aceito" */}
            <div className="p-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                A confirmação do documento fica registada com o seu perfil ({currentUserRole.toUpperCase()}).
              </span>

              {(() => {
                const ackKey = `${previewDoc.id}_${currentUserId}_v${previewDoc.version}`;
                const userAck = ackMap.get(ackKey);

                if (userAck) {
                  return (
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200 text-xs font-bold rounded-lg border border-emerald-300 dark:border-emerald-800">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      Documento Aceite em {formatDate(userAck.acknowledgedAt)}
                    </span>
                  );
                }

                return (
                  <button
                    onClick={() => {
                      handleAcknowledge(previewDoc);
                      setPreviewDoc(null);
                    }}
                    disabled={actionLoading === previewDoc.id}
                    className="w-full sm:w-auto px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Li e aceito este documento
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
