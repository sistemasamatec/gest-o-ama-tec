import { safeOpen } from '../lib/utils';
import React, { useState } from "react";
import { motion } from "motion/react";
import { X, Mail, Phone, Shield, Copy, Check } from "lucide-react";
import { UserRole } from "../types";
import { db } from "../firebase";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { useAuth } from "../contexts/AuthContext";

interface InviteModalProps {
  onClose: () => void;
  showToast: (message: string, type?: "success" | "error") => void;
}

export function InviteModal({ onClose, showToast }: InviteModalProps) {
  const { currentUserData } = useAuth();
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<UserRole>("tecnico");
  const [loading, setLoading] = useState(false);
  const [generatedLink, setGeneratedLink] = useState("");
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      showToast("Insira um e-mail válido para criar o convite.", "error");
      return;
    }

    setLoading(true);
    try {
      const bytes = new Uint8Array(24);
      crypto.getRandomValues(bytes);
      const token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      const inviteId = `inv_${Date.now()}`;

      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 48); // 48h expiration

      const inviteData = {
        id: inviteId,
        email: cleanEmail,
        phone: phone.trim(),
        role,
        token,
        status: "pending",
        createdBy: currentUserData?.uid || "",
        createdAt: new Date().toISOString(),
        expiresAt: expiresAt.toISOString(),
      };

      await setDoc(doc(db, "invites", inviteId), inviteData);

      const link = `${window.location.origin}/invite/${token}`;
      setGeneratedLink(link);
      showToast("Convite criado com sucesso!", "success");

      if (phone) {
        const cleanPhone = phone.replace(/\D/g, "");
        // Optional prefix for Angola if not present, though wa.me works best with country code
        const countryCode = cleanPhone.startsWith("244") ? "" : "244";
        const formattedPhone = `${countryCode}${cleanPhone}`;

        const message = `Olá! Foste convidado para entrar no sistema de gestão Ama Tec. Clica no link para aceitar e criar a tua senha: ${link}`;
        const whatsappUrl = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
        safeOpen(whatsappUrl, "_blank");
      } else if (email) {
        const message = `Olá!\n\nFoste convidado para entrar no sistema de gestão Ama Tec.\nClica no link abaixo para aceitar o convite e criar a tua conta:\n\n${link}`;
        const mailtoUrl = `mailto:${email}?subject=${encodeURIComponent("Convite para Sistema ERP Ama Tec")}&body=${encodeURIComponent(message)}`;
        safeOpen(mailtoUrl, "_blank");
      }
    } catch (err) {
      console.error(err);
      showToast("Erro ao criar convite", "error");
    } finally {
      setLoading(false);
    }
  };

  const copyLink = () => {
    navigator.clipboard.writeText(generatedLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-md bg-white dark:bg-slate-800 rounded-3xl shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-700">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Convidar Utilizador
          </h2>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6">
          {!generatedLink ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">
                  E-mail *
                </label>
                <div className="relative">
                  <Mail
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    size={18}
                  />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="exemplo@email.com"
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:border-brand-accent outline-none transition-colors dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">
                  WhatsApp / Telefone (Opcional)
                </label>
                <div className="relative">
                  <Phone
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    size={18}
                  />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+244 9XX XXXXXX"
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:border-brand-accent outline-none transition-colors dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">
                  Função (Role)
                </label>
                <div className="relative">
                  <Shield
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    size={18}
                  />
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:border-brand-accent outline-none transition-colors appearance-none dark:text-white"
                  >
                    <option value="tecnico">Técnico</option>
                    <option value="caixa">Caixa</option>
                    <option value="gerente">Gerente</option>
                    <option value="financeiro">Financeiro</option>
                    <option value="vendedor">Vendedor</option>
                    <option value="admin">Administrador</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-brand-accent text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-brand-accent/90 transition-colors disabled:opacity-50 mt-6"
              >
                {loading ? "A processar..." : "Gerar Convite"}
              </button>
            </form>
          ) : (
            <div className="space-y-6 text-center">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check size={32} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                  Convite Gerado!
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Partilhe este link com o utilizador para ele poder criar a sua
                  conta e juntar-se à empresa.
                </p>
              </div>

              <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                <input
                  type="text"
                  value={generatedLink}
                  readOnly
                  className="bg-transparent flex-1 outline-none text-sm text-slate-700 dark:text-slate-300 min-w-0"
                />
                <button
                  onClick={copyLink}
                  className="p-2 shrink-0 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                  title="Copiar Link"
                >
                  {copied ? (
                    <Check size={16} className="text-emerald-500" />
                  ) : (
                    <Copy
                      size={16}
                      className="text-slate-500 dark:text-slate-400"
                    />
                  )}
                </button>
              </div>

              {phone && (
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <button
                    onClick={() => {
                      const cleanPhone = phone.replace(/\D/g, "");
                      const countryCode = cleanPhone.startsWith("244")
                        ? ""
                        : "244";
                      const formattedPhone = `${countryCode}${cleanPhone}`;
                      const message = `Olá! Foste convidado para entrar no sistema de gestão Ama Tec. Clica no link para aceitar e criar a tua senha: ${generatedLink}`;
                      safeOpen(
                        `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`,
                        "_blank",
                      );
                    }}
                    className="flex items-center justify-center gap-2 bg-[#25D366] text-white py-2 rounded-xl font-bold hover:bg-[#128C7E] transition-colors"
                  >
                    <Phone size={16} /> WhatsApp
                  </button>
                  <button
                    onClick={() => {
                      const cleanPhone = phone.replace(/\D/g, "");
                      // SMS links are tricky with body on some devices, but standard format is sms:{phone}?body={encodedString}
                      // Some iOS devices need sms:{phone}&body={encodedString} but modern ones resolve it.
                      const message = `Convite Ama Tec: ${generatedLink}`;
                      safeOpen(
                        `sms:${cleanPhone}?body=${encodeURIComponent(message)}`,
                        "_self",
                      );
                    }}
                    className="flex items-center justify-center gap-2 bg-indigo-600 text-white py-2 rounded-xl font-bold hover:bg-indigo-700 transition-colors"
                  >
                    <Mail size={16} /> Enviar SMS
                  </button>
                </div>
              )}

              <button
                onClick={onClose}
                className="w-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 py-3 rounded-xl font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors mt-4"
              >
                Fechar
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
