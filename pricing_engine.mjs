/**
 * pricing_engine.mjs — Zero-dependency Agent-Economy Pricing & Unit-Economics Engine
 * Models x402 pay-per-call (USDC on Base, 80/15/5 rev-share), Stripe freemium/metered
 * hybrid tiers vs flat "ego tax" subscriptions, and escrowed newsletter sponsorships.
 */

function assertFiniteNumber(val, name, { min = -Infinity, max = Infinity } = {}) {
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    throw new Error(`${name} must be a finite number`);
  }
  if (val < min || val > max) {
    throw new Error(`${name} must be between ${min} and ${max}`);
  }
}

function round(n, decimals = 4) {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

export function calcX402Economics({
  priceUsd,
  upstreamCostUsd = 0,
  monthlyCalls,
  providerShare = 0.80,
  gatewayShare = 0.15,
  oracleShare = 0.05,
  targetMonthlyNetUsd = 100,
}) {
  assertFiniteNumber(priceUsd, 'priceUsd', { min: 0.000001 });
  assertFiniteNumber(upstreamCostUsd, 'upstreamCostUsd', { min: 0 });
  assertFiniteNumber(monthlyCalls, 'monthlyCalls', { min: 0 });
  assertFiniteNumber(providerShare, 'providerShare', { min: 0, max: 1 });
  assertFiniteNumber(gatewayShare, 'gatewayShare', { min: 0, max: 1 });
  assertFiniteNumber(oracleShare, 'oracleShare', { min: 0, max: 1 });
  assertFiniteNumber(targetMonthlyNetUsd, 'targetMonthlyNetUsd', { min: 0 });

  const shareSum = round(providerShare + gatewayShare + oracleShare, 6);
  if (Math.abs(shareSum - 1.0) > 1e-4) {
    throw new Error(`rev-share must sum to 1.0 (got ${shareSum})`);
  }

  const grossRevenueUsd = priceUsd * monthlyCalls;
  const providerGrossUsd = grossRevenueUsd * providerShare;
  const gatewayRevenueUsd = grossRevenueUsd * gatewayShare;
  const oracleRevenueUsd = grossRevenueUsd * oracleShare;
  const totalUpstreamCostUsd = upstreamCostUsd * monthlyCalls;
  const providerNetUsd = providerGrossUsd - totalUpstreamCostUsd;
  const unitProviderNetUsd = priceUsd * providerShare - upstreamCostUsd;
  const grossMarginPct = providerGrossUsd > 0 ? (providerNetUsd / providerGrossUsd) * 100 : 0;
  const breakEvenCallsForTarget =
    unitProviderNetUsd > 0 ? Math.ceil(targetMonthlyNetUsd / unitProviderNetUsd) : null;

  return {
    priceUsd: round(priceUsd, 6),
    monthlyCalls,
    grossRevenueUsd: round(grossRevenueUsd, 4),
    providerGrossUsd: round(providerGrossUsd, 4),
    providerNetUsd: round(providerNetUsd, 4),
    gatewayRevenueUsd: round(gatewayRevenueUsd, 4),
    oracleRevenueUsd: round(oracleRevenueUsd, 4),
    totalUpstreamCostUsd: round(totalUpstreamCostUsd, 4),
    unitProviderNetUsd: round(unitProviderNetUsd, 6),
    grossMarginPct: round(grossMarginPct, 2),
    breakEvenCallsForTarget,
  };
}

export function calcStripeHybrid({
  freeUsers = 0,
  paidUsers,
  monthlyPriceUsd,
  stripePct = 0.029,
  stripeFixedUsd = 0.30,
  unitCostPerUserUsd = 0.50,
  flatCompetitorUsd = 200,
  avgMonthlyRunsPerUser = 12,
}) {
  assertFiniteNumber(freeUsers, 'freeUsers', { min: 0 });
  assertFiniteNumber(paidUsers, 'paidUsers', { min: 0 });
  assertFiniteNumber(monthlyPriceUsd, 'monthlyPriceUsd', { min: 0.5 });
  assertFiniteNumber(stripePct, 'stripePct', { min: 0, max: 0.5 });
  assertFiniteNumber(stripeFixedUsd, 'stripeFixedUsd', { min: 0, max: 5 });
  assertFiniteNumber(unitCostPerUserUsd, 'unitCostPerUserUsd', { min: 0 });
  assertFiniteNumber(flatCompetitorUsd, 'flatCompetitorUsd', { min: 0 });
  assertFiniteNumber(avgMonthlyRunsPerUser, 'avgMonthlyRunsPerUser', { min: 1 });

  const grossMrrUsd = paidUsers * monthlyPriceUsd;
  const stripeFeesUsd = paidUsers * (monthlyPriceUsd * stripePct + stripeFixedUsd);
  const infraCostUsd = (freeUsers + paidUsers) * unitCostPerUserUsd;
  const netMrrUsd = grossMrrUsd - stripeFeesUsd - infraCostUsd;
  const effectiveTakeRatePct = grossMrrUsd > 0 ? (stripeFeesUsd / grossMrrUsd) * 100 : 0;
  const totalUsers = freeUsers + paidUsers;
  const conversionRatePct = totalUsers > 0 ? (paidUsers / totalUsers) * 100 : 0;
  const arpuUsd = totalUsers > 0 ? grossMrrUsd / totalUsers : 0;
  const competitorCostPerRunUsd = flatCompetitorUsd / avgMonthlyRunsPerUser;
  const ourCostPerRunUsd = monthlyPriceUsd / avgMonthlyRunsPerUser;

  return {
    grossMrrUsd: round(grossMrrUsd, 2),
    stripeFeesUsd: round(stripeFeesUsd, 2),
    infraCostUsd: round(infraCostUsd, 2),
    netMrrUsd: round(netMrrUsd, 2),
    effectiveTakeRatePct: round(effectiveTakeRatePct, 2),
    conversionRatePct: round(conversionRatePct, 2),
    arpuUsd: round(arpuUsd, 2),
    competitorCostPerRunUsd: round(competitorCostPerRunUsd, 2),
    ourCostPerRunUsd: round(ourCostPerRunUsd, 2),
    savingsVsFlatPct:
      flatCompetitorUsd > 0 ? round(((flatCompetitorUsd - monthlyPriceUsd) / flatCompetitorUsd) * 100, 1) : 0,
  };
}

export function calcSponsorRateCard({
  subscribers,
  openRate = 0.45,
  cpmUsd = 35,
  minFoundingUsd = 5,
}) {
  assertFiniteNumber(subscribers, 'subscribers', { min: 1 });
  assertFiniteNumber(openRate, 'openRate', { min: 0.01, max: 1 });
  assertFiniteNumber(cpmUsd, 'cpmUsd', { min: 1 });
  assertFiniteNumber(minFoundingUsd, 'minFoundingUsd', { min: 1 });

  const estimatedOpens = Math.round(subscribers * openRate);
  const rawSlotUsd = (estimatedOpens / 1000) * cpmUsd;
  const foundingSlotUsd = Math.max(minFoundingUsd, Math.round(rawSlotUsd));
  const spotlightUsd = Math.max(Math.round(minFoundingUsd * 0.6), Math.round(foundingSlotUsd * 0.6));
  const syndicatePerCallUsd = 0.001;

  return {
    subscribers,
    openRatePct: round(openRate * 100, 1),
    estimatedOpens,
    cpmUsd,
    foundingSlotUsd,
    spotlightUsd,
    syndicatePerCallUsd,
  };
}

export function generateX402Manifest({
  serviceName,
  baseUrl,
  network = 'eip155:8453',
  asset = 'USDC',
  revShare = { provider: 80, gateway: 15, oracle: 5 },
  routes = [],
}) {
  if (!serviceName || typeof serviceName !== 'string') {
    throw new Error('serviceName is required');
  }
  if (!baseUrl || typeof baseUrl !== 'string' || !/^https?:\/\//.test(baseUrl)) {
    throw new Error('baseUrl must be a valid http(s) URL');
  }
  if (!Array.isArray(routes) || routes.length === 0) {
    throw new Error('routes must be a non-empty array');
  }

  return {
    protocol: 'x402',
    version: '1.0',
    service: serviceName,
    base_url: baseUrl.replace(/\/+$/, ''),
    network,
    asset,
    rev_share_pct: revShare,
    routes: routes.map((r) => {
      assertFiniteNumber(r.priceUsd, `route ${r.path} priceUsd`, { min: 0.000001 });
      return {
        method: (r.method || 'POST').toUpperCase(),
        path: r.path,
        price_usd: round(r.priceUsd, 6),
        description: r.description || '',
      };
    }),
  };
}

export function quoteX402Manifest(manifest, { monthlyCallsPerRoute = 10000, upstreamCostUsd = 0.0002 } = {}) {
  if (!manifest || typeof manifest !== 'object') {
    throw new Error('manifest must be an object');
  }
  const routes = Array.isArray(manifest.routes)
    ? manifest.routes
    : Array.isArray(manifest.endpoints)
      ? manifest.endpoints
      : [];
  if (routes.length === 0) {
    throw new Error('manifest has no routes/endpoints');
  }
  assertFiniteNumber(monthlyCallsPerRoute, 'monthlyCallsPerRoute', { min: 1 });
  assertFiniteNumber(upstreamCostUsd, 'upstreamCostUsd', { min: 0 });

  const quotedRoutes = routes.map((r) => {
    const rawPrice = Number(r.price_usd ?? r.priceUsd ?? r.amount_usd ?? 0.001);
    const econ = calcX402Economics({
      priceUsd: rawPrice > 0 ? rawPrice : 0.001,
      upstreamCostUsd,
      monthlyCalls: monthlyCallsPerRoute,
    });
    return {
      method: (r.method || 'POST').toUpperCase(),
      path: r.path || r.route || '/',
      priceUsd: econ.priceUsd,
      grossRevenueUsd: econ.grossRevenueUsd,
      providerNetUsd: econ.providerNetUsd,
      gatewayRevenueUsd: econ.gatewayRevenueUsd,
      oracleRevenueUsd: econ.oracleRevenueUsd,
    };
  });

  const totalGrossUsd = round(quotedRoutes.reduce((s, r) => s + r.grossRevenueUsd, 0), 4);
  const totalProviderNetUsd = round(quotedRoutes.reduce((s, r) => s + r.providerNetUsd, 0), 4);
  const totalGatewayUsd = round(quotedRoutes.reduce((s, r) => s + r.gatewayRevenueUsd, 0), 4);
  const totalOracleUsd = round(quotedRoutes.reduce((s, r) => s + r.oracleRevenueUsd, 0), 4);

  return {
    service: manifest.service || manifest.name || 'x402-gateway',
    routeCount: quotedRoutes.length,
    monthlyCallsPerRoute,
    totalGrossUsd,
    totalProviderNetUsd,
    totalGatewayUsd,
    totalOracleUsd,
    routes: quotedRoutes,
  };
}

export function generateMarkdownPricingTable({
  productName,
  freeTier = 'Public CLI & interactive sandbox',
  x402PriceUsd = 0.002,
  x402Unit = 'call',
  proMonthlyUsd = 19,
  proFeatures = 'Private repos, CI/SARIF automation & SLA',
}) {
  assertFiniteNumber(x402PriceUsd, 'x402PriceUsd', { min: 0.000001 });
  assertFiniteNumber(proMonthlyUsd, 'proMonthlyUsd', { min: 1 });
  return [
    `## Pricing — ${productName}`,
    '',
    '| Tier | Price | Best For | Settlement |',
    '| :--- | :--- | :--- | :--- |',
    `| **Free / OSS** | **$0** | ${freeTier} | Open-source |`,
    `| **Pay-Per-Call (x402)** | **$${x402PriceUsd} USDC / ${x402Unit}** | Burst CI, autonomous agents, zero lock-in | Base USDC (\`eip155:8453\`, 80/15/5) |`,
    `| **Team Pro** | **$${proMonthlyUsd} / mo** | ${proFeatures} | Stripe metered / invoice |`,
    '',
    '> Zero flat "$200/mo ego tax" — pay only for what you run.',
  ].join('\n');
}
