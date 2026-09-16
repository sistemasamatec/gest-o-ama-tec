import React, { useState } from "react";
import { Store, Plus, Pencil, Trash2, X, Check } from "lucide-react";
import { useAppStore } from "../store";
import { db } from "../firebase";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { Branch } from "../types";

interface BranchSettingsProps {
  darkMode: boolean;
  showToast: (msg: string, type?: "success" | "error") => void;
}

export function BranchSettings({ darkMode, showToast }: BranchSettingsProps) {
  const { branches } = useAppStore();
  const [isEditing, setIsEditing] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<Branch>>({});
  const [isSaving, setIsSaving] = useState(false);

  const handleAddNew = () => {
    setIsEditing("new");
    setFormData({
      name: "",
      code: "",
      province: "",
      city: "",
      address: "",
      phone: "",
      manager: "",
      status: "active",
    });
  };

  const handleEdit = (branch: Branch) => {
    setIsEditing(branch.id);
    setFormData(branch);
  };

  const handleDelete = async (id: string) => {
    if (confirm("Tem a certeza que pretende eliminar esta filial?")) {
      try {
        await deleteDoc(doc(db, "branches", id));
        showToast("Filial eliminada.");
      } catch (e) {
        showToast("Erro ao eliminar.", "error");
      }
    }
  };

  const handleSave = async () => {
    if (!formData.name || !formData.code) {
      showToast("Nome e Código são obrigatórios.", "error");
      return;
    }

    setIsSaving(true);
    try {
      const dataToSave = {
        name: formData.name,
        code: formData.code,
        province: formData.province || "",
        city: formData.city || "",
        address: formData.address || "",
        phone: formData.phone || "",
        manager: formData.manager || "",
        status: formData.status || "active",
        updatedAt: serverTimestamp(),
      };

      if (isEditing === "new") {
        await addDoc(collection(db, "branches"), {
          ...dataToSave,
          createdAt: serverTimestamp(),
        });
        showToast("Filial criada com sucesso!");
      } else if (isEditing) {
        await updateDoc(doc(db, "branches", isEditing), dataToSave);
        showToast("Filial atualizada!");
      }
      setIsEditing(null);
    } catch (e) {
      showToast("Erro ao guardar filial.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className={`p-6 rounded-3xl border ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"} space-y-6 shadow-sm md:col-span-2`}
    >
      <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-brand-accent/10 text-brand-accent rounded-xl">
            <Store size={20} />
          </div>
          <h3
            className={`font-black uppercase text-xs tracking-widest ${darkMode ? "text-white" : "text-slate-900"}`}
          >
            Filiais e Unidades
          </h3>
        </div>
        {!isEditing && (
          <button
            onClick={handleAddNew}
            className="bg-brand-accent text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 hover:bg-brand-accent/90 transition-colors"
          >
            <Plus size={14} /> Adicionar
          </button>
        )}
      </div>

      <div className="space-y-4">
        {isEditing && (
          <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <input
                type="text"
                placeholder="Nome da Filial *"
                value={formData.name || ""}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                className="px-3 py-2 rounded-lg border bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-sm outline-none w-full"
              />
              <input
                type="text"
                placeholder="Código (Ex: LDA) *"
                value={formData.code || ""}
                onChange={(e) =>
                  setFormData({ ...formData, code: e.target.value })
                }
                className="px-3 py-2 rounded-lg border bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-sm outline-none w-full"
              />
              <input
                type="text"
                placeholder="Província"
                value={formData.province || ""}
                onChange={(e) =>
                  setFormData({ ...formData, province: e.target.value })
                }
                className="px-3 py-2 rounded-lg border bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-sm outline-none w-full"
              />
              <input
                type="text"
                placeholder="Cidade"
                value={formData.city || ""}
                onChange={(e) =>
                  setFormData({ ...formData, city: e.target.value })
                }
                className="px-3 py-2 rounded-lg border bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-sm outline-none w-full"
              />
              <input
                type="text"
                placeholder="Endereço"
                value={formData.address || ""}
                onChange={(e) =>
                  setFormData({ ...formData, address: e.target.value })
                }
                className="px-3 py-2 rounded-lg border bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-sm outline-none w-full col-span-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setIsEditing(null)}
                className="px-3 py-1.5 text-xs font-bold text-slate-500 hover:text-slate-700"
              >
                Cancelar
              </button>
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="px-4 py-1.5 text-xs font-bold bg-brand-accent text-white rounded-lg flex items-center gap-1"
              >
                <Check size={14} /> Guardar
              </button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          {branches.map((b) => (
            <div
              key={b.id}
              className="flex items-center justify-between p-3 border border-slate-100 dark:border-slate-800 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                  {b.name}{" "}
                  <span className="text-[10px] text-brand-accent px-2 py-0.5 bg-brand-accent/10 rounded-full ml-2">
                    {b.code}
                  </span>
                </h4>
                <p className="text-xs text-slate-500">
                  {b.address} {b.city ? `- ${b.city}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleEdit(b)}
                  className="p-1.5 text-slate-400 hover:text-brand-accent"
                >
                  <Pencil size={14} />
                </button>
                <button
                  onClick={() => handleDelete(b.id)}
                  className="p-1.5 text-slate-400 hover:text-red-500"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
          {branches.length === 0 && !isEditing && (
            <p className="text-center text-sm text-slate-500 py-4">
              Nenhuma filial configurada. Os dados atuais estão associados à
              matriz.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
