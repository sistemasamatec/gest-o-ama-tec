import React, { useState } from 'react';
import { Lead, LeadInteraction, LeadTask, FunnelStage } from '../types';
import { X, Phone, Mail, Calendar, MessageSquare, CheckSquare, Plus, Clock, User, DollarSign } from 'lucide-react';

interface LeadDetailModalProps {
  lead: Lead;
  onClose: () => void;
  onUpdate: (data: Partial<Lead>) => Promise<void>;
  currentUserName: string;
}

export function LeadDetailModal({ lead, onClose, onUpdate, currentUserName }: LeadDetailModalProps) {
  const [activeTab, setActiveTab] = useState<'info' | 'interactions' | 'tasks'>('interactions');
  
  const formatDate = (isoStr: string) => {
     try {
       const d = new Date(isoStr);
       return new Intl.DateTimeFormat('pt-AO', {
          dateStyle: 'short',
          timeStyle: 'short'
       }).format(d);
     } catch(e) {
       return isoStr;
     }
  };
  const [newInteractionContent, setNewInteractionContent] = useState('');
  const [newInteractionType, setNewInteractionType] = useState<LeadInteraction['type']>('note');
  
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDate, setNewTaskDate] = useState('');

  const handleAddInteraction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInteractionContent.trim()) return;

    const newInteraction: LeadInteraction = {
      id: Date.now().toString(),
      type: newInteractionType,
      content: newInteractionContent,
      date: new Date().toISOString(),
      createdBy: currentUserName,
    };

    const updatedInteractions = [...(lead.interactions || []), newInteraction];
    await onUpdate({ interactions: updatedInteractions });
    setNewInteractionContent('');
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim() || !newTaskDate) return;

    const newTask: LeadTask = {
      id: Date.now().toString(),
      title: newTaskTitle,
      dueDate: new Date(newTaskDate).toISOString(),
      completed: false,
    };

    const updatedTasks = [...(lead.tasks || []), newTask];
    await onUpdate({ tasks: updatedTasks });
    setNewTaskTitle('');
    setNewTaskDate('');
  };

  const toggleTask = async (taskId: string) => {
    const updatedTasks = (lead.tasks || []).map(t => 
      t.id === taskId ? { ...t, completed: !t.completed } : t
    );
    await onUpdate({ tasks: updatedTasks });
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-4xl h-[85vh] flex overflow-hidden shadow-2xl">
        
        {/* Sidebar info */}
        <div className="w-1/3 bg-slate-50 dark:bg-slate-900/50 border-r border-slate-200 dark:border-slate-700 p-6 flex flex-col overflow-y-auto custom-scrollbar">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-1">{lead.name}</h2>
              {lead.company && <p className="text-sm text-slate-500 font-medium">{lead.company}</p>}
            </div>
            <button onClick={onClose} className="md:hidden p-2 text-slate-400 hover:bg-slate-200 rounded-lg">
              <X size={20} />
            </button>
          </div>

          <div className="space-y-6">
            <div className="grid gap-3">
              <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
                <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Mail size={14} />
                </div>
                <a href={`mailto:${lead.email}`} className="hover:text-blue-600 truncate">{lead.email || 'Sem email'}</a>
              </div>
              <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
                <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Phone size={14} />
                </div>
                <a href={`tel:${lead.phone}`} className="hover:text-emerald-600">{lead.phone || 'Sem telefone'}</a>
              </div>
              {lead.value !== undefined && lead.value > 0 && (
                 <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
                   <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                     <DollarSign size={14} />
                   </div>
                   <span className="font-bold">{lead.value.toLocaleString("pt-AO", { style: "currency", currency: "AOA" })}</span>
                 </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Estágio Atual</h3>
              <select
                value={lead.stage}
                onChange={(e) => onUpdate({ stage: e.target.value as FunnelStage })}
                className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm font-bold text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-brand-accent/50 outline-none"
              >
                <option value="prospeccao">Prospecção</option>
                <option value="qualificacao">Qualificação</option>
                <option value="proposta">Proposta</option>
                <option value="negociacao">Negociação</option>
                <option value="fechado_ganho">Ganho (Fechado)</option>
                <option value="fechado_perdido">Perdido (Fechado)</option>
              </select>
            </div>

            {lead.expectedCloseDate && (
               <div>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Previsão Fecho</h3>
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    {new Date(lead.expectedCloseDate).toLocaleDateString('pt-AO')}
                  </p>
               </div>
            )}
            
            {lead.notes && (
              <div>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Notas Iniciais</h3>
                <div className="p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                  {lead.notes}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 flex flex-col h-full bg-white dark:bg-slate-800">
          <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-700">
             <div className="flex gap-4">
               <button
                 onClick={() => setActiveTab('interactions')}
                 className={`text-sm font-bold pb-4 -mb-4 px-2 border-b-2 transition-colors ${activeTab === 'interactions' ? 'border-brand-accent text-brand-accent' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
               >
                 Interações
               </button>
               <button
                 onClick={() => setActiveTab('tasks')}
                 className={`text-sm font-bold pb-4 -mb-4 px-2 border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'tasks' ? 'border-brand-accent text-brand-accent' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
               >
                 Tarefas
                 {(lead.tasks || []).filter(t => !t.completed).length > 0 && (
                    <span className="bg-red-500 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center">
                      {(lead.tasks || []).filter(t => !t.completed).length}
                    </span>
                 )}
               </button>
             </div>
             <button onClick={onClose} className="hidden md:block p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg">
               <X size={20} />
             </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50 dark:bg-[#0B0F19] custom-scrollbar relative">
            {activeTab === 'interactions' && (
              <div className="space-y-6 max-w-2xl mx-auto">
                <form onSubmit={handleAddInteraction} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col gap-3">
                  <textarea
                    value={newInteractionContent}
                    onChange={(e) => setNewInteractionContent(e.target.value)}
                    placeholder="Registar uma nota, resumo de chamada ou reunião..."
                    className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-accent/50 dark:text-white min-h-[100px]"
                  />
                  <div className="flex items-center justify-between">
                    <div className="flex gap-2">
                       {(['note', 'call', 'meeting', 'email'] as const).map(type => (
                         <button
                           key={type}
                           type="button"
                           onClick={() => setNewInteractionType(type)}
                           className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors flex items-center gap-1 opacity-80 hover:opacity-100 ${
                             newInteractionType === type 
                               ? 'bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-400 ring-1 ring-brand-300 dark:ring-brand-700' 
                               : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                           }`}
                         >
                           {type === 'note' && <MessageSquare size={12} />}
                           {type === 'call' && <Phone size={12} />}
                           {type === 'meeting' && <User size={12} />}
                           {type === 'email' && <Mail size={12} />}
                           {type === 'note' ? 'Nota' : type === 'call' ? 'Chamada' : type === 'meeting' ? 'Reunião' : 'Email'}
                         </button>
                       ))}
                    </div>
                    <button
                      type="submit"
                      disabled={!newInteractionContent.trim()}
                      className="px-4 py-2 bg-brand-accent text-white text-sm font-bold rounded-xl hover:shadow-lg hover:shadow-brand-accent/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Registar
                    </button>
                  </div>
                </form>

                <div className="space-y-4">
                  {(lead.interactions || []).sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map(interaction => (
                    <div key={interaction.id} className="relative pl-6 before:absolute before:left-[11px] before:top-8 before:bottom-0 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-700 last:before:hidden">
                       <div className={`absolute top-1 left-0 w-6 h-6 rounded-full flex items-center justify-center ring-4 ring-slate-50 dark:ring-[#0B0F19] text-white z-10 ${
                         interaction.type === 'call' ? 'bg-emerald-500' :
                         interaction.type === 'meeting' ? 'bg-amber-500' :
                         interaction.type === 'email' ? 'bg-blue-500' :
                         'bg-brand-500'
                       }`}>
                         {interaction.type === 'note' && <MessageSquare size={10} />}
                         {interaction.type === 'call' && <Phone size={10} />}
                         {interaction.type === 'meeting' && <User size={10} />}
                         {interaction.type === 'email' && <Mail size={10} />}
                       </div>
                       <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
                         <div className="flex justify-between items-start mb-2">
                           <span className="text-xs font-bold text-slate-500">{interaction.createdBy}</span>
                           <span className="text-[10px] text-slate-400">{formatDate(interaction.date)}</span>
                         </div>
                         <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{interaction.content}</p>
                       </div>
                    </div>
                  ))}
                  {(!lead.interactions || lead.interactions.length === 0) && (
                    <div className="text-center p-8 text-slate-400 text-sm">
                      Sem interações registadas.
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'tasks' && (
              <div className="max-w-xl mx-auto space-y-6">
                <form onSubmit={handleAddTask} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col gap-3">
                   <input
                     type="text"
                     value={newTaskTitle}
                     onChange={e => setNewTaskTitle(e.target.value)}
                     placeholder="O que precisa ser feito? (Ex: Ligar para agendar reunião)"
                     className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-accent/50 dark:text-white"
                   />
                   <div className="flex gap-3">
                     <div className="flex-1 relative">
                       <Clock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                       <input
                         type="datetime-local"
                         value={newTaskDate}
                         onChange={e => setNewTaskDate(e.target.value)}
                         className="w-full pl-10 pr-3 py-2 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-accent/50 dark:text-white"
                       />
                     </div>
                     <button
                       type="submit"
                       disabled={!newTaskTitle.trim() || !newTaskDate}
                       className="px-4 flex items-center gap-2 bg-brand-accent text-white text-sm font-bold rounded-xl hover:shadow-lg transition-all disabled:opacity-50"
                     >
                       <Plus size={16} /> Adicionar
                     </button>
                   </div>
                </form>

                <div className="space-y-3">
                  {(lead.tasks || []).sort((a,b) => (a.completed ? 1 : 0) - (b.completed ? 1 : 0) || new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()).map(task => (
                     <div key={task.id} className={`flex items-start gap-4 p-4 rounded-2xl border transition-all ${
                       task.completed 
                         ? 'bg-slate-50 dark:bg-slate-900/20 border-slate-100 dark:border-slate-800 opacity-60' 
                         : new Date(task.dueDate) < new Date() 
                           ? 'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-900/30'
                           : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 shadow-sm'
                     }`}>
                       <button
                         onClick={() => toggleTask(task.id)}
                         className={`mt-1 -ml-1 p-1 rounded-full ${task.completed ? 'text-emerald-500' : 'text-slate-300 hover:text-emerald-500'}`}
                       >
                         <CheckSquare size={20} />
                       </button>
                       <div className="flex-1">
                         <p className={`text-sm font-bold ${task.completed ? 'text-slate-500 line-through' : 'text-slate-900 dark:text-white'}`}>
                           {task.title}
                         </p>
                         <div className={`text-xs mt-1 flex items-center gap-1 ${
                           !task.completed && new Date(task.dueDate) < new Date() ? 'text-red-600 dark:text-red-400 font-bold' : 'text-slate-500'
                         }`}>
                           <Calendar size={12} />
                           {formatDate(task.dueDate)}
                           {!task.completed && new Date(task.dueDate) < new Date() && ' (Em Atraso)'}
                         </div>
                       </div>
                     </div>
                  ))}
                  {(!lead.tasks || lead.tasks.length === 0) && (
                    <div className="text-center p-8 text-slate-400 text-sm">
                      Sem tarefas pendentes.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
