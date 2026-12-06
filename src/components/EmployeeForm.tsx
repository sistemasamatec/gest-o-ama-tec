import React, { useState, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { Camera, Upload, X, Save, FileText, User, Briefcase, ChevronLeft, Image as ImageIcon } from 'lucide-react';
import { ref } from "firebase/storage";
import { Employee, AppUser } from '../types';

// Helper component for standard fields in EmployeeForm
const FormInput = ({ label, name, type = 'text', value, onChange, error, placeholder }: any) => (
  <div className="space-y-1">
    <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">{label}</label>
    <input type={type} name={name} value={value} onChange={onChange} placeholder={placeholder} className={`w-full bg-slate-50 dark:bg-slate-900/50 border ${error ? 'border-red-500' : 'border-slate-100 dark:border-slate-700'} rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-brand-accent/50 dark:focus:border-brand-accent/50 transition-all`} />
    {error && <p className="text-[10px] text-red-500 font-bold">{error}</p>}
  </div>
);

const FormSelect = ({ label, name, value, onChange, options, error }: any) => (
  <div className="space-y-1">
    <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">{label}</label>
    <select name={name} value={value} onChange={onChange} className={`w-full bg-slate-50 dark:bg-slate-900/50 border ${error ? 'border-red-500' : 'border-slate-100 dark:border-slate-700'} rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-brand-accent/50 dark:focus:border-brand-accent/50 transition-all appearance-none`}>
      {options.map((opt: any) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
    </select>
    {error && <p className="text-[10px] text-red-500 font-bold">{error}</p>}
  </div>
);

const FormTextArea = ({ label, name, value, onChange, placeholder }: any) => (
  <div className="space-y-1">
    <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">{label}</label>
    <textarea name={name} value={value} onChange={onChange} placeholder={placeholder} rows={3} className={`w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-brand-accent/50 dark:focus:border-brand-accent/50 transition-all resize-none`} />
  </div>
);
import { storage } from '../firebase';

import { uploadFile as uploadToStorage } from '../lib/fileStorage';
const compressImage = (file: File, maxWidth: number): Promise<File> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ratio = maxWidth / img.width;
        canvas.width = maxWidth;
        canvas.height = img.height * ratio;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (blob) {
            resolve(new File([blob], file.name, { type: 'image/jpeg' }));
          } else {
            reject(new Error('Canvas to Blob failed'));
          }
        }, 'image/jpeg', 0.7);
      };
    };
  });
};

interface EmployeeFormProps {
  employee?: Employee;
  employees: Employee[];
  users: AppUser[];
  onSave: (data: Partial<Employee>, shouldGoBack?: boolean) => Promise<void>;
  onCancel: () => void;
  onEditAfterCreate: (id: string) => void;
  saving?: boolean;
}

type TabType = 'pessoais' | 'profissionais' | 'documentos' | 'foto';

export function EmployeeForm({ employee, employees, users, onSave, onCancel, onEditAfterCreate, saving = false }: EmployeeFormProps) {
  const [activeTab, setActiveTab] = useState<TabType>('pessoais');
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<Employee>>(() => {
    if (employee) {
      return {
        ...employee,
        foodSubsidy: employee.foodSubsidy ?? 0,
        transportSubsidy: employee.transportSubsidy ?? 0,
        otherSubsidies: employee.otherSubsidies ?? employee.allowances ?? 0,
      };
    }
    return {
      name: '',
      biNumber: '',
      role: 'Técnico',
      function: '',
      status: 'active',
      department: '',
      contractType: 'efetivo',
      gender: 'M',
      maritalStatus: 'solteiro',
      foodSubsidy: 0,
      transportSubsidy: 0,
      otherSubsidies: 0,
    };
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [photoPreview, setPhotoPreview] = useState<string | null>(employee?.photoUrl || null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  
  const [biFile, setBiFile] = useState<File | null>(null);
  const [cvFile, setCvFile] = useState<File | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const biInputRef = useRef<HTMLInputElement>(null);
  const cvInputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/') || (file.type !== 'image/jpeg' && file.type !== 'image/png')) {
        setErrors((prev) => ({ ...prev, photo: 'Formato inválido. Use JPG ou PNG.' }));
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        setErrors((prev) => ({ ...prev, photo: 'Imagem muito pesada. Limite de 5MB.' }));
        return;
      }
      
      const compressedFile = await compressImage(file, 800);
      setPhotoFile(compressedFile);
      setPhotoPreview(URL.createObjectURL(compressedFile));
      if (errors.photo) {
        setErrors((prev) => {
          const newE = { ...prev };
          delete newE.photo;
          return newE;
        });
      }
    }
  };

  const handleDocumentSelect = (e: React.ChangeEvent<HTMLInputElement>, type: 'bi' | 'cv') => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
         setErrors(prev => ({...prev, [type]: 'Tamanho máximo de 5MB.'}));
         return;
      }
      if (type === 'bi') setBiFile(file);
      if (type === 'cv') setCvFile(file);
    }
  };

  const uploadFile = async (file: File, path: string): Promise<string> => {
    return await uploadToStorage(path, file, file.type || undefined);
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name?.trim()) newErrors.name = 'O Nome Completo é obrigatório.';
    if (!formData.biNumber?.trim()) newErrors.biNumber = 'O Número de Identificação é obrigatório.';
    if (!formData.function?.trim()) newErrors.function = 'O Cargo/Função é obrigatório.';
    if (!formData.role?.trim()) newErrors.role = 'O Nível de Acesso (Role) é obrigatório.';

    setErrors(newErrors);
    return newErrors;
  };

  const internalSave = async (shouldGoBack = true) => {
    const newErrors = validate();
    if (Object.keys(newErrors).length > 0) {
      if (newErrors.name || newErrors.biNumber) {
        setActiveTab('pessoais');
      } else if (newErrors.function || newErrors.role) {
        setActiveTab('profissionais');
      }
      return;
    }

    setIsSaving(true);
    try {
      const baseSalary = Number(formData.baseSalary) || 0;
      const foodSubsidy = Number(formData.foodSubsidy) || 0;
      const transportSubsidy = Number(formData.transportSubsidy) || 0;
      const otherSubsidies = Number(formData.otherSubsidies) || 0;
      const allowances = foodSubsidy + transportSubsidy + otherSubsidies;

      const finalData = {
        ...formData,
        baseSalary,
        foodSubsidy,
        transportSubsidy,
        otherSubsidies,
        allowances,
        nif: formData.biNumber,
      };
      const empId = employee?.id || `EMP_${Date.now()}`;
      
      if (photoFile) finalData.photoUrl = await uploadFile(photoFile, `employees/${empId}/photo`);
      if (biFile) finalData.biUrl = await uploadFile(biFile, `employees/${empId}/bi`);
      if (cvFile) finalData.cvUrl = await uploadFile(cvFile, `employees/${empId}/cv`);

      await onSave(finalData, shouldGoBack);
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || 'Não foi possível guardar o colaborador. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-slate-50 dark:bg-slate-900 min-h-full">
      <div className="max-w-4xl mx-auto p-4 sm:p-6 lg:p-8">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <button
              onClick={onCancel}
              className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 transition-colors"
            >
              <ChevronLeft size={20} className="text-slate-600 dark:text-slate-300" />
            </button>
            <div>
              <h1 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
                {employee ? 'Editar Funcionário' : 'Nova Ficha de Funcionário'}
              </h1>
              <p className="text-slate-500 text-sm font-medium">Preencha os dados estruturados de RH.</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onCancel}
              className="px-6 py-3 font-bold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={() => internalSave(true)}
              disabled={isSaving || saving}
              className="px-6 py-3 bg-brand-500 text-white font-bold rounded-xl flex items-center gap-2 hover:bg-brand-600 transition-colors disabled:opacity-50"
            >
              {isSaving || saving ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Save size={18} />
              )}
              {isSaving || saving ? 'A Salvar...' : 'Salvar Funcionário'}
            </button>
            <button
              onClick={async () => {
                await internalSave(false);
                toast.success(employee ? "Alterações guardadas com sucesso." : "Registo salvo! Pode continuar a editar a ficha do funcionário.");
              }}
              disabled={isSaving || saving}
              className="px-6 py-3 bg-indigo-500 text-white font-bold rounded-xl flex items-center gap-2 hover:bg-indigo-600 transition-colors disabled:opacity-50"
            >
              Editar após criação
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-6 items-start">
          
          {/* Sidebar Nav */}
          <div className="w-full lg:w-64 shrink-0 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/50 dark:border-slate-700 p-2 shadow-sm">
            <nav className="flex flex-col gap-1">
              {[
                { id: 'pessoais', icon: <User size={18} />, label: 'Dados Pessoais' },
                { id: 'profissionais', icon: <Briefcase size={18} />, label: 'Dados Profissionais' },
                { id: 'documentos', icon: <FileText size={18} />, label: 'Documentos' },
                { id: 'foto', icon: <ImageIcon size={18} />, label: 'Fotografia' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as TabType)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${
                    activeTab === tab.id
                      ? 'bg-brand-50 text-brand-600 dark:bg-brand-900/30'
                      : 'text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.icon} {tab.label}
                  {((tab.id === 'pessoais' && (errors.name || errors.biNumber)) ||
                    (tab.id === 'profissionais' && (errors.function || errors.role))) && (
                    <div className="ml-auto w-2 h-2 rounded-full bg-red-500" />
                  )}
                </button>
              ))}
            </nav>
          </div>

          {/* Form Content */}
          <div className="flex-1 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/50 dark:border-slate-700 shadow-sm overflow-hidden min-h-[500px]">
             
             {activeTab === 'pessoais' && (
               <motion.div initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} className="p-8 space-y-6">
                  <h3 className="text-lg font-black uppercase text-slate-800 dark:text-white mb-6 border-b border-slate-100 dark:border-slate-700 pb-4">Dados Pessoais</h3>
                  
                  <FormInput
                    label="Nome Completo *"
                    name="name"
                    value={formData.name || ''}
                    onChange={handleChange}
                    error={errors.name}
                    placeholder="Nome completo do funcionário"
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormInput
                      label="Nº Identificação (BI / Passaporte) *"
                      name="biNumber"
                      value={formData.biNumber || ''}
                      onChange={handleChange}
                      error={errors.biNumber}
                      placeholder="Ex: 000000000LA000"
                    />
                    <FormInput
                      label="Data de Nascimento"
                      name="birthDate"
                      type="date"
                      value={formData.birthDate || ''}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormSelect
                      label="Sexo"
                      name="gender"
                      value={formData.gender || ''}
                      onChange={handleChange}
                      options={[
                        { value: 'M', label: 'Masculino' },
                        { value: 'F', label: 'Feminino' },
                      ]}
                    />
                    <FormSelect
                      label="Estado Civil"
                      name="maritalStatus"
                      value={formData.maritalStatus || 'solteiro'}
                      onChange={handleChange}
                      options={[
                        { value: 'solteiro', label: 'Solteiro(a)' },
                        { value: 'casado', label: 'Casado(a)' },
                        { value: 'divorciado', label: 'Divorciado(a)' },
                        { value: 'viuvo', label: 'Viúvo(a)' },
                      ]}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormInput
                      label="Telefone"
                      name="phone"
                      value={formData.phone || ''}
                      onChange={handleChange}
                      placeholder="+244 9XX XXX XXX"
                    />
                    <FormInput
                      label="E-mail"
                      name="email"
                      type="email"
                      value={formData.email || ''}
                      onChange={handleChange}
                      placeholder="funcionario@empresa.com"
                    />
                  </div>

                  <FormTextArea
                    label="Morada Completa"
                    name="address"
                    value={formData.address || ''}
                    onChange={handleChange}
                    placeholder="Bairro, Rua, Casa..."
                  />

               </motion.div>
             )}

             {activeTab === 'profissionais' && (
               <motion.div initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} className="p-8 space-y-6">
                  <h3 className="text-lg font-black uppercase text-slate-800 dark:text-white mb-6 border-b border-slate-100 dark:border-slate-700 pb-4">Dados Profissionais (RH)</h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormInput
                      label="Cargo / Função *"
                      name="function"
                      value={formData.function || ''}
                      onChange={handleChange}
                      error={errors.function}
                      placeholder="Ex: Engenheiro de Software"
                    />
                    <FormInput
                      label="Departamento"
                      name="department"
                      value={formData.department || ''}
                      onChange={handleChange}
                      placeholder="Ex: Informática"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormSelect
                      label="Tipo de Contrato"
                      name="contractType"
                      value={formData.contractType || 'efetivo'}
                      onChange={handleChange}
                      options={[
                        { value: 'efetivo', label: 'Efetivo / Tempo Indeterminado' },
                        { value: 'temporario', label: 'Tempo Determinado' },
                        { value: 'prestacao', label: 'Prestação de Serviço' },
                        { value: 'estagio', label: 'Estagiário' },
                      ]}
                    />
                    <FormSelect
                      label="Nível de Acesso no Sistema *"
                      name="role"
                      value={formData.role || 'Técnico'}
                      onChange={handleChange}
                      error={errors.role}
                      options={[
                        { value: 'Técnico', label: 'Sem Acesso / Técnico' },
                        { value: 'RH', label: 'Recursos Humanos' },
                        { value: 'Admin', label: 'Administrador' }
                      ]}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormInput
                      label="Data de Admissão"
                      name="admissionDate"
                      type="date"
                      value={formData.admissionDate || ''}
                      onChange={handleChange}
                    />
                    <FormSelect
                      label="Supervisor Direto"
                      name="supervisorId"
                      value={formData.supervisorId || ''}
                      onChange={handleChange}
                      options={[
                        { value: '', label: '-- Nenhum --' },
                        ...employees.filter(e => e.id !== employee?.id).map((e) => ({ value: e.id, label: e.name }))
                      ]}
                    />
                  </div>

                   <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormInput
                      label="Salário Base (Kz)"
                      name="baseSalary"
                      type="number"
                      value={formData.baseSalary || ''}
                      onChange={handleChange}
                      placeholder="Ex: 500000"
                    />
                    <FormInput
                      label="Subsídio de Alimentação (Kz)"
                      name="foodSubsidy"
                      type="number"
                      value={formData.foodSubsidy || ''}
                      onChange={handleChange}
                      placeholder="Ex: 30000"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormInput
                      label="Subsídio de Transporte (Kz)"
                      name="transportSubsidy"
                      type="number"
                      value={formData.transportSubsidy || ''}
                      onChange={handleChange}
                      placeholder="Ex: 20000"
                    />
                    <FormInput
                      label="Outros Subsídios (Kz)"
                      name="otherSubsidies"
                      type="number"
                      value={formData.otherSubsidies || ''}
                      onChange={handleChange}
                      placeholder="Ex: 10000"
                    />
                  </div>
               </motion.div>
             )}

             {activeTab === 'documentos' && (
               <motion.div initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} className="p-8 space-y-6">
                  <h3 className="text-lg font-black uppercase text-slate-800 dark:text-white mb-6 border-b border-slate-100 dark:border-slate-700 pb-4">Documentos</h3>
                  
                  <div className="space-y-6">
                    <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-6">
                      <div className="flex items-center justify-between mb-4">
                         <div>
                           <h4 className="font-bold text-slate-800 dark:text-white">BI / Passaporte</h4>
                           <p className="text-xs text-slate-500">Cópia do documento de identificação (PDF, JPG, PNG)</p>
                         </div>
                         <button 
                           onClick={() => biInputRef.current?.click()}
                           className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-white shadow-sm font-bold text-xs rounded-lg hover:bg-slate-200 transition-colors"
                         >
                           Selecionar Arquivo
                         </button>
                         <input type="file" ref={biInputRef} accept="image/*,.pdf" className="hidden" onChange={(e) => handleDocumentSelect(e, 'bi')} />
                      </div>
                      {(biFile || formData.biUrl) && (
                        <div className="flex items-center gap-3 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 p-3 rounded-lg text-sm font-bold border border-emerald-100 dark:border-emerald-800/50">
                           <FileText size={16} /> 
                           {biFile ? biFile.name : 'Documento anexado no sistema'}
                           <button onClick={() => setBiFile(null)} className="ml-auto hover:text-red-500"><X size={16}/></button>
                        </div>
                      )}
                      {errors.bi && <p className="text-red-500 text-xs mt-1">{errors.bi}</p>}
                    </div>

                    <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-6">
                      <div className="flex items-center justify-between mb-4">
                         <div>
                           <h4 className="font-bold text-slate-800 dark:text-white">Curriculum Vitae</h4>
                           <p className="text-xs text-slate-500">Documento detalhado (PDF, DOCX)</p>
                         </div>
                         <button 
                           onClick={() => cvInputRef.current?.click()}
                           className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-white shadow-sm font-bold text-xs rounded-lg hover:bg-slate-200 transition-colors"
                         >
                           Selecionar Arquivo
                         </button>
                         <input type="file" ref={cvInputRef} accept=".pdf,.doc,.docx" className="hidden" onChange={(e) => handleDocumentSelect(e, 'cv')} />
                      </div>
                      {(cvFile || formData.cvUrl) && (
                        <div className="flex items-center gap-3 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-400 p-3 rounded-lg text-sm font-bold border border-indigo-100 dark:border-indigo-800/50">
                           <FileText size={16} /> 
                           {cvFile ? cvFile.name : 'Currículo anexado no sistema'}
                           <button onClick={() => setCvFile(null)} className="ml-auto hover:text-red-500"><X size={16}/></button>
                        </div>
                      )}
                      {errors.cv && <p className="text-red-500 text-xs mt-1">{errors.cv}</p>}
                    </div>
                  </div>
               </motion.div>
             )}

             {activeTab === 'foto' && (
               <motion.div initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} className="p-8 space-y-6 flex flex-col items-center">
                  <div className="w-full text-left mb-6 border-b border-slate-100 dark:border-slate-700 pb-4">
                    <h3 className="text-lg font-black uppercase text-slate-800 dark:text-white mb-1">Fotografia do Colaborador</h3>
                    <p className="text-slate-500 text-xs">Arraste a foto ou tire pela câmera (Até 5MB, JPG/PNG)</p>
                  </div>

                  <div className="flex flex-col items-center gap-6">
                    <div className="w-48 h-48 rounded-full border-4 border-slate-100 dark:border-slate-700 shadow-xl overflow-hidden bg-slate-50 dark:bg-slate-800 flex items-center justify-center relative group">
                      {photoPreview ? (
                        <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <User size={64} className="text-slate-300 dark:text-slate-600" />
                      )}
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4">
                         <button onClick={() => fileInputRef.current?.click()} className="p-3 bg-white text-slate-900 rounded-full hover:scale-110 transition-transform">
                           <Upload size={20} />
                         </button>
                         <button onClick={() => cameraInputRef.current?.click()} className="p-3 bg-white text-slate-900 rounded-full hover:scale-110 transition-transform">
                           <Camera size={20} />
                         </button>
                      </div>
                    </div>
                    {errors.photo && <p className="text-red-500 text-xs font-bold">{errors.photo}</p>}

                    <div className="flex gap-4">
                      <button onClick={() => fileInputRef.current?.click()} className="px-6 py-3 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-white font-bold text-sm rounded-xl hover:bg-slate-200 transition-colors flex items-center gap-2">
                        <Upload size={16} /> Enviar Arquivo
                      </button>
                      
                      <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handlePhotoSelect} 
                        accept="image/jpeg, image/png"
                        className="hidden" 
                      />
                      <input 
                        type="file" 
                        ref={cameraInputRef} 
                        onChange={handlePhotoSelect} 
                        accept="image/*"
                        capture="environment" // or 'user' for selfie
                        className="hidden" 
                      />
                    </div>
                  </div>
               </motion.div>
             )}

          </div>
        </div>
      </div>
    </div>
  );
}
