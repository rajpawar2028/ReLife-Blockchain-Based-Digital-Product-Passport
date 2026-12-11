# UI Selectors & DOM Contract Registry (Glass Dashboard Re-Skin)

> **Hard Rule:** Never rename, remove, or reorder any `id`, JS-referenced class, `data-*` attribute, `name=` attribute, form ID, or inline handler listed below. When restructuring layouts (sidebar, tabs, summary cards), **move** existing DOM nodes instead of recreating them, and **add** classes rather than replacing JS-used ones.

---

## 1. Required Stylesheets & Tests
- `frontend/css/styles.css` — Explicitly required by `test/frontend.test.js` (`fs.existsSync`). Keep present on disk and linked.
- `frontend/css/style.css` — Linked on `dashboard.html`, `manufacturer.html`, `verify.html`.
- Target design stylesheet (Phase 1+): `frontend/css/theme.css` (linked after `styles.css` on all pages) + tiny UI-only script `frontend/js/ui-shell.js` (mobile sidebar drawer toggle + CSS-only tab switching inside single `<form>` + live summary mirror reading existing inputs/elements).

---

## 2. Shared Cross-Portal Selectors (`js/wallet.js` & Global HTML)
- **IDs:** `#connectWalletBtn`, `#walletBadge`, `#headerRoleBadge`, `#userRoleBadge`, `#footerContractLink`, `#globalPauseBanner`, `#toastContainer`
- **Classes mutated/queried by JS:** `.badge`, `.badge-success`, `.badge-warning`, `.badge-danger`, `.badge-info`, `.alert`, `.alert-info`, `.alert-success`, `.alert-warning`, `.alert-danger`, `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-outline`, `.btn-danger`, `.btn-warning`, `.btn-success`, `.toast`, `.toast-container`, `.toast-{info|success|warning|danger}`, `.btn-copy-my-address`, `.btn-copy-admin-address`
- **`data-*` attributes:** `data-reveal` (used by `js/reveal.js`)

---

## 3. Per-Page Selectors, Forms, `name=` & Handlers

### A. `frontend/index.html`
- **IDs:** `#connectWalletBtn`, `#walletBadge`, `#headerRoleBadge`, `#statProducts`, `#statNetwork`, `#statStorage`, `#footerContractLink`
- **Listeners:** `document -> DOMContentLoaded`, `#connectWalletBtn -> click`

### B. `frontend/dashboard.html`
- **IDs:** `#connectWalletBtn`, `#walletBadge`, `#headerRoleBadge`, `#statusBadge`, `#activeAccountDisplay`, `#roleBadgesContainer`, `#wrongNetworkAlert`, `#btnSwitchNetwork`, `#cardManufacturer`, `#cardRepair`, `#cardOwner`, `#cardRecycler`, `#cardAdmin`, `#footerContractLink`, `#toastContainer`
- **Dynamic Class Mutations:** `statusBadge.className = "badge badge-warning" | "badge badge-info"`, `connectBtn.classList.replace("btn-primary", "btn-secondary")`
- **Listeners:** `DOMContentLoaded`, `#connectWalletBtn -> click`, `#btnSwitchNetwork -> click`

### C. `frontend/manufacturer.html` + `frontend/js/manufacturer.js`
- **Auth & Banners:** `#authSection`, `#unauthorizedAlert`, `#unauthorizedAddress`, `#wrongNetworkAlert`, `#btnSwitchNetwork`, `#currentNetworkName`, `#txStatusCard`, `#txStatusMessage`
- **Single `<form id="productForm">`:**
  - `#registrationCard`
  - Inputs/Selects/Textareas: `#prodName`, `#prodBrand`, `#prodModel`, `#prodSerial`, `#prodCategory` (`<select>`, 6 options), `#prodCarbon`, `#prodOrigin`, `#prodRecyclability`, `#warrantyPeriod`, `#warrantyUnit` (`<select>`: `months`, `years`), `#warrantyCoverage`, `#description`, `#prodMaterials`, `#prodFile`
  - Submit button: `#submitProductBtn` *(NOTE: `manufacturer.js` dynamically sets `.innerText` and `.innerHTML = '<span id="submitSpinner" ...></span> Mint Product Passport'`! Keep `<button id="submitProductBtn">` free of nested mega-card HTML that JS would overwrite — place Mega icon box & helper text on a wrapper around `#submitProductBtn` or CSS pseudo-elements!)*, `#submitSpinner`
- **Table & Pagination:** `#productsTableBody`, `#noProductsRow`, `#tablePagination`, `#pageSizeSelect`, `#pageInfo`, `#prevPageBtn`, `#nextPageBtn`, `#tableLoadingSpinner`, dynamic `#btnDlQr_${qrContainerId}`, `qrElem.querySelector("img" | "canvas")`
- **Inline Handlers:** `onclick="document.getElementById('connectWalletBtn').click()"`

### D. `frontend/repair.html` + `frontend/js/repair.js`
- **Auth & Banners:** `#authSection`, `#unauthorizedAlert`, `#unauthorizedAddress`, `#wrongNetworkAlert`, `#btnSwitchNetwork`, `#currentNetworkDisplay`, `#pauseBanner`, `#txStatusCard`, `#txStatusMessage`
- **Single `<form id="repairForm">`:**
  - `#repairSection`
  - Lookup & Preview: `#repairProductInput`, `#btnLookupProduct`, `#productPreviewBox`, `#previewStatusBadge`, `#previewModel`, `#previewBrand`, `#previewSerial`, `#previewOwner`
  - Inputs: `#repairType` (`<select>`, 8 options), `#repairCost`, `#repairDescription`, `#partsReplaced`, `#repairFile`, `#submitRepairBtn`, `#repairSpinner`
- **History Table:** `#repairCountBadge`, `#noRepairsMsg`, `#tableWrapper`, `#repairsTableBody`
- **Inline Handlers:** `onclick="document.getElementById('connectWalletBtn').click()"`

### E. `frontend/owner.html` + `frontend/js/owner.js`
- **IDs:** `#connectWalletBtn`, `#walletBadge`, `#headerRoleBadge`, `#authSection`, `#dashboardSection`, `#incomingTransfersSection`, `#incomingGrid`, `#ownedCount`, `#refreshBtn`, `#emptyNotice`, `#productsGrid`, `#txStatusCard`, `#txStatusMessage`, `#footerContractLink`
- **Dynamic IDs/Classes (`owner.js`):** `.owner-card`, `#transferForm_${pId}`, `#recipient_${pId}`, `acceptTransfer()`, `cancelTransfer()`, `toggleTransferForm()`, `executeTransfer()`
- **Inline Handlers:** `onclick="document.getElementById('connectWalletBtn').click()"`

### F. `frontend/recycler.html` + `frontend/js/recycler.js`
- **IDs:** `#connectWalletBtn`, `#walletBadge`, `#headerRoleBadge`, `#authSection`, `#unauthorizedAlert`, `#unauthorizedAddress`, `#txStatusCard`, `#txStatusMessage`, `#recyclerSection`, `#footerContractLink`
- **Single `<form id="recycleForm">`:** `#recycleProdId`, `#recycleFacility`, `#recycleNotes`, `#recycleFile`, `#submitRecycleBtn`, `#recycleSpinner`
- **Inline Handlers:** `onclick="document.getElementById('connectWalletBtn').click()"`

### G. `frontend/product.html` + `frontend/js/product.js`
- **Search & Scanner:** `#productIdInput`, `#secretInput`, `#verifyBtn`, `#toggleScannerBtn`, `#scannerWrapper`, `#scannerStatusMessage`, `#qr-reader`, `#fallbackManualBtn`, `#closeScannerBtn`
- **States & Badges:** `#loadingCard`, `#notFoundCard`, `#searchedIdDisplay`, `#passportCard`, `#counterfeitWarningBanner`, `#counterfeitWarningDetails`, `#authenticityBadge`, `#secretBadge`, `#recycledBadge`
- **Details & Metadata:** `#viewProdTitle`, `#viewProdBrand`, `#qrcodeContainer`, `#viewProdId`, `#viewProdSerial`, `#viewProdManufacturer`, `#viewProdOwner`, `#viewProdDate`, `#viewProdWarranty`, `#viewProdWarrantyDetails`, `#viewProdWarrantyCoverage`, `#viewProdWarrantyStart`, `#viewProdWarrantyEnd`, `#viewProdScanCount`, `#viewProdIpfs`, `#viewProdCarbon`, `#viewProdRecyclability`, `#viewProdOrigin`, `#viewProdMaterials`
- **Timeline:** `#noRepairsNotice`, `#repairTimeline` (`.timeline-item`, `.timeline-date`, `.timeline-type`, `.timeline-desc`)

### H. `frontend/verify.html` + `frontend/js/verify.js`
- **IDs:** `#verifySearchForm`, `#searchProductId`, `#btnVerify`, `#searchSpinner`, `#verifyAlert`, `#verifySkeleton`, `#passportResultCard`, `#passportIdBadge`, `#passportProductName`, `#passportStatusBadgeContainer`, `#passportStatusBadge`, `#resSerialNumber`, `#resBrandModel`, `#resManufacturer`, `#resCurrentOwner`, `#qrcodeContainer`, `#btnDownloadQr`, `#btnEtherscanTx`, `#resIpfsUri`, `#btnIpfsGateway`, `#repairRecordsList`, `#footerContractLink`, `#toastContainer`

### I. `frontend/admin.html` + `frontend/js/admin.js`
- **Auth & Banners:** `#adminAlert`, `#authSection`, `#unauthorizedSection`, `#unauthAccount`, `#adminWorkspace`, `#btnSwitchSepolia`
- **Stats & Circuit Breaker:** `#statAdminAddress`, `#statContractAddress`, `#statNetwork`, `#pauseStatusBadge`, `#btnTogglePause`
- **Forms:**
  - `#formRegisterMfg`: `#mfgAddress`, `#mfgName`, `#btnRegisterMfg`
  - `#formRegisterRepair`: `#repairAddress`, `#repairName`, `#btnRegisterRepair`, `#checkRepairAddress`, `#btnCheckRepairRole`, `#checkRepairRoleResult`
  - `#formRegisterRecycler`: `#recyclerAddress`, `#recyclerName`, `#btnRegisterRecycler`
  - `#formRoleManagement`: `#roleSelect` (`<select>`, 4 options), `#targetRoleAddress`, `#btnCheckRole`, `#btnGrantRole`, `#btnRevokeRole`, `#roleCheckResult`
- **Directory Table:** `#btnRefreshParticipants`, `#participantsTable`, `#participantsTableBody`
- **Inline Handlers:** `onclick="document.getElementById('connectWalletBtn').click()"`
