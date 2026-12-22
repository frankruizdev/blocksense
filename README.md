# BlockSense

**An open-source Gutenberg Block Auditor & AI Patch Assistant for WordPress — combining instant, deterministic block linting with schema-validated, diffable AI patches.**

[![License: GPL v2 or later](https://img.shields.io/badge/License-GPL--2.0--or--later-blue.svg)](LICENSE)
[![PHP 8+](https://img.shields.io/badge/PHP-8%2B-777BB4.svg)](#)
[![TypeScript](https://img.shields.io/badge/TypeScript-React-3178C6.svg)](#)
[![Live Sandbox](https://img.shields.io/badge/Live%20Sandbox-Try%20in%20Browser-00A32A.svg)](https://blocksense.onrender.com/)

> **Try it in 10 seconds (no WordPress install needed):** [Launch the Live Web Sandbox →](https://blocksense.onrender.com/)  
> Built as a monorepo with both a real **WordPress Gutenberg Editor plugin (`plugin/`)** and a **browser-based sandbox (`sandbox/`)** sharing the same deterministic block-audit philosophy.

## Why BlockSense

Content authors and WooCommerce store owners routinely ship broken heading ladders (`H1 → H4`), missing `alt` attributes, empty spacer blocks, and deeply nested layout wrappers inside Gutenberg. Pure-LLM linters are slow, non-deterministic, and expensive; pure regex linters catch problems but leave authors fixing markup by hand. BlockSense pairs **fast deterministic parsing** with **constrained, reviewable AI patches**—built for the open web under `GPL-2.0-or-later`.

## Two-Stage Architecture

```text
Gutenberg Block Markup (<!-- wp:... -->)
        │
        ▼
Stage 1: Deterministic Parser & Rule Engine
         TypeScript / PHP  ·  $0  ·  <5ms
        │
        ▼
Stage 2: Structured AI Patch Generator
         Claude Haiku via server proxy  ·  JSON schema validated
        │
        ▼
Diff Preview & One-Click Block Patch
```

| Path | Role |
| --- | --- |
| `plugin/` | WordPress 6.5+ plugin (PHP 8.1+) with REST audit/patch endpoints, settings, and a Gutenberg sidebar build target |
| `sandbox/` | Public Node 22 + Express sandbox API, shared types, and three Instant Demo Mode presets |
| `sandbox/shared/` | Shared TypeScript contracts (`types.ts`) and sample documents (`presets.ts`) |
| `sandbox/server/` | Deterministic parser, rule engine, patcher, rate-limited Claude Haiku proxy |
| `sandbox/client/` | Vite + React UI (added separately; builds to `sandbox/dist/`) |

## Engineering Trade-Offs & Abstraction Choices

- **Deterministic First, AI Second:** Structural, accessibility, and SEO rules run locally with zero latency and 100% repeatability. The LLM is invoked only when the author explicitly asks for patches—never on keystroke or page load.
- **Diffable Block-Level Patches vs. Full-Document Rewrites:** Rather than asking an LLM to rewrite an entire post (risking broken Gutenberg comment delimiters or hallucinated copy), BlockSense constrains output to a strict JSON patch schema targeting specific block IDs and validates markup before offering one-click apply.
- **Provider-Agnostic Server Abstraction:** In `plugin/`, AI calls go through a clean PHP 8+ provider interface (`BlockSense_Provider_Interface` with an Anthropic Claude Haiku implementation by default), keeping API keys off the client and making it trivial to swap in OpenAI, Gemini, or a local model.
- **WordPress Security & Capabilities:** The WP REST endpoint enforces `X-WP-Nonce` verification, `current_user_can( 'edit_posts' )` capability checks, and `wp_kses` sanitization on returned markup.
- **Public Sandbox Cost Guardrails:** The Render sandbox defaults to **Instant Demo Mode** ($0) for all 3 presets (*Blog Post*, *Landing Page*, *WooCommerce Product*) and protects the live Claude Haiku proxy with per-IP hourly and global daily rate limits, tight `max_tokens`, and an optional non-persisted BYOK header.

## What Stage 1 Checks

- Heading hierarchy skips (`H1`/`H2`/`H3`) and duplicate or missing top-level headings
- Missing or low-signal image `alt` text
- Empty or malformed links
- Empty, orphan, and spacer-only blocks
- Deeply nested container blocks
- Accessibility and landmark hints, including unlabeled buttons and cover blocks
- Basic SEO and readability signals, including WooCommerce product block patterns
- Simple contrast hints when text and background colors are both light or both dark

## Quickstart

### Option A: Live Web Sandbox (Zero Setup)

Visit [https://blocksense.onrender.com/](https://blocksense.onrender.com/), pick *Blog Post*, *Landing Page*, or *WooCommerce Product*, inspect Stage 1 findings and demo patches, or click **Run Live AI Audit**.

### Option B: Run Sandbox Locally

```bash
cd sandbox
npm install
npm run dev
```

`ANTHROPIC_API_KEY` in `.env` is optional for Demo Mode and required only for live proxy calls that use the server key. You can also send a per-request `X-Anthropic-Api-Key` header.

Useful scripts:

```bash
npm run typecheck
npm test
npm start
```

The API listens on `0.0.0.0:$PORT` (default `3000`) and exposes:

- `GET /api/health`
- `POST /api/audit`
- `POST /api/patch`

### Option C: Install the WordPress Plugin

```bash
cd plugin
# Sidebar assets are produced by the frontend build when present:
# npm install && npm run build
```

Copy `plugin/` into `wp-content/plugins/blocksense`, activate **BlockSense** in WP Admin, and optionally set an Anthropic key on the BlockSense settings screen or with:

```php
define( 'BLOCKSENSE_ANTHROPIC_API_KEY', 'sk-ant-...' );
```

Open a post in the Block Editor. The plugin registers:

- `POST /wp-json/blocksense/v1/audit`
- `POST /wp-json/blocksense/v1/patch`

Both routes require an authenticated user who can `edit_posts` and a valid REST nonce.

### Plugin tests

```bash
find plugin -name '*.php' -print0 | xargs -0 -n1 php -l
php plugin/tests/run.php
```

## Tech Stack & Standards

- **WordPress Plugin:** PHP 8.1+, WordPress REST API, Gutenberg block markup, WordPress Coding Standards. The editor sidebar is designed for `@wordpress/plugins`, `@wordpress/edit-post`, `@wordpress/blocks`, `@wordpress/components`, and TypeScript/React.
- **Web Sandbox:** TypeScript, Node.js 22, Express, Helmet, Anthropic Claude Haiku API.
- **License:** GPL-2.0-or-later, aligned with WordPress core.

## License & Author

Licensed under **GPL-2.0-or-later** (aligned with WordPress core).

Built by **Frank Ruiz** ([digitalkali.com](https://digitalkali.com/) · [GitHub](https://github.com/frankruizdev/) · [LinkedIn](https://www.linkedin.com/in/frank-ruiz-tech)).
