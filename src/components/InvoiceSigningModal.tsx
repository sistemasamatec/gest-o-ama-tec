import React, { useState } from "react";
import { ShieldCheck, ShieldAlert, WifiOff, Wifi, Loader } from "lucide-react";
import { auth } from "../firebase";

interface InvoiceSigningModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceData: any;
  onSuccess: (result: any) => void;
  onError: (err: Error) => void;
}

export const InvoiceSigningModal: React.FC<InvoiceSigningModalProps> = ({
  isOpen,
  onClose,
  invoiceData,
  onSuccess,
  onError,
}) => {
  const [isSigning, setIsSigning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSign = async () => {
    setIsSigning(true);
    setError(null);
    try {
      const isContingency = !navigator.onLine;
      
      const endpoint = isContingency 
        ? "/api/agt/invoices/sign-contingency"
        : "/api/agt/invoice/emit";
      const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          invoiceData: {
            ...invoiceData,
            isContingency,
          },
          // fallback in case of direct body reading
          ...invoiceData,
          isContingency,
        }),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.error || "Sign failed");
      }
      const result = await response.json();
      
      onSuccess(result);
      onClose();
    } catch (err: any) {
      const errorObj = err instanceof Error ? err : new Error(String(err));
      setError(errorObj.message);
      onError(errorObj);
    } finally {
      setIsSigning(false);
    }
  };

  const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 border border-gray-200">
        <div className="flex items-center gap-3 mb-4">
          {isOnline ? (
            <div className="bg-green-100 p-2 rounded-full text-green-600">
              <Wifi className="w-6 h-6" />
            </div>
          ) : (
            <div className="bg-orange-100 p-2 rounded-full text-orange-600">
              <WifiOff className="w-6 h-6" />
            </div>
          )}
          <div>
            <h3 className="text-lg font-bold text-gray-900">
              Certificação de Fatura AGT
            </h3>
            <p className="text-sm text-gray-500">
              {isOnline ? "Modo Online — Série Regular (FT)" : "Modo Contingência — Série Offline (FT CO)"}
            </p>
          </div>
        </div>

        {isOnline ? (
          <p className="text-gray-600 mb-6 text-sm">
            O sistema está online. A fatura será emitida utilizando a sequência normal da série <strong>FT 2026</strong>.
          </p>
        ) : (
          <div className="bg-orange-50 border border-orange-200 rounded p-3 mb-6 text-sm text-orange-800">
            <strong>Decreto Presidencial 312/18:</strong> O sistema está offline. A emissão continuará em modo de contingência sob a série <strong>FT CO 2026</strong>, sendo normalizada automaticamente ao restabelecer a ligação.
          </div>
        )}

        {error && (
          <div className="mb-4 bg-red-50 border-l-4 border-red-500 p-3 text-sm text-red-700 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-500" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex gap-3 justify-end">
          <button
            onClick={onClose}
            disabled={isSigning}
            className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded border border-gray-300"
          >
            Cancelar
          </button>
          <button
            onClick={handleSign}
            disabled={isSigning}
            className={`px-4 py-2 text-sm font-bold text-white rounded flex items-center gap-2 shadow-sm transition ${
              isOnline ? "bg-indigo-600 hover:bg-indigo-700" : "bg-orange-600 hover:bg-orange-700"
            }`}
          >
            {isSigning ? (
              <>
                <Loader className="w-4 h-4 animate-spin" />
                Assinando...
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                {isOnline ? "Assinar e Certificar" : "Emitir em Contingência (CO)"}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
export default InvoiceSigningModal;
