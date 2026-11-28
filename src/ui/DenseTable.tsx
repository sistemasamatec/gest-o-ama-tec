import React, { useState, useMemo } from 'react';
import { ArrowUpDown } from 'lucide-react';

interface Column<T> {
  header: string;
  accessor: (row: T) => React.ReactNode;
  sortKey?: string;
  className?: string;
}

interface DenseTableProps<T> {
  data: T[];
  columns: Column<T>[];
  onRowClick?: (row: T) => void;
  isLoading?: boolean;
}

export function DenseTable<T>({
  data,
  columns,
  onRowClick,
  isLoading = false,
}: DenseTableProps<T>) {
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const handleSort = (key: string) => {
    if (sortField === key) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(key);
      setSortDirection('asc');
    }
  };

  const sortedData = useMemo(() => {
    if (!sortField) return data;
    return [...data].sort((a: any, b: any) => {
      let aVal = a[sortField];
      let bVal = b[sortField];
      if (typeof aVal === 'string') aVal = aVal.toLowerCase();
      if (typeof bVal === 'string') bVal = bVal.toLowerCase();
      
      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [data, sortField, sortDirection]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-3 text-slate-400 dark:text-slate-500">
        <svg className="animate-spin h-6 w-6 text-brand-500" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
        <span className="text-[10px] font-black tracking-widest uppercase">A carregar dados...</span>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto w-full custom-scrollbar">
      <table className="erp-table-dense min-w-full">
        <thead>
          <tr>
            {columns.map((col, idx) => (
              <th
                key={idx}
                className={`${col.className || ''} ${col.sortKey ? 'cursor-pointer select-none hover:text-slate-700 dark:hover:text-slate-300' : ''}`}
                onClick={() => col.sortKey && handleSort(col.sortKey)}
              >
                <div className="flex items-center gap-1">
                  <span>{col.header}</span>
                  {col.sortKey && <ArrowUpDown size={10} className="opacity-60" />}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100/50 dark:divide-slate-800/40">
          {sortedData.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="text-center py-8 text-slate-400 dark:text-slate-400 font-bold uppercase tracking-wider">
                Nenhum registo encontrado
              </td>
            </tr>
          ) : (
            sortedData.map((row, rIdx) => (
              <tr
                key={rIdx}
                onClick={() => onRowClick && onRowClick(row)}
                className={onRowClick ? 'cursor-pointer' : ''}
              >
                {columns.map((col, cIdx) => (
                  <td key={cIdx} className={col.className}>
                    {col.accessor(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
