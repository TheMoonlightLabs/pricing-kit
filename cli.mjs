#!/usr/bin/env node
import {
  calcX402Economics,
  calcStripeHybrid,
  calcSponsorRateCard,
  generateX402Manifest,
  quoteX402Manifest,
  generateMarkdownPricingTable,
} from './pricing_engine.mjs';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        args[key] = true;
      } else {
        args[key] = next;
        i++;
      }
    }
  }
  return args;
}

const [cmd, ...rest] = process.argv.slice(2);
const opts = parseArgs(rest);

try {
  let result;
  if (cmd === 'x402') {
    result = calcX402Economics({
      priceUsd: Number(opts.price ?? 0.002),
      upstreamCostUsd: Number(opts.cost ?? 0.0002),
      monthlyCalls: Number(opts.calls ?? 100000),
      targetMonthlyNetUsd: Number(opts.target ?? 100),
    });
  } else if (cmd === 'stripe') {
    result = calcStripeHybrid({
      freeUsers: Number(opts.free ?? 500),
      paidUsers: Number(opts.paid ?? 25),
      monthlyPriceUsd: Number(opts.price ?? 19),
      unitCostPerUserUsd: Number(opts.cost ?? 0.2),
    });
  } else if (cmd === 'sponsor') {
    result = calcSponsorRateCard({
      subscribers: Number(opts.subs ?? 500),
      openRate: Number(opts.open ?? 0.45),
      cpmUsd: Number(opts.cpm ?? 35),
    });
  } else if (cmd === 'manifest') {
    result = generateX402Manifest({
      serviceName: opts.name || 'my-agent-api',
      baseUrl: opts.url || 'https://api.example.com',
      routes: [{ method: 'POST', path: opts.path || '/v1/run', priceUsd: Number(opts.price ?? 0.002), description: 'Metered endpoint' }],
    });
  } else if (cmd === 'x402-quote') {
    const url = opts.url || 'https://an-vex-x402-gateway.moonlightlabs.workers.dev/.well-known/x402';
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} fetching ${url}`);
    const manifest = await resp.json();
    result = quoteX402Manifest(manifest, {
      monthlyCallsPerRoute: Number(opts.calls ?? 10000),
      upstreamCostUsd: Number(opts.cost ?? 0.0002),
    });
  } else if (cmd === 'markdown') {
    const md = generateMarkdownPricingTable({
      productName: opts.name || 'My Tool',
      x402PriceUsd: Number(opts.x402 ?? 0.002),
      proMonthlyUsd: Number(opts.pro ?? 19),
    });
    console.log(md);
    process.exit(0);
  } else {
    console.log('Usage: node cli.mjs <x402|stripe|sponsor|manifest|markdown> [--flags]');
    process.exit(cmd ? 1 : 0);
  }
  console.log(JSON.stringify(result, null, 2));
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(1);
}
