import React, { useState, useEffect, useRef } from "react";
import { 
  QrCode, Copy, Check, Download, Printer, ExternalLink, X, 
  Share2, Smartphone, Globe, Building2, Store, MessageSquare, 
  CreditCard, Car, Mail
} from "lucide-react";
import QRCode from "qrcode";

interface QRCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  darkMode?: boolean;
}

const CHANNELS = [
  { id: "balcao", label: "Balcão / Recepção", icon: Building2, desc: "Para display impresso no balcão da assistência" },
  { id: "montra", label: "Montra / Entrada", icon: Store, desc: "Para vidro da montra ou porta de entrada" },
  { id: "whatsapp", label: "WhatsApp Status / Catálogo", icon: MessageSquare, desc: "Para partilhar em conversas e status" },
  { id: "instagram", label: "Instagram Bio / Stories", icon: Globe, desc: "Para link na bio ou stories promocionais" },
  { id: "facebook", label: "Facebook Página / Posts", icon: Globe, desc: "Para campanhas e publicações no Facebook" },
  { id: "flyer", label: "Folhetos / Panfletos", icon: QrCode, desc: "Para material gráfico impresso e brochuras" },
  { id: "cartao_visita", label: "Cartão de Visita", icon: CreditCard, desc: "Para o verso dos cartões de visita do staff" },
  { id: "veiculo", label: "Viatura de Assistência", icon: Car, desc: "Para autocolante na carrinha de suporte móvel" },
  { id: "fatura", label: "Rodapé de Fatura / Recibo", icon: Printer, desc: "Para imprimir no rodapé de faturas da AGT" },
  { id: "email", label: "Assinatura de Email", icon: Mail, desc: "Para rodapés de emails corporativos" }
];

export function QRCodeModal({ isOpen, onClose, darkMode = false }: QRCodeModalProps) {
  const [selectedChannel, setSelectedChannel] = useState("balcao");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const publicUrl = `${baseUrl}/agendar?source=qr_code&channel=${encodeURIComponent(selectedChannel)}`;

  // Generate QR Code 100% client-side via "qrcode" library
  useEffect(() => {
    if (!isOpen) return;

    QRCode.toDataURL(publicUrl, {
      width: 400,
      margin: 2,
      color: {
        dark: "#0f172a",
        light: "#ffffff"
      },
      errorCorrectionLevel: "H"
    })
      .then((url: string) => {
        setQrDataUrl(url);
      })
      .catch((err: any) => {
        console.error("[QRCodeModal] Erro ao gerar QR Code local:", err);
      });
  }, [isOpen, publicUrl]);

  if (!isOpen) return null;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPNG = () => {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `qrcode-agendamento-${selectedChannel}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const channelObj = CHANNELS.find(c => c.id === selectedChannel);
    const channelLabel = channelObj ? channelObj.label : selectedChannel;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>QR Code de Agendamento - ${channelLabel}</title>
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              min-height: 90vh;
              margin: 0;
              padding: 20px;
              color: #0f172a;
              text-align: center;
            }
            .card {
              border: 2px solid #e2e8f0;
              border-radius: 24px;
              padding: 40px;
              max-width: 420px;
              box-shadow: 0 4px 20px rgba(0,0,0,0.06);
            }
            h1 {
              font-size: 22px;
              margin-bottom: 8px;
              font-weight: 800;
              text-transform: uppercase;
              letter-spacing: 0.5px;
            }
            p {
              font-size: 13px;
              color: #64748b;
              margin-top: 0;
              margin-bottom: 24px;
            }
            .qr-img {
              width: 260px;
              height: 260px;
              border-radius: 12px;
              margin-bottom: 20px;
            }
            .badge {
              display: inline-block;
              padding: 6px 14px;
              background: #f1f5f9;
              border-radius: 20px;
              font-size: 11px;
              font-weight: 700;
              color: #475569;
              text-transform: uppercase;
              letter-spacing: 1px;
            }
            .link-text {
              font-size: 11px;
              font-family: monospace;
              color: #94a3b8;
              margin-top: 16px;
              word-break: break-all;
            }
          </style>
        </head>
        <body>
          <div class="card">
            <span class="badge">Assistência Técnica Especializada</span>
            <h1>Agende o Seu Serviço</h1>
            <p>Aponte a câmara do telemóvel para agendar a sua reparação ou manutenção em segundos.</p>
            <img class="qr-img" src="${qrDataUrl}" alt="QR Code" />
            <div><span class="badge">Ponto: ${channelLabel}</span></div>
            <div class="link-text">${publicUrl}</div>
          </div>
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn">
      <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700/80 space-y-6 max-h-[90vh] overflow-y-auto">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700/60 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-2xl border border-indigo-100 dark:border-indigo-800/60">
              <QrCode size={22} />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Gerador de QR Code de Agendamento
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Geração 100% client-side para captação de clientes sem dados sensíveis
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-all"
          >
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          
          {/* Left Column: Channel Selector */}
          <div className="md:col-span-6 space-y-4">
            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                1. Selecione o Ponto / Canal de Origem
              </label>
              <select
                value={selectedChannel}
                onChange={(e) => setSelectedChannel(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {CHANNELS.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Channel Description Box */}
            <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-100 dark:border-slate-800 text-xs space-y-1">
              <span className="font-bold text-indigo-600 dark:text-indigo-400">Finalidade:</span>
              <p className="text-slate-600 dark:text-slate-400 text-[11px]">
                {CHANNELS.find(c => c.id === selectedChannel)?.desc}
              </p>
            </div>

            {/* Public URL Box */}
            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                2. Link Público Gerado
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={publicUrl}
                  className="flex-1 px-3 py-2 bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-[11px] font-mono text-slate-700 dark:text-slate-300 outline-none truncate"
                />
                <button
                  onClick={handleCopyLink}
                  className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                    copied
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200"
                  }`}
                  title="Copiar Link"
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? "Copiado" : "Copiar"}
                </button>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap gap-2">
              <button
                onClick={handleDownloadPNG}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm transition-all active:scale-95"
              >
                <Download size={14} /> Descarregar PNG
              </button>

              <button
                onClick={handlePrint}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-all"
                title="Imprimir Cartaz de Balcão"
              >
                <Printer size={14} /> Imprimir
              </button>
            </div>
          </div>

          {/* Right Column: Live QR Preview Card */}
          <div className="md:col-span-6 flex flex-col items-center justify-center p-6 bg-slate-50 dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-700 text-center space-y-3">
            <div className="bg-white p-3.5 rounded-2xl shadow-md border border-slate-200">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="QR Code"
                  className="w-44 h-44 rounded-lg object-contain"
                />
              ) : (
                <div className="w-44 h-44 flex items-center justify-center text-slate-400 text-xs">
                  A gerar QR...
                </div>
              )}
            </div>

            <div className="space-y-0.5">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-300">
                Canal: {CHANNELS.find(c => c.id === selectedChannel)?.label}
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Pronto para leitura via câmara iOS / Android
              </p>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-700/60 pt-4">
          <a
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
          >
            <ExternalLink size={14} /> Testar Link Público no Navegador
          </a>

          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all"
          >
            Fechar
          </button>
        </div>

      </div>
    </div>
  );
}
