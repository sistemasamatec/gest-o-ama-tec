import React from "react";
import { toast } from "sonner";
import { loadMore, usePagedStatus } from "../lib/loadMore";
import type { PagedKey } from "../lib/pagedLists";

/** Botão "Carregar mais" para listas que só mostram os registos mais recentes. */
export function LoadMoreButton({ collection, label = "Carregar mais" }: { collection: PagedKey; label?: string }) {
  const { hasMore, loading } = usePagedStatus(collection);
  if (!hasMore) return null;
  return (
    <div className="flex justify-center py-4">
      <button
        type="button"
        disabled={loading}
        onClick={() => loadMore(collection).catch(() => toast.error("Não foi possível carregar mais registos."))}
        className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-black uppercase tracking-widest text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-60 transition-all"
      >
        {loading ? "A carregar…" : label}
      </button>
    </div>
  );
}
