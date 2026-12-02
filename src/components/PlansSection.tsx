import React, { useEffect, useState } from 'react';
import {
  Check,
  Crown,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Tv,
  X,
  Zap,
  Smartphone,
  CreditCard,
  Clock
} from 'lucide-react';
import {
  buildPlanWhatsAppRequestUrl,
  formatRemainingDaysLabel,
  getPlanById,
  SUBSCRIPTION_PLANS,
  SUPPORT_WHATSAPP_DEFAULT,
  SUPPORT_WHATSAPP_DISPLAY,
  type SubscriptionPlanId
} from '../utils/plansLogic';
import {
  OFFICIAL_SUPPORT_PHONE,
  submitPlanSubscriptionRequest,
  type CineflixUserProfile,
  type SubscriptionPlanRequest
} from '../services/firebase';
import { formatSupportWhatsAppUrl } from './AdminModal';

interface PlansSectionProps {
  currentUser: CineflixUserProfile | null;
  supportPhone?: string;
  compact?: boolean;
  onSelectPlan: (planId: SubscriptionPlanId) => void;
}

export const PlansSection: React.FC<PlansSectionProps> = ({
  currentUser,
  supportPhone = OFFICIAL_SUPPORT_PHONE,
  compact = false,
  onSelectPlan
}) => {
  const effectivePhone = supportPhone || SUPPORT_WHATSAPP_DEFAULT;
  const supportUrl = formatSupportWhatsAppUrl(
    effectivePhone,
    `Olá Suporte CINEFLIX PRO (${effectivePhone}), gostaria de informações sobre os Planos VIP (100 MT 7 dias / 319 MT Mensal).`
  );

  const hasVipPlan =
    currentUser?.plan === 'VIP 7 DIAS' || currentUser?.plan === 'VIP MENSAL';

  return (
    <section
      aria-label="Planos VIP CINEFLIX PRO"
      className={`max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8 ${
        compact ? 'py-2' : 'py-6 sm:py-10'
      }`}
    >
      <div className="relative rounded-3xl overflow-hidden bg-[#10121C] border border-white/[0.08] p-5 sm:p-8 lg:p-10 shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
        {/* Subtle YouCine Crimson & Gold Ambient Backlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#E50914]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-amber-500/10 blur-3xl"
        />

        <div className="relative z-10 space-y-6 sm:space-y-8">
          {/* Header Row */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-amber-400">
                <Crown className="w-4 h-4 shrink-0" />
                <span>Assinatura VIP Estilo YouCine</span>
                <span className="text-zinc-600">•</span>
                <span className="text-emerald-400">Ativação Imediata</span>
              </div>

              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight leading-tight">
                Escolha seu Plano VIP — Cinema 4K Sem Limites
              </h2>

              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                Assista Filmes, Séries, Doramas, Animes e Futebol Ao Vivo com qualidade Ultra HDR, áudio dublado ou legendado em Português e zero anúncios.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {hasVipPlan && currentUser && (
                <div className="px-4 py-2.5 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center gap-2.5">
                  <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="text-left">
                    <p className="text-[10px] font-black uppercase tracking-wider text-amber-300 leading-none">
                      Plano Ativo: {currentUser.plan}
                    </p>
                    <p className="text-xs font-bold text-white mt-0.5 tabular-nums">
                      {formatRemainingDaysLabel(currentUser.planExpiresAt)}
                    </p>
                  </div>
                </div>
              )}

              <a
                href={supportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-300 hover:text-black border border-emerald-500/40 font-bold text-xs inline-flex items-center gap-2 transition-all shrink-0"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Suporte WhatsApp: {SUPPORT_WHATSAPP_DISPLAY}</span>
              </a>
            </div>
          </div>

          {/* Two High-Contrast Plans Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-7">
            {SUBSCRIPTION_PLANS.map((plan) => {
              const isFeatured = Boolean(plan.isRecommended);
              const isActiveForUser = currentUser?.plan === plan.badgeLabel;

              return (
                <div
                  key={plan.id}
                  className={`relative rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6 transition-all duration-300 ${
                    isFeatured
                      ? 'bg-gradient-to-b from-[#1B111C] via-[#121320] to-[#0D0F18] border-2 border-[#E50914]/75 shadow-[0_18px_55px_rgba(229,9,20,0.22)]'
                      : 'bg-[#0B0D15] border border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="space-y-5">
                    {/* Plan Top Metadata Line */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            isFeatured
                              ? 'bg-gradient-to-br from-[#E50914] to-amber-500 text-white shadow-[0_0_20px_rgba(229,9,20,0.45)]'
                              : 'bg-white/[0.06] text-amber-400 border border-white/10'
                          }`}
                        >
                          {isFeatured ? (
                            <Crown className="w-5 h-5" />
                          ) : (
                            <Zap className="w-5 h-5" />
                          )}
                        </span>
                        <div>
                          <p className="text-[11px] font-black uppercase tracking-widest text-zinc-400">
                            {plan.durationLabel} • {plan.screensLabel}
                          </p>
                          <h3 className="text-lg sm:text-xl font-black text-white">
                            {plan.title}
                          </h3>
                        </div>
                      </div>

                      {isFeatured ? (
                        <span className="px-2.5 py-1 rounded-md bg-gradient-to-r from-[#E50914] to-[#FF2E4D] text-[10px] font-black uppercase tracking-wider text-white shrink-0">
                          Mais Escolhido
                        </span>
                      ) : isActiveForUser ? (
                        <span className="px-2.5 py-1 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-[10px] font-black uppercase tracking-wider text-emerald-300 shrink-0">
                          Seu Plano
                        </span>
                      ) : null}
                    </div>

                    {/* Big Tabular Price */}
                    <div className="flex items-baseline gap-2 border-b border-white/[0.08] pb-4">
                      <span className="text-4xl sm:text-5xl font-black text-white tracking-tight tabular-nums">
                        {plan.priceFormatted}
                      </span>
                      <span className="text-sm font-semibold text-zinc-400">
                        {plan.billingCycleLabel}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                      {plan.description}
                    </p>

                    {/* Features List */}
                    <ul className="space-y-2.5 text-xs sm:text-sm text-zinc-200">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                              isFeatured
                                ? 'bg-[#E50914]/20 text-[#FF2E4D]'
                                : 'bg-emerald-500/15 text-emerald-400'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </span>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* CTA Action */}
                  <div className="pt-2 space-y-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectPlan(plan.id)}
                      className={`w-full min-h-[48px] py-3 px-5 rounded-xl font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        isFeatured
                          ? 'bg-gradient-to-r from-[#E50914] to-[#FF2E4D] hover:from-[#ff1e29] hover:to-[#ff4762] text-white shadow-[0_8px_28px_rgba(229,9,20,0.45)]'
                          : 'bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white'
                      }`}
                    >
                      <Crown className="w-4 h-4 shrink-0" />
                      <span>
                        Assinar {plan.title} — {plan.priceFormatted}
                      </span>
                    </button>

                    <p className="text-[11px] text-center text-zinc-400">
                      Pagamento rápido por <strong className="text-zinc-200">M-Pesa</strong>,{' '}
                      <strong className="text-zinc-200">e-Mola</strong> ou{' '}
                      <strong className="text-zinc-200">Conta Móvel</strong>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom Trust Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs text-zinc-300">
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
              <Smartphone className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <p className="font-bold text-white">M-Pesa / e-Mola Direto</p>
                <p className="text-[11px] text-zinc-400">
                  Comprovativo enviado no WhatsApp oficial
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
              <Tv className="w-5 h-5 text-[#FF2E4D] shrink-0" />
              <div>
                <p className="font-bold text-white">Qualidade YouCine 4K</p>
                <p className="text-[11px] text-zinc-400">
                  TV, Android, iOS e Computador sem travar
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <p className="font-bold text-white">Suporte {SUPPORT_WHATSAPP_DISPLAY}</p>
                <p className="text-[11px] text-zinc-400">
                  Liberação garantida pelo Administrador
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

interface PlanCheckoutModalProps {
  initialPlanId: SubscriptionPlanId;
  currentUser: CineflixUserProfile | null;
  supportPhone?: string;
  currentRequests: SubscriptionPlanRequest[];
  onClose: () => void;
  onRequestCreated: (nextRequests: SubscriptionPlanRequest[]) => void;
}

export const PlanCheckoutModal: React.FC<PlanCheckoutModalProps> = ({
  initialPlanId,
  currentUser,
  supportPhone = OFFICIAL_SUPPORT_PHONE,
  currentRequests,
  onClose,
  onRequestCreated
}) => {
  const [selectedPlanId, setSelectedPlanId] =
    useState<SubscriptionPlanId>(initialPlanId);
  const [userName, setUserName] = useState<string>(
    currentUser?.displayName || ''
  );
  const [userEmail, setUserEmail] = useState<string>(currentUser?.email || '');
  const [userPhone, setUserPhone] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<string>(
    'M-Pesa (+258 84 665 8577)'
  );
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedRequest, setSubmittedRequest] =
    useState<SubscriptionPlanRequest | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setSelectedPlanId(initialPlanId);
  }, [initialPlanId]);

  const activePlan = getPlanById(selectedPlanId);
  const effectivePhone = supportPhone || SUPPORT_WHATSAPP_DEFAULT;

  const whatsappUrl = buildPlanWhatsAppRequestUrl({
    supportPhone: effectivePhone,
    planId: selectedPlanId,
    userName,
    userEmail,
    userPhone,
    paymentMethod
  });

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!userEmail.trim() || !userEmail.includes('@')) {
      setErrorMsg('Digite o e-mail da sua conta para ativar o plano VIP.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { updatedRequests, request } = await submitPlanSubscriptionRequest({
        planId: selectedPlanId,
        userName,
        userEmail,
        userPhone,
        paymentMethod,
        currentRequests
      });
      onRequestCreated(updatedRequests);
      setSubmittedRequest(request);
      window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Erro ao registrar pedido de assinatura.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Assinar ${activePlan.title} — ${activePlan.priceFormatted}`}
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="relative w-full max-w-xl rounded-3xl overflow-hidden bg-[#0E1019] border border-white/15 shadow-[0_25px_90px_rgba(229,9,20,0.28)] my-auto">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-white/10 bg-gradient-to-r from-[#26060D] via-[#121320] to-[#0E1019]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#E50914] to-amber-500 flex items-center justify-center text-white shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-white truncate">
                Ativar Plano VIP CINEFLIX PRO
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                Suporte Oficial WhatsApp: {SUPPORT_WHATSAPP_DISPLAY}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar checkout de plano"
            className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-[#E50914] text-zinc-300 hover:text-white border border-white/10 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Plan Switcher Inside Modal */}
          <div className="grid grid-cols-2 gap-2.5">
            {SUBSCRIPTION_PLANS.map((plan) => {
              const selected = plan.id === selectedPlanId;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => {
                    setSelectedPlanId(plan.id);
                    setSubmittedRequest(null);
                  }}
                  className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#E50914]/15 border-[#E50914] shadow-[0_0_24px_rgba(229,9,20,0.22)]'
                      : 'bg-white/[0.03] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                      {plan.durationLabel}
                    </span>
                    {plan.isRecommended && (
                      <span className="text-[9px] font-black uppercase text-[#FF2E4D]">
                        VIP
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-black text-white mt-0.5">
                    {plan.title}
                  </p>
                  <p className="text-lg font-black text-white mt-1 tabular-nums">
                    {plan.priceFormatted}
                  </p>
                </button>
              );
            })}
          </div>

          {submittedRequest ? (
            <div className="p-5 rounded-2xl bg-emerald-950/35 border border-emerald-500/40 space-y-4">
              <div className="flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm sm:text-base font-black text-white">
                    Pedido Registrado! Envie o Comprovativo no WhatsApp
                  </h3>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Seu pedido para o{' '}
                    <strong className="text-amber-300">
                      {activePlan.title} ({activePlan.priceFormatted})
                    </strong>{' '}
                    foi enviado para o painel do Administrador. Clique abaixo para concluir no WhatsApp oficial ({SUPPORT_WHATSAPP_DISPLAY}).
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-zinc-300 space-y-1">
                <p>
                  <strong className="text-white">Conta:</strong>{' '}
                  {submittedRequest.userEmail}
                </p>
                <p>
                  <strong className="text-white">Valor:</strong>{' '}
                  {activePlan.priceFormatted} ({activePlan.durationLabel})
                </p>
                <p className="flex items-center gap-1.5 text-amber-300 font-semibold">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>Status: Aguardando validação do Admin</span>
                </p>
              </div>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[46px] py-3 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(16,185,129,0.4)] transition-all"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Abrir WhatsApp ({SUPPORT_WHATSAPP_DISPLAY})</span>
              </a>
            </div>
          ) : (
            <form onSubmit={handleSubmitOrder} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Resumo do Pedido
                  </p>
                  <p className="text-sm font-black text-white">
                    {activePlan.title} ({activePlan.screensLabel})
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xl font-black text-amber-400 tabular-nums">
                    {activePlan.priceFormatted}
                  </p>
                  <p className="text-[10px] text-zinc-400">
                    {activePlan.durationLabel}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="plan-user-name"
                    className="block text-xs font-semibold text-zinc-300 mb-1"
                  >
                    Seu Nome Completo
                  </label>
                  <input
                    id="plan-user-name"
                    type="text"
                    required
                    placeholder="Ex: Carlos Machava"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-black/50 border border-white/15 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E50914]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="plan-user-phone"
                    className="block text-xs font-semibold text-zinc-300 mb-1"
                  >
                    Seu WhatsApp / Número M-Pesa
                  </label>
                  <input
                    id="plan-user-phone"
                    type="tel"
                    required
                    placeholder="+258 84 ..."
                    value={userPhone}
                    onChange={(e) => setUserPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-black/50 border border-white/15 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E50914]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="plan-user-email"
                  className="block text-xs font-semibold text-zinc-300 mb-1"
                >
                  E-mail da Conta no CINEFLIX PRO
                </label>
                <input
                  id="plan-user-email"
                  type="email"
                  required
                  placeholder="seuemail@gmail.com"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-black/50 border border-white/15 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E50914]"
                />
              </div>

              <div>
                <label
                  htmlFor="plan-payment-method"
                  className="block text-xs font-semibold text-zinc-300 mb-1"
                >
                  Método de Pagamento
                </label>
                <div className="relative">
                  <CreditCard className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    id="plan-payment-method"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-black/50 border border-white/15 rounded-xl text-white focus:outline-none focus:border-[#E50914]"
                  >
                    <option value="M-Pesa (+258 84 665 8577)">
                      M-Pesa (+258 84 665 8577)
                    </option>
                    <option value="e-Mola">e-Mola</option>
                    <option value="Conta Móvel / Transferência">
                      Conta Móvel / Transferência
                    </option>
                  </select>
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-xs text-red-300">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[48px] py-3 px-5 rounded-xl bg-gradient-to-r from-[#E50914] to-[#FF2E4D] hover:from-[#ff1f2c] hover:to-[#ff4762] text-white font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-[0_8px_28px_rgba(229,9,20,0.45)] transition-all cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>
                  {isSubmitting
                    ? 'Registrando Pedido...'
                    : `Confirmar ${activePlan.priceFormatted} e Abrir WhatsApp`}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
