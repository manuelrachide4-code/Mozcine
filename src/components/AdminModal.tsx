import React, { useEffect, useState } from 'react';
import {
  Crown,
  X,
  ShieldAlert,
  Wrench,
  Megaphone,
  UserX,
  CheckCircle2,
  Plus,
  Trash2,
  PhoneCall,
  MessageCircle,
  Lock,
  LogOut,
  Users,
  Power,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  Clock,
  ArrowLeft,
  Search,
  RefreshCw,
  UserPlus
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  ROOT_ADMIN_EMAIL,
  OFFICIAL_SUPPORT_PHONE,
  fetchAllRegisteredUsers,
  getSavedPlanRequests,
  hasFirebaseAdminSession,
  isAdminEmail,
  isRootAdminEmail,
  loginWithGooglePopup,
  savePlatformSettings,
  setUserAdminRole,
  setUserBanState,
  setUserVipPlanValidation,
  type CineflixUserProfile,
  type PlatformAd,
  type PlatformSettings,
  type SubscriptionPlanRequest
} from '../services/firebase';
import {
  formatRemainingDaysLabel,
  getPlanById,
  SUBSCRIPTION_PLANS,
  SUPPORT_WHATSAPP_DISPLAY,
  type SubscriptionPlanId
} from '../utils/plansLogic';

export function formatSupportWhatsAppUrl(phone: string, text?: string): string {
  const digits = (phone || OFFICIAL_SUPPORT_PHONE).replace(/\D+/g, '');
  const cleanDigits = digits || '258846658577';
  const msg = encodeURIComponent(
    text || 'Olá Suporte CINEFLIX PRO, preciso de atendimento.'
  );
  return `https://wa.me/${cleanDigits}?text=${msg}`;
}

interface AdminModalProps {
  currentUser: CineflixUserProfile | null;
  settings: PlatformSettings;
  planRequests?: SubscriptionPlanRequest[];
  onClose: () => void;
  onUpdateSettings: (next: PlatformSettings) => void;
  onUpdatePlanRequests?: (next: SubscriptionPlanRequest[]) => void;
  onAdminAuthRefresh?: (profile: CineflixUserProfile) => void;
}

export const AdminModal: React.FC<AdminModalProps> = ({
  currentUser,
  settings,
  planRequests: externalPlanRequests,
  onClose,
  onUpdateSettings,
  onUpdatePlanRequests,
  onAdminAuthRefresh
}) => {
  const [activeTab, setActiveTab] = useState<
    'users' | 'plans' | 'maintenance' | 'ads'
  >('users');
  const [userSearchQuery, setUserSearchQuery] = useState<string>('');
  const [userFilterMode, setUserFilterMode] = useState<
    'all' | 'vip' | 'admins' | 'banned'
  >('all');
  const [isCloudAdminReady, setIsCloudAdminReady] = useState<boolean>(() =>
    hasFirebaseAdminSession(settings)
  );
  const isRootMaster = isRootAdminEmail(currentUser?.email);

  const [localPlanRequests, setLocalPlanRequests] = useState<
    SubscriptionPlanRequest[]
  >(() => externalPlanRequests || getSavedPlanRequests());
  const planRequests = externalPlanRequests ?? localPlanRequests;
  const [planEmailInput, setPlanEmailInput] = useState<string>('');
  const [selectedPlanToGrant, setSelectedPlanToGrant] =
    useState<SubscriptionPlanId>('mensal');
  const [promoteAdminEmailInput, setPromoteAdminEmailInput] =
    useState<string>('');

  const [maintenanceMode, setMaintenanceMode] = useState<boolean>(
    settings.maintenanceMode
  );
  const [maintenanceMessage, setMaintenanceMessage] = useState<string>(
    settings.maintenanceMessage
  );
  const [supportPhone, setSupportPhone] = useState<string>(
    settings.supportPhone || OFFICIAL_SUPPORT_PHONE
  );

  // Ad creation state
  const [adTitle, setAdTitle] = useState<string>('');
  const [adDescription, setAdDescription] = useState<string>('');
  const [adBadge, setAdBadge] = useState<string>('PATROCINADO');
  const [adCtaLabel, setAdCtaLabel] = useState<string>('Falar no Suporte');
  const [adCtaUrl, setAdCtaUrl] = useState<string>(
    formatSupportWhatsAppUrl(settings.supportPhone || OFFICIAL_SUPPORT_PHONE)
  );
  const [adImageUrl, setAdImageUrl] = useState<string>('');

  // User ban state
  const [registeredUsers, setRegisteredUsers] = useState<CineflixUserProfile[]>(
    []
  );
  const [isRefreshingUsers, setIsRefreshingUsers] = useState<boolean>(false);
  const [banEmailInput, setBanEmailInput] = useState<string>('');
  const [banReasonInput, setBanReasonInput] = useState<string>(
    'Violação dos Termos de Uso da plataforma CINEFLIX PRO.'
  );

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const refreshUsersList = () => {
    setIsRefreshingUsers(true);
    setIsCloudAdminReady(hasFirebaseAdminSession(settings));
    fetchAllRegisteredUsers()
      .then((list) => setRegisteredUsers(list))
      .catch(() => {})
      .finally(() => setIsRefreshingUsers(false));
  };

  useEffect(() => {
    refreshUsersList();
  }, [
    settings.bannedEmails,
    settings.adminEmails,
    planRequests,
    currentUser?.uid
  ]);

  // Guard: Only root admin or delegated admins can access this view
  if (!isAdminEmail(currentUser?.email, settings)) {
    return null;
  }

  const handleConnectGoogleAdmin = async () => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const profile = await loginWithGooglePopup(
        currentUser?.watchlistIds || []
      );
      if (onAdminAuthRefresh) {
        onAdminAuthRefresh(profile);
      }
      const ready = hasFirebaseAdminSession(settings);
      setIsCloudAdminReady(ready);
      if (ready) {
        await savePlatformSettings(settings);
        refreshUsersList();
        showTempFeedback(
          'Sessão Google Firebase conectada! Todos os usuários e alterações agora sincronizam na nuvem.'
        );
      } else {
        setErrorMsg(
          `Faça login com uma conta Google administradora (${ADMIN_EMAIL} ou ADM autorizado) para sincronizar na nuvem.`
        );
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Não foi possível concluir o login Google no pop-up. Verifique se pop-ups estão permitidos.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const showTempFeedback = (msg: string) => {
    setFeedback(msg);
    setErrorMsg(null);
    window.setTimeout(() => setFeedback(null), 4000);
  };

  const applyPlanRequestsUpdate = (next: SubscriptionPlanRequest[]) => {
    setLocalPlanRequests(next);
    if (onUpdatePlanRequests) {
      onUpdatePlanRequests(next);
    }
  };

  const handleActivatePlanByEmailForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = planEmailInput.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Digite um e-mail válido para ativar o plano VIP.');
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const matchedUser = registeredUsers.find(
        (u) => u.email.toLowerCase() === cleanEmail
      );
      const next = await setUserVipPlanValidation({
        email: cleanEmail,
        planId: selectedPlanToGrant,
        approved: true,
        uid: matchedUser?.uid,
        currentRequests: planRequests
      });
      applyPlanRequestsUpdate(next);
      setPlanEmailInput('');
      const plan = getPlanById(selectedPlanToGrant);
      showTempFeedback(
        `${plan.title} (${plan.priceFormatted}) ATIVADO para ${cleanEmail}!`
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao ativar plano VIP.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePlanRequest = async (
    req: SubscriptionPlanRequest,
    approve: boolean
  ) => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const matchedUser = registeredUsers.find(
        (u) => u.email.toLowerCase() === req.userEmail.toLowerCase()
      );
      const next = await setUserVipPlanValidation({
        email: req.userEmail,
        planId: req.planId,
        approved: approve,
        uid: matchedUser?.uid || (req.userId !== 'guest' ? req.userId : undefined),
        requestId: req.id,
        currentRequests: planRequests
      });
      applyPlanRequestsUpdate(next);
      showTempFeedback(
        approve
          ? `Plano ${req.planBadge} ATIVADO para ${req.userEmail}!`
          : `Plano VIP de ${req.userEmail} revogado.`
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao atualizar plano VIP.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handlePromoteAdminByEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isRootMaster) {
      setErrorMsg(
        `Apenas o Administrador Principal (${ROOT_ADMIN_EMAIL}) pode promover ou remover administradores.`
      );
      return;
    }
    const cleanEmail = promoteAdminEmailInput.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Digite um e-mail válido para promover a Administrador.');
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const matchedUser = registeredUsers.find(
        (u) => u.email.toLowerCase() === cleanEmail
      );
      const updated = await setUserAdminRole({
        email: cleanEmail,
        uid: matchedUser?.uid,
        isAdmin: true,
        currentSettings: settings
      });
      onUpdateSettings(updated);
      setPromoteAdminEmailInput('');
      refreshUsersList();
      showTempFeedback(
        `${cleanEmail} foi promovido(a) a Administrador (ADM)! O botão ADM já está disponível para essa conta.`
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Erro ao promover usuário a Administrador.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleUserAdminRole = async (
    email: string,
    uid?: string,
    currentlyAdmin?: boolean
  ) => {
    if (!isRootMaster) {
      setErrorMsg(
        `Apenas o Administrador Principal (${ROOT_ADMIN_EMAIL}) pode alterar cargos de ADM.`
      );
      return;
    }
    if (isRootAdminEmail(email)) return;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const updated = await setUserAdminRole({
        email,
        uid,
        isAdmin: !currentlyAdmin,
        currentSettings: settings
      });
      onUpdateSettings(updated);
      refreshUsersList();
      showTempFeedback(
        !currentlyAdmin
          ? `${email} agora é Administrador (ADM) da plataforma!`
          : `Permissão de Administrador removida de ${email}.`
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Erro ao atualizar permissão de Administrador.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveMaintenanceAndSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const updated = await savePlatformSettings({
        ...settings,
        maintenanceMode,
        maintenanceMessage:
          maintenanceMessage.trim() ||
          'Estamos em manutenção programada para melhorias. Voltamos em breve!',
        supportPhone: supportPhone.trim() || OFFICIAL_SUPPORT_PHONE
      });
      onUpdateSettings(updated);
      showTempFeedback(
        maintenanceMode
          ? 'Modo Manutenção ATIVADO para usuários normais!'
          : 'Configurações de Manutenção e Suporte salvas com sucesso!'
      );
    } catch {
      setErrorMsg('Erro ao salvar configurações.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleMaintenanceQuick = async () => {
    const nextState = !maintenanceMode;
    setMaintenanceMode(nextState);
    setIsSaving(true);
    try {
      const updated = await savePlatformSettings({
        ...settings,
        maintenanceMode: nextState,
        maintenanceMessage,
        supportPhone
      });
      onUpdateSettings(updated);
      showTempFeedback(
        nextState
          ? 'Modo Manutenção ATIVADO para visitantes e usuários normais!'
          : 'Modo Manutenção DESATIVADO — Site liberado para todos!'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddAdvertisement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adTitle.trim() || !adDescription.trim()) {
      setErrorMsg('Preencha o título e a descrição do anúncio.');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const newAd: PlatformAd = {
        id: `ad-${Date.now()}`,
        title: adTitle.trim(),
        description: adDescription.trim(),
        badgeText: adBadge.trim() || 'DESTAQUE',
        ctaLabel: adCtaLabel.trim() || 'Saiba Mais',
        ctaUrl:
          adCtaUrl.trim() ||
          formatSupportWhatsAppUrl(supportPhone || OFFICIAL_SUPPORT_PHONE),
        imageUrl: adImageUrl.trim() || undefined,
        active: true,
        createdAt: new Date().toISOString()
      };

      const updated = await savePlatformSettings({
        ...settings,
        ads: [newAd, ...(settings.ads || [])]
      });
      onUpdateSettings(updated);
      setAdTitle('');
      setAdDescription('');
      setAdImageUrl('');
      showTempFeedback('Anúncio publicado com sucesso na plataforma!');
    } catch {
      setErrorMsg('Não foi possível publicar o anúncio.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleAdActive = async (adId: string) => {
    const nextAds = settings.ads.map((ad) =>
      ad.id === adId ? { ...ad, active: !ad.active } : ad
    );
    const updated = await savePlatformSettings({
      ...settings,
      ads: nextAds
    });
    onUpdateSettings(updated);
  };

  const handleDeleteAd = async (adId: string) => {
    const nextAds = settings.ads.filter((ad) => ad.id !== adId);
    const updated = await savePlatformSettings({
      ...settings,
      ads: nextAds
    });
    onUpdateSettings(updated);
    showTempFeedback('Anúncio removido.');
  };

  const handleBanByEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmail = banEmailInput.trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes('@')) {
      setErrorMsg('Digite um e-mail válido para banir.');
      return;
    }
    if (isAdminEmail(targetEmail, settings)) {
      setErrorMsg(
        'Você não pode banir um administrador ativo. Remova o cargo ADM antes.'
      );
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const matchedUser = registeredUsers.find(
        (u) => u.email.toLowerCase() === targetEmail
      );
      const updated = await setUserBanState({
        email: targetEmail,
        uid: matchedUser?.uid,
        isBanned: true,
        reason: banReasonInput,
        currentSettings: settings
      });
      onUpdateSettings(updated);
      setBanEmailInput('');
      showTempFeedback(`Usuário ${targetEmail} foi BANIDO com sucesso!`);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao banir usuário.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleBanUser = async (
    email: string,
    uid?: string,
    currentlyBanned?: boolean
  ) => {
    if (isAdminEmail(email, settings)) return;
    setIsSaving(true);
    try {
      const updated = await setUserBanState({
        email,
        uid,
        isBanned: !currentlyBanned,
        reason: banReasonInput,
        currentSettings: settings
      });
      onUpdateSettings(updated);
      showTempFeedback(
        !currentlyBanned
          ? `Conta ${email} foi BANIDA.`
          : `Conta ${email} foi DESBANIDA e restaurada.`
      );
    } finally {
      setIsSaving(false);
    }
  };

  const filteredUsers = registeredUsers.filter((u) => {
    const emailLower = (u.email || '').toLowerCase();
    const isBanned =
      Boolean(u.isBanned) || settings.bannedEmails.includes(emailLower);
    const isVip = u.plan === 'VIP 7 DIAS' || u.plan === 'VIP MENSAL';
    const isAdm =
      isAdminEmail(emailLower, settings) || u.role === 'admin';
    if (userFilterMode === 'vip' && !isVip) return false;
    if (userFilterMode === 'admins' && !isAdm) return false;
    if (userFilterMode === 'banned' && !isBanned) return false;
    const q = userSearchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      u.displayName.toLowerCase().includes(q) ||
      emailLower.includes(q) ||
      (u.plan || '').toLowerCase().includes(q)
    );
  });

  const handleQuickGrantUserPlan = async (
    user: CineflixUserProfile,
    planId: SubscriptionPlanId
  ) => {
    if (!user.email) return;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const next = await setUserVipPlanValidation({
        email: user.email,
        planId,
        approved: true,
        uid: user.uid,
        currentRequests: planRequests
      });
      applyPlanRequestsUpdate(next);
      refreshUsersList();
      const plan = getPlanById(planId);
      showTempFeedback(
        `${plan.title} (${plan.priceFormatted}) ATIVADO para ${user.email}!`
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao ativar plano VIP.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const pendingPlansCount = planRequests.filter(
    (r) => r.status === 'pending'
  ).length;
  const delegatedAdmins = settings.adminEmails || [];

  return (
    <section
      aria-label="Painel Administrativo CINEFLIX PRO"
      className="max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8"
    >
      <div className="w-full rounded-3xl overflow-hidden bg-[#10121C] border border-red-500/30 shadow-[0_25px_100px_rgba(229,9,20,0.2)]">
        {/* Top Admin Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 sm:px-7 py-5 border-b border-white/10 bg-gradient-to-r from-[#240406] via-[#10121C] to-[#07080D]">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#E50914] to-[#B20710] flex items-center justify-center text-white shadow-[0_0_20px_rgba(229,9,20,0.5)] shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black text-white">
                  Painel Administrativo (ADM)
                </h1>
                <span className="px-2.5 py-0.5 text-[10px] font-black uppercase bg-red-500/20 text-red-300 border border-red-500/40 rounded">
                  {isRootMaster
                    ? `Master ${ROOT_ADMIN_EMAIL}`
                    : `Admin ${currentUser?.email || ''}`}
                </span>
                {isCloudAdminReady ? (
                  <span className="px-2.5 py-0.5 text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Google Firebase Conectado
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 text-[10px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded">
                    Modo Local
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400 mt-0.5 truncate">
                Todos os Usuários ({registeredUsers.length}), Administradores ({delegatedAdmins.length + 1}), Planos VIP (100 MT / 319 MT), Manutenção, Anúncios e Suporte ({supportPhone})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleConnectGoogleAdmin}
              disabled={isSaving}
              className={`px-4 py-2.5 rounded-xl font-black text-xs inline-flex items-center gap-2 transition-all cursor-pointer ${
                isCloudAdminReady
                  ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40'
                  : 'bg-white hover:bg-zinc-200 text-black shadow-lg'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {isCloudAdminReady
                  ? 'Trocar / Reconectar Google'
                  : 'Entrar com Google (Admin)'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Voltar ao Catálogo"
              className="px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-[#E50914] text-zinc-200 hover:text-white border border-white/10 font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar ao Catálogo</span>
            </button>
          </div>
        </div>

        {/* Admin Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 px-5 sm:px-7 py-3.5 bg-[#07080D]/60 border-b border-white/[0.07]">
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'users'
                ? 'bg-[#E50914] text-white shadow-[0_0_15px_rgba(229,9,20,0.4)]'
                : 'bg-zinc-900 text-zinc-300 hover:text-white border border-white/10'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>
              Todos os Usuários ({registeredUsers.length})
              {settings.bannedEmails.length > 0
                ? ` • ${settings.bannedEmails.length} banidos`
                : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('plans')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'plans'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-black shadow-[0_0_15px_rgba(245,158,11,0.4)]'
                : 'bg-zinc-900 text-amber-300 hover:text-white border border-amber-500/30'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            <span>
              Planos VIP (100/319 MT)
              {pendingPlansCount > 0 ? ` • ${pendingPlansCount} pendentes` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('maintenance')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'maintenance'
                ? 'bg-[#E50914] text-white shadow-[0_0_15px_rgba(229,9,20,0.4)]'
                : 'bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Modo Manutenção & Suporte</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ads')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'ads'
                ? 'bg-[#E50914] text-white shadow-[0_0_15px_rgba(229,9,20,0.4)]'
                : 'bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>Anúncios ({settings.ads.length})</span>
          </button>
        </div>

        {/* Cloud Sync Status Banner if running on local fallback admin session */}
        {!isCloudAdminReady && (
          <div className="mx-5 sm:mx-7 mt-5 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs sm:text-sm text-amber-200 leading-relaxed">
                <strong className="text-amber-300">Modo Local Ativo:</strong>{' '}
                Conecte sua conta Google (<strong className="text-white">{ADMIN_EMAIL}</strong>) para puxar todos os usuários cadastrados na nuvem Firebase e salvar alterações globalmente.
              </p>
            </div>
            <button
              type="button"
              onClick={handleConnectGoogleAdmin}
              disabled={isSaving}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Conectar Google Firebase
            </button>
          </div>
        )}

        {/* Status Toast */}
        {(feedback || errorMsg) && (
          <div className="px-5 sm:px-7 pt-4">
            {feedback && (
              <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs font-semibold text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{feedback}</span>
              </div>
            )}
            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-xs font-semibold text-red-300">
                {errorMsg}
              </div>
            )}
          </div>
        )}

        {/* Full-Tab Body Content (No cramped modal height limit) */}
        <div className="p-5 sm:p-7 space-y-6">
          {activeTab === 'plans' && (
            <div className="space-y-6">
              <form
                onSubmit={handleActivatePlanByEmailForm}
                className="p-5 rounded-2xl bg-gradient-to-br from-[#231406] via-zinc-900 to-zinc-950 border border-amber-500/40 space-y-4 shadow-[0_10px_35px_rgba(245,158,11,0.12)]"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-amber-500 text-black text-[10px] font-black uppercase tracking-wider">
                      Planos VIP • 100 MT / 319 MT
                    </span>
                    <h3 className="text-sm sm:text-base font-black text-white">
                      Ativar Assinatura VIP por E-mail
                    </h3>
                  </div>
                  <p className="text-xs text-zinc-300 mt-1">
                    Após receber o comprovativo de pagamento no WhatsApp (
                    <strong className="text-emerald-400">
                      {SUPPORT_WHATSAPP_DISPLAY}
                    </strong>
                    ), selecione o plano e ative imediatamente para o cliente.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-5">
                    <label
                      htmlFor="plan-admin-email"
                      className="block text-[11px] font-bold text-zinc-300 mb-1"
                    >
                      E-mail do Assinante
                    </label>
                    <input
                      id="plan-admin-email"
                      type="email"
                      required
                      placeholder="cliente@gmail.com"
                      value={planEmailInput}
                      onChange={(e) => setPlanEmailInput(e.target.value)}
                      className="w-full px-4 py-2.5 text-xs sm:text-sm bg-zinc-950 border border-zinc-700 rounded-xl text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="plan-admin-select"
                      className="block text-[11px] font-bold text-zinc-300 mb-1"
                    >
                      Plano Contratado
                    </label>
                    <select
                      id="plan-admin-select"
                      value={selectedPlanToGrant}
                      onChange={(e) =>
                        setSelectedPlanToGrant(
                          e.target.value as SubscriptionPlanId
                        )
                      }
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-zinc-950 border border-zinc-700 rounded-xl text-white focus:outline-none focus:border-amber-500"
                    >
                      {SUBSCRIPTION_PLANS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} — {p.priceFormatted} ({p.durationLabel})
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={isSaving}
                    className="sm:col-span-3 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Crown className="w-4 h-4 shrink-0" />
                    <span>Ativar VIP</span>
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-zinc-300 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <span>Pedidos de Planos VIP ({planRequests.length})</span>
                </h4>

                {planRequests.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-zinc-900/50 border border-white/10 text-center space-y-1.5">
                    <p className="text-xs sm:text-sm font-bold text-white">
                      Nenhum pedido de plano registrado ainda
                    </p>
                    <p className="text-xs text-zinc-400">
                      Quando um usuário solicitar o Passe 7 Dias (100 MT) ou Mensal (319 MT), o pedido aparecerá aqui para validação rápida.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {planRequests.map((req) => {
                      const isApproved = req.status === 'approved';
                      const replyUrl = formatSupportWhatsAppUrl(
                        req.userPhone &&
                          req.userPhone.replace(/\D+/g, '').length >= 8
                          ? req.userPhone
                          : supportPhone,
                        `Olá ${req.userName}! Seu plano ${req.planBadge} (${req.priceMT} MT) no CINEFLIX PRO foi ATIVADO! Bom proveito.`
                      );
                      return (
                        <div
                          key={req.id}
                          className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
                            isApproved
                              ? 'bg-emerald-950/25 border-emerald-500/40'
                              : 'bg-zinc-900/80 border-amber-500/40'
                          }`}
                        >
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`px-2 py-0.5 text-[10px] font-black uppercase rounded ${
                                  isApproved
                                    ? 'bg-emerald-500 text-black'
                                    : 'bg-amber-500 text-black'
                                }`}
                              >
                                {isApproved
                                  ? `ATIVO • ${formatRemainingDaysLabel(
                                      req.expiresAt
                                    )}`
                                  : 'AGUARDANDO PAGAMENTO'}
                              </span>
                              <span className="px-2 py-0.5 text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded">
                                {req.planBadge} ({req.priceMT} MT)
                              </span>
                              <span className="text-sm font-black text-white">
                                {req.userName}
                              </span>
                              <span className="text-xs font-bold text-amber-300">
                                ({req.userEmail})
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                              <span>
                                Contacto:{' '}
                                <strong className="text-zinc-200">
                                  {req.userPhone || 'WhatsApp'}
                                </strong>
                              </span>
                              <span>•</span>
                              <span>
                                Pagamento:{' '}
                                <strong className="text-zinc-200">
                                  {req.paymentMethod}
                                </strong>
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <a
                              href={replyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-emerald-300 font-bold text-xs inline-flex items-center gap-1.5"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </a>

                            {isApproved ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleTogglePlanRequest(req, false)
                                }
                                disabled={isSaving}
                                className="px-3.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white border border-red-500/40 font-bold text-xs cursor-pointer"
                              >
                                Revogar VIP
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  handleTogglePlanRequest(req, true)
                                }
                                disabled={isSaving}
                                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Crown className="w-3.5 h-3.5" />
                                <span>Ativar Plano</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'maintenance' && (
            <form
              onSubmit={handleSaveMaintenanceAndSupport}
              className="space-y-5"
            >
              {/* Instant Maintenance Toggle Card */}
              <div
                className={`p-5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-all ${
                  maintenanceMode
                    ? 'bg-amber-500/10 border-amber-500/40'
                    : 'bg-zinc-900/70 border-white/10'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        maintenanceMode
                          ? 'bg-amber-400 animate-pulse'
                          : 'bg-emerald-400'
                      }`}
                    />
                    <h3 className="text-sm sm:text-base font-black text-white">
                      {maintenanceMode
                        ? 'Modo Manutenção ATIVO (Visitantes Bloqueados)'
                        : 'Site Online Normalmente para Todos os Usuários'}
                    </h3>
                  </div>
                  <p className="text-xs text-zinc-400 max-w-xl">
                    Quando ativado, todos os usuários normais verão a tela de
                    manutenção com o botão de suporte ({supportPhone}). Como
                    administrador ({ADMIN_EMAIL}), você continua com acesso total.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleToggleMaintenanceQuick}
                  disabled={isSaving}
                  className={`px-5 py-2.5 rounded-xl font-bold text-xs inline-flex items-center gap-2 shrink-0 transition-all cursor-pointer ${
                    maintenanceMode
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-black'
                      : 'bg-amber-500 hover:bg-amber-400 text-black'
                  }`}
                >
                  <Power className="w-4 h-4" />
                  <span>
                    {maintenanceMode
                      ? 'Desativar Manutenção'
                      : 'Ativar Modo Manutenção'}
                  </span>
                </button>
              </div>

              <div>
                <label
                  htmlFor="admin-maint-msg"
                  className="block text-xs font-bold text-zinc-300 mb-1.5"
                >
                  Mensagem Exibida na Tela de Manutenção
                </label>
                <textarea
                  id="admin-maint-msg"
                  rows={3}
                  value={maintenanceMessage}
                  onChange={(e) => setMaintenanceMessage(e.target.value)}
                  className="w-full p-3.5 text-xs sm:text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-white focus:outline-none focus:border-[#E50914]"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-support-phone"
                  className="block text-xs font-bold text-zinc-300 mb-1.5"
                >
                  Número de Suporte Oficial (WhatsApp / Telefone)
                </label>
                <div className="relative">
                  <PhoneCall className="w-4 h-4 text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-support-phone"
                    type="text"
                    value={supportPhone}
                    onChange={(e) => setSupportPhone(e.target.value)}
                    placeholder="+258846658577"
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-white focus:outline-none focus:border-[#E50914]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#E50914] to-[#B20710] hover:from-[#ff1f2c] hover:to-[#d40813] text-white font-bold text-xs sm:text-sm shadow-[0_0_25px_rgba(229,9,20,0.4)] transition-all cursor-pointer"
              >
                {isSaving
                  ? 'Salvando...'
                  : 'Salvar Configurações de Manutenção e Suporte'}
              </button>
            </form>
          )}

          {activeTab === 'ads' && (
            <div className="space-y-6">
              {/* Create New Ad Form */}
              <form
                onSubmit={handleAddAdvertisement}
                className="p-5 rounded-2xl bg-zinc-900/70 border border-white/10 space-y-4"
              >
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#E50914]" />
                  <span>Publicar Novo Anúncio / Aviso no Site</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="ad-title"
                      className="block text-[11px] font-semibold text-zinc-400 mb-1"
                    >
                      Título do Anúncio
                    </label>
                    <input
                      id="ad-title"
                      type="text"
                      required
                      placeholder="Ex: Assinatura VIP 4K ou Parceiro Oficial"
                      value={adTitle}
                      onChange={(e) => setAdTitle(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs sm:text-sm bg-zinc-950 border border-zinc-800 rounded-xl text-white focus:outline-none focus:border-[#E50914]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ad-badge"
                      className="block text-[11px] font-semibold text-zinc-400 mb-1"
                    >
                      Etiqueta (Badge)
                    </label>
                    <input
                      id="ad-badge"
                      type="text"
                      placeholder="PATROCINADO"
                      value={adBadge}
                      onChange={(e) => setAdBadge(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs sm:text-sm bg-zinc-950 border border-zinc-800 rounded-xl text-white focus:outline-none focus:border-[#E50914]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="ad-desc"
                    className="block text-[11px] font-semibold text-zinc-400 mb-1"
                  >
                    Texto / Descrição do Anúncio
                  </label>
                  <input
                    id="ad-desc"
                    type="text"
                    required
                    placeholder="Ex: Fale com nosso suporte no WhatsApp +258846658577 para planos e parcerias!"
                    value={adDescription}
                    onChange={(e) => setAdDescription(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs sm:text-sm bg-zinc-950 border border-zinc-800 rounded-xl text-white focus:outline-none focus:border-[#E50914]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="ad-cta-label"
                      className="block text-[11px] font-semibold text-zinc-400 mb-1"
                    >
                      Texto do Botão
                    </label>
                    <input
                      id="ad-cta-label"
                      type="text"
                      value={adCtaLabel}
                      onChange={(e) => setAdCtaLabel(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs bg-zinc-950 border border-zinc-800 rounded-xl text-white focus:outline-none focus:border-[#E50914]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ad-cta-url"
                      className="block text-[11px] font-semibold text-zinc-400 mb-1"
                    >
                      Link do Botão (URL / WhatsApp)
                    </label>
                    <input
                      id="ad-cta-url"
                      type="text"
                      value={adCtaUrl}
                      onChange={(e) => setAdCtaUrl(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs bg-zinc-950 border border-zinc-800 rounded-xl text-white focus:outline-none focus:border-[#E50914]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ad-img-url"
                      className="block text-[11px] font-semibold text-zinc-400 mb-1"
                    >
                      URL da Imagem (Opcional)
                    </label>
                    <input
                      id="ad-img-url"
                      type="text"
                      placeholder="https://..."
                      value={adImageUrl}
                      onChange={(e) => setAdImageUrl(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs bg-zinc-950 border border-zinc-800 rounded-xl text-white focus:outline-none focus:border-[#E50914]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#ff1f2c] text-white font-bold text-xs inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Megaphone className="w-4 h-4" />
                  <span>Publicar Anúncio Agora</span>
                </button>
              </form>

              {/* Active Ads List */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Anúncios Cadastrados ({settings.ads.length})
                </h4>

                {settings.ads.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-zinc-900/40 border border-white/10 text-center text-xs text-zinc-400">
                    Nenhum anúncio ativo no momento. Use o formulário acima para
                    colocar um anúncio na Home e no topo do site.
                  </div>
                ) : (
                  settings.ads.map((ad) => (
                    <div
                      key={ad.id}
                      className="p-4 rounded-2xl bg-zinc-900/80 border border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 text-[10px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded">
                            {ad.badgeText}
                          </span>
                          <h5 className="text-sm font-bold text-white truncate">
                            {ad.title}
                          </h5>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              ad.active
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-zinc-800 text-zinc-400'
                            }`}
                          >
                            {ad.active ? 'Visível' : 'Pausado'}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400">{ad.description}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleAdActive(ad.id)}
                          className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
                        >
                          {ad.active ? 'Pausar' : 'Ativar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAd(ad.id)}
                          className="p-2 rounded-xl bg-red-500/15 hover:bg-red-500/30 text-red-400 cursor-pointer"
                          aria-label="Excluir anúncio"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="space-y-6">
              {/* Promote / Manage Delegated Admins (Exclusive to Master Root Admin) */}
              {isRootMaster && (
                <form
                  onSubmit={handlePromoteAdminByEmailSubmit}
                  className="p-5 rounded-2xl bg-gradient-to-br from-[#19112b] via-zinc-900 to-zinc-950 border border-violet-500/40 space-y-4 shadow-[0_10px_35px_rgba(139,92,246,0.12)]"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-violet-500 text-white text-[10px] font-black uppercase tracking-wider">
                        Delegação ADM
                      </span>
                      <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                        <UserPlus className="w-4 h-4 text-violet-400" />
                        <span>Promover Usuário a Administrador (ADM)</span>
                      </h3>
                    </div>
                    <p className="text-xs text-zinc-300 mt-1">
                      Adicione outros e-mails de confiança como Administradores. Eles terão acesso ao botão <strong className="text-amber-300">ADM</strong>, planos VIP, anúncios e manutenção, enquanto você (<strong className="text-white">{ROOT_ADMIN_EMAIL}</strong>) mantém controle exclusivo sobre os cargos ADM.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                    <div className="flex-1">
                      <label
                        htmlFor="promote-admin-email"
                        className="block text-[11px] font-bold text-zinc-300 mb-1"
                      >
                        E-mail do Usuário para Tornar ADM
                      </label>
                      <input
                        id="promote-admin-email"
                        type="email"
                        required
                        placeholder="equipe@gmail.com"
                        value={promoteAdminEmailInput}
                        onChange={(e) => setPromoteAdminEmailInput(e.target.value)}
                        className="w-full px-4 py-2.5 text-xs sm:text-sm bg-zinc-950 border border-zinc-700 rounded-xl text-white focus:outline-none focus:border-violet-500"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSaving}
                      className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(139,92,246,0.35)] transition-all cursor-pointer shrink-0"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>Tornar ADM</span>
                    </button>
                  </div>

                  {delegatedAdmins.length > 0 && (
                    <div className="pt-2 border-t border-white/10 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-violet-300">
                        Administradores Delegados Ativos ({delegatedAdmins.length})
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {delegatedAdmins.map((adminEmail) => (
                          <div
                            key={adminEmail}
                            className="px-3 py-1.5 rounded-xl bg-violet-500/15 border border-violet-500/40 flex items-center gap-2 text-xs text-white"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                            <span className="font-bold">{adminEmail}</span>
                            <button
                              type="button"
                              onClick={() => {
                                const matched = registeredUsers.find(
                                  (u) => u.email.toLowerCase() === adminEmail.toLowerCase()
                                );
                                void handleToggleUserAdminRole(
                                  adminEmail,
                                  matched?.uid,
                                  true
                                );
                              }}
                              title={`Remover cargo ADM de ${adminEmail}`}
                              aria-label={`Remover ADM de ${adminEmail}`}
                              className="text-red-400 hover:text-red-300 font-bold ml-1 cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </form>
              )}

              {/* Direct Ban by Email Form */}
              <form
                onSubmit={handleBanByEmailSubmit}
                className="p-5 rounded-2xl bg-zinc-900/70 border border-white/10 space-y-4"
              >
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <UserX className="w-4 h-4 text-[#E50914]" />
                  <span>Banir Usuário por E-mail</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="ban-email"
                      className="block text-[11px] font-semibold text-zinc-400 mb-1"
                    >
                      E-mail do Usuário a ser Banido
                    </label>
                    <input
                      id="ban-email"
                      type="email"
                      required
                      placeholder="usuario@exemplo.com"
                      value={banEmailInput}
                      onChange={(e) => setBanEmailInput(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs sm:text-sm bg-zinc-950 border border-zinc-800 rounded-xl text-white focus:outline-none focus:border-[#E50914]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ban-reason"
                      className="block text-[11px] font-semibold text-zinc-400 mb-1"
                    >
                      Motivo que Aparecerá na Tela de Banido
                    </label>
                    <input
                      id="ban-reason"
                      type="text"
                      required
                      value={banReasonInput}
                      onChange={(e) => setBanReasonInput(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs sm:text-sm bg-zinc-950 border border-zinc-800 rounded-xl text-white focus:outline-none focus:border-[#E50914]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#ff1f2c] text-white font-bold text-xs inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <UserX className="w-4 h-4" />
                  <span>Banir Usuário Imediatamente</span>
                </button>
              </form>

              {/* Banned Emails List */}
              {settings.bannedEmails.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-red-400">
                    Contas Atualmente Banidas ({settings.bannedEmails.length})
                  </h4>
                  <div className="space-y-2">
                    {settings.bannedEmails.map((bannedEmail) => (
                      <div
                        key={bannedEmail}
                        className="p-3.5 rounded-2xl bg-red-950/30 border border-red-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 text-[10px] font-black uppercase bg-red-500 text-white rounded">
                              BANIDO
                            </span>
                            <span className="text-sm font-bold text-white">
                              {bannedEmail}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-300 mt-1">
                            Motivo:{' '}
                            {settings.banReasons?.[bannedEmail] ||
                              'Violação dos Termos de Uso.'}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleToggleBanUser(bannedEmail, undefined, true)
                          }
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-500 text-black font-bold text-xs cursor-pointer shrink-0"
                        >
                          Desbanir Conta
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Registered Users Directory (Todos os Usuários) */}
              <div className="space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#E50914]" />
                    <h4 className="text-sm font-black uppercase tracking-wider text-white">
                      Todos os Usuários Registrados ({filteredUsers.length} de {registeredUsers.length})
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 sm:flex-initial">
                      <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={userSearchQuery}
                        onChange={(e) => setUserSearchQuery(e.target.value)}
                        placeholder="Buscar nome ou e-mail..."
                        aria-label="Buscar usuários registrados"
                        className="w-full sm:w-56 pl-8 pr-3 py-1.5 text-xs bg-zinc-950 border border-white/15 rounded-xl text-white focus:outline-none focus:border-[#E50914]"
                      />
                    </div>

                    <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-white/10">
                      <button
                        type="button"
                        onClick={() => setUserFilterMode('all')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          userFilterMode === 'all'
                            ? 'bg-white text-black'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        Todos
                      </button>
                      <button
                        type="button"
                        onClick={() => setUserFilterMode('vip')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          userFilterMode === 'vip'
                            ? 'bg-amber-500 text-black'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        VIPs
                      </button>
                      <button
                        type="button"
                        onClick={() => setUserFilterMode('admins')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          userFilterMode === 'admins'
                            ? 'bg-violet-500 text-white'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        ADMs
                      </button>
                      <button
                        type="button"
                        onClick={() => setUserFilterMode('banned')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          userFilterMode === 'banned'
                            ? 'bg-red-500 text-white'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        Banidos
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={refreshUsersList}
                      disabled={isRefreshingUsers}
                      aria-label="Atualizar lista de usuários"
                      className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isRefreshingUsers ? 'animate-spin' : ''}`}
                      />
                      <span>Atualizar</span>
                    </button>
                  </div>
                </div>

                {filteredUsers.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-zinc-900/50 border border-white/10 text-center space-y-2">
                    <p className="text-xs text-zinc-400">
                      Nenhum usuário encontrado com esse filtro. Você pode gerenciar ou banir qualquer e-mail no formulário acima.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredUsers.map((u) => {
                      const emailLower = (u.email || '').toLowerCase();
                      const isRoot = isRootAdminEmail(emailLower);
                      const isUserAdmin =
                        isRoot ||
                        isAdminEmail(emailLower, settings) ||
                        u.role === 'admin';
                      const isBanned =
                        !isUserAdmin &&
                        (Boolean(u.isBanned) ||
                          settings.bannedEmails.includes(emailLower));
                      const expiryLabel = formatRemainingDaysLabel(u.planExpiresAt);

                      return (
                        <div
                          key={u.uid + '-' + emailLower}
                          className="p-4 rounded-2xl bg-[#07080D]/80 border border-white/10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-white">
                                {u.displayName}
                              </span>
                              <span className="text-xs text-zinc-400">
                                ({u.email || u.uid})
                              </span>
                              {isRoot ? (
                                <span className="px-2 py-0.5 text-[10px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded">
                                  ADMIN MASTER
                                </span>
                              ) : isUserAdmin ? (
                                <span className="px-2 py-0.5 text-[10px] font-black uppercase bg-violet-500/20 text-violet-300 border border-violet-500/40 rounded inline-flex items-center gap-1">
                                  <ShieldCheck className="w-3 h-3" />
                                  ADMIN
                                </span>
                              ) : isBanned ? (
                                <span className="px-2 py-0.5 text-[10px] font-black uppercase bg-red-500 text-white rounded">
                                  BANIDO
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-500/20 text-emerald-300 rounded">
                                  Ativo
                                </span>
                              )}
                              {(u.plan === 'VIP 7 DIAS' ||
                                u.plan === 'VIP MENSAL') && (
                                <span className="px-2 py-0.5 text-[10px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded inline-flex items-center gap-1">
                                  <Crown className="w-3 h-3" />
                                  {u.plan}
                                  {expiryLabel ? ` • ${expiryLabel}` : ''}
                                </span>
                              )}
                            </div>
                          </div>

                          {!isRoot && u.email && (
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickGrantUserPlan(u, '7dias')
                                }
                                className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500 text-amber-300 hover:text-black border border-amber-500/35 font-bold text-[11px] cursor-pointer transition-colors"
                              >
                                + VIP 7d (100 MT)
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickGrantUserPlan(u, 'mensal')
                                }
                                className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500 text-amber-300 hover:text-black border border-amber-500/35 font-bold text-[11px] cursor-pointer transition-colors"
                              >
                                + VIP Mensal (319 MT)
                              </button>

                              {isRootMaster && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleUserAdminRole(
                                      u.email,
                                      u.uid,
                                      isUserAdmin
                                    )
                                  }
                                  disabled={isSaving}
                                  className={`px-3 py-1.5 rounded-xl font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                    isUserAdmin
                                      ? 'bg-violet-500/25 hover:bg-red-500/25 text-violet-200 hover:text-red-300 border border-violet-500/40'
                                      : 'bg-violet-500/15 hover:bg-violet-500 text-violet-300 hover:text-white border border-violet-500/40'
                                  }`}
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  <span>
                                    {isUserAdmin ? 'Remover ADM' : 'Tornar ADM'}
                                  </span>
                                </button>
                              )}

                              {!isUserAdmin && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleBanUser(u.email, u.uid, isBanned)
                                  }
                                  className={`px-3.5 py-1.5 rounded-xl font-bold text-[11px] cursor-pointer ${
                                    isBanned
                                      ? 'bg-emerald-500 text-black'
                                      : 'bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white border border-red-500/40'
                                  }`}
                                >
                                  {isBanned ? 'Desbanir' : 'Banir'}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
 * BANNED USER FULL-SCREEN LOCKOUT ("vai mostrar que ele foi banido" + Suporte)
 * ============================================================================ */
interface BannedUserScreenProps {
  user: CineflixUserProfile;
  reason: string;
  supportPhone: string;
  onLogout: () => void;
}

export const BannedUserScreen: React.FC<BannedUserScreenProps> = ({
  user,
  reason,
  supportPhone,
  onLogout
}) => {
  const whatsappUrl = formatSupportWhatsAppUrl(
    supportPhone,
    `Olá Suporte CINEFLIX PRO (${supportPhone}), minha conta (${user.email}) aparece como suspensa/banida e gostaria de verificar.`
  );

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
      <div className="max-w-lg w-full rounded-3xl bg-zinc-950 border-2 border-red-600/60 p-6 sm:p-8 text-center space-y-6 shadow-[0_0_90px_rgba(229,9,20,0.35)]">
        <div className="w-16 h-16 rounded-2xl bg-red-600/20 border border-red-500/50 flex items-center justify-center text-[#E50914] mx-auto shadow-[0_0_30px_rgba(229,9,20,0.5)]">
          <UserX className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <span className="px-3 py-1 rounded-full bg-red-500/20 border border-red-500/40 text-[11px] font-black uppercase tracking-widest text-red-300">
            Acesso Bloqueado pela Administração
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight pt-1">
            Você Foi Banido da Plataforma
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400">
            A conta <strong className="text-white">{user.email}</strong> ({user.displayName}) foi suspensa pelo administrador do CINEFLIX PRO.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-red-950/30 border border-red-500/30 text-left space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-red-400">
            Motivo da Suspensão:
          </p>
          <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
            {reason ||
              'Violação dos Termos de Uso da plataforma CINEFLIX PRO.'}
          </p>
        </div>

        <div className="space-y-3 pt-2">
          <p className="text-xs text-zinc-400">
            Caso acredite que houve um engano ou deseje regularizar seu acesso,
            entre em contato com nosso Suporte Oficial:
          </p>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3.5 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(16,185,129,0.4)] transition-all"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Falar com Suporte ({supportPhone})</span>
          </a>

          <button
            type="button"
            onClick={onLogout}
            className="w-full py-3 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-300 hover:text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sair desta Conta</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * MAINTENANCE MODE SCREEN FOR NORMAL USERS ("modo manutenção para usuários normais")
 * ============================================================================ */
interface MaintenanceScreenProps {
  message: string;
  supportPhone: string;
  currentUser: CineflixUserProfile | null;
  onOpenAdminLogin: () => void;
  onLogout: () => void;
}

export const MaintenanceScreen: React.FC<MaintenanceScreenProps> = ({
  message,
  supportPhone,
  currentUser,
  onOpenAdminLogin,
  onLogout
}) => {
  const whatsappUrl = formatSupportWhatsAppUrl(
    supportPhone,
    `Olá Suporte CINEFLIX PRO (${supportPhone}), gostaria de informações sobre o retorno da manutenção.`
  );

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
      <div className="max-w-lg w-full rounded-3xl bg-zinc-950 border border-amber-500/40 p-6 sm:p-8 text-center space-y-6 shadow-[0_0_90px_rgba(245,158,11,0.2)]">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 mx-auto">
          <Wrench className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-[11px] font-black uppercase tracking-widest text-amber-300">
            Manutenção Programada
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight pt-1">
            CINEFLIX PRO em Atualização
          </h1>
          <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
            {message}
          </p>
        </div>

        <div className="space-y-3 pt-2">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3.5 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(16,185,129,0.35)] transition-all"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Suporte Oficial: {supportPhone}</span>
          </a>

          {currentUser ? (
            <button
              type="button"
              onClick={onLogout}
              className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-300 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Trocar de Conta ({currentUser.email})</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-400 hover:text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-[#E50914]" />
              <span>Acesso Administrativo</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * SPONSORED ANNOUNCEMENT / AD BANNER DISPLAY
 * ============================================================================ */
interface PlatformAdsBannerProps {
  ads: PlatformAd[];
}

export const PlatformAdsBanner: React.FC<PlatformAdsBannerProps> = ({
  ads
}) => {
  const activeAds = ads.filter((a) => a.active);
  if (activeAds.length === 0) return null;

  return (
    <section
      aria-label="Avisos e Destaques Patrocinados"
      className="max-w-[1440px] w-full mx-auto px-4 sm:px-8 pt-2"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {activeAds.map((ad) => (
          <div
            key={ad.id}
            className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-zinc-950 via-zinc-900 to-zinc-950 border border-amber-500/30 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-[0_8px_30px_rgba(0,0,0,0.6)]"
          >
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
              {ad.imageUrl ? (
                <img
                  src={ad.imageUrl}
                  alt={ad.title}
                  className="w-14 h-14 rounded-xl object-cover shrink-0 border border-white/10"
                />
              ) : (
                <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
              )}

              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 text-[9px] font-black uppercase tracking-widest bg-amber-500 text-black rounded">
                    {ad.badgeText || 'DESTAQUE'}
                  </span>
                  <h3 className="text-sm sm:text-base font-black text-white truncate">
                    {ad.title}
                  </h3>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  {ad.description}
                </p>
              </div>
            </div>

            {ad.ctaUrl && (
              <a
                href={ad.ctaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#E50914] to-[#B20710] hover:from-[#ff1f2c] hover:to-[#d40813] text-white font-bold text-xs inline-flex items-center gap-1.5 shrink-0 shadow-[0_0_20px_rgba(229,9,20,0.35)] transition-all"
              >
                <span>{ad.ctaLabel || 'Saiba Mais'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        ))}
      </div>
    </section>
  );
};
