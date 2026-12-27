import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcX402Economics,
  calcStripeHybrid,
  calcSponsorRateCard,
  generateX402Manifest,
  quoteX402Manifest,
  generateMarkdownPricingTable,
} from '../pricing_engine.mjs';

test('calcX402Economics computes 80/15/5 rev-share and break-even accurately', () => {
  const res = calcX402Economics({
    priceUsd: 0.002,
    upstreamCostUsd: 0.0002,
    monthlyCalls: 100000,
    targetMonthlyNetUsd: 140,
  });
  assert.equal(res.grossRevenueUsd, 200);
  assert.equal(res.providerGrossUsd, 160);
  assert.equal(res.gatewayRevenueUsd, 30);
  assert.equal(res.oracleRevenueUsd, 10);
  assert.equal(res.providerNetUsd, 140);
  assert.equal(res.grossMarginPct, 87.5);
  assert.equal(res.breakEvenCallsForTarget, 100000);
});

test('calcX402Economics rejects rev-share not summing to 1.0', () => {
  assert.throws(
    () => calcX402Economics({ priceUsd: 0.002, monthlyCalls: 100, providerShare: 0.9, gatewayShare: 0.2, oracleShare: 0.05 }),
    /rev-share must sum to 1\.0/
  );
});

test('calcX402Economics returns null breakEven when unit margin is negative', () => {
  const res = calcX402Economics({ priceUsd: 0.001, upstreamCostUsd: 0.001, monthlyCalls: 1000 });
  assert.equal(res.breakEvenCallsForTarget, null);
  assert.ok(res.providerNetUsd < 0);
});

test('calcStripeHybrid computes Stripe 2.9% + $0.30 fees and ego-tax savings', () => {
  const res = calcStripeHybrid({
    freeUsers: 400,
    paidUsers: 100,
    monthlyPriceUsd: 19,
    unitCostPerUserUsd: 0.2,
    flatCompetitorUsd: 200,
    avgMonthlyRunsPerUser: 12,
  });
  assert.equal(res.grossMrrUsd, 1900);
  assert.equal(res.stripeFeesUsd, 85.1);
  assert.equal(res.infraCostUsd, 100);
  assert.equal(res.netMrrUsd, 1714.9);
  assert.equal(res.conversionRatePct, 20);
  assert.equal(res.competitorCostPerRunUsd, 16.67);
  assert.equal(res.savingsVsFlatPct, 90.5);
});

test('calcStripeHybrid rejects negative paidUsers', () => {
  assert.throws(() => calcStripeHybrid({ paidUsers: -1, monthlyPriceUsd: 19 }), /between/);
});

test('calcSponsorRateCard floors early newsletter slots at minFoundingUsd', () => {
  const early = calcSponsorRateCard({ subscribers: 100, openRate: 0.5, cpmUsd: 35, minFoundingUsd: 5 });
  assert.equal(early.foundingSlotUsd, 5);
  assert.equal(early.spotlightUsd, 3);
  assert.equal(early.syndicatePerCallUsd, 0.001);

  const scaled = calcSponsorRateCard({ subscribers: 10000, openRate: 0.5, cpmUsd: 40, minFoundingUsd: 5 });
  assert.equal(scaled.estimatedOpens, 5000);
  assert.equal(scaled.foundingSlotUsd, 200);
  assert.equal(scaled.spotlightUsd, 120);
});

test('generateX402Manifest produces valid manifest and rejects invalid URL', () => {
  const m = generateX402Manifest({
    serviceName: 'oas-guard',
    baseUrl: 'https://an-vex-x402-gateway.moonlightlabs.workers.dev/',
    routes: [{ method: 'post', path: '/v1/oas-guard/diff', priceUsd: 0.002, description: 'OpenAPI diff' }],
  });
  assert.equal(m.protocol, 'x402');
  assert.equal(m.base_url, 'https://an-vex-x402-gateway.moonlightlabs.workers.dev');
  assert.equal(m.routes[0].method, 'POST');
  assert.throws(() => generateX402Manifest({ serviceName: 'x', baseUrl: 'ftp://bad', routes: [{ path: '/', priceUsd: 0.001 }] }), /valid http/);
});

test('generateMarkdownPricingTable outputs GitHub-ready pricing table', () => {
  const md = generateMarkdownPricingTable({ productName: 'oas-guard', x402PriceUsd: 0.002, proMonthlyUsd: 19 });
  assert.match(md, /## Pricing — oas-guard/);
  assert.match(md, /\$0\.002 USDC/);
  assert.match(md, /\$19 \/ mo/);
});

test('quoteX402Manifest aggregates multi-route 80/15/5 portfolio economics', () => {
  const manifest = {
    service: 'vex-x402-gateway',
    routes: [
      { method: 'POST', path: '/v1/sla-bench/analyze', price_usd: 0.002 },
      { method: 'POST', path: '/v1/oracle/verify', price_usd: 0.001 },
    ],
  };
  const q = quoteX402Manifest(manifest, { monthlyCallsPerRoute: 10000, upstreamCostUsd: 0.0002 });
  assert.equal(q.routeCount, 2);
  assert.equal(q.totalGrossUsd, 30);
  assert.equal(q.totalGatewayUsd, 4.5);
  assert.equal(q.totalOracleUsd, 1.5);
  assert.equal(q.totalProviderNetUsd, 20);
  assert.throws(() => quoteX402Manifest({ routes: [] }), /no routes/);
});
