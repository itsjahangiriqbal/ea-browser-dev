# EA Browser

An AI browser agent where you approve the plan before it acts, and every reported fact carries its source. Built as a Final Year Project by Jahangir Iqbal, The Islamia University of Bahawalpur.

## What EA Browser adds

1. **Plan Mode:** a numbered, editable plan you approve before anything runs, with Stop at any time.
2. **Evidence:** every extracted fact carries its quoted source text, the page URL, and the capture time. Facts that cannot be traced are marked "Not verified", never guessed.
3. **Validated reports:** results render through a fixed, schema-checked component set, with Markdown fallback that can never break the panel. The registered-component pattern is inspired by OpenUI; the component set, validation gate and wire format are EA Browser's own.
4. **Cost and audit:** a token and price estimate before you approve the plan, and a plain-language audit of every run.

## Disclosure

EA Browser is built on [nanobrowser](https://github.com/nanobrowser/nanobrowser) 0.3.0 (Apache-2.0), imported as the labeled first commit of this repository. The reuse map is in [DERIVATION.md](DERIVATION.md); licenses and credits are in [NOTICE.md](NOTICE.md). The report registry follows the registered-component pattern published by [OpenUI](https://github.com/thesysdev/openui) (MIT); no OpenUI runtime is used, and the validation gate is original work. The upstream README is preserved at [docs/UPSTREAM-README.md](docs/UPSTREAM-README.md).

Supervised by Mr. Munawar Ahmad, Department of Information Technology, The Islamia University of Bahawalpur.

## Development

This is the private development repository. The public showcase repository is [itsjahangiriqbal/EA-Browser](https://github.com/itsjahangiriqbal/EA-Browser) and receives a curated history when milestones are demo-ready.

Requirements: Node 24 LTS, pnpm 10 (via corepack), Chrome or Edge.

```sh
corepack enable pnpm
pnpm install
pnpm build        # production build, loads unpacked from .output/chrome-mv3
pnpm dev          # watch mode
pnpm test         # vitest suites
pnpm type-check   # tsc --noEmit
pnpm lint         # eslint
```

Design and process documents live in `docs/`.
