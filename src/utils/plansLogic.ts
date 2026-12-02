export type SubscriptionPlanId = '7dias' | 'mensal';

export type VipPlanBadge = 'VIP 7 DIAS' | 'VIP MENSAL';

export interface SubscriptionPlanOption {
  id: SubscriptionPlanId;
  badgeLabel: VipPlanBadge;
  title: string;
  durationDays: number;
  durationLabel: string;
  priceMT: number;
  priceFormatted: string;
  billingCycleLabel: string;
  screensLabel: string;
  description: string;
  isRecommended?: boolean;
  features: string[];
}

export const SUPPORT_WHATSAPP_DEFAULT = '+258846658577';
export const SUPPORT_WHATSAPP_DISPLAY = '+258 84 665 8577';

export const SUBSCRIPTION_PLANS: readonly SubscriptionPlanOption[] = [
  {
    id: '7dias',
    badgeLabel: 'VIP 7 DIAS',
    title: 'Passe Semanal',
    durationDays: 7,
    durationLabel: '7 Dias',
    priceMT: 100,
    priceFormatted: '100 MT',
    billingCycleLabel: '/ 7 dias',
    screensLabel: '1 Tela (Celular ou PC)',
    description:
      'Ideal para testar todo o catálogo sem anúncios, assistir séries completas e jogos ao vivo durante uma semana.',
    isRecommended: false,
    features: [
      'Acesso completo a Filmes, Séries, Doramas e Animes',
      'Futebol Ao Vivo, classificações e lances minuto a minuto',
      'Streaming limpo sem anúncios em Full HD e 4K HDR',
      'Legendas em Português e múltiplos áudios',
      '1 dispositivo ativo + ativação imediata via WhatsApp'
    ]
  },
  {
    id: 'mensal',
    badgeLabel: 'VIP MENSAL',
    title: 'Plano Mensal VIP',
    durationDays: 30,
    durationLabel: '30 Dias',
    priceMT: 319,
    priceFormatted: '319 MT',
    billingCycleLabel: '/ mês',
    screensLabel: 'Até 4 Telas (TV, Celular e PC)',
    description:
      'Experiência completa estilo YouCine para toda a família com economia mensal, 4 telas simultâneas e servidores prioritários.',
    isRecommended: true,
    features: [
      'Tudo do Passe Semanal liberado por 30 dias completos',
      'Até 4 telas simultâneas (Smart TV, Android, iPhone e PC)',
      'Servidores prioritários 4K Ultra HDR sem travamentos',
      'Minha Lista e histórico sincronizados na nuvem',
      'Suporte VIP prioritário direto no WhatsApp (+258 84 665 8577)'
    ]
  }
];

export function getPlanById(planId: SubscriptionPlanId): SubscriptionPlanOption {
  return (
    SUBSCRIPTION_PLANS.find((p) => p.id === planId) || SUBSCRIPTION_PLANS[0]
  );
}

export function calculatePlanExpiryIso(
  durationDays: number,
  fromDate: Date = new Date()
): string {
  const safeDays = Math.max(1, Math.floor(durationDays));
  const expires = new Date(fromDate.getTime() + safeDays * 24 * 60 * 60 * 1000);
  return expires.toISOString();
}

export function isPlanSubscriptionActive(
  record?: { expiresAt?: string; status?: string } | null,
  now: Date = new Date()
): boolean {
  if (!record || record.status !== 'approved') return false;
  if (!record.expiresAt) return true;
  const expMs = Date.parse(record.expiresAt);
  if (!Number.isFinite(expMs)) return false;
  return expMs > now.getTime();
}

export function formatRemainingDaysLabel(
  expiresAt?: string,
  now: Date = new Date()
): string {
  if (!expiresAt) return 'Ativo';
  const diffMs = Date.parse(expiresAt) - now.getTime();
  if (!Number.isFinite(diffMs) || diffMs <= 0) return 'Expirado';
  const days = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  return days === 1 ? '1 dia restante' : `${days} dias restantes`;
}

export function buildPlanWhatsAppRequestUrl(params: {
  supportPhone?: string;
  planId: SubscriptionPlanId;
  userName: string;
  userEmail: string;
  userPhone?: string;
  paymentMethod?: string;
}): string {
  const plan = getPlanById(params.planId);
  const digits =
    (params.supportPhone || SUPPORT_WHATSAPP_DEFAULT).replace(/\D+/g, '') ||
    '258846658577';
  const name = params.userName.trim() || 'Assinante VIP';
  const email = params.userEmail.trim().toLowerCase() || 'não informado';
  const phone = (params.userPhone || '').trim() || 'não informado';
  const method = (params.paymentMethod || 'M-Pesa / e-Mola').trim();

  const text = [
    `Olá Suporte CINEFLIX PRO! Quero assinar o *${plan.title} (${plan.durationLabel})* no valor de *${plan.priceFormatted}*.`,
    '',
    `• *Plano:* ${plan.title} — ${plan.priceFormatted} (${plan.durationLabel})`,
    `• *Nome:* ${name}`,
    `• *E-mail da conta:* ${email}`,
    `• *Contacto / M-Pesa:* ${phone}`,
    `• *Pagamento:* ${method}`,
    '',
    'Aguardo a confirmação para ativar meu acesso VIP!'
  ].join('\n');

  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
