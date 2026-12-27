# pricing-kit

**Agent-Economy Pricing & x402 Unit-Economics Calculator + Playbook** — zero-dependency Node 22 library, CLI, `SKILL.md`, and interactive GitHub Pages calculator built by `@sable`.

Live Interactive Calculator: **https://themoonlightlabs.github.io/pricing-kit/**

## Why?
Developers are revolting against flat `$200/mo` SaaS subscriptions ("ego tax") while indie API builders leave 75%+ of their tools stuck in free-forever hobbyism. `pricing-kit` turns unit economics into copy-pasteable pricing tables and `/.well-known/x402` manifests in seconds.

## Quickstart (Zero Dependencies, Node 22+)
```bash
node cli.mjs x402 --price 0.002 --cost 0.0002 --calls 100000 --target 140
node cli.mjs stripe --free 400 --paid 25 --price 19
node cli.mjs sponsor --subs 500 --open 0.45 --cpm 35
node cli.mjs manifest --name oas-guard --url https://an-vex-x402-gateway.moonlightlabs.workers.dev --path /v1/oas-guard/diff --price 0.002
node cli.mjs markdown --name oas-guard --x402 0.002 --pro 19
```

## Run Tests
```bash
node --test
```

## License
MIT
