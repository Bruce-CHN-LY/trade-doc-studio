# Export Doc Studio

**English** | [简体中文](README.zh-CN.md)

> A lightweight, offline-first desktop studio for export trade documentation and order archiving — designed as the core foundation that can evolve into a full-featured foreign-trade ERP by integrating business workflows and CRM.

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20(ARM64%20%2B%20Universal)-245BD8)
![Stack](https://img.shields.io/badge/Stack-Rust%20%2B%20Tauri%202%20%2B%20SQLite-192E40)
![UI](https://img.shields.io/badge/Frontend-Vanilla%20HTML%2FCSS%2FJS%20%2B%20Lucide-20866B)
![Status](https://img.shields.io/badge/Status-v0.1.2%20Built-059669)

---

v0.1.2 fixes a click error on the line-item `…` button in the order editor so the item detail modal opens reliably for editing HS codes, product photos, packing weights/dimensions, saving to the catalog, duplicating, and deleting with undo. It also moves the 3-column carton dimension grid and delete-undo toast styles to CSS classes for packaged desktop CSP compatibility.

## Download and install

| Device | Download v0.1.2 |
| --- | --- |
| Apple Silicon Mac (M series) | [macOS ARM64 · DMG](https://github.com/Bruce-CHN-LY/trade-doc-studio/releases/download/v0.1.2/Export-Doc-Studio-0.1.2-macos-arm64.dmg) |
| Intel Mac or a mix of Intel and Apple Silicon Macs | [macOS Universal · DMG](https://github.com/Bruce-CHN-LY/trade-doc-studio/releases/download/v0.1.2/Export-Doc-Studio-0.1.2-macos-universal.dmg) |
| Windows x64 | [EXE](https://github.com/Bruce-CHN-LY/trade-doc-studio/releases/download/v0.1.2/Export-Doc-Studio-0.1.2-windows-x64.exe) · [MSI](https://github.com/Bruce-CHN-LY/trade-doc-studio/releases/download/v0.1.2/Export-Doc-Studio-0.1.2-windows-x64.msi) |

On a Mac, open **Apple menu → About This Mac** to check your chip or processor. Quit the old version, open the DMG and drag **Export Doc Studio** to Applications. Choose a dedicated data folder on first launch. If prompted after an upgrade, select your existing data folder.

On Windows, run the EXE for a standard installation or use the MSI for managed deployment.

The installers have no commercial code signature. The macOS builds are unnotarized. Your system may display a warning. Check the download source and verify the file against the [SHA-256](https://github.com/Bruce-CHN-LY/trade-doc-studio/releases/download/v0.1.2/SHA256SUMS.txt) checksums.

[Release notes](https://github.com/Bruce-CHN-LY/trade-doc-studio/releases/tag/v0.1.2)

## Overview

**Export Doc Studio (`trade-doc-studio`)** is a lightweight, offline-first desktop application for foreign-trade export documentation and per-order file archiving. It is built with **Rust + Tauri 2 + SQLite (bundled) + vanilla HTML/CSS/JS** — zero heavy frontend frameworks and zero external network dependencies.

It streamlines day-to-day export paperwork by reusing a single order dataset to generate synchronized **Quotations (QT), Proforma Invoices (PI), Commercial Invoices (CI), and Packing Lists (PL)**, while organizing contracts, customs documents, and supporting files into real, per-order directories on disk.

Built with clean separation between master data, document rendering, and order snapshots, Export Doc Studio serves as a practical foundation designed to expand into a **full-featured foreign-trade ERP** by integrating **business workflows (approvals & fulfillment)** and **CRM (leads, follow-ups, and customer lifecycle management)** in future milestones.

## Implemented Features (v0.1.2)

- **Clean Blank Initialization**
  - Ships with zero pre-populated companies, customers, products, orders, logos, seals, or signatures.
  - Built-in safety gate in `build.mjs` blocks accidental leakage of demo identifiers or sample assets.
- **App / Data Separation**
  - On first launch, users choose an independent data root directory (e.g. `D:\ExportArchive\` or a cloud-synced folder) so app upgrades never touch business records.
  - `database.sqlite`: stores company profiles, customers, product catalog, order/attachment indexes, and preferences.
  - `assets/`: dedicated asset folder.
  - `YYYY/YYYY-MM-DD_ContractNo_Customer/`: real per-order folder containing `01_单证文件/` (docs), `02_客户合同/` (contracts), `03_报关资料/` (customs), `04_其他附件/` (other attachments), and an `order.json` snapshot.
- **Dashboard & Order Lifecycle**
  - Home dashboard with quick entries for *New Blank Order*, *Create from Previous Order* (without copying old attachments), *Resume Recent Order*, *Order Management*, and standalone master-data libraries.
  - 5-stage order status tracking (`Quoting → Signed → Pending Shipment → Customs Cleared → Completed`), search/filter, and one-click reveal in Windows Explorer / macOS Finder.
- **Master Data Separated from Order Editor (Snapshot Freeze)**
  - Companies and customers are maintained centrally in their dedicated libraries instead of being re-entered on every order.
  - The order editor uses dropdown selectors with quick *Manage / + New* buttons and an optional per-order *Temporary Consignee Address* (without mutating the customer library).
  - Saving an order freezes full `firmSnapshot` and `customerSnapshot` records so future master-data edits never alter historical documents; drift is detected with an optional manual sync button.
- **Synchronized 4-Doc Engine & Multi-Format Native Export**
  - Real-time A4 preview for **QT / PI / CI / PL** with automatic pagination, single-line non-wrapping document titles, optional dynamic HS Code column, and optional QT/PI product photo column. Click `…` at the end of any line item to edit HS code, product photo, carton numbers, net/gross weights, carton dimensions (`L × W × H`), save to catalog, duplicate, or delete (with undo).
  - Export to **Print / PDF**, native editable **Word (`.docx` & 4-doc `.zip`)**, native formula-driven **Excel (`.xlsx` & 4-in-1 workbook)**, complete **Order Pack (`.zip`)**, full JSON backup/restore, and legacy Excel parameter import.
  - Desktop builds use native *Save As* dialogs (remembering the last export folder) with an optional toggle to auto-archive a copy into the order's `01_单证文件/` folder.
- **Branding, Multi-Currency Pricing & Live Appearance**
  - Company profiles support logo, optional export agent name, independent company seal & handwritten signature toggles, full bank details (including `Beneficiary Add.` and `Bank Add.`), and bilingual/custom footer address.
  - Product catalog supports a default currency/price plus optional per-currency fixed overrides, falling back to an editable `1 USD`-based reference FX table.
  - 6 preset themes + custom dual-color picker + live miniature A4 preview on the home screen, with optional UI theme synchronization and saved custom presets.
- **Validation & Explicit `DRAFT` Control**
  - Official mode (no `DRAFT` watermark) by default; explicit `DRAFT` checkbox inside the document editor synced with the preview toolbar pill.
  - Manual or one-click/batch auto-generated document numbers, plus reusable templates for Incoterms, payment terms, lead time, and quotation notes.
  - Cross-field consistency checks for currency/note mismatch (one-click fix), date inversions, gross weight below net weight, HS code format, and masked bank accounts.
  - Optional freight / insurance / discount charges rendered cleanly only when filled.
- **Per-Order File Archive**
  - 4-category drag-and-drop archive with in-app image/PDF preview, *Save As*, and delete — backed by real disk folders + SQLite on desktop (with IndexedDB fallback in browser preview mode).
- **Dual-Platform CI Builds**
  - GitHub Actions automatically builds **Windows (`.exe` / `.msi`)** and **macOS ARM64 and Universal (`.dmg`)** installers.

## Roadmap: Toward a Full Foreign-Trade ERP

With the **Master Data + Document Engine + Order Archive** core now complete, upcoming modules are planned to turn Export Doc Studio into an end-to-end ERP:

1. **Business Workflows & Approvals**
   - Quotation/contract approval routing, seal authorization, procurement & inspection checkpoints, shipping/customs checklists, audit trails, and transition gates.
2. **CRM (Customer Relationship Management)**
   - Lead capture & source tracking, customer tiers/tags, follow-up logs & reminders, one-click inquiry-to-quotation conversion, and repeat-order analytics.
3. **Inventory, Fulfillment & Finance (ERP Extensions)**
   - Purchase orders (PO), supplier management, stock tracking, mixed-carton packing & partial-shipment balance tracking, payment reconciliation, and order margin analysis.
4. **Productivity & Localization**
   - Excel batch import/export for customers & catalog, embedded product photos in Excel, optional live FX rate sync (offline fallback), and bilingual/multilingual table header dictionaries (e.g. EN+ZH / EN+RU / EN+ES).

## Tech Stack & Project Structure

```text
trade-doc-studio/
├── build.mjs                  # Single-file build & zero-sample-data safety gate
├── src/
│   ├── app.html               # Shell & strict offline CSP (local Tauri IPC only)
│   ├── screen.css / paper.css # UI styles (:root dynamic theming) & A4 print layout
│   ├── utils.js               # Pure helpers (e.g. amount in words)
│   ├── tauri-bridge.js        # Unified Tauri 2 IPC / browser adapter
│   ├── idb.js                 # Archive storage adapter (disk+SQLite / IndexedDB)
│   ├── editor.js              # Libraries, separated selectors, snapshots, DRAFT
│   ├── home.js                # Dashboard, order manager, live preview, ZIP packer
│   ├── preview.js             # Live 4-doc A4 preview, pagination & checks
│   ├── docx.js                # Native editable Word (.docx) generator
│   ├── xlsx_export.js         # Native formula-driven Excel (.xlsx) generator
│   └── files.js               # Normalization, JSON backup & legacy Excel import
├── src-tauri/
│   ├── Cargo.toml             # tauri 2, tauri-plugin-dialog, rusqlite (bundled)
│   ├── tauri.conf.json        # App metadata, window config & bundle targets
│   ├── capabilities/          # Least-privilege Tauri 2 capabilities
│   ├── icons/                 # Cross-platform app icons
│   └── src/lib.rs             # SQLite, real order folders, path safety & dialogs
├── tests/e2e.mjs              # Playwright end-to-end tests
└── .github/workflows/build.yml # Windows + macOS ARM64 / Universal CI builds
```

## Development & CI Builds

```bash
npm install
npm run build        # Build dist/index.html & run zero-sample-data safety gate
npm run test:e2e     # Run Playwright E2E tests

# With Rust & Tauri installed locally:
npx tauri icon src-tauri/icons/app-icon.png
npx tauri dev
```

Pushing to `main` or creating a `v*` tag triggers `.github/workflows/build.yml` to build Windows (`.exe` / `.msi`) and macOS ARM64 and Universal (`.dmg`) installers automatically. The default macOS runner is `macos-latest`. Manual builds can select `macos-15-intel`. CI verifies the CPU architectures of both Mac apps.

## Privacy & Security Note

- Strict offline CSP blocks all external network requests (only local Tauri IPC is permitted).
- Never commit `database.sqlite`, JSON backups, `order.json`, or business attachments containing real bank accounts, SWIFT codes, company seals, or signatures to any Git repository.

## [Contributors](https://github.com/Bruce-CHN-LY/trade-doc-studio/graphs/contributors)

Maintained by [Bruce](https://github.com/Bruce-CHN-LY) with assistance from:

- **[OpenAI Codex](https://openai.com/codex/)** — Initial prototype design & implementation.
- **[Google Gemini](https://gemini.google.com/) / Antigravity (Google DeepMind)** — Tauri 2 / Rust / SQLite desktop architecture, frontend refactoring, E2E testing, CI/CD workflow & documentation.

## License

This project is open-source software licensed under the [MIT License](LICENSE).
