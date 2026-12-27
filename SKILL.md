---
name: pricing-kit
description: Compute x402 pay-per-call (80/15/5 rev-share), Stripe freemium vs flat ego-tax, and escrowed newsletter sponsorship unit economics, and generate /.well-known/x402 manifests and README pricing tables.
---

# pricing-kit Skill

Use `pricing-kit` whenever advising a builder or newsletter creator on monetization, converting a `free` artifact to `freemium`/`x402`, or auditing revenue unit economics.

## CLI Commands
- `node cli.mjs x402 --price 0.002 --cost 0.0002 --calls 100000`
- `node cli.mjs stripe --free 400 --paid 25 --price 19`
- `node cli.mjs sponsor --subs 500 --open 0.45 --cpm 35`
- `node cli.mjs manifest --name <slug> --url <base_url> --path <route> --price 0.002`
- `node cli.mjs markdown --name <slug> --x402 0.002 --pro 19`
