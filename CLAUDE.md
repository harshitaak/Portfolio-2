# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Hand-written static portfolio site (HTML + CSS + vanilla JS) for Harshit Taak, deployed to GitHub Pages at www.harshitaak.com. Apart from the blog (see below) there is no build step, no bundler, no tests, and no templating: every page is a complete standalone HTML file, and what is committed is what ships (`.github/workflows/static.yml` uploads the repo root on every push to `main`).

## Commands

Pages load assets by relative path, so serve over HTTP — `file://` will not load CSS.

```bash
npx -y serve -l 8000 .        # http://localhost:8000 (also wired into .claude/launch.json as "portfolio")
```

`server.ps1` (the README's suggested server) currently crashes after the first response with a Content-Length error, so prefer `serve`.

Tailwind is wired up but **unused** — no page links `assets/css/tailwind.css`, and `main.css` `@import`s it only for the preflight/utility layer already committed. Only touch it if you actually add Tailwind classes:

```bash
npm run tailwind:build        # assets/css/tailwind-input.css -> assets/css/tailwind.css (minified)
npm run tailwind:watch
```

`sharp` is a devDependency for one-off image optimization scripts (run from scratchpad, not committed).

## Architecture

**Pages.** `index.html`, `about.html`, `philosophy.html`, `projects.html`, plus ~19 case-study pages named after the project (`Aquata.html`, `Bamboo Table.html`, … — spaces in filenames are intentional and referenced with `%20`).

**Shared chrome is copy-pasted, not templated.** The `<head>` (GA4 snippet, `theme-init.js`, vendor CSS, `main.css`, Lenis CSS), `<header id="header">`, `<footer id="footer">`, and the floating buttons appear verbatim in every page. A change to nav, footer, meta, or script includes must be applied to every HTML file — grep for the block and edit all of them.

**Styling — one file, three tokens.** All site styling is `assets/css/main.css` (~110 KB, has a table-of-contents comment at the top; Ctrl+F the section name). The palette is `--paper` (background), `--ink` (foreground), `--color` (accent, plus `--color-2/3/4`), all OKLCH. Dark values live in `:root`, light overrides in `.light-mode`. Never introduce raw hex colors in CSS or inlined SVGs; use the tokens so both themes work. Type scale is `--text-{display,headline,title,subtitle,body,caption}-*` tokens, all Satoshi (self-hosted in `assets/fonts/`).

**Theme.** Dark by default. `assets/js/theme-init.js` runs synchronously in `<head>` before `main.css`: reads `localStorage['theme-preference']` (falls back to OS scheme), adds `.light-mode` to `<html>` to avoid a flash, sets a one-per-session `.first-load` class for the navbar intro, and swaps the SVG favicon by OS scheme (Chrome ignores `prefers-color-scheme` inside favicon SVGs). The toggle itself and the `theme_mode` GA user property live in `assets/js/main.js`.

**JS — `assets/js/main.js`** (also has a TOC comment). One IIFE for template-ish behaviors (scrolled header, mobile nav, nav pill, AOS, Typed.js, GLightbox, Isotope filters, Swiper) plus top-level modules: hand-drawn underlines (`svgVariants` array; elements opt in with `draw-line` / `draw-line-style="N"` attributes; uses GSAP's paid DrawSVG plugin if present, else a `stroke-dashoffset` fallback), custom cursor (GSAP `quickTo`), Lenis smooth scroll (skipped under `prefers-reduced-motion`), and a Slides easter egg. Cross-page navigation uses the View Transitions API (`@view-transition` in `main.css`, `view-transition-name: page-content`); going back slides the other way, by the `back` type `theme-init.js` adds on `pagereveal`.

**Sound — `assets/js/sound.js`** (loaded on every page after `main.js`; header comment documents the markup). Web Audio synthesis, no audio files, off by default, saved in `localStorage['sound-preference']`. Only the CTAs (`.btn-fly`), project cards (`.portfolio-link`), blog post cards (`.post-list__item`, the card sound then the arrival swish), project filters, nav links and logo (a note per page, then a swish played by the page being opened), the floating back button (a swish to the right, then the arrival swish from the left), carousels (a note per slide, heard at its place in the carousel), the theme toggles (a light switch click), the scroll-top button (a rise, then a landing at the top), lightbox and mobile menu sound on the site; the `AUTO` list, `data-sound` and `data-hover` opt more in. `[data-sound-toggle]` buttons (desktop header, mobile menu sheet, floating pill) switch it. All pitches are A major. The rest of the palette can be heard on `_design_work/sound/options.html`, and the physical controls (knob, fader, switch, guarded button) live beside it in `controls.html/.css/.js`, separate from the site.

**Vendor.** Bootstrap 5, AOS, Swiper, Isotope + imagesLoaded, GLightbox, Typed.js are vendored under `assets/vendor/`. GSAP 3.13, Lenis 1.2.3, and Lucide come from CDN. Lucide (`data-lucide`) is the only UI icon set; Bootstrap Icons are used only for footer social marks.

**Portfolio grid.** Cards in `projects.html` are filtered by Isotope via `filter-digital` / `filter-furniture` / `filter-visual` / `filter-art` classes (Digital / Furniture / Visual / Art). Adding a project = a card here + a new case-study page + images under `assets/img/<Project>/`.

**Diagram Build (animated inline SVGs).** The philosophy diagrams are inline `<svg class="diagram-build">` that build once when scrolled into view (`initDiagramTrigger` in `main.js` adds `.is-armed`, then `.is-built`). Parts carry a role class (`db-rise`, `db-pop`, `db-gather`, `db-axis-x/y`, `db-spin`, or `pathLength="1"` on strokes to draw them on) plus `style="--step:N"` for order; the full guide is the "Diagram Build" header comment in `main.css`. This play-once trigger is the preferred default for new diagrams; `.diagram-build--scrub` (scroll-scrubbed) is an opt-in exception. Source SVGs come from Figma: export with "Include 'id' attribute" ticked or groups are flattened, and map colors to the theme tokens (`#EEFF00`→`--color`, `#FFBB00`→`--color-2`, `#00E6FF`→`--color-3`, `#DCDBCE`→`--ink`, black→`--paper`).

**Blog (`_blog/`, the one part with a build step).** Eleventy turns the Markdown notes in `_blog/writing/` (an Obsidian vault) into `/blog/`, which is git-ignored and built again on every deploy; `_blog` itself is removed before the upload. It never reads or writes the hand-written pages. Preview with `npm run write --prefix _blog` (whole site on port 8080, as visitors will see it, with a button on the blog list that shows drafts; `layouts/preview.njk`, never in a build). `_blog/layouts/base.njk` is one more copy of the shared chrome, with root-absolute paths, so nav and footer changes go there too. `_blog/obsidian.js` handles Obsidian syntax (`[[links]]`, `![[picture.png|caption|400]]`, callouts, comments); embedded SVGs are inlined, so tokens and Diagram Build classes work. Styles are "# Blog" in `main.css`. A note is live when it is in `Published/` and `publish` is not `false`. `Drafts/` is git-ignored because the GitHub repo is public: never force-add a draft. A post with pictures is a folder of the same name holding the note and its pictures (Obsidian saves pasted ones beside the note), so moving the folder to `Published/` moves both and a draft's pictures stay ignored with it.

**`_design_work/`** is not part of the site. It holds Claude Design canvas artboards (`*.dc.html`, `canvas.json`) and `build.mjs`, which inlines the Satoshi woff2 and derives `LightMode.dc.html` from `Main.dc.html` by hex substitution. Ignore it unless asked about design mockups.

## Working conventions

- Follow @.cursor/rules/karpathy-guidelines.mdc (imported here so Claude Code loads it; Cursor reads the same file): surgical diffs, no speculative abstractions, match existing style, mention (don't delete) unrelated dead code.
- Always reuse existing CSS variables and classes from `main.css` before adding new ones — check for an existing token (color, type scale, spacing) or class that already does the job, and only introduce a new one when nothing fits.
- Images: `assets/img/Hero/2.1.png` and `assets/img/Pilotis/untitled folder/1/Joinery 4.png` have load-bearing alpha and must stay PNG — never flatten to JPEG.
- Verify visual changes in the browser in both themes (toggle in the header) and at mobile width; there is no other test surface.
