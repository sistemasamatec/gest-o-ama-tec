import React, { useState, useMemo, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { useAppStore } from '../store';
import { OfficialDocument, ServiceOrder, Client, Equipment } from '../types';
import { FileText, Search, Plus, Filter, FileBadge, Save, PenTool, CheckCircle, Mail, Download, Smartphone } from 'lucide-react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import html2pdf from 'html2pdf.js';
import QRCode from 'qrcode';

const DOCUMENT_TYPES = [
  "Aviso de Equipamento Pronto para Levantamento",
  "Aviso de Entrega ao Domicílio",
  "Aviso de Aprovação de Orçamento",
  "Aviso de Equipamento Não Aprovado",
  "Nota de Cobrança",
  "Aviso de Pagamento em Atraso",
  "Nota de Levantamento de Equipamento",
  "Guia de Entrega ao Cliente",
  "Comprovativo de Depósito na Oficina",
  "Termo de Recepção de Equipamento",
  "Declaração de Equipamento Abandonado",
  "Relatório Técnico",
  "Relatório de Visita Técnica",
  "Declaração de Garantia da Reparação",
  "Auto de Entrega e Recepção",
  "Declaração de Perda Total",
  "Pedido de Peças ao Cliente",
  "Comprovativo de Pagamento",
  "Carta de Cobrança Empresarial",
  "Carta de Agradecimento",
  "Termo de Responsabilidade do Cliente",
  "Declaração de Equipamento Sem Garantia",
  "Autorização para Desmontagem",
  "Pedido de Adiantamento",
  "Confirmação de Receção de Peças",
  "Declaração de Equipamento Irreparável",
  "Contrato de Manutenção Preventiva",
  "Ordem de Serviço Externa",
  "Guia de Transporte de Equipamentos",
  "Relatório de Instalação",
  "Relatório de Manutenção Preventiva",
  "Relatório de Calibração",
  "Termo de Aceitação das Normas da Oficina",
  "Auto de Danos Pré-Existentes",
  "Documento de Cancelamento de Serviço",
];

export interface OfficialDocumentsViewProps {
  loading?: boolean;
}

export function OfficialDocumentsSkeleton() {
  return (
    <div className="space-y-6 max-w-7xl mx-auto w-full animate-pulse">
      {/* Header Skeleton */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-8 w-56 bg-slate-200 dark:bg-slate-700 rounded-xl" />
          <div className="h-4 w-72 bg-slate-100 dark:bg-slate-700/60 rounded-md" />
        </div>
      </div>

      {/* Main Grid Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Form Column Skeleton */}
        <div className="lg:col-span-1 bg-white dark:bg-slate-800 rounded-xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
          <div className="space-y-2">
            <div className="h-3.5 w-32 bg-slate-200 dark:bg-slate-700 rounded" />
            <div className="h-11 w-full bg-slate-100 dark:bg-slate-700/60 rounded-lg" />
          </div>
          <div className="space-y-2">
            <div className="h-3.5 w-36 bg-slate-200 dark:bg-slate-700 rounded" />
            <div className="h-11 w-full bg-slate-100 dark:bg-slate-700/60 rounded-lg" />
          </div>
          <div className="h-10 w-full bg-slate-100 dark:bg-slate-700/60 rounded-lg pt-2" />
        </div>

        {/* Right Preview Column Skeleton */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
          {/* Action Bar Buttons Skeleton */}
          <div className="flex flex-wrap gap-2 justify-end border-b border-slate-100 dark:border-slate-700 pb-4">
            <div className="h-8 w-32 bg-slate-100 dark:bg-slate-700 rounded-lg" />
            <div className="h-8 w-20 bg-slate-200 dark:bg-slate-700 rounded-lg" />
            <div className="h-8 w-28 bg-slate-100 dark:bg-slate-700 rounded-lg" />
            <div className="h-8 w-24 bg-slate-100 dark:bg-slate-700 rounded-lg" />
          </div>

          {/* Document Content Skeleton */}
          <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-6 space-y-3 min-h-[260px]">
            <div className="h-4 w-48 bg-slate-200 dark:bg-slate-700 rounded" />
            <div className="h-4 w-36 bg-slate-100 dark:bg-slate-700/60 rounded" />
            <div className="h-4 w-40 bg-slate-100 dark:bg-slate-700/60 rounded" />
            <div className="h-4 w-full bg-slate-100 dark:bg-slate-700/40 rounded mt-4" />
            <div className="h-4 w-5/6 bg-slate-100 dark:bg-slate-700/40 rounded" />
            <div className="h-4 w-4/6 bg-slate-100 dark:bg-slate-700/40 rounded" />
            <div className="h-4 w-3/6 bg-slate-100 dark:bg-slate-700/40 rounded" />
          </div>
        </div>
      </div>

      {/* History Table Skeleton */}
      <div className="bg-white dark:bg-slate-800 rounded-xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm mt-6">
        <div className="h-6 w-52 bg-slate-200 dark:bg-slate-700 rounded-lg mb-6" />
        <div className="space-y-4">
          <div className="h-8 w-full bg-slate-100 dark:bg-slate-700/50 rounded-lg" />
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center justify-between py-2 border-b border-slate-50 dark:border-slate-800/50">
              <div className="h-4 w-20 bg-slate-100 dark:bg-slate-700/60 rounded" />
              <div className="h-4 w-48 bg-slate-200 dark:bg-slate-700/70 rounded" />
              <div className="h-4 w-24 bg-slate-100 dark:bg-slate-700/60 rounded" />
              <div className="h-4 w-20 bg-slate-100 dark:bg-slate-700/60 rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export const DocumentosOficiaisSkeleton = OfficialDocumentsSkeleton;

export function OfficialDocumentsView({ loading: externalLoading }: OfficialDocumentsViewProps = {}) {
  const { clients, equipment, orders, activeBranchId, officialDocuments } = useAppStore();
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Smooth transition from skeleton when store data arrives or after safety fallback
  useEffect(() => {
    const hasData = (orders && orders.length > 0) || (officialDocuments && officialDocuments.length > 0);
    if (hasData) {
      setIsInitialLoading(false);
      return;
    }

    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [orders, officialDocuments]);

  const [selectedOSId, setSelectedOSId] = useState<string>("");
  const [selectedDocType, setSelecteddocType] = useState<string>("");
  const [docContent, setDocContent] = useState<string>("");
  const [generating, setGenerating] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
  const contentRef = useRef<HTMLDivElement>(null);

  const selectedOS = useMemo(() => orders.find(o => o.id === selectedOSId), [orders, selectedOSId]);
  const relatedClient = useMemo(() => clients.find(c => c.id === selectedOS?.clientId), [clients, selectedOS]);
  const relatedEquip = useMemo(() => equipment.find(e => e.id === selectedOS?.equipmentId), [equipment, selectedOS]);

  useEffect(() => {
    if (selectedOS && !selectedDocType) {
      if (selectedOS.status === 'entrada' || selectedOS.status === 'diagnostico') {
        setSelecteddocType("Termo de Recepção de Equipamento");
      } else if (selectedOS.status === 'aguardando_peca' || selectedOS.status === 'orcamento') {
        setSelecteddocType("Aviso de Aprovação de Orçamento");
      } else if (selectedOS.status === 'concluido') {
        setSelecteddocType("Aviso de Equipamento Pronto para Levantamento");
      } else if (selectedOS.status === 'entrega') {
        setSelecteddocType("Guia de Entrega ao Cliente");
      }
    }
  }, [selectedOS, selectedDocType]);

  const generateAIText = () => {
    if (!selectedOS || !selectedDocType) return;
    
    // Simulate AI text generation
    const dateStr = new Date().toLocaleDateString('pt-PT');
    const osNum = selectedOS.osNumber || 'S/N';
    const cName = relatedClient?.name || 'Cliente';
    const eType = selectedOS.equipmentType || 'Equipamento';
    const eDefect = selectedOS.reportedDefect || '';
    
    let template = `Documento: ${selectedDocType}
Data: ${dateStr}
OS Referência: ${osNum}

DADOS DO CLIENTE:
Nome: ${cName}
NIF: ${relatedClient?.nif || 'Não informado'}
Telefone: ${relatedClient?.phone || 'Não informado'}

DADOS DO EQUIPAMENTO:
Tipo: ${eType}
Marca: ${relatedEquip?.brand || 'Não especificada'}
Modelo: ${relatedEquip?.model || 'Não especificado'}

CORPO DO DOCUMENTO:
Exmo.(a) Sr.(a) ${cName},

Vimos por este meio lhe informar relativamente ao equipamento ${eType} associado à ordem de serviço ${osNum}.
O problema reportado foi: "${eDefect}".

[A Inteligência Artificial deve redigir automaticamente o texto formal com base nas restrições da OS, valor cobrado e peças...]

Assinatura: ___________________________
`;
    setDocContent(template);
  };

  useEffect(() => {
    if (selectedOS && selectedDocType) generateAIText();
  }, [selectedOS, selectedDocType]);

  useEffect(() => {
    QRCode.toDataURL(selectedOSId ? `OS:${selectedOS?.osNumber}` : 'AMA TEC')
      .then(url => setQrCodeUrl(url))
      .catch(err => console.error(err));
  }, [selectedOSId, docContent]);

  const handleExportPDF = () => {
    if (!contentRef.current) return;
    const element = contentRef.current;
    html2pdf().from(element).set({
      margin: 10,
      filename: `${selectedDocType.replace(/\s+/g, "_")}_${selectedOS?.osNumber || 'doc'}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    }).save();
  };

  const handleSaveToHistory = async () => {
    if (!selectedDocType || !docContent) return;
    setGenerating(true);
    try {
      await addDoc(collection(db, "official_documents"), {
        type: selectedDocType,
        title: selectedDocType,
        clientId: selectedOS?.clientId || "",
        osNumber: selectedOS?.osNumber || "",
        content: docContent,
        generatedBy: "System",
        branchId: activeBranchId || null,
        createdAt: serverTimestamp()
      });
      toast.success('Documento guardado no histórico.');
    } catch(e) {
      console.error(e);
      toast.error('Erro ao guardar documento.');
    }
    setGenerating(false);
  };

  const isLoading = externalLoading !== undefined ? externalLoading : isInitialLoading;

  if (isLoading) {
    return <OfficialDocumentsSkeleton />;
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto w-full">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Documentos Oficiais</h2>
          <p className="text-sm font-bold text-brand-500 uppercase">Geração Dinâmica e Inteligente de Documentos</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 bg-white dark:bg-slate-800 rounded-xl p-6 border border-slate-100 dark:border-slate-700">
          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Selecionar OS base</label>
              <select 
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-3 text-sm focus:border-brand-500 outline-none"
                value={selectedOSId}
                onChange={e => setSelectedOSId(e.target.value)}
              >
                <option value="">Selecione uma ordem de serviço...</option>
                {orders.map(o => (
                  <option key={o.id} value={o.id}>{o.osNumber} - {o.clientName}</option>
                ))}
              </select>
            </div>
            {selectedOSId && (
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Tipo de Documento</label>
                <select 
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-3 text-sm focus:border-brand-500 outline-none"
                  value={selectedDocType}
                  onChange={e => setSelecteddocType(e.target.value)}
                >
                  <option value="">Selecione o tipo de documento...</option>
                  {DOCUMENT_TYPES.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            )}
            {selectedDocType && (
              <button 
                onClick={generateAIText}
                className="w-full bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400 font-bold uppercase text-xs tracking-wider py-3 rounded-lg border border-brand-200 dark:border-brand-800 hover:bg-brand-100 dark:hover:bg-brand-900/40 transition-colors"
                title="A IA analisa os dados da OS e gera um documento sob medida"
              >
                Regerar com IA
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-2">
          {docContent ? (
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm relative">
              <div className="flex gap-2 justify-end mb-4 border-b border-slate-100 dark:border-slate-700 pb-4">
                 <button onClick={handleSaveToHistory} disabled={generating} className="flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-600 rounded-lg font-bold text-xs uppercase hover:bg-indigo-100">
                    <Save size={14} /> Gravar Histórico
                 </button>
                 <button onClick={handleExportPDF} className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg font-bold text-xs uppercase hover:bg-slate-800">
                    <Download size={14} /> PDF
                 </button>
                 <a 
                    href={(() => {
                       const cleanPhone = (relatedClient?.whatsapp || relatedClient?.phone || '').replace(/\D/g, "");
                       const formattedPhone = cleanPhone ? (cleanPhone.startsWith("244") ? cleanPhone : `244${cleanPhone}`) : "";
                       return formattedPhone 
                         ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(docContent)}`
                         : `https://wa.me/?text=${encodeURIComponent(docContent)}`;
                    })()}
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-4 py-2 border border-slate-200 text-slate-600 rounded-lg font-bold text-xs uppercase hover:bg-slate-50"
                 >
                    <Smartphone size={14} /> WhatsApp
                 </a>
                 <a 
                    href={`mailto:${relatedClient?.email || ''}?subject=${encodeURIComponent(selectedDocType)}&body=${encodeURIComponent(docContent)}`}
                    className="flex items-center gap-2 px-4 py-2 border border-slate-200 text-slate-600 rounded-lg font-bold text-xs uppercase hover:bg-slate-50"
                 >
                    <Mail size={14} /> Email
                 </a>
              </div>

              <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2 mb-4">
                 <textarea 
                    value={docContent}
                    onChange={(e) => setDocContent(e.target.value)}
                    className="w-full h-64 bg-transparent outline-none p-4 text-sm font-medium text-slate-700 dark:text-slate-300 font-mono resize-y"
                 />
              </div>

              <div className="hidden">
                 <div ref={contentRef} className="p-8 bg-white text-black" style={{ width: '800px' }}>
                    <div className="flex justify-between items-center border-b-2 border-black pb-4 mb-6">
                       <h1 className="text-2xl font-black">{selectedDocType}</h1>
                       {qrCodeUrl && <img src={qrCodeUrl} alt="QR Code" className="w-20 h-20" />}
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-sm text-gray-800">{docContent}</pre>
                 </div>
              </div>
            </div>
          ) : (
            <div className="h-full min-h-[300px] flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
              <FileBadge size={48} className="text-slate-300 dark:text-slate-600 mb-4" />
              <p className="text-sm text-slate-500 font-bold uppercase">Selecione uma OS para gerar o documento</p>
            </div>
          )}
        </div>
      </div>
      
      {/* Historico list summary */}
      <div className="bg-white dark:bg-slate-800 rounded-xl p-6 border border-slate-100 dark:border-slate-700 mt-6 max-w-7xl mx-auto w-full">
        <h3 className="text-lg font-black uppercase text-slate-900 dark:text-white mb-4 text-center sm:text-left">Histórico de Emissões</h3>
        <div className="overflow-x-auto flex justify-center">
          <table className="w-full text-left font-mono max-w-7xl mx-auto">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700">
                <th className="py-2 text-xs text-slate-500 font-bold uppercase">Data</th>
                <th className="py-2 text-xs text-slate-500 font-bold uppercase">Doc</th>
                <th className="py-2 text-xs text-slate-500 font-bold uppercase">OS Ref</th>
                <th className="py-2 text-xs text-slate-500 font-bold uppercase">Autor</th>
              </tr>
            </thead>
            <tbody>
              {officialDocuments.slice(0, 5).map((d, i) => (
                <tr key={i} className="border-b border-slate-50 dark:border-slate-800/50">
                  <td className="py-3 text-sm">{d.createdAt ? new Date(d.createdAt).toLocaleDateString() : 'hoje'}</td>
                  <td className="py-3 text-sm font-bold text-slate-900 dark:text-slate-300">{d.type}</td>
                  <td className="py-3 text-sm">{d.osNumber}</td>
                  <td className="py-3 text-sm">{d.generatedBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
