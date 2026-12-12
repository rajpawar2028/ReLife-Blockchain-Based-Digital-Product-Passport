# ReLife UI Re-Skin Changelog (Synapse Design System)

---

## Phase 0 & Phase 1 — Design System Foundation + Home Page (`index.html`)

### Files Created
- [frontend/css/theme.css](frontend/css/theme.css): Shared Synapse design tokens (`#030303` Vantablack canvas, Violet `#8B5CF6`, Cyan `#06B6D4`, Emerald `#10B981` status, `Instrument Serif` + `Inter`, glass surfaces, `rgba(255,255,255,0.05/0.1)` borders, `cubic-bezier(0.23,1,0.32,1)` easing) and reusable components (floating glass nav pill, ambient orbs, Shiny Border button wrapper, interactive 3-col feature grid, IDE code window, infinite ticker, 4-column footer, reduced-motion & mobile breakpoints).
- [frontend/js/reveal.js](frontend/js/reveal.js): Lightweight vanilla JS `IntersectionObserver` scroll-reveal helper for `[data-reveal]` elements (respects `prefers-reduced-motion: reduce`).
- [UI_SELECTORS.md](UI_SELECTORS.md): Registry of all DOM IDs, JS-referenced classes, inline handlers, and test assertions preserved across all 9 portals.

### Files Modified
- [frontend/index.html](frontend/index.html):
  - Loaded Google Fonts (`Instrument Serif` 400 + `Inter` 300/400/600) and `css/theme.css` after `css/styles.css`.
  - Added ambient violet/cyan orbs layer (`aria-hidden="true"`).
  - Re-skinned navbar into the Synapse floating glass pill keeping all 7 nav links and wallet controls (`#headerRoleBadge`, `#walletBadge`, `#connectWalletBtn`) intact.
  - Upgraded Hero section (`Instrument Serif` headline with animated shimmer word, radial violet/cyan gradient glow, Shiny Border primary CTA wrapper, staggered entrance).
  - Converted stats section into full-width infinite horizontal ticker keeping live `#statProducts`, `#statNetwork`, and `#statStorage`.
  - Applied Synapse 3-column interactive card styling + scroll-reveal (`[data-reveal]`) to the Lifecycle Pillars grid.
  - Upgraded footer into 4-column `#050505` layout preserving `#footerContractLink` and adding the pulsing emerald `"All Systems Operational"` indicator.

### Behavior Verification
- `npx hardhat test`: **356 passing (0 failures)**.
- Local Express serving check (`http://localhost:5000/index.html`, `/css/theme.css`, `/js/reveal.js`): **200 OK**, `reveal.js` syntax valid.
- *(Note: Live Chrome DevTools automated screenshot/DOM check could not connect because Chrome remote debugging `DevToolsActivePort` was not active; ready for visual review in your browser.)*

### Rollback Instructions
```powershell
# Revert Home page UI only (keeps theme.css/reveal.js available):
git checkout -- frontend/index.html

# Or revert all Phase 0/1 UI files completely:
git checkout -- frontend/index.html
Remove-Item frontend/css/theme.css, frontend/js/reveal.js
```

---

## Phase 2 — Manufacturer Portal (`manufacturer.html`)

### Files Modified
- [frontend/css/theme.css](frontend/css/theme.css): Added dark glass styling for `select option` dropdowns and `input[type="file"]::file-selector-button`.
- [frontend/manufacturer.html](frontend/manufacturer.html):
  - Loaded Google Fonts (`Instrument Serif`, `Inter`) and `css/theme.css` after `css/styles.css`.
  - Added ambient orbs layer (`synapse-orbs`).
  - Applied Synapse floating glass pill nav and 4-column footer preserving `#footerContractLink` and `"All Systems Operational"` indicator.
  - Wrapped auth Connect button and `#submitProductBtn` inside `.synapse-btn-wrap` without altering any IDs, `disabled` states, or `onclick`/`submit` handlers.
  - Preserved all form fields, alerts (`#unauthorizedAlert`, `#wrongNetworkAlert`, `#txStatusCard`), table, pagination controls, and exact script order (`js/config.js` &rarr; `js/contract-data.js` &rarr; `js/wallet.js` &rarr; `js/manufacturer.js` &rarr; `js/reveal.js`).

### Behavior Verification
- `npx hardhat test`: Verified after final edit.

### Rollback Instructions
```powershell
git checkout -- frontend/manufacturer.html
```

---

## Phase 3 — Repair Center Portal (`repair.html`)

### Files Modified
- [frontend/repair.html](frontend/repair.html):
  - Loaded Google Fonts (`Instrument Serif`, `Inter`) + `css/theme.css` after `css/styles.css`, and added ambient orbs (`synapse-orbs`).
  - Updated `.preview-box` glass styling (`rgba(8,8,8,0.8)`, `rgba(255,255,255,0.1)` border, `20px` radius) and uppercase letter-spaced labels while preserving `#productPreviewBox`, `#previewModel`, `#previewBrand`, `#previewSerial`, `#previewOwner`, and `#previewStatusBadge`.
  - Wrapped Connect MetaMask and `#submitRepairBtn` inside `.synapse-btn-wrap` without changing IDs, handlers, or `#repairSpinner`.
  - Preserved `#pauseBanner`, `#wrongNetworkAlert`, `#unauthorizedAlert`, `#txStatusCard`, all repair form fields, and service history table (`#repairsTableBody`).
  - Applied the 4-column `.synapse-footer` keeping `#footerContractLink` and `"All Systems Operational"`, and added `js/reveal.js`.

### Rollback Instructions
```powershell
git checkout -- frontend/repair.html
```

---

## Phase 4 — Owner Dashboard (`owner.html`)

### Files Modified
- [frontend/owner.html](frontend/owner.html):
  - Loaded Google Fonts (`Instrument Serif`, `Inter`) + `css/theme.css` after `css/styles.css`, and added ambient orbs (`synapse-orbs`).
  - Upgraded `.owner-card`, `.transfer-form`, `.history-list`, and `#incomingTransfersSection` panel to Synapse dark glass (`rgba(255,255,255,0.02)`, `24px` radius, violet glow & lift on hover).
  - Wrapped Connect MetaMask inside `.synapse-btn-wrap` without altering handlers.
  - Preserved all IDs (`#authSection`, `#dashboardSection`, `#incomingTransfersSection`, `#incomingGrid`, `#ownedCount`, `#productsGrid`, `#emptyNotice`, `#refreshBtn`, `#txStatusCard`, `#txStatusMessage`) and `owner.js` intact.
  - Applied the 4-column `.synapse-footer` preserving `#footerContractLink` and `"All Systems Operational"`, and added `js/reveal.js`.

### Rollback Instructions
```powershell
git checkout -- frontend/owner.html
```

---

## Phase 5 — Recycler Portal (`recycler.html`)

### Files Modified
- [frontend/recycler.html](frontend/recycler.html):
  - Loaded Google Fonts (`Instrument Serif`, `Inter`) + `css/theme.css` after `css/styles.css`, and added ambient orbs (`synapse-orbs`).
  - Wrapped Connect MetaMask inside `.synapse-btn-wrap` and styled `#submitRecycleBtn` as `.btn-warning` to preserve clear irreversible decommissioning warning semantics.
  - Preserved all IDs (`#authSection`, `#unauthorizedAlert`, `#unauthorizedAddress`, `#txStatusCard`, `#txStatusMessage`, `#recyclerSection`, `#recycleForm`, `#recycleProdId`, `#recycleFacility`, `#recycleNotes`, `#recycleFile`, `#submitRecycleBtn`, `#recycleSpinner`) and `.alert-warning` banner.
  - Applied the 4-column `.synapse-footer` preserving `#footerContractLink` and `"All Systems Operational"`, and added `js/reveal.js`.

### Rollback Instructions
```powershell
git checkout -- frontend/recycler.html
```

---

## Phase 6 — Consumer Verification & Product Pages (`product.html`, `verify.html`)

### Files Modified
- [frontend/product.html](frontend/product.html):
  - Loaded Google Fonts (`Instrument Serif`, `Inter`) + `css/theme.css` after `css/styles.css`, and added ambient orbs (`synapse-orbs`).
  - Re-skinned `.verify-search-box`, `.scanner-wrapper`, `.passport-card`, `.detail-item`, `.timeline`, and `.security-notice` in Synapse dark glass, wrapping `#verifyBtn` inside `.synapse-btn-wrap`.
  - Replaced inline `grid-column: span 2` with responsive `.detail-item--wide` so `375px` mobile viewports do not overflow horizontally.
  - Applied the IDE-style `.synapse-code-window` (`passport-metadata.ipfs.json` with 3 dots) around `#viewProdIpfs`.
  - Preserved all QR scanner controls (`#toggleScannerBtn`, `#closeScannerBtn`, `#fallbackManualBtn`, `#qr-reader`), counterfeit/not-found/recycled alerts, warranty details, scan count, timeline (`#repairTimeline`), and anti-fraud note.
  - Applied the 4-column `.synapse-footer` preserving `#footerContractLink` and `"All Systems Operational"`, and added `js/reveal.js`.
- [frontend/verify.html](frontend/verify.html):
  - Loaded Google Fonts (`Instrument Serif`, `Inter`) + `css/theme.css` after `css/styles.css`, and added ambient orbs (`synapse-orbs`).
  - Wrapped `#btnVerify` in `.synapse-btn-wrap`, updated overview cards to dark glass, and wrapped Decentralized IPFS Metadata (`#resIpfsUri` + `#btnIpfsGateway`) inside `.synapse-code-window` (`decentralized-metadata.ipfs.json`).
  - Applied the 4-column `.synapse-footer` preserving `#footerContractLink` and `"All Systems Operational"`, and added `js/reveal.js`.

### Rollback Instructions
```powershell
git checkout -- frontend/product.html frontend/verify.html
```

---

## Phase 7 — Admin Portal (`admin.html`)

### Files Modified
- [frontend/admin.html](frontend/admin.html):
  - Loaded Google Fonts (`Instrument Serif`, `Inter`) + `css/theme.css` after `css/styles.css`, and added ambient orbs (`synapse-orbs`).
  - Restyled `.admin-stat-card`, `.onboarding-card`, and `.status-box` with Synapse dark glass (`24px` radius, `0.2em` uppercase stat labels, hover lift & violet glow, serif card titles).
  - Wrapped Connect Admin Wallet inside `.synapse-btn-wrap` without changing IDs or handlers.
  - Preserved the Emergency Circuit Breaker card (`#pauseStatusBadge`, `#btnTogglePause`), all three onboarding forms (`#formRegisterMfg`, `#formRegisterRepair`, `#formRegisterRecycler`), `#checkRepairAddress`/`#btnCheckRepairRole`, `#formRoleManagement` (`#btnCheckRole`, `#btnGrantRole`, `#btnRevokeRole`), and Participant Directory table (`#participantsTable`, `#participantsTableBody`).
  - Applied the 4-column `.synapse-footer` preserving `#footerContractLink` and `"All Systems Operational"`, and added `js/reveal.js`.

### Rollback Instructions
```powershell
git checkout -- frontend/admin.html
```

---

## Phase 8 — Final Polish (`dashboard.html` + Responsive, A11y & Mobile Performance)

### Files Modified
- [frontend/dashboard.html](frontend/dashboard.html):
  - Loaded Google Fonts (`Instrument Serif`, `Inter`) + `css/theme.css` after `css/styles.css`, added ambient orbs (`synapse-orbs`), re-skinned all 6 role cards with `.synapse-feature-card`, `[data-reveal]`, and `minmax(min(100%, 300px), 1fr)` grid, wrapped the verification link in `.synapse-btn-wrap`, and applied `.synapse-footer`.
- [frontend/css/theme.css](frontend/css/theme.css):
  - Aligned `<div class="nav-links">` inside `.nav-container` (`dashboard.html`, `verify.html`) with `<nav><ul class="nav-links">` so the floating pill renders uniformly across all 9 portals.
  - Added mobile wrap rules for `.nav-links` at `<= 768px` (ensuring all 7–8 navigation links stay clickable without clipping or horizontal overflow) and tightened `<= 480px` table padding.
  - Disabled heavy `backdrop-filter` blur on stacked content cards at `<= 768px` (using solid `rgba(10,10,10,0.92)` surfaces and reducing orb blur to `40px` / `will-change: auto`) for smooth 60fps mobile GPU scrolling.
- [frontend/owner.html](frontend/owner.html) & [frontend/admin.html](frontend/admin.html):
  - Updated grid columns to `minmax(min(100%, 300px), 1fr)` / `minmax(min(100%, 280px), 1fr)` to prevent card overflow at `375px` width.

### Rollback Instructions
```powershell
git checkout -- frontend/dashboard.html frontend/css/theme.css
```


---

# ReLife UI Re-Skin Changelog (Glass Dashboard Design System)

## Phase 0 & Phase 1 — Design System Foundation + Home Page (`index.html`)

### Files Created
- [UI_TEXT_MAP.md](UI_TEXT_MAP.md): Baseline inventory of exact page `<title>`, navigation link names, headings, subtitles, form labels, helper text, buttons, and badges across all 9 pages so wording stays 100% preserved.
- [frontend/js/ui-shell.js](frontend/js/ui-shell.js): Minimal UI-only vanilla JS helper handling mobile drawer toggle (`#gdSidebarToggle`), CSS-only tab switching without splitting `<form>` inputs (`invalid` event auto-focuses the tab containing an invalid required input), `.gd-radio-card` sync to hidden `<select>`, and live DOM mirroring (`[data-mirror-from]`).

### Files Updated
- [UI_SELECTORS.md](UI_SELECTORS.md): Updated selector safety registry adding `name=` attributes, `data-*` attributes, and multi-select vs radio-card rules for all 9 HTML and 11 JS files.
- [frontend/css/theme.css](frontend/css/theme.css): Replaced styling tokens with the **Glass Dashboard** design system (`#0f172a` solid base, `rgba(30,41,59,0.7)` cards with `blur(12px)`, `rgba(255,255,255,0.08)` borders, cyan `#06b6d4` / emerald `#10b981` / purple `#a855f7` / amber `#f59e0b` / red `#ef4444`, `Plus Jakarta Sans` + `JetBrains Mono`, three-zone `.gd-shell` / `256px` `.gd-sidebar` / `.gd-header` / `40px` `.gd-main-card` / `.gd-tabs` / `384px` `.gd-summary` / `gdPulseGlow`, `.gd-radio-card`, `.gd-unit-wrap`, `.gd-mega-btn`, responsive mobile breakpoints, and `@media (prefers-reduced-motion: reduce)`).
- [frontend/index.html](frontend/index.html):
  - Loaded `Plus Jakarta Sans` (400/600/800) + `JetBrains Mono` (400/600) and `css/theme.css` after `css/styles.css`.
  - Applied the three-zone layout (`256px` left nav sidebar + bottom wallet card, top header with contract badge `#footerContractLink`, central `40px` glass overview panel, and `384px` right summary sidebar with `#statProducts` mirror card, notice card, and `.gd-mega-btn` CTA).
  - Kept exact wording from `UI_TEXT_MAP.md`, all IDs (`#connectWalletBtn`, `#walletBadge`, `#headerRoleBadge`, `#statProducts`, `#statNetwork`, `#statStorage`, `#footerContractLink`), and inline `ReLifeWallet.init()` / stat query logic untouched.

### Verification (After Final Edit)
- `frontend/js/ui-shell.js`: Valid JavaScript syntax (`new Function(...)` passed).
- `npx hardhat test`: **356 passing (0 failures)**.
- Local Express server check (`http://localhost:5000/index.html`, `/css/theme.css`, `/js/ui-shell.js`): **HTTP 200 OK** on all three assets.
- `git diff --stat`: Strictly confined to UI files (`UI_SELECTORS.md`, `UI_TEXT_MAP.md`, `frontend/css/theme.css`, `frontend/index.html`, `frontend/js/ui-shell.js`); zero contract, backend, ABI, config, or dApp JS logic modified.
- *(Note: Automated live Chromium inspection could not attach because Chrome remote debugging `DevToolsActivePort` is not active on the host; manual visual verification in your browser at `http://localhost:5000/index.html` is recommended before proceeding.)*

### Rollback Instructions
```powershell
git checkout -- frontend/index.html frontend/css/theme.css UI_SELECTORS.md
Remove-Item frontend/js/ui-shell.js, UI_TEXT_MAP.md
```

---

## Phase 2 — Manufacturer Portal (`manufacturer.html`)

### Files Modified
- [frontend/css/theme.css](frontend/css/theme.css): Added `.gd-scroll-area`, `.gd-form-grid-2`, `.gd-form-grid-3`, `input[type="file"]::file-selector-button`, `.gd-mega-btn--native`, and `.gd-mega-helper-below` styling (while respecting `#submitProductBtn` dynamic `innerText`/`innerHTML` updates in `manufacturer.js`).
- [frontend/manufacturer.html](frontend/manufacturer.html):
  - Switched fonts to `Plus Jakarta Sans` + `JetBrains Mono` and updated `css/theme.css` cache token while keeping exact script load order (`js/config.js` &rarr; `js/contract-data.js` &rarr; `js/wallet.js` &rarr; `js/manufacturer.js` &rarr; `js/ui-shell.js`).
  - Applied the three-zone Glass Dashboard layout (`256px` `.gd-sidebar`, top `.gd-header` with `#footerContractLink`, central `.gd-main-card` (`40px` radius), and `384px` right `.gd-summary`).
  - Split the 13 form inputs cleanly into 4 CSS-toggled tabs inside the single `<form id="productForm">` (`Basic`, `Environmental`, `Warranty`, `Documents`) with unit-tagged inputs (`.gd-unit-wrap` for `kg CO₂e`, `%`, and period), `.gd-radio-card` wrapper syncing hidden `<select id="warrantyUnit">`, live DOM mirrors (`prodSerial`, `warrantyPeriod`, `warrantyUnit`, `prodCarbon`), warning card, and `.gd-mega-btn--native` wrapping `#submitProductBtn`.
  - Preserved all 38 required IDs, `#authSection`, `#wrongNetworkAlert`, `#unauthorizedAlert`, `#txStatusCard`, `#productsTableBody`, and pagination controls word-for-word.

### Verification (After Final Edit)
- All 38 Manufacturer DOM IDs present; text copy checked against [UI_TEXT_MAP.md](UI_TEXT_MAP.md).
- `npx hardhat test`: **356 passing (0 failures)**.
- Local Express HTTP check (`http://localhost:5000/manufacturer.html`): **HTTP 200 OK**.
- `git diff --stat`: Strictly confined to UI files + changelog/notes; zero contract, backend, config, or JS logic modified.

### Rollback Instructions
```powershell
git checkout -- frontend/manufacturer.html frontend/css/theme.css
```

---

## Phase 3 — Repair Center Portal (`repair.html`)

### Files Modified
- [frontend/repair.html](frontend/repair.html):
  - Switched fonts to `Plus Jakarta Sans` + `JetBrains Mono` and updated `css/theme.css` cache token while preserving exact script order (`js/config.js` &rarr; `contract-data.js` &rarr; `js/wallet.js` &rarr; `js/repair.js` &rarr; `js/ui-shell.js`).
  - Applied the three-zone Glass Dashboard layout (`256px` `.gd-sidebar` with `Repair Center` active + bottom wallet card, top `.gd-header` with `#footerContractLink`, and `.gd-scroll-area`).
  - Preserved `#pauseBanner`, `#wrongNetworkAlert`, `#authSection`, `#unauthorizedAlert`, `#txStatusCard`, `#productPreviewBox`, and `#repairSection` toggles identically.
  - Split `<form id="repairForm">` cleanly across 3 horizontal CSS tabs (**Lookup & Service**, **Diagnostics & Parts**, **Diagnostic Proof**) inside the left `40px` glass card while keeping `#repairProductInput`, `#btnLookupProduct`, `#repairType`, `#repairCost`, `#repairDescription`, `#partsReplaced`, and `#repairFile` inside the single form.
  - Added right `384px` `.gd-summary` panel live-mirroring `#previewSerial`, `#previewModel`, and `#repairCost`, plus `.gd-warning-card` and `.gd-mega-btn--native` wrapping `#submitRepairBtn` (`#repairSpinner`).
  - Preserved the full-width Verifiable Service History table (`#repairCountBadge`, `#noRepairsMsg`, `#tableWrapper`, `#repairsTableBody`) underneath.

### Verification (After Final Edit)
- All 35 Repair Center DOM IDs present; text copy verified against [UI_TEXT_MAP.md](UI_TEXT_MAP.md).
- `npx hardhat test`: **356 passing (0 failures)**.
- Local Express HTTP check (`http://localhost:5000/repair.html`): **HTTP 200 OK**.
- `git diff --stat`: Strictly confined to UI files + changelog/notes.

### Rollback Instructions
```powershell
git checkout -- frontend/repair.html
```

---

## Phase 4 — Owner Dashboard (`owner.html`)

### Files Modified
- [frontend/owner.html](frontend/owner.html):
  - Switched fonts to `Plus Jakarta Sans` + `JetBrains Mono` and updated `css/theme.css` cache token while preserving exact script order (`js/config.js` &rarr; `contract-data.js` &rarr; `js/wallet.js` &rarr; `js/owner.js` &rarr; `js/ui-shell.js`).
  - Applied the three-zone Glass Dashboard layout (`256px` `.gd-sidebar` with `Owner Dashboard` active + bottom wallet card, top `.gd-header` with `#footerContractLink`, and `.gd-scroll-area`).
  - Preserved `#authSection`, `#txStatusCard`, `#incomingTransfersSection` (`#incomingGrid`), `#ownedCount`, `#emptyNotice`, `#productsGrid`, and dynamic card styles (`.owner-card`, `.transfer-form`, `.history-list`) generated by `owner.js`.
  - Added the right `384px` `.gd-summary` panel live-mirroring `#ownedCount` (`data-mirror-from="ownedCount"`) alongside `#refreshBtn` (`↻ Refresh Assets`) as `.gd-mega-btn--native`.

### Verification (After Final Edit)
- All 14 Owner Dashboard DOM IDs present; text copy verified against [UI_TEXT_MAP.md](UI_TEXT_MAP.md).
- `npx hardhat test`: **356 passing (0 failures)**.
- Local Express HTTP check (`http://localhost:5000/owner.html`): **HTTP 200 OK**.
- `git diff --stat`: Strictly confined to UI files + changelog/notes.

### Rollback Instructions
```powershell
git checkout -- frontend/owner.html
```

---

## Phase 5 — Recycler Portal (`recycler.html`)

### Files Modified
- [frontend/css/theme.css](frontend/css/theme.css): Added `.gd-mega-btn--warning` amber gradient/glow variant for irreversible decommissioning CTAs while preserving `.gd-mega-btn--native` layout.
- [frontend/recycler.html](frontend/recycler.html):
  - Switched fonts to `Plus Jakarta Sans` + `JetBrains Mono` and updated `css/theme.css` cache token while preserving exact script order (`js/config.js` &rarr; `contract-data.js` &rarr; `js/wallet.js` &rarr; `js/recycler.js` &rarr; `js/ui-shell.js`).
  - Applied the three-zone Glass Dashboard layout (`256px` `.gd-sidebar` with `Recycler Portal` active + bottom wallet card, top `.gd-header` with `#footerContractLink`, and `.gd-scroll-area`).
  - Preserved `#authSection`, `#unauthorizedAlert`, `#txStatusCard`, and `#recyclerSection` (`<form id="recycleForm">`) with 2 horizontal CSS tabs (**Facility & Identity**, **Recovery & Manifest**) inside the left `40px` glass container.
  - Added right `384px` `.gd-summary` live-mirroring `#recycleProdId` (`TOKEN ID`) and `#recycleFacility`, the amber warning card (`Important: Decommissioning permanently marks this product passport as RECYCLED...`), and `#submitRecycleBtn` (`#recycleSpinner`) as `.gd-mega-btn--warning`.

### Verification (After Final Edit)
- All 17 Recycler Portal DOM IDs present; text copy verified against [UI_TEXT_MAP.md](UI_TEXT_MAP.md).
- `npx hardhat test`: **356 passing (0 failures)**.
- Local Express HTTP check (`http://localhost:5000/recycler.html`): **HTTP 200 OK**.
- `git diff --stat`: Strictly confined to UI files + changelog/notes.

### Rollback Instructions
```powershell
git checkout -- frontend/recycler.html frontend/css/theme.css
```

---

## Phase 6 — Public & Consumer Verification (`product.html`, `verify.html`)

### Files Modified
- [frontend/product.html](frontend/product.html):
  - Switched fonts to `Plus Jakarta Sans` + `JetBrains Mono` and linked `css/theme.css` + `js/ui-shell.js` while preserving exact library/controller script order (`ethers` &rarr; `qrcode` &rarr; `html5-qrcode` &rarr; `js/config.js` &rarr; `contract-data.js` &rarr; `js/wallet.js` &rarr; `js/product.js` &rarr; `js/ui-shell.js`).
  - Applied the three-zone Glass Dashboard layout (`256px` `.gd-sidebar`, top `.gd-header` with `#footerContractLink`, and `.gd-scroll-area`).
  - Re-skinned `.verify-search-box`, `.scanner-wrapper`, `#loadingCard`, `#notFoundCard`, and `#passportCard` across the two-column `.gd-body-grid` (left main passport details, warranty block, macOS-dot IPFS code block, environmental footprint grid, and cyan timeline `#repairTimeline`; right `384px` summary card live-mirroring `#viewProdSerial`, `#viewProdId`, `#viewProdScanCount`, housing `#qrcodeContainer` and the amber `.security-notice`).
- [frontend/verify.html](frontend/verify.html):
  - Applied the Glass Dashboard shell preserving the `ReLife DPP` brand, `✓ Public Verification (No Wallet Needed)` sidebar card, and top `#footerContractLink` pill.
  - Preserved `#verifySearchForm` (with `TOKEN ID` unit tag), `#btnVerify`, `#verifyAlert`, `#verifySkeleton`, and `#passportResultCard` split cleanly between the left verification breakdown (`#resSerialNumber`, `#resBrandModel`, `#resManufacturer`, `#resCurrentOwner`, `.gd-code-block` with `#resIpfsUri` + `#btnIpfsGateway`, `#repairRecordsList`) and the right QR/Etherscan card (`#qrcodeContainer`, `#btnDownloadQr`, `#btnEtherscanTx`), keeping `#toastContainer` and exact script order.

### Verification (After Final Edit)
- All **43** `product.html` DOM IDs and **23** `verify.html` DOM IDs present; text copy verified against [UI_TEXT_MAP.md](UI_TEXT_MAP.md).
- `npx hardhat test`: **356 passing (0 failures)**.
- Local Express HTTP check (`http://localhost:5000/product.html`, `/verify.html`): **HTTP 200 OK** on both.
- `git diff --stat`: Strictly confined to UI files + changelog/notes.

### Rollback Instructions
```powershell
git checkout -- frontend/product.html frontend/verify.html
```

---

## Phase 7 — Admin Portal (`admin.html`)

### Files Modified
- [frontend/admin.html](frontend/admin.html):
  - Switched fonts to `Plus Jakarta Sans` + `JetBrains Mono` and linked `css/theme.css` + `js/ui-shell.js` while keeping exact script order (`ethers` &rarr; `js/config.js` &rarr; `contract-data.js` &rarr; `js/wallet.js` &rarr; `js/admin.js` &rarr; `js/ui-shell.js`).
  - Applied the three-zone Glass Dashboard layout (`256px` `.gd-sidebar` with `Admin Portal` active + bottom wallet card, top `.gd-header` with `#footerContractLink`, and `.gd-scroll-area`).
  - Preserved `#adminAlert`, `#authSection`, `#unauthorizedSection` (`#unauthAccount`), and `#adminWorkspace`.
  - Laid out `#adminWorkspace` across `.gd-body-grid` (Left `40px` tabbed card switching cleanly between **Onboard Lifecycle Participants** — holding `#formRegisterMfg`, `#formRegisterRepair`, `#checkRepairAddress`, `#formRegisterRecycler` — and **Direct Role Governance & Revocation** — holding `#formRoleManagement` with `.gd-radio-card` pills syncing `#roleSelect`; Right `384px` summary column showing `#statNetwork`, `#statAdminAddress`, `#statContractAddress`, and the amber **Emergency Circuit Breaker** card with `#pauseStatusBadge` + `#btnTogglePause`).
  - Placed the full-width **Participant Directory & Audit Trail** Glass Table (`#btnRefreshParticipants`, `#participantsTable`, `#participantsTableBody`) underneath.

### Verification (After Final Edit)
- All **39** Admin Portal DOM IDs present; exact wording verified against [UI_TEXT_MAP.md](UI_TEXT_MAP.md).
- `npx hardhat test`: **356 passing (0 failures)**.
- Local Express HTTP check (`http://localhost:5000/admin.html`): **HTTP 200 OK**.
- `git diff --stat`: Strictly confined to UI files + changelog/notes.

### Rollback Instructions
```powershell
git checkout -- frontend/admin.html
```

---

## Phase 8 — Final Polish (`dashboard.html`, Responsive `375/768/1280px`, A11y & Performance)

### Files Modified
- [frontend/dashboard.html](frontend/dashboard.html):
  - Switched fonts to `Plus Jakarta Sans` + `JetBrains Mono` and linked `css/theme.css` + `js/ui-shell.js` while keeping exact inline role detection script and order (`ethers` &rarr; `js/config.js` &rarr; `contract-data.js` &rarr; `js/wallet.js` &rarr; `js/contract.js` &rarr; `js/ui-shell.js`).
  - Applied the three-zone Glass Dashboard shell (`256px` left `.gd-sidebar` with `Dashboard` active, top `.gd-header` with `#footerContractLink`, `.gd-scroll-area`, `#wrongNetworkAlert`, `.gd-role-grid` holding all 6 role cards, and the right `384px` summary column showing `#activeAccountDisplay`, `#roleBadgesContainer`, `#statusBadge`, and the **Open Verification Portal →** mega CTA).
- [frontend/css/theme.css](frontend/css/theme.css):
  - Added `max-width: 100%` + `text-overflow: ellipsis` truncation on `.gd-header-pill a` so the 42-character Sepolia contract link never overflows at `375px` mobile width.
  - Disabled heavy `backdrop-filter: blur()` on `.gd-sidebar`, `.gd-mobile-bar`, `.gd-header-pill`, `.gd-main-card`, and `.gd-preview-card` / `.gd-warning-card` / `.gd-action-card` at `<= 768px` (using solid `rgba(..., 0.92-0.96)` surfaces) and enforced horizontal `.table-responsive` containment + `24px` compact page titles at `<= 480px`.
  - Extended `@media (prefers-reduced-motion: reduce)` across both `transition-duration` and `animation-duration`.

### Verification (After Final Edit)
- All **9** portals verified for `css/theme.css`, `js/ui-shell.js`, `#gdSidebarToggle`, `Plus Jakarta Sans`, DOM selectors, exact copy, and **HTTP 200** over local Express.
- `npx hardhat test`: **356 passing (0 failures)**.
- `git diff --stat`: Strictly confined to frontend HTML/CSS/UI-shell and UI documentation.

### Rollback Instructions
```powershell
git checkout -- frontend/dashboard.html frontend/css/theme.css
```

---

## Post-Redesign Fix — Glass Table Visibility & Responsive Overflow (`manufacturer.html` + Shared Tables)

### Root Cause
In `frontend/css/theme.css`, `.gd-scroll-area` is a vertical flex column (`display: flex; flex-direction: column; flex: 1; min-height: 0; overflow-y: auto;`) inside the `100vh` `.gd-workspace` on desktop viewports (`>= 1024px`). Because `.gd-main-card` declared `min-height: 0` with default `flex-shrink: 1`, flexbox shrank the **Registered Passports by Connected Manufacturer** card on `manufacturer.html` down to `56px` whenever `#registrationCard` filled the scroll viewport. Inside `.gd-main-card` (`display: flex; flex-direction: column`), `.table-responsive` had `overflow-x: auto` (which computes `overflow-y: auto` per the CSS Overflow spec, giving it an automatic flex minimum height of `0`), collapsing the table wrapper to `0px` (`clientHeight: 0`) and clipping all 3 table rows while `.card-header` and `#tablePagination` remained visible due to `overflow: visible` on the card.

### Files Modified
- [frontend/css/theme.css](frontend/css/theme.css):
  - Prevented flex-column shrinkage on `.gd-scroll-area > *` (`flex-shrink: 0;`) and ensured `.gd-scroll-area .gd-main-card` grows naturally with its content (`height: auto; min-height: 0; overflow: visible; flex-shrink: 0;`), protecting `manufacturer.html`, `repair.html`, `owner.html`, `recycler.html`, `verify.html`, `product.html`, `admin.html`, and `dashboard.html`.
  - Added `min-width: 0; max-width: 100%;` to `.gd-main-card` so wide tables scroll horizontally inside their wrapper rather than widening the page on mobile.
  - Applied consistent horizontal-only scroll wrapper rules to both `.gd-page .table-responsive` and `.gd-page .table-container` (`width: 100%; max-width: 100%; overflow-x: auto; overflow-y: visible; flex: 0 0 auto;`, including inside `@media (max-width: 768px)`).
  - Styled table rows for dark glass readability (`color: var(--gd-text)`, `rgba(255, 255, 255, 0.08)` row/header borders, `vertical-align: middle`, monospace `JetBrains Mono` for IDs/serials/addresses with `white-space: nowrap`, and `white-space: nowrap` for table badges/action buttons).
  - Anchored `#tablePagination` cleanly below the table (`flex-shrink: 0; margin-top: 0.75rem; margin-bottom: 0.75rem; position: relative; z-index: 1;`) with `width: auto;` on `#tablePagination select`.

### Verification (After Final Edit)
- Headless Chrome DOM & screenshot inspection across `1280px`, `768px`, and `375px`:
  - `manufacturer.html` (3 mocked items): All 3 rows visible (`rowCount: 3`, `wrapperClientH === wrapperScrollH`), all 6 columns (`ID`, `Serial Number`, `Product`, `Warranty`, `Registered Date`, `Actions`) present, light `#f8fafc` text with `rgba(255, 255, 255, 0.08)` borders, `JetBrains Mono` on ID and Serial Number, `View Passport` links targeting `/product.html?id=...`, pagination (`Page 1 of 1 (3 items)`, plus 7-item `Page 1 of 2` / `Page 2 of 2` Next/Prev check) positioned below the table, zero horizontal document overflow, and `0` console errors.
  - `repair.html`, `admin.html` (directory table), `owner.html`, `recycler.html`, `verify.html`: Verified `overflow-y: visible` growth on `.gd-main-card`, non-collapsing `.table-responsive` / `.table-container` wrappers, and zero horizontal document overflow at `375px`, `768px`, and `1280px`.
- `npx mocha test/frontend.test.js`: 10 local/static/JS checks passed (the 1 Pinata upload test returned `502` offline inside the sandbox).
- `git diff --stat`: Confined strictly to `frontend/css/theme.css` and `UI_CHANGELOG.md`.

### Rollback Instructions
```powershell
git checkout -- frontend/css/theme.css UI_CHANGELOG.md
```
