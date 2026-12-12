import React, { useState, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { Camera, Upload, X, Save, FileText, User, Briefcase, ChevronLeft, Image as ImageIcon } from 'lucide-react';
import { ref } from "firebase/storage";
import { Employee, AppUser, Department, JobRole, WorkSchedule } from '../types';
import { normalizeEmployeeStatus } from '../lib/hrManagement';
import { isValidPhoneNumber, sanitizePhoneForStorage } from '../lib/utils';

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
import { uploadFile as uploadToStorage } from '../lib/fileStorage';
const compressImage = (file: File, maxWidth: number): Promise<File> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem inválido ou corrompido.'));
      img.onload = () => {
        const maxDim = Math.max(img.width, img.height) || 1;
        const ratio = Math.min(1, maxWidth / maxDim);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * ratio));
        canvas.height = Math.max(1, Math.round(img.height * ratio));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const baseName = (file.name || 'photo').replace(/\.[^.]+$/, '');
        canvas.toBlob((blob) => {
          if (blob) {
            resolve(new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' }));
          } else {
            reject(new Error('Falha ao processar a imagem.'));
          }
        }, 'image/jpeg', 0.8);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
};

interface EmployeeFormProps {
  employee?: Employee;
  employees: Employee[];
  users: AppUser[];
  departments?: Department[];
  jobRoles?: JobRole[];
  workSchedules?: WorkSchedule[];
  currentUserName?: string;
  onSave: (data: Partial<Employee>, shouldGoBack?: boolean) => Promise<void>;
  onCancel: () => void;
  onEditAfterCreate: (id: string) => void;
  saving?: boolean;
}

type TabType = 'pessoais' | 'profissionais' | 'documentos' | 'foto';

export function EmployeeForm({
  employee,
  employees,
  users,
  departments = [],
  jobRoles = [],
  workSchedules = [],
  currentUserName,
  onSave,
  onCancel,
  onEditAfterCreate,
  saving = false,
}: EmployeeFormProps) {
  const [activeTab, setActiveTab] = useState<TabType>('pessoais');
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<Employee>>(() => {
    if (employee) {
      return {
        ...employee,
        status: normalizeEmployeeStatus(employee.status),
        foodSubsidy: employee.foodSubsidy ?? 0,
        transportSubsidy: employee.transportSubsidy ?? 0,
        housingSubsidy: employee.housingSubsidy ?? 0,
        otherSubsidies: employee.otherSubsidies ?? employee.allowances ?? 0,
        annualVacationDays: employee.annualVacationDays ?? 22,
      };
    }
    return {
      name: '',
      biNumber: '',
      role: 'Técnico',
      function: '',
      status: 'activo',
      department: '',
      contractType: 'efetivo',
      gender: 'M',
      maritalStatus: 'solteiro',
      foodSubsidy: 0,
      transportSubsidy: 0,
      housingSubsidy: 0,
      otherSubsidies: 0,
      annualVacationDays: 22,
    };
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [photoPreview, setPhotoPreview] = useState<string | null>(employee?.photoUrl || null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  
  const [biFile, setBiFile] = useState<File | null>(null);
  const [cvFile, setCvFile] = useState<File | null>(null);

  useEffect(() => {
    if (employee?.photoUrl && !photoFile) {
      setPhotoPreview(employee.photoUrl);
    }
  }, [employee?.photoUrl, photoFile]);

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
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (file.type && !allowedTypes.includes(file.type.toLowerCase()) && !file.type.startsWith('image/')) {
      setErrors((prev) => ({ ...prev, photo: 'Formato inválido. Use JPG, PNG ou WebP.' }));
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, photo: 'Imagem muito pesada. Limite de 5MB.' }));
      e.target.value = '';
      return;
    }

    try {
      const compressedFile = await compressImage(file, 800);
      setPhotoFile(compressedFile);
      setPhotoPreview((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return URL.createObjectURL(compressedFile);
      });
      if (errors.photo) {
        setErrors((prev) => {
          const newE = { ...prev };
          delete newE.photo;
          return newE;
        });
      }
    } catch (err: any) {
      setErrors((prev) => ({
        ...prev,
        photo: err?.message || 'Não foi possível carregar a imagem selecionada.',
      }));
      e.target.value = '';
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
    if (formData.phone?.trim() && !isValidPhoneNumber(formData.phone)) {
      newErrors.phone = 'Formato inválido (Ex: +244 924 509 164 ou 922018397).';
    }

    setErrors(newErrors);
    return newErrors;
  };

  const internalSave = async (shouldGoBack = true): Promise<boolean> => {
    const newErrors = validate();
    if (Object.keys(newErrors).length > 0) {
      if (newErrors.name || newErrors.biNumber) {
        setActiveTab('pessoais');
      } else if (newErrors.function || newErrors.role) {
        setActiveTab('profissionais');
      }
      toast.error('Preencha os campos obrigatórios antes de salvar.');
      return false;
    }

    setIsSaving(true);
    try {
      const baseSalary = Number(formData.baseSalary) || 0;
      const foodSubsidy = Number(formData.foodSubsidy) || 0;
      const transportSubsidy = Number(formData.transportSubsidy) || 0;
      const housingSubsidy = Number(formData.housingSubsidy) || 0;
      const otherSubsidies = Number(formData.otherSubsidies) || 0;
      const allowances = foodSubsidy + transportSubsidy + housingSubsidy + otherSubsidies;
      const annualVacationDays = Number(formData.annualVacationDays) || 22;

      const selectedDept = departments.find((d) => d.id === formData.departmentId);
      const selectedSupervisor = employees.find((e) => e.id === formData.supervisorId);
      const normalizedStatus = normalizeEmployeeStatus(formData.status);

      const salaryHistory = [...(employee?.salaryHistory || [])];
      if (employee && Number(employee.baseSalary || 0) !== baseSalary) {
        salaryHistory.push({
          date: new Date().toISOString(),
          previousBaseSalary: Number(employee.baseSalary || 0),
          newBaseSalary: baseSalary,
          reason: 'Atualização na ficha do colaborador',
          changedBy: currentUserName || 'RH / Admin',
        });
      }

      const employmentHistory = [...(employee?.employmentHistory || [])];
      if (!employee) {
        employmentHistory.push({
          date: formData.admissionDate || new Date().toISOString().slice(0, 10),
          type: 'admissao',
          title: `Admissão como ${formData.function || formData.role || 'Colaborador'}`,
          details: selectedDept?.name || formData.department || undefined,
          by: currentUserName || 'RH / Admin',
        });
      } else {
        if (normalizeEmployeeStatus(employee.status) !== normalizedStatus) {
          employmentHistory.push({
            date: new Date().toISOString(),
            type:
              normalizedStatus === 'desligado'
                ? 'desligamento'
                : normalizedStatus === 'suspenso'
                  ? 'suspensao'
                  : 'outro',
            title: `Estado alterado para ${normalizedStatus}`,
            details: formData.terminationReason || undefined,
            by: currentUserName || 'RH / Admin',
          });
        }
        if ((employee.function || '') !== (formData.function || '')) {
          employmentHistory.push({
            date: new Date().toISOString(),
            type: 'promocao',
            title: `Mudança de cargo: ${employee.function || '-'} → ${formData.function || '-'}`,
            by: currentUserName || 'RH / Admin',
          });
        }
      }

      const finalData: Partial<Employee> = {
        ...formData,
        phone: formData.phone ? sanitizePhoneForStorage(formData.phone) : formData.phone,
        status: normalizedStatus,
        department: selectedDept?.name || formData.department || '',
        supervisorName: selectedSupervisor?.name || formData.supervisorName || '',
        baseSalary,
        foodSubsidy,
        transportSubsidy,
        housingSubsidy,
        otherSubsidies,
        allowances,
        annualVacationDays,
        nif: formData.nif?.trim() || formData.biNumber,
        salaryHistory,
        employmentHistory,
        updatedAt: new Date().toISOString(),
      };
      const empId = employee?.id || `EMP_${Date.now()}`;

      if (photoFile) {
        finalData.photoUrl = await uploadFile(photoFile, `employees/${empId}/photo_${Date.now()}.jpg`);
      }
      if (biFile) {
        const biExt = (biFile.name.split('.').pop() || 'pdf').replace(/[^a-zA-Z0-9]/g, '');
        finalData.biUrl = await uploadFile(biFile, `employees/${empId}/bi_${Date.now()}.${biExt}`);
      }
      if (cvFile) {
        const cvExt = (cvFile.name.split('.').pop() || 'pdf').replace(/[^a-zA-Z0-9]/g, '');
        finalData.cvUrl = await uploadFile(cvFile, `employees/${empId}/cv_${Date.now()}.${cvExt}`);
      }

      await onSave(finalData, shouldGoBack);
      setPhotoFile(null);
      setBiFile(null);
      setCvFile(null);
      if (finalData.photoUrl) {
        setPhotoPreview(finalData.photoUrl);
      }
      return true;
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || 'Não foi possível guardar o colaborador. Tente novamente.');
      return false;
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
                const ok = await internalSave(false);
                if (ok) {
                  toast.success(employee ? "Alterações guardadas com sucesso." : "Registo salvo! Pode continuar a editar a ficha do funcionário.");
                }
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
                      error={errors.phone}
                      placeholder="Ex: +244 924 509 164 ou 922018397"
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
                    {jobRoles.length > 0 ? (
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                          Cargo / Função Estruturado *
                        </label>
                        <select
                          value={formData.jobRoleId || ''}
                          onChange={(e) => {
                            const roleObj = jobRoles.find((r) => r.id === e.target.value);
                            setFormData((prev) => ({
                              ...prev,
                              jobRoleId: e.target.value,
                              function: roleObj?.title || prev.function || '',
                              departmentId: roleObj?.departmentId || prev.departmentId,
                              department: roleObj?.departmentName || prev.department,
                              baseSalary:
                                !prev.baseSalary && roleObj?.suggestedBaseSalary
                                  ? roleObj.suggestedBaseSalary
                                  : prev.baseSalary,
                            }));
                          }}
                          className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none"
                        >
                          <option value="">-- Personalizado / Escrever abaixo --</option>
                          {jobRoles.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.title} {r.departmentName ? `(${r.departmentName})` : ''}
                            </option>
                          ))}
                        </select>
                        <input
                          name="function"
                          value={formData.function || ''}
                          onChange={handleChange}
                          placeholder="Título da função *"
                          className={`w-full mt-1.5 bg-slate-50 dark:bg-slate-900/50 border ${errors.function ? 'border-red-500' : 'border-slate-100 dark:border-slate-700'} rounded-xl p-2.5 text-sm text-slate-700 dark:text-slate-300 outline-none`}
                        />
                        {errors.function && <p className="text-[10px] text-red-500 font-bold">{errors.function}</p>}
                      </div>
                    ) : (
                      <FormInput
                        label="Cargo / Função *"
                        name="function"
                        value={formData.function || ''}
                        onChange={handleChange}
                        error={errors.function}
                        placeholder="Ex: Técnico de Refrigeração"
                      />
                    )}

                    {departments.length > 0 ? (
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                          Departamento
                        </label>
                        <select
                          value={formData.departmentId || ''}
                          onChange={(e) => {
                            const deptObj = departments.find((d) => d.id === e.target.value);
                            setFormData((prev) => ({
                              ...prev,
                              departmentId: e.target.value,
                              department: deptObj?.name || prev.department || '',
                            }));
                          }}
                          className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none"
                        >
                          <option value="">-- Selecionar Departamento --</option>
                          {departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                        <input
                          name="department"
                          value={formData.department || ''}
                          onChange={handleChange}
                          placeholder="Ou escreva o departamento..."
                          className="w-full mt-1.5 bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-2.5 text-sm text-slate-700 dark:text-slate-300 outline-none"
                        />
                      </div>
                    ) : (
                      <FormInput
                        label="Departamento"
                        name="department"
                        value={formData.department || ''}
                        onChange={handleChange}
                        placeholder="Ex: Assistência Técnica"
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <FormSelect
                      label="Estado Laboral"
                      name="status"
                      value={normalizeEmployeeStatus(formData.status)}
                      onChange={handleChange}
                      options={[
                        { value: 'activo', label: 'Ativo' },
                        { value: 'ferias', label: 'Em Férias' },
                        { value: 'licenca', label: 'Em Licença' },
                        { value: 'suspenso', label: 'Suspenso' },
                        { value: 'desligado', label: 'Desligado' },
                      ]}
                    />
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
                        { value: 'Técnico', label: 'Técnico' },
                        { value: 'Atendente', label: 'Atendente' },
                        { value: 'Financeiro', label: 'Financeiro' },
                        { value: 'RH', label: 'Recursos Humanos' },
                        { value: 'Gerente', label: 'Gerente' },
                        { value: 'Admin', label: 'Administrador' },
                      ]}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <FormInput
                      label="Data de Admissão"
                      name="admissionDate"
                      type="date"
                      value={formData.admissionDate || ''}
                      onChange={handleChange}
                    />
                    <FormInput
                      label="Fim Previsto do Contrato"
                      name="contractExpirationDate"
                      type="date"
                      value={formData.contractExpirationDate || ''}
                      onChange={handleChange}
                    />
                    <FormInput
                      label="Dias de Férias / Ano (LGT)"
                      name="annualVacationDays"
                      type="number"
                      value={formData.annualVacationDays ?? 22}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
                    <FormSelect
                      label="Horário / Escala de Trabalho"
                      name="workScheduleId"
                      value={formData.workScheduleId || ''}
                      onChange={handleChange}
                      options={[
                        { value: '', label: '-- Escala Padrão --' },
                        ...workSchedules.map((w) => ({ value: w.id, label: `${w.name} (${w.startTime}-${w.endTime})` }))
                      ]}
                    />
                    <FormSelect
                      label="Conta de Utilizador (Portal)"
                      name="userId"
                      value={formData.userId || ''}
                      onChange={handleChange}
                      options={[
                        { value: '', label: '-- Vincular por E-mail --' },
                        ...users.map((u) => ({ value: u.uid, label: `${u.name || u.email} (${u.role})` }))
                      ]}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <FormInput
                      label="NIF"
                      name="nif"
                      value={formData.nif || ''}
                      onChange={handleChange}
                      placeholder="NIF pessoal"
                    />
                    <FormInput
                      label="Nº INSS"
                      name="inssNumber"
                      value={formData.inssNumber || ''}
                      onChange={handleChange}
                      placeholder="Nº Segurança Social"
                    />
                    <FormInput
                      label="Banco / IBAN"
                      name="iban"
                      value={formData.iban || ''}
                      onChange={handleChange}
                      placeholder="AO06 0000 ..."
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <FormInput
                      label="Salário Base (Kz)"
                      name="baseSalary"
                      type="number"
                      value={formData.baseSalary || ''}
                      onChange={handleChange}
                      placeholder="Ex: 500000"
                    />
                    <FormInput
                      label="Subsídio Alimentação (Kz)"
                      name="foodSubsidy"
                      type="number"
                      value={formData.foodSubsidy || ''}
                      onChange={handleChange}
                      placeholder="Ex: 30000"
                    />
                    <FormInput
                      label="Subsídio Transporte (Kz)"
                      name="transportSubsidy"
                      type="number"
                      value={formData.transportSubsidy || ''}
                      onChange={handleChange}
                      placeholder="Ex: 20000"
                    />
                    <FormInput
                      label="Habitação / Outros Subsídios (Kz)"
                      name="otherSubsidies"
                      type="number"
                      value={formData.otherSubsidies || ''}
                      onChange={handleChange}
                      placeholder="Ex: 10000"
                    />
                  </div>

                  {(normalizeEmployeeStatus(formData.status) === 'desligado' || normalizeEmployeeStatus(formData.status) === 'suspenso') && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-red-500/5 border border-red-500/20">
                      <FormInput
                        label="Data de Desligamento / Suspensão"
                        name="terminationDate"
                        type="date"
                        value={formData.terminationDate || ''}
                        onChange={handleChange}
                      />
                      <FormInput
                        label="Motivo / Enquadramento"
                        name="terminationReason"
                        value={formData.terminationReason || ''}
                        onChange={handleChange}
                        placeholder="Ex: Fim de contrato, rescisão mútua..."
                      />
                    </div>
                  )}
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
