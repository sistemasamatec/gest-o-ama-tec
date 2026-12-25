import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: any;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: any): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      const errorMsg = this.state.error?.message || this.state.error?.toString() || "";
      const isChunkError =
        errorMsg.includes("Failed to fetch dynamically imported module") ||
        errorMsg.includes("Importing a module script failed") ||
        errorMsg.includes("error loading dynamically imported module") ||
        this.state.error?.name === "ChunkLoadError";

      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-900">
          <div className="max-w-md w-full bg-white dark:bg-slate-800 p-8 rounded-3xl shadow-xl border border-slate-100 dark:border-slate-700 text-center">
            <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertTriangle size={32} />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
              {isChunkError ? "Atualização Disponível" : "Ups! Algo correu mal."}
            </h1>
            <p className="text-slate-600 dark:text-slate-400 mb-6 text-sm">
              {isChunkError
                ? "Uma nova versão dos módulos da aplicação foi carregada no servidor. Clique no botão abaixo para recarregar com a versão mais recente."
                : "Ocorreu um erro inesperado na aplicação. Por favor, tente recarregar ou tentar novamente."}
            </p>

            <div className="flex flex-col gap-3">
              <button
                onClick={this.handleReload}
                className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl transition-all shadow-lg shadow-indigo-200 dark:shadow-none flex items-center justify-center gap-2"
              >
                <RefreshCw size={18} />
                Recarregar Aplicação
              </button>

              <button
                onClick={this.handleRetry}
                className="w-full py-2.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-semibold rounded-2xl transition-all text-xs"
              >
                Tentar Novamente
              </button>
            </div>

            {this.state.error && import.meta.env.DEV && (
              <div className="mt-6 text-left">
                <p className="text-[10px] font-bold text-slate-400 uppercase mb-2 ml-1">
                  Detalhes Técnicos
                </p>
                <pre className="p-3 bg-slate-100 dark:bg-slate-900 rounded-xl text-xs overflow-auto text-red-600 dark:text-red-400 border border-slate-200 dark:border-slate-800 break-words whitespace-pre-wrap max-h-32">
                  {errorMsg}
                </pre>
              </div>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

