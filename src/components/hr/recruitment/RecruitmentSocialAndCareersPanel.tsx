import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Mail,
  MessageSquare,
  Save,
  Send,
  Share2,
  Sparkles,
} from "lucide-react";
import { collection, doc } from "firebase/firestore";
import {
  syncAddDoc as addDoc,
  syncSetDoc as setDoc,
} from "../../../lib/syncOperations";
import { auth, db } from "../../../firebase";
import { Card } from "../../../ui/Card";
import { Badge } from "../../../ui/Badge";
import { DenseTable } from "../../../ui/DenseTable";
import type {
  CompanyInfo,
  JobPosting,
  RecruitmentCampaign,
  RecruitmentCommunication,
  RecruitmentNotificationTemplate,
  SocialPlatform,
  SocialPublication,
} from "../../../types";
import {
  buildUtmTrackingUrl,
  DEFAULT_RECRUITMENT_NOTIFICATION_TEMPLATES,
  generateSocialCopyByPlatform,
} from "../../../lib/recruitmentUtils";

interface RecruitmentSocialAndCareersPanelProps {
  jobs: JobPosting[];
  campaigns: RecruitmentCampaign[];
  socialPublications: SocialPublication[];
  notificationTemplates: RecruitmentNotificationTemplate[];
  communications: RecruitmentCommunication[];
  companyInfo?: CompanyInfo;
  currentUserId: string;
  currentUserName: string;
  canManageCampaigns: boolean;
  canManageSettings: boolean;
  onLogAudit: (
    entityType: any,
    entityId: string,
    action: string,
    details?: string,
  ) => Promise<void>;
  showToast?: (
    msg: string,
    type?: "success" | "error" | "warning" | "info",
  ) => void;
}

const SOCIAL_CHANNELS: Array<{ id: SocialPlatform; label: string }> = [
  { id: "whatsapp", label: "WhatsApp" },
  { id: "facebook", label: "Facebook" },
  { id: "instagram", label: "Instagram" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "tiktok", label: "TikTok" },
  { id: "telegram", label: "Telegram" },
];

export const RecruitmentSocialAndCareersPanel: React.FC<
  RecruitmentSocialAndCareersPanelProps
> = ({
  jobs,
  campaigns,
  socialPublications,
  notificationTemplates,
  communications,
  companyInfo,
  currentUserId,
  currentUserName,
  canManageCampaigns,
  canManageSettings,
  onLogAudit,
  showToast,
}) => {
  const [innerTab, setInnerTab] = useState<
    "careers" | "social" | "notifications"
  >("social");
  const [intStatus, setIntStatus] = useState<any>(null);
  const [feedTestResult, setFeedTestResult] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Careers integration settings
  const [careersCfg, setCareersCfg] = useState({
    enabled: companyInfo?.careersIntegration?.enabled !== false,
    websiteBaseUrl:
      companyInfo?.careersIntegration?.websiteBaseUrl || "",
    autoPublishApprovedJobs: Boolean(
      companyInfo?.careersIntegration?.autoPublishApprovedJobs,
    ),
    allowSpontaneousApplications:
      companyInfo?.careersIntegration?.allowSpontaneousApplications !== false,
    requireConsentCheckbox:
      companyInfo?.careersIntegration?.requireConsentCheckbox !== false,
    retentionMonths: companyInfo?.careersIntegration?.retentionMonths || 24,
    whatsappPublicNumber:
      companyInfo?.careersIntegration?.whatsappPublicNumber ||
      companyInfo?.phone ||
      "",
  });

  // Social publisher form
  const publishedJobs = useMemo(
    () =>
      jobs.filter((j) =>
        ["publicada", "aprovada", "em_aprovacao"].includes(j.status),
      ),
    [jobs],
  );
  const [selectedJobId, setSelectedJobId] = useState(
    publishedJobs[0]?.id || jobs[0]?.id || "",
  );
  const [platform, setPlatform] = useState<SocialPlatform>("linkedin");
  const [utmMedium, setUtmMedium] = useState("social");
  const [utmCampaignName, setUtmCampaignName] = useState(
    `recrutamento-${new Date().toISOString().slice(0, 7)}`,
  );
  const [caption, setCaption] = useState("");
  const [ctaText, setCtaText] = useState("Candidatar-se agora");
  const [aiGeneratingCopy, setAiGeneratingCopy] = useState(false);

  // Template editor
  const mergedTemplates = useMemo(() => {
    const map = new Map<string, RecruitmentNotificationTemplate>();
    DEFAULT_RECRUITMENT_NOTIFICATION_TEMPLATES.forEach((t) =>
      map.set(t.eventKey, t),
    );
    notificationTemplates.forEach((t) => map.set(t.eventKey, t));
    return Array.from(map.values());
  }, [notificationTemplates]);

  const [editingTpl, setEditingTpl] =
    useState<RecruitmentNotificationTemplate | null>(null);

  useEffect(() => {
    const loadStatus = async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) return;
        const res = await fetch("/api/recruitment/integrations/status", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) setIntStatus(await res.json());
      } catch {
        // non-blocking
      }
    };
    loadStatus();
  }, []);

  const selectedJob = useMemo(
    () => jobs.find((j) => j.id === selectedJobId) || jobs[0],
    [jobs, selectedJobId],
  );

  const trackingUrl = useMemo(() => {
    const base = careersCfg.websiteBaseUrl.trim();
    if (!selectedJob || !base) return base;
    return buildUtmTrackingUrl(
      base,
      selectedJob.slug || selectedJob.id,
      {
        source: platform,
        medium: utmMedium || "social",
        campaign: utmCampaignName || selectedJob.code,
      },
    );
  }, [selectedJob, careersCfg.websiteBaseUrl, platform, utmMedium, utmCampaignName]);

  const handleGenerateCopy = () => {
    if (!selectedJob) return;
    const generated = generateSocialCopyByPlatform(
      selectedJob,
      platform,
      trackingUrl,
      companyInfo?.brandName || "AMA TEC",
    );
    setCaption(generated.caption);
    setCtaText(generated.ctaText);
  };

  const handleGenerateAiCopy = async () => {
    if (!selectedJob) return;
    setAiGeneratingCopy(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch("/api/ai/insights", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          type: "recruitment_job_copy",
          data: {
            title: selectedJob.title,
            department: selectedJob.departmentName,
            location: selectedJob.location,
            contractType: selectedJob.contractType,
            platform,
            trackingUrl,
            requirementsMandatory: selectedJob.requirementsMandatory,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Erro IA");
      setCaption(String(json.insights || "").trim());
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao gerar copy com IA.", "error");
    } finally {
      setAiGeneratingCopy(false);
    }
  };

  const handleCreateCampaignAndPublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob || !caption.trim()) {
      showToast?.("Selecione uma vaga e gere o texto de divulgação.", "warning");
      return;
    }

    setSaving(true);
    const nowIso = new Date().toISOString();
    try {
      // Create or reuse campaign
      const existingCamp = campaigns.find(
        (c) =>
          c.jobPostingId === selectedJob.id &&
          c.channel === platform &&
          c.utmCampaign === utmCampaignName.trim(),
      );
      let campaignId = existingCamp?.id;
      if (!campaignId) {
        const campRef = await addDoc(collection(db, "recruitment_campaigns"), {
          companyId: "amatec",
          name: `${selectedJob.code} · ${platform.toUpperCase()}`,
          jobPostingId: selectedJob.id,
          jobTitle: selectedJob.title,
          channel: platform,
          utmSource: platform,
          utmMedium: utmMedium || "social",
          utmCampaign: utmCampaignName.trim() || selectedJob.code,
          trackingUrl,
          clicksCount: 0,
          applicationsCount: 0,
          hiresCount: 0,
          status: "ativa",
          createdBy: currentUserId,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        campaignId = campRef.id;
      }

      const token = await auth.currentUser?.getIdToken();
      const res = await fetch("/api/recruitment/social/publish", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          jobPostingId: selectedJob.id,
          jobTitle: selectedJob.title,
          campaignId,
          platform,
          caption: caption.trim(),
          ctaText,
          trackingUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Erro ao registar divulgação.");

      if (json.status === "publicada") {
        showToast?.(
          `Vaga publicada via API oficial no ${platform.toUpperCase()}!`,
          "success",
        );
      } else if (json.status === "erro") {
        showToast?.(
          `Erro da API ${platform.toUpperCase()}: ${json.errorMessage}`,
          "warning",
        );
      } else {
        showToast?.(
          `Campanha UTM e texto prontos em modo assistido (API ${platform.toUpperCase()} sem token no servidor).`,
          "info",
        );
      }
    } catch (err: any) {
      showToast?.(err?.message || "Erro na divulgação.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCareersConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await setDoc(
        doc(db, "companies", "amatec"),
        { careersIntegration: careersCfg },
        { merge: true },
      );
      await onLogAudit(
        "careers_sync",
        "amatec",
        "careers_config_updated",
        careersCfg.websiteBaseUrl.trim()
          ? `Configuração Ama Tec Carreiras atualizada (${careersCfg.websiteBaseUrl.trim()})`
          : "Configuração Ama Tec Carreiras atualizada",
      );
      showToast?.("Configuração Ama Tec Carreiras guardada.", "success");
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao guardar configuração.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleTestFeed = async () => {
    try {
      const res = await fetch("/api/careers/jobs");
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Erro no feed");
      const baseUrl = careersCfg.websiteBaseUrl.trim();
      setFeedTestResult(
        `Feed operacional: ${json.total} vaga(s) publicada(s) e sanitizada(s)${baseUrl ? ` disponíveis para ${baseUrl}` : ""}.`,
      );
    } catch (err: any) {
      setFeedTestResult(`Erro ao testar feed: ${err?.message || err}`);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTpl) return;
    setSaving(true);
    try {
      await setDoc(
        doc(db, "recruitment_notification_templates", editingTpl.id),
        {
          ...editingTpl,
          companyId: "amatec",
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );
      showToast?.("Template de notificação atualizado.", "success");
      setEditingTpl(null);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao guardar template.", "error");
    } finally {
      setSaving(false);
    }
  };

  const getAssistedShareLink = (pub: SocialPublication) => {
    const encodedUrl = encodeURIComponent(pub.trackingUrl || "");
    const encodedText = encodeURIComponent(pub.caption || "");
    switch (pub.platform) {
      case "whatsapp":
        return `https://wa.me/?text=${encodedText}`;
      case "linkedin":
        return `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`;
      case "facebook":
        return `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
      case "telegram":
        return `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700 w-fit">
        <button
          type="button"
          onClick={() => setInnerTab("social")}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
            innerTab === "social"
              ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
              : "text-slate-500"
          }`}
        >
          <Share2 size={14} /> Divulgação & Redes Sociais
        </button>
        <button
          type="button"
          onClick={() => setInnerTab("careers")}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
            innerTab === "careers"
              ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
              : "text-slate-500"
          }`}
        >
          <Globe size={14} /> Ama Tec Carreiras (API Website)
        </button>
        <button
          type="button"
          onClick={() => setInnerTab("notifications")}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
            innerTab === "notifications"
              ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
              : "text-slate-500"
          }`}
        >
          <Mail size={14} /> Templates & Comunicações ({communications.length})
        </button>
      </div>

      {/* SOCIAL & UTM CAMPAIGNS */}
      {innerTab === "social" && (
        <div className="space-y-5">
          {/* Status grid */}
          {intStatus?.social && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {SOCIAL_CHANNELS.map((ch) => {
                const st = intStatus.social[ch.id];
                return (
                  <Card key={ch.id} className="p-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{ch.label}</span>
                      <Badge variant={st?.configured ? "success" : "neutral"}>
                        {st?.configured ? "API Oficial" : "Assistida"}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {st?.configured
                        ? "Publicação direta ativa"
                        : "Copy + UTM + Partilha"}
                    </p>
                  </Card>
                );
              })}
            </div>
          )}

          {canManageCampaigns && (
            <Card className="p-5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                Preparar Campanha UTM & Publicação em Redes Sociais
              </h3>
              <form
                onSubmit={handleCreateCampaignAndPublish}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Vaga
                    </label>
                    <select
                      value={selectedJobId}
                      onChange={(e) => setSelectedJobId(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
                      {jobs.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.code} · {j.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Rede / Canal
                    </label>
                    <select
                      value={platform}
                      onChange={(e) =>
                        setPlatform(e.target.value as SocialPlatform)
                      }
                      className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
                      {SOCIAL_CHANNELS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      UTM Medium
                    </label>
                    <input
                      type="text"
                      value={utmMedium}
                      onChange={(e) => setUtmMedium(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      UTM Campaign
                    </label>
                    <input
                      type="text"
                      value={utmCampaignName}
                      onChange={(e) => setUtmCampaignName(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 truncate">
                    <Link2 size={14} className="shrink-0 text-brand-accent" />
                    <span className="truncate font-mono">
                      {trackingUrl || "Sem URL de carreiras configurado"}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!trackingUrl}
                    onClick={() => {
                      if (!trackingUrl) return;
                      navigator.clipboard.writeText(trackingUrl);
                      showToast?.("Link UTM copiado.", "info");
                    }}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold shrink-0 flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Copy size={12} /> Copiar Link
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold">
                      Texto da Publicação ({platform.toUpperCase()})
                    </label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleGenerateCopy}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                      >
                        Gerar Copy Modelo
                      </button>
                      <button
                        type="button"
                        onClick={handleGenerateAiCopy}
                        disabled={aiGeneratingCopy}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold flex items-center gap-1"
                      >
                        <Sparkles size={12} />{" "}
                        {aiGeneratingCopy ? "A gerar..." : "Copy IA"}
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={5}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Clique em 'Gerar Copy Modelo' ou escreva a publicação da vaga..."
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving || !selectedJob}
                    className="px-4 py-2 rounded-xl bg-brand-accent text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Send size={14} />{" "}
                    {saving
                      ? "A processar..."
                      : "Publicar / Registar Divulgação"}
                  </button>
                </div>
              </form>
            </Card>
          )}

          {/* Publications History */}
          <Card className="p-0 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
              <h4 className="text-sm font-bold">
                Histórico de Divulgações & Campanhas UTM
              </h4>
            </div>
            <DenseTable
              columns={[
                {
                  header: "Vaga / Canal",
                  accessor: (p: SocialPublication) => (
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {p.jobTitle}
                      </p>
                      <p className="text-xs text-slate-400 uppercase">
                        {p.platform} ·{" "}
                        {p.mode === "api_oficial" ? "API Oficial" : "Assistida"}
                      </p>
                    </div>
                  ),
                },
                {
                  header: "Estado",
                  accessor: (p: SocialPublication) => (
                    <Badge
                      variant={
                        p.status === "publicada"
                          ? "success"
                          : p.status === "erro"
                            ? "error"
                            : "warning"
                      }
                    >
                      {p.status === "publicada"
                        ? "Publicada"
                        : p.status === "erro"
                          ? "Erro API"
                          : "Pronta para Partilha"}
                    </Badge>
                  ),
                },
                {
                  header: "Conversões (Campanha)",
                  accessor: (p: SocialPublication) => {
                    const camp = campaigns.find((c) => c.id === p.campaignId);
                    return (
                      <span className="text-xs tabular-nums text-slate-600 dark:text-slate-300">
                        {camp
                          ? `${camp.clicksCount} cliques · ${camp.applicationsCount} candidaturas · ${camp.hiresCount} contr.`
                          : "—"}
                      </span>
                    );
                  },
                },
                {
                  header: "Partilha Rápida",
                  accessor: (p: SocialPublication) => {
                    const link = getAssistedShareLink(p);
                    return (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(p.caption);
                            showToast?.("Texto copiado!", "info");
                          }}
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"
                        >
                          <Copy size={12} /> Copiar
                        </button>
                        {link && (
                          <a
                            href={link}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1"
                          >
                            Abrir <ExternalLink size={11} />
                          </a>
                        )}
                      </div>
                    );
                  },
                },
              ]}
              data={socialPublications}
            />
          </Card>
        </div>
      )}

      {/* AMA TEC CARREIRAS SETTINGS */}
      {innerTab === "careers" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card className="p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Integração Ama Tec Carreiras
            </h3>
            <form onSubmit={handleSaveCareersConfig} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  URL do Website Ama Tec Carreiras
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={careersCfg.websiteBaseUrl}
                  onChange={(e) =>
                    setCareersCfg((p) => ({
                      ...p,
                      websiteBaseUrl: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    WhatsApp Público
                  </label>
                  <input
                    type="text"
                    value={careersCfg.whatsappPublicNumber}
                    onChange={(e) =>
                      setCareersCfg((p) => ({
                        ...p,
                        whatsappPublicNumber: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Retenção Dados (Meses)
                  </label>
                  <input
                    type="number"
                    min={6}
                    max={60}
                    value={careersCfg.retentionMonths}
                    onChange={(e) =>
                      setCareersCfg((p) => ({
                        ...p,
                        retentionMonths: Number(e.target.value) || 24,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={careersCfg.enabled}
                    onChange={(e) =>
                      setCareersCfg((p) => ({ ...p, enabled: e.target.checked }))
                    }
                  />
                  Ativar receção automática de candidaturas pelo website
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={careersCfg.allowSpontaneousApplications}
                    onChange={(e) =>
                      setCareersCfg((p) => ({
                        ...p,
                        allowSpontaneousApplications: e.target.checked,
                      }))
                    }
                  />
                  Permitir candidaturas espontâneas
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={careersCfg.requireConsentCheckbox}
                    onChange={(e) =>
                      setCareersCfg((p) => ({
                        ...p,
                        requireConsentCheckbox: e.target.checked,
                      }))
                    }
                  />
                  Exigir consentimento explícito de tratamento de dados
                </label>
              </div>

              {canManageSettings && (
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-brand-accent text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Save size={14} /> Guardar Configuração
                </button>
              )}
            </form>
          </Card>

          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Endpoints Públicos & Gateways do Servidor
              </h3>
              <button
                type="button"
                onClick={handleTestFeed}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Testar Feed Público
              </button>
            </div>

            {feedTestResult && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
                {feedTestResult}
              </div>
            )}

            <div className="space-y-2 text-xs font-mono bg-slate-50 dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <p>GET /api/careers/jobs</p>
              <p>GET /api/careers/jobs/:slugOrId</p>
              <p>POST /api/careers/apply</p>
              <p>POST /api/careers/campaigns/track</p>
            </div>

            {intStatus && (
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900">
                  <span>Email (Resend)</span>
                  <Badge
                    variant={intStatus.email?.configured ? "success" : "warning"}
                  >
                    {intStatus.email?.configured
                      ? "Operacional"
                      : "Não configurado"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900">
                  <span>WhatsApp Cloud API</span>
                  <Badge
                    variant={
                      intStatus.whatsapp?.configured ? "success" : "warning"
                    }
                  >
                    {intStatus.whatsapp?.configured
                      ? "Operacional"
                      : "Não configurado"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900">
                  <span>Storage Privado de CVs</span>
                  <Badge
                    variant={
                      intStatus.storage?.configured ? "success" : "warning"
                    }
                  >
                    {intStatus.storage?.configured
                      ? "Operacional"
                      : "Não configurado"}
                  </Badge>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TEMPLATES & COMMUNICATIONS LOG */}
      {innerTab === "notifications" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {mergedTemplates.map((tpl) => (
              <Card key={tpl.eventKey} className="p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                      {tpl.name}
                    </span>
                    <Badge variant="info">{tpl.channel}</Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 line-clamp-2">
                    {tpl.subject}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingTpl({ ...tpl })}
                  className="text-xs font-semibold text-brand-accent text-left hover:underline"
                >
                  Editar Template
                </button>
              </Card>
            ))}
          </div>

          <Card className="p-0 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
              <h4 className="text-sm font-bold flex items-center gap-2">
                <MessageSquare size={15} /> Registo de Comunicações com Candidatos
              </h4>
            </div>
            <DenseTable
              columns={[
                {
                  header: "Candidato",
                  accessor: (c: RecruitmentCommunication) => (
                    <div>
                      <p className="text-sm font-semibold">{c.candidateName}</p>
                      <p className="text-xs text-slate-400">
                        {c.recipientEmail || c.recipientPhone || "—"}
                      </p>
                    </div>
                  ),
                },
                {
                  header: "Assunto / Evento",
                  accessor: (c: RecruitmentCommunication) => (
                    <div>
                      <p className="text-xs font-semibold">{c.subject}</p>
                      <p className="text-[11px] text-slate-400">
                        {c.eventKey} · {c.channel}
                      </p>
                    </div>
                  ),
                },
                {
                  header: "Estado Real",
                  accessor: (c: RecruitmentCommunication) => (
                    <Badge
                      variant={
                        c.status === "enviada"
                          ? "success"
                          : c.status === "parcial"
                            ? "warning"
                            : c.status === "falha"
                              ? "error"
                              : "neutral"
                      }
                    >
                      {c.status}
                    </Badge>
                  ),
                },
                {
                  header: "Data",
                  accessor: (c: RecruitmentCommunication) => (
                    <span className="text-xs tabular-nums text-slate-500">
                      {new Date(c.createdAt).toLocaleString("pt-PT")}
                    </span>
                  ),
                },
              ]}
              data={communications}
            />
          </Card>
        </div>
      )}

      {/* Template Edit Modal */}
      {editingTpl && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold">
              Editar Template — {editingTpl.name}
            </h3>
            <form onSubmit={handleSaveTemplate} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Canal Preferencial
                </label>
                <select
                  value={editingTpl.channel}
                  onChange={(e) =>
                    setEditingTpl((p) =>
                      p
                        ? {
                            ...p,
                            channel: e.target
                              .value as RecruitmentNotificationTemplate["channel"],
                          }
                        : p,
                    )
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <option value="ambos">Email + WhatsApp</option>
                  <option value="email">Apenas Email</option>
                  <option value="whatsapp">Apenas WhatsApp</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Assunto
                </label>
                <input
                  type="text"
                  required
                  value={editingTpl.subject}
                  onChange={(e) =>
                    setEditingTpl((p) =>
                      p ? { ...p, subject: e.target.value } : p,
                    )
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Mensagem (variáveis: {"{{nome}}"}, {"{{vaga}}"}, {"{{codigo}}"}, {"{{data}}"}, {"{{hora}}"}, {"{{local}}"})
                </label>
                <textarea
                  rows={4}
                  required
                  value={editingTpl.bodyTemplate}
                  onChange={(e) =>
                    setEditingTpl((p) =>
                      p ? { ...p, bodyTemplate: e.target.value } : p,
                    )
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingTpl(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-brand-accent text-white text-xs font-bold"
                >
                  Guardar Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
