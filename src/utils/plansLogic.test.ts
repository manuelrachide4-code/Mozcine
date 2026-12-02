import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUBSCRIPTION_PLANS,
  SUPPORT_WHATSAPP_DEFAULT,
  getPlanById,
  calculatePlanExpiryIso,
  isPlanSubscriptionActive,
  formatRemainingDaysLabel,
  buildPlanWhatsAppRequestUrl
} from './plansLogic';

test('SUBSCRIPTION_PLANS defines 100 MT (7 days) and 319 MT (monthly) plans accurately', () => {
  assert.equal(SUBSCRIPTION_PLANS.length, 2);

  const weekly = getPlanById('7dias');
  assert.equal(weekly.priceMT, 100);
  assert.equal(weekly.priceFormatted, '100 MT');
  assert.equal(weekly.durationDays, 7);

  const monthly = getPlanById('mensal');
  assert.equal(monthly.priceMT, 319);
  assert.equal(monthly.priceFormatted, '319 MT');
  assert.equal(monthly.durationDays, 30);
  assert.equal(monthly.isRecommended, true);

  assert.equal(SUPPORT_WHATSAPP_DEFAULT, '+258846658577');
});

test('calculatePlanExpiryIso and isPlanSubscriptionActive handle plan validity cleanly', () => {
  const baseDate = new Date('2026-11-30T10:00:00.000Z');
  const exp7 = calculatePlanExpiryIso(7, baseDate);
  const exp30 = calculatePlanExpiryIso(30, baseDate);

  assert.equal(exp7, '2026-12-07T10:00:00.000Z');
  assert.equal(exp30, '2026-12-30T10:00:00.000Z');

  assert.equal(
    isPlanSubscriptionActive(
      { status: 'approved', expiresAt: exp7 },
      new Date('2026-12-03T10:00:00.000Z')
    ),
    true
  );
  assert.equal(
    isPlanSubscriptionActive(
      { status: 'approved', expiresAt: exp7 },
      new Date('2026-12-08T10:00:00.000Z')
    ),
    false
  );
  assert.equal(
    isPlanSubscriptionActive(
      { status: 'pending', expiresAt: exp30 },
      baseDate
    ),
    false
  );

  assert.equal(
    formatRemainingDaysLabel(exp7, new Date('2026-12-05T10:00:00.000Z')),
    '2 dias restantes'
  );
});

test('buildPlanWhatsAppRequestUrl builds pre-filled WhatsApp checkout link for +258846658577', () => {
  const url = buildPlanWhatsAppRequestUrl({
    planId: 'mensal',
    userName: 'Carlos M.',
    userEmail: 'carlos@gmail.com',
    userPhone: '846658577',
    paymentMethod: 'M-Pesa'
  });

  assert.ok(url.startsWith('https://wa.me/258846658577?text='));
  const decoded = decodeURIComponent(url);
  assert.ok(decoded.includes('319 MT'));
  assert.ok(decoded.includes('30 Dias'));
  assert.ok(decoded.includes('carlos@gmail.com'));
});
