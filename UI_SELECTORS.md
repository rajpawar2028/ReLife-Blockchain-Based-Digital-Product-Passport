# UI Selectors & DOM Contract Registry

> **Rule:** Never rename, remove, or reorder any `id`, JS-referenced class, `data-*` attribute, form field, or inline handler listed below. When re-skinning with Synapse styles, **add** new Synapse classes rather than replacing existing classes used by JavaScript or tests.

---

## 1. Existing Stylesheets & Test Constraints
- `frontend/css/styles.css` — Linked by all 9 portals; **explicitly required** by `test/frontend.test.js` (`fs.existsSync`).
- `frontend/css/style.css` — Linked alongside `styles.css` on `dashboard.html` and `verify.html` (skeleton loaders, toast container, base tokens).
- Proposed Phase 1+ stylesheet: `frontend/css/theme.css` (Synapse design tokens + shared components, linked **after** `styles.css` / `style.css` on every portal so zero existing classes or tests break).

---

## 2. Shared Cross-Portal Selectors (`frontend/js/wallet.js` & Global HTML)

| Selector / ID / Class | Type | Used By | Purpose |
| :--- | :--- | :--- | :--- |
| `#connectWalletBtn` | ID | All wallet portals (`index`, `dashboard`, `manufacturer`, `repair`, `owner`, `recycler`, `product`, `admin`) | MetaMask connect/status button (`click` listeners + inline fallback `onclick="document.getElementById('connectWalletBtn').click()"`) |
| `#walletBadge` | ID | All wallet portals | Wallet connection status badge (`Disconnected` / `0x1234...5678`) |
| `#headerRoleBadge` | ID | `wallet.js` (`updateHeaderRoleBadge`) | Top nav role badge (`Admin`, `Manufacturer`, `Repair Center`, `Recycler`, `Public User`) |
| `#userRoleBadge` | ID | `wallet.js` | Fallback role badge selector |
| `#footerContractLink` | ID | `wallet.js`, `verify.js` | Sepolia contract address & Etherscan link in `<footer>` |
| `#globalPauseBanner` | ID | `wallet.js` (`checkAndRenderPauseBanner`) | Dynamically injected sticky emergency pause banner |
| `#toastContainer` | ID | `wallet.js` (`showToast`) | Container for floating `.toast` / `.toast-{type}` notifications |
| `.toast`, `.toast-{info\|success\|warning\|danger}` | Class | `wallet.js` (`showToast`) | Toast notification element classes assigned via `className` |
| `.badge`, `.badge-{success\|warning\|danger\|info}` | Class | `wallet.js`, all portals | Role & status pill badges |
| `.alert`, `.alert-{info\|success\|warning\|danger}` | Class | All portals | Status / error / warning alert banners |
| `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-outline`, `.btn-danger`, `.btn-warning`, `.btn-success` | Class | All portals | Buttons dynamically toggled via `className` / `classList.replace` |
| `.btn-copy-my-address`, `.btn-copy-admin-address` | Class | `wallet.js` (`renderAccessDeniedCard`) | `querySelector` targets inside injected Access Denied panel |

---

## 3. Page-by-Page Selectors

### A. Home (`frontend/index.html`)
- **IDs:** `#connectWalletBtn`, `#walletBadge`, `#headerRoleBadge`, `#statProducts`, `#footerContractLink`
- **Events:** `document -> DOMContentLoaded`, `#connectWalletBtn -> click`

### B. Operations Dashboard (`frontend/dashboard.html`)
- **IDs:** `#connectWalletBtn`, `#walletBadge`, `#headerRoleBadge`, `#statusBadge`, `#activeAccountDisplay`, `#roleBadgesContainer`, `#wrongNetworkAlert`, `#btnSwitchNetwork`, `#footerContractLink`, `#toastContainer`
- **Dynamic Class Mutations:** `statusBadge.className = "badge badge-warning" | "badge badge-info"`, `connectBtn.classList.replace("btn-primary", "btn-secondary")`
- **Events:** `document -> DOMContentLoaded`, `#connectWalletBtn -> click`, `#btnSwitchNetwork -> click`

### C. Manufacturer Portal (`frontend/manufacturer.html` + `frontend/js/manufacturer.js`)
- **Required by `test/frontend.test.js` & JS:**
  - Sections/Alerts: `#authSection`, `#unauthorizedAlert`, `#wrongNetworkAlert`, `#btnSwitchNetwork`, `#currentNetworkName`, `#registrationCard`, `#txStatusCard`, `#txStatusMessage`
  - Header/Footer: `#connectWalletBtn`, `#walletBadge`, `#headerRoleBadge`, `#footerContractLink`
  - Form (`#productForm`): `#prodName`, `#description`, `#prodBrand`, `#prodModel`, `#prodSerial`, `#prodCategory`, `#prodMaterials`, `#prodCarbon`, `#prodOrigin`, `#prodRecyclability`, `#prodFile`, `#warrantyPeriod`, `#warrantyUnit`, `#warrantyCoverage`, `#submitProductBtn`, `#submitSpinner`
  - Table & Pagination: `#productsTableBody`, `#noProductsRow`, `#tablePagination`, `#pageSizeSelect`, `#pageInfo`, `#prevPageBtn`, `#nextPageBtn`, `#tableLoadingSpinner`
  - Dynamic QR elements: `#btnDlQr_${qrContainerId}`, `qrElem.querySelector("img")`, `qrElem.querySelector("canvas")`
- **Dynamic Class Mutations:** `txStatusCard.className = "alert alert-${type}"`, `badge ${wInfo.badgeClass}`, `btn btn-outline`
- **Events:** `DOMContentLoaded`, `#connectWalletBtn -> click`, `#btnSwitchNetwork -> click`, `#pageSizeSelect -> change`, `#prevPageBtn -> click`, `#nextPageBtn -> click`, `#productForm -> submit`, `#btnDlQr_* -> click`, inline connect button `onclick`

### D. Repair Center Portal (`frontend/repair.html` + `frontend/js/repair.js`)
- **Required by `test/frontend.test.js` & JS:**
  - Sections/Alerts: `#authSection`, `#unauthorizedAlert`, `#unauthorizedAddress`, `#wrongNetworkAlert`, `#btnSwitchNetwork`, `#currentNetworkDisplay`, `#pauseBanner`, `#repairSection`, `#txStatusCard`, `#txStatusMessage`
  - Lookup/Preview: `#repairProductInput`, `#btnLookupProduct`, `#productPreviewBox`, `#previewStatusBadge`, `#previewModel`, `#previewBrand`, `#previewSerial`, `#previewOwner`
  - Form (`#repairForm`): `#repairType`, `#repairCost`, `#repairDescription`, `#partsReplaced`, `#repairFile`, `#submitRepairBtn`, `#repairSpinner`
  - History Table: `#repairCountBadge`, `#noRepairsMsg`, `#tableWrapper`, `#repairsTableBody`
  - Header/Footer: `#connectWalletBtn`, `#walletBadge`, `#headerRoleBadge`, `#footerContractLink`
- **Dynamic Class Mutations:** `alert alert-${type}`, `badge badge-danger|success|warning`, `btn btn-secondary`
- **Events:** `DOMContentLoaded`, `#connectWalletBtn -> click`, `#btnSwitchNetwork -> click`, `#btnLookupProduct -> click`, `#repairProductInput -> change`, `#repairForm -> submit`, inline connect button `onclick`

### E. Owner Dashboard (`frontend/owner.html` + `frontend/js/owner.js`)
- **Required by `test/owner.test.js` & JS:**
  - `#connectWalletBtn`, `#walletBadge`, `#headerRoleBadge`, `#authSection`, `#dashboardSection`, `#ownedCount`, `#productsGrid`, `#emptyNotice`, `#incomingTransfersSection`, `#incomingGrid`, `#txStatusCard`, `#txStatusMessage`, `#refreshBtn`, `#footerContractLink`
  - Dynamic per-product elements: `#recipient_${pId}`, `#transferForm_${pId}`, `.owner-card`
- **Inline Handlers (`owner.js`):** `acceptTransfer('${prod.idStr}')`, `cancelTransfer('${pId}')`, `toggleTransferForm('${pId}')`, `executeTransfer('${pId}')` + inline connect `onclick` in `owner.html`
- **Events:** `DOMContentLoaded`, `#connectWalletBtn -> click`, `#refreshBtn -> click`

### F. Recycler Portal (`frontend/recycler.html` + `frontend/js/recycler.js`)
- **Required by `test/recycler.test.js` & JS:**
  - `#connectWalletBtn`, `#walletBadge`, `#headerRoleBadge`, `#authSection`, `#unauthorizedAlert`, `#unauthorizedAddress`, `#recyclerSection`, `#txStatusCard`, `#txStatusMessage`, `#footerContractLink`
  - Form (`#recycleForm`): `#recycleProdId`, `#recycleFacility`, `#recycleNotes`, `#recycleFile`, `#submitRecycleBtn`, `#recycleSpinner`
- **Events:** `DOMContentLoaded`, `#connectWalletBtn -> click`, `#recycleForm -> submit`, inline connect `onclick`

### G. Consumer Product & Camera Scanner (`frontend/product.html` + `frontend/js/product.js`)
- **Required by `test/verification.test.js`, `test/CameraScanner.test.js` & JS:**
  - Search & Scanner: `#productIdInput`, `#secretInput`, `#verifyBtn`, `#toggleScannerBtn`, `#closeScannerBtn`, `#fallbackManualBtn`, `#scannerWrapper`, `#scannerStatusMessage`, `#qr-reader`
  - States: `#loadingCard`, `#notFoundCard`, `#searchedIdDisplay`, `#passportCard`
  - Passport & Authenticity Fields: `#viewProdId`, `#viewProdTitle`, `#authenticityBadge`, `#recycledBadge`, `#secretBadge`, `#viewProdSerial`, `#viewProdBrand`, `#viewProdDate`, `#viewProdManufacturer`, `#viewProdOwner`, `#viewProdMaterials`, `#viewProdCarbon`, `#viewProdOrigin`, `#viewProdRecyclability`, `#viewProdIpfs`, `#qrcodeContainer`
  - Warranty & Scans: `#viewProdWarranty`, `#viewProdWarrantyDetails`, `#viewProdWarrantyStart`, `#viewProdWarrantyEnd`, `#viewProdWarrantyCoverage`, `#viewProdScanCount`, `#counterfeitWarningBanner`, `#counterfeitWarningDetails`
  - Timeline: `#repairTimeline`, `#noRepairsNotice` (dynamically creates `.timeline-item`, `.timeline-date`, `.timeline-type`, `.timeline-desc`)
  - Header/Footer: `#connectWalletBtn`, `#walletBadge`, `#headerRoleBadge`, `#footerContractLink`
- **Events:** `DOMContentLoaded`, `#connectWalletBtn -> click`, `#verifyBtn -> click`, `#toggleScannerBtn -> click`, `#closeScannerBtn -> click`, `#fallbackManualBtn -> click`, `#productIdInput -> keypress`, `#secretInput -> keypress`

### H. Public Verify Portal (`frontend/verify.html` + `frontend/js/verify.js`)
- **IDs:** `#verifySearchForm`, `#searchProductId`, `#btnVerify`, `#searchSpinner`, `#verifyAlert`, `#verifySkeleton`, `#passportResultCard`, `#passportIdBadge`, `#passportProductName`, `#passportStatusBadgeContainer`, `#passportStatusBadge`, `#resSerialNumber`, `#resBrandModel`, `#resManufacturer`, `#resCurrentOwner`, `#qrcodeContainer`, `#btnDownloadQr`, `#btnEtherscanTx`, `#resIpfsUri`, `#btnIpfsGateway`, `#repairRecordsList`, `#footerContractLink`, `#toastContainer`
- **Dynamic Queries/Classes:** `qrcodeContainer.querySelector("img" | "canvas")`, `alert alert-${type}`, `badge badge-danger|success|warning`
- **Events:** `DOMContentLoaded`, `#verifySearchForm -> submit`, `#btnDownloadQr -> click`

### I. Admin Portal (`frontend/admin.html` + `frontend/js/admin.js`)
- **Required by `test/admin.test.js` & JS:**
  - Auth & States: `#connectWalletBtn`, `#walletBadge`, `#headerRoleBadge`, `#adminAlert`, `#authSection`, `#unauthorizedSection`, `#unauthAccount`, `#adminWorkspace`, `#btnSwitchSepolia`
  - Stats & Circuit Breaker: `#statAdminAddress`, `#statContractAddress`, `#statNetwork`, `#pauseStatusBadge`, `#btnTogglePause`
  - Onboarding Forms:
    - `#formRegisterMfg`: `#mfgAddress`, `#mfgName`, `#btnRegisterMfg`
    - `#formRegisterRepair`: `#repairAddress`, `#repairName`, `#btnRegisterRepair`, `#checkRepairAddress`, `#btnCheckRepairRole`, `#checkRepairRoleResult`
    - `#formRegisterRecycler`: `#recyclerAddress`, `#recyclerName`, `#btnRegisterRecycler`
  - Role Management (`#formRoleManagement`): `#roleSelect`, `#targetRoleAddress`, `#btnCheckRole`, `#btnGrantRole`, `#btnRevokeRole`, `#roleCheckResult`
  - Directory Table: `#btnRefreshParticipants`, `#participantsTable`, `#participantsTableBody`
  - Footer: `#footerContractLink`
- **Events:** `DOMContentLoaded`, `#connectWalletBtn -> click`, `#btnSwitchSepolia -> click`, `#btnTogglePause -> click`, `#formRegisterMfg -> submit`, `#formRegisterRepair -> submit`, `#btnCheckRepairRole -> click`, `#formRegisterRecycler -> submit`, `#btnCheckRole -> click`, `#btnGrantRole -> click`, `#btnRevokeRole -> click`, `#btnRefreshParticipants -> click`, inline connect `onclick`
