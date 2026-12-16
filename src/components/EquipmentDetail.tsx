import { safeOpen } from '../lib/utils';
import React from "react";
import {
  ArrowLeft,
  Save,
  Trash2,
  Smartphone,
  History,
  Plus,
  Settings,
  Calendar,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import {
  Equipment,
  Client,
  ServiceOrder,
  Tab,
  ViewState,
  TechnicalReport,
  MaintenanceContract,
} from "../types";
import { useAuth } from "../contexts/AuthContext";

interface EquipmentDetailProps {
  equipment?: Equipment;
  client?: Client;
  orders?: ServiceOrder[];
  reports?: TechnicalReport[];
  maintenanceContracts?: MaintenanceContract[];
  onBack: () => void;
  onNavigate: (tab: Tab, view: ViewState) => void;
  onUpdate: (data: any) => void;
  onDelete: () => void;
  onEdit: () => void;
  loading?: boolean;
}

export function EquipmentDetailSkeleton({ onBack }: { onBack?: () => void }) {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header Skeleton */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-9 h-9 bg-slate-200 dark:bg-slate-700 rounded-lg" />
          <div className="h-7 w-56 bg-slate-200 dark:bg-slate-700 rounded-lg" />
        </div>
        <div className="flex gap-2">
          <div className="w-9 h-9 bg-slate-100 dark:bg-slate-700/60 rounded-lg" />
          <div className="w-9 h-9 bg-slate-100 dark:bg-slate-700/60 rounded-lg" />
        </div>
      </div>

      {/* Main Info Card Skeleton */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-slate-200 dark:bg-slate-700 shrink-0" />
          <div className="space-y-2 flex-1">
            <div className="h-6 w-48 bg-slate-200 dark:bg-slate-700 rounded-lg" />
            <div className="h-3.5 w-64 bg-slate-100 dark:bg-slate-700/60 rounded" />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100 dark:border-slate-700/60">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="space-y-1.5">
              <div className="h-3 w-16 bg-slate-100 dark:bg-slate-700/50 rounded" />
              <div className="h-4 w-28 bg-slate-200 dark:bg-slate-700 rounded" />
            </div>
          ))}
        </div>
      </div>

      {/* Client Section Skeleton */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
        <div className="h-5 w-40 bg-slate-200 dark:bg-slate-700 rounded-lg" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-10 bg-slate-100 dark:bg-slate-700/50 rounded-xl" />
          ))}
        </div>
      </div>

      {/* Service Orders / History Section Skeleton */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
        <div className="h-5 w-52 bg-slate-200 dark:bg-slate-700 rounded-lg" />
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 bg-slate-100 dark:bg-slate-700/50 rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function EquipmentDetail({
  equipment,
  client,
  orders = [],
  reports = [],
  maintenanceContracts = [],
  onBack,
  onNavigate,
  onUpdate,
  onDelete,
  onEdit,
  loading = false,
}: EquipmentDetailProps) {
  const { currentUserData } = useAuth();
  const isTecnico = currentUserData?.role === "tecnico";

  if (loading || !equipment) {
    return <EquipmentDetailSkeleton onBack={onBack} />;
  }
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 bg-white dark:bg-slate-800 rounded-lg border border-slate-100 dark:border-slate-700 text-slate-600 dark:text-slate-400 transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white transition-colors">
            Detalhes do Equipamento
          </h2>
        </div>
        <div className="flex gap-2">
          <button
            onClick={onEdit}
            className="p-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg border border-indigo-100 dark:border-indigo-900/40 transition-colors"
          >
            <Save size={18} />
          </button>
          <button
            onClick={onDelete}
            className="p-2 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg border border-red-100 dark:border-red-900/40 transition-colors"
          >
            <Trash2 size={18} />
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-6 transition-colors">
        <div className="flex items-center gap-4">
          {(equipment.photos && equipment.photos.length > 0) ||
          equipment.imageUrl ? (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {(equipment.photos && equipment.photos.length > 0
                ? equipment.photos
                : [equipment.imageUrl]
              ).map((img, i) => (
                <div
                  key={i}
                  className="w-16 h-16 shrink-0 bg-indigo-50 dark:bg-indigo-900/30 rounded-2xl flex items-center justify-center text-indigo-600 dark:text-indigo-400 transition-colors overflow-hidden border border-slate-200 dark:border-slate-700"
                >
                  <img
                    src={img}
                    alt={`${equipment.model} ${i}`}
                    className="w-full h-full object-cover cursor-pointer"
                    referrerPolicy="no-referrer"
                    onClick={() => safeOpen(img, "_blank")}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="w-16 h-16 shrink-0 bg-indigo-50 dark:bg-indigo-900/30 rounded-2xl flex items-center justify-center text-indigo-600 dark:text-indigo-400 transition-colors">
              <Smartphone size={32} />
            </div>
          )}
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white transition-colors">
              {equipment.brand} {equipment.model}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 transition-colors">
              {equipment.type}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-50 dark:border-slate-700 transition-colors">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
              Nº de Série
            </p>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors">
              {equipment.serialNumber}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
              Proprietário
            </p>
            <button
              onClick={() =>
                client &&
                onNavigate("clients", { type: "detail", id: client.id })
              }
              className="text-sm font-bold text-indigo-600 dark:text-indigo-400 hover:underline text-left transition-colors"
            >
              {client?.name || "Desconhecido"}
            </button>
            {client?.responsibleName && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Resp.: {client.responsibleName}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
            Estado Inicial Registado
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400 italic bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-100 dark:border-slate-700 transition-colors">
            {equipment.condition}
          </p>
        </div>
      </div>

      {equipment.preventiveMaintenanceEnabled && (
        <section className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Settings size={18} className="text-brand-accent" />
            <h3 className="font-bold text-slate-900 dark:text-white">Manutenção Preventiva</h3>
            {equipment.nextMaintenanceDate && new Date() > new Date(equipment.nextMaintenanceDate) ? (
               <span className="ml-auto flex items-center gap-1 text-xs font-bold text-red-500 bg-red-50 dark:bg-red-900/30 px-2 py-1 rounded-lg">
                 <AlertCircle size={14} /> Em Atraso
               </span>
            ) : (
               <span className="ml-auto flex items-center gap-1 text-xs font-bold text-emerald-500 bg-emerald-50 dark:bg-emerald-900/30 px-2 py-1 rounded-lg">
                 <CheckCircle2 size={14} /> Em Dia
               </span>
            )}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
             <div className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-100 dark:border-slate-700">
               <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Frequência</p>
               <p className="text-sm font-bold text-slate-700 dark:text-slate-300">{equipment.maintenanceIntervalMonths} Meses</p>
             </div>
             <div className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-100 dark:border-slate-700">
               <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Última Manutenção</p>
               <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                 {equipment.lastMaintenanceDate ? new Date(equipment.lastMaintenanceDate).toLocaleDateString() : 'Não registado'}
               </p>
             </div>
             <div className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-100 dark:border-slate-700 md:col-span-2 flex items-center justify-between">
               <div>
                 <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Próxima Manutenção</p>
                 <p className={`text-sm font-bold ${equipment.nextMaintenanceDate && new Date() > new Date(equipment.nextMaintenanceDate) ? 'text-red-500' : 'text-slate-700 dark:text-slate-300'}`}>
                   {equipment.nextMaintenanceDate ? new Date(equipment.nextMaintenanceDate).toLocaleDateString() : 'A Agendar'}
                 </p>
               </div>
               <button
                 onClick={() => {
                    const nextDate = new Date();
                    nextDate.setMonth(nextDate.getMonth() + (equipment.maintenanceIntervalMonths || 6));
                    onUpdate({
                       ...equipment,
                       lastMaintenanceDate: new Date().toISOString(),
                       nextMaintenanceDate: nextDate.toISOString()
                    });
                 }}
                 className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-gradient text-white rounded-lg text-xs font-bold shadow-sm shadow-brand-accent/20 hover:scale-105 transition-all"
               >
                 <Calendar size={14} /> Registar Realizada
               </button>
             </div>
          </div>
        </section>
      )}

      {maintenanceContracts.length > 0 && (
        <section className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">
              Contratos de Manutenção Vinculados ({maintenanceContracts.length})
            </h3>
            <button
              onClick={() => onNavigate("maintenance", { type: "list" })}
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Gerir Contratos →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {maintenanceContracts.map((c) => (
              <div
                key={c.id}
                onClick={() => onNavigate("maintenance", { type: "list" })}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 cursor-pointer hover:border-indigo-400"
              >
                <p className="text-xs font-black text-indigo-600 dark:text-indigo-400">
                  {c.contractNumber} • {c.status.toUpperCase()}
                </p>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{c.title}</p>
                <p className="text-[11px] text-slate-500">Vigência até {c.endDate?.slice(0, 10)}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History
              size={18}
              className="text-indigo-600 dark:text-indigo-400"
            />
            <h3 className="font-bold text-slate-900 dark:text-white transition-colors">
              Histórico de Reparações
            </h3>
          </div>
          <button
            onClick={() =>
              onNavigate("os", {
                type: "add",
                initialData: {
                  clientId: equipment.clientId,
                  equipmentId: equipment.id,
                  equipmentType: equipment.type,
                  brand: equipment.brand,
                  model: equipment.model,
                  serialNumber: equipment.serialNumber,
                  equipmentCondition: equipment.condition,
                  imageUrl: equipment.imageUrl,
                },
              })
            }
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white rounded-xl text-[10px] font-bold uppercase tracking-wider hover:bg-indigo-700 transition-colors shadow-sm"
          >
            <Plus size={14} />
            Nova OS
          </button>
        </div>
        <div className="space-y-3">
          {orders.length > 0 ? (
            orders.map((order) => (
              <div
                key={order.id}
                onClick={() =>
                  onNavigate("os", { type: "detail", id: order.id })
                }
                className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-3 active:bg-slate-50 dark:active:bg-slate-700 transition-colors cursor-pointer"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 transition-colors">
                      {order.id}
                    </p>
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors">
                      {order.reportedDefect}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-1 text-[8px] font-bold rounded uppercase transition-colors ${
                      order.status === "entrega"
                        ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400"
                        : "bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {order.status}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500 pt-2 border-t border-slate-50 dark:border-slate-700 transition-colors">
                  <div className="flex items-center gap-2">
                    <span>
                      {new Date(order.createdAt).toLocaleDateString()}
                    </span>
                    <span className="w-1 h-1 bg-slate-200 dark:bg-slate-700 rounded-full"></span>
                    <span>Técnico: {order.technician}</span>
                  </div>
                  {!isTecnico && order.priceCharged !== undefined && order.priceCharged !== null && (
                    <span className="font-bold text-slate-600 dark:text-slate-400 transition-colors">
                      Kz {(order.priceCharged || 0).toLocaleString()}
                    </span>
                  )}
                </div>
                {reports.filter((r) => r.orderId === order.id).length > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-50 dark:border-slate-700 space-y-2">
                    <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                      Relatórios Técnicos
                    </p>
                    {reports
                      .filter((r) => r.orderId === order.id)
                      .map((report) => (
                        <div
                          key={report.id}
                          className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-100 dark:border-slate-700"
                        >
                          <div className="flex justify-between items-start mb-2">
                            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                              {report.id}
                            </p>
                            <span className="text-[10px] text-slate-500">
                              {new Date(report.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-sm text-slate-600 dark:text-slate-400 mb-2">
                            {report.technicalDiagnosis}
                          </p>
                          {report.progressNotes && (
                            <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-100 dark:border-slate-700">
                              <span className="font-bold block mb-1">
                                Notas de Andamento:
                              </span>
                              {report.progressNotes}
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                )}
              </div>
            ))
          ) : (
            <p className="text-center text-slate-400 dark:text-slate-500 text-sm py-8 italic transition-colors">
              Nenhuma reparação encontrada para este equipamento.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
