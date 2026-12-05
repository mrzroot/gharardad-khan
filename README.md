<p align="center">
  <a href="https://mrzroot.github.io/gharardad-khan/"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/mrz-banner-dark.svg"><img src=".github/assets/mrz-banner-light.svg" alt="Gharardad Khan (قراردادخوان هوشمند): Persian contract risk analyzer" width="100%"></picture></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/release-v1.0.0-e0486b" alt="release v1.0.0" />
  <img src="https://img.shields.io/badge/license-MIT-4dd4a5" alt="MIT license" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178c6" alt="TypeScript" />
  <img src="https://img.shields.io/badge/offline-100%25%20browser-f2c56d" alt="100% offline" />
</p>

<p align="center">
  <a href="https://mrzroot.github.io/gharardad-khan/">Website</a> ·
  <a href="https://mrzroot.github.io/gharardad-khan/app/">Open Tool</a> ·
  <a href="./README.fa.md">فارسی</a> ·
  <a href="https://github.com/mrzroot/gharardad-khan/releases">Releases</a>
</p>

<h2 align="center">gharardad-khan · قراردادخوان هوشمند</h2>

<p align="center">
  Offline-first Persian contract risk analyzer for everyday Iranian contracts (leases, employment, sales agreements, and promissory notes) — with plain-Persian explanations, copyable balanced replacement clauses, and optional Gemini vision for contract photos.
</p>

## Highlights
- **100% local & private by default:** Paste any contract text in the browser with zero server uploads and no account required.
- **Iranian real-world legal patterns:** Detects 19 common high-risk clauses (unilateral landlord termination, major repairs shifted to tenant, eviction before deposit return, blank promissory notes, waiving social security insurance, sweeping option waivers / *کافه خیارات*, uncapped delay penalties) plus 7 missing-clause checks.
- **Persian normalization:** Automatically normalizes Arabic `ك`/`ي`, invisible ZWNJ half-spaces, and Persian/Arabic digits before matching.
- **Optional Gemini 2.5 Flash mode:** Bring your own API key to analyze custom wording or uploaded photos of paper contracts.

## Local Development & Tests
```bash
npm install
npm test
npm run dev
```

> **Disclaimer:** Informational assistant only; not a substitute for a licensed attorney.
