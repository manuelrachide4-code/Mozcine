/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIframeSandboxPolicy,
  buildIosDnsMobileConfig,
  DNS_PROVIDERS,
  getDnsProviderById,
  isAdOrTrackerDomain,
  isDnsJsonAnswerBlocked
} from './dnsBlocker';

test('DNS_PROVIDERS provides AdGuard and Control D with valid hostnames and DoH endpoints', () => {
  const adguard = getDnsProviderById('adguard');
  assert.equal(adguard.privateDnsHostname, 'dns.adguard-dns.com');
  assert.equal(adguard.ipv4Primary, '94.140.14.14');
  assert.equal(adguard.blocksAds, true);

  const controld = getDnsProviderById('controld');
  assert.equal(controld.privateDnsHostname, 'p2.freedns.controld.com');
  assert.ok(DNS_PROVIDERS.length >= 4);
});

test('isAdOrTrackerDomain blocks known ad networks and allows legitimate CDN hosts', () => {
  assert.equal(isAdOrTrackerDomain('https://cdn.popads.net/pop.js'), true);
  assert.equal(isAdOrTrackerDomain('pagead2.googlesyndication.com'), true);
  assert.equal(isAdOrTrackerDomain('adsterra.com'), true);

  assert.equal(isAdOrTrackerDomain('https://image.tmdb.org/t/p/w780/poster.jpg'), false);
  assert.equal(isAdOrTrackerDomain('https://embed.vidrift.net/embed/tv/1396/1/1'), false);
  assert.equal(isAdOrTrackerDomain('https://wa.me/258846658577'), false);
});

test('buildIframeSandboxPolicy omits allow-popups and allow-top-navigation when shield is enabled', () => {
  const activePolicy = buildIframeSandboxPolicy(true);
  assert.ok(activePolicy);
  assert.ok(activePolicy.includes('allow-scripts'));
  assert.ok(activePolicy.includes('allow-same-origin'));
  assert.equal(activePolicy.includes('allow-popups'), false);
  assert.equal(activePolicy.includes('allow-top-navigation'), false);

  assert.equal(buildIframeSandboxPolicy(false), undefined);
});

test('buildIosDnsMobileConfig generates valid Apple DNS profile XML', () => {
  const adguard = getDnsProviderById('adguard');
  const xml = buildIosDnsMobileConfig(adguard);
  assert.ok(xml.includes('com.apple.dnsSettings.managed'));
  assert.ok(xml.includes(adguard.dohUrl));
  assert.ok(xml.includes(adguard.ipv4Primary));
});

test('isDnsJsonAnswerBlocked detects 0.0.0.0 sinkhole and NXDOMAIN responses', () => {
  assert.equal(
    isDnsJsonAnswerBlocked({ Status: 0, Answer: [{ data: '0.0.0.0' }] }),
    true
  );
  assert.equal(isDnsJsonAnswerBlocked({ Status: 3, Answer: [] }), true);
  assert.equal(
    isDnsJsonAnswerBlocked({ Status: 0, Answer: [{ data: '142.250.185.78' }] }),
    false
  );
});
