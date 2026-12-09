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
