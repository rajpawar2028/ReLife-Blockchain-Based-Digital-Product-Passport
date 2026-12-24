# ReLife DPP Changelog

## Item 4 — Mobile Layout, 44px Touch Targets & Camera Permission Handling (2026-12-24)

### Changes
- **[frontend/css/theme.css](frontend/css/theme.css)**:
  - Prevented horizontal scrolling (`overflow-x: hidden`, `min-width: 0`, `.gd-header-pill` containment) across `360px`, `390px`, `768px`, and desktop breakpoints.
  - Enforced `min-height: 44px` touch targets on all mobile buttons, links, tabs, inputs, selects, and `#qr-reader` controls below `768px`.
- **[frontend/product.html](frontend/product.html)**: Stacked verification search/secret/scanner buttons cleanly into single-column `100%` width below `640px` (`min-height: 48px`) and collapsed detail grids to `1fr` on phones.
- **[frontend/js/product.js](frontend/js/product.js)**: Added `getUserMedia` camera permission pre-flight (`NotAllowedError` surfaces friendly denial guidance + manual input focus), `facingMode: "environment"` rear-camera constraints, and narrow-screen `qrbox` sizing.
- **[frontend/js/ui-shell.js](frontend/js/ui-shell.js)**: Auto-closed mobile drawer after selecting any enabled sidebar link.
- **[test/Item4_MobileLayout.test.js](test/Item4_MobileLayout.test.js)**: Verified responsive viewport tags, mobile hamburger drawer, `>=44px` tap targets, `overflow-x` containment, and mobile QR camera handling.

### Testing & Results
- **Mocha non-EVM / backend / frontend suites (`$env:NODE_ENV="test"; npx mocha ...` across 16 suites):** **137 passing (606ms)** (`0` failing).
- **Hardhat EVM suite (`npx hardhat test`):** Host Application Control blocks `edr.win32-x64-msvc.node` (`contracts/ReLife.sol`, ABI, and address untouched).

---

## Item 1 — Verification Page Secret Parity, Scan Risk Tiers & Secret Hygiene (2026-12-24)

### Changes
- **[frontend/js/config.js](frontend/js/config.js)**:
  - Added centralized scan threshold constants (`SCAN_SUSPICIOUS = 5`, `SCAN_HIGH_RISK = 10`, `SCAN_DISTINCT_IPS_SUSPICIOUS = 3`) and `evaluateScanRisk()` returning `Normal`, `Suspicious`, or `High risk`.
  - Added `computeSecretHash(secret)` using `ethers.keccak256(ethers.toUtf8Bytes(secret.trim()))` matching Solidity's `keccak256(bytes(secret))`.
- **[frontend/js/product.js](frontend/js/product.js)**:
  - Fixed secret verification in `loadAuthenticitySecret()` to trim whitespace, compute `computeSecretHash()` matching Solidity, compare cleanly against `getAuthenticityHash()`, display all 3 clear states (`"Secret verified"`, `"Secret not provided"`, `"Secret does NOT match"`), and avoid false `"does NOT match"` badges during transient RPC errors.
  - Scrubbed legacy `?secret=` params via `window.history.replaceState` without storing to `localStorage`, logging decoded payloads, or sending secrets to backend APIs.
  - Updated `logAndCheckScanCounter()` to display 3-tier scan risk (`Normal`, `Suspicious`, `High risk`).
- **[frontend/js/manufacturer.js](frontend/js/manufacturer.js)**: Removed `&secret=` from `passportUrl` links and displayed the generated secret strictly once in memory for offline label printing.
- **[frontend/product.html](frontend/product.html)**: Added `#serialMatchReminder` (`"Match the serial number etched on the hardware with the serial shown here. A QR code alone does not prove authenticity."`) and `#viewProdRiskLevel`.
- **[test/Item1_VerificationPage.test.js](test/Item1_VerificationPage.test.js)**: Added verification tests for Solidity hash parity, risk thresholds, status labels, URL/localStorage hygiene, and hardware reminder UI.

### Testing & Results
- **Mocha non-EVM / backend / frontend suites (`$env:NODE_ENV="test"; npx mocha ...` across 15 suites):** **132 passing (626ms)** (`0` failing).
- **Hardhat EVM suite (`npx hardhat test`):** Host Application Control blocks `edr.win32-x64-msvc.node` (`contracts/ReLife.sol`, ABI, and address untouched).

---

## Item 3 — Admin Participant Directory & Metadata Card Bug Fixes (2026-12-24)

### Changes
- **[frontend/js/wallet.js](frontend/js/wallet.js)**:
  - Added `CANONICAL_DEPLOYMENT_BLOCK = 12300951`, `getLatestBlockResilient()`, and `hasRoleResilient()` rotating across Sepolia fallback RPCs with bounded timeouts (preventing silent `startBlock + 10000` truncation when primary `getBlockNumber()` fails).
  - Updated `queryFilterBatched()` default batch span to `2000` blocks (safer against Sepolia RPC `-32005` range caps) and wrapped log chunks in `8000ms` timeouts.
- **[frontend/js/admin.js](frontend/js/admin.js)**:
  - Fixed Participant Directory intermittent empty state by defaulting cleanly to block `12300951`, resolving latest block height through `getLatestBlockResilient()`, querying events sequentially in `2000`-block batches, checking roles via `hasRoleResilient()`, showing `.gd-inline-spinner` while loading, and adding a `#btnRetryAdminDirectory` Retry button on failure.
- **[frontend/js/product.js](frontend/js/product.js)**:
  - Replaced `loadIpfsMetadata()` missing-helper fallback (`"Loading..."`) with friendly `"Metadata unavailable, retry"` state + `.gd-retry-link` retry button cleanly backed by multi-gateway fallback (`mypinata` -> `ipfs.io` -> `dweb.link` -> `gateway.pinata.cloud`).
- **[test/Item3_UIBugsFix.test.js](test/Item3_UIBugsFix.test.js)**: Verified `12300951` `fromBlock` batching, RPC fallback recovery on `getBlockNumber()` failure, `admin.js` Retry wiring, and zero placeholder card text across `product`, `verify`, and `owner`.

### Testing & Results
- **Mocha non-EVM / backend / frontend suites (`$env:NODE_ENV="test"; npx mocha ...` across 14 suites):** Verified below.
- **Hardhat EVM suite (`npx hardhat test`):** Host Application Control blocks `edr.win32-x64-msvc.node` (`contracts/ReLife.sol`, ABI, and address untouched).

---

## Item 2 — Loading Spinners, Wake-Up Countdown & Plain-Language Errors (2026-12-24)

### Changes
- **[frontend/js/wallet.js](frontend/js/wallet.js)**:
  - Added `fetchWithTimeout()` wrapping HTTP requests with `AbortController` timeouts so requests never hang indefinitely.
  - Upgraded `waitForBackend()` with exponential backoff (`2s -> 4s -> 8s -> 10s`), live countdown messaging (`"The server is waking up, this can take up to a minute..."` + progress percentage/bar), and interactive `Retry` button via `renderRetryBanner()` on final failure.
  - Added shared `setButtonLoading()`, `renderWrongNetworkBanner()` (`Switch to Sepolia` button), and enhanced `parseError()` covering missing MetaMask, `4001` rejection, wrong network, `EnforcedPause`, IPFS gateway slow/unreachable, timeouts, and stack-trace stripping.
- **[frontend/css/theme.css](frontend/css/theme.css)**: Added `.gd-inline-spinner`, `.gd-is-loading::before`, `.gd-wakeup-box`, `.gd-wakeup-bar`, `.gd-wakeup-fill`, and `.gd-retry-btn` (`prefers-reduced-motion` compliant).
- **[frontend/js/config.js](frontend/js/config.js)**: Added `.gd-is-loading` spinner state during IPFS card loads and clearer `"IPFS gateway slow or unreachable"` error text while retaining `"Metadata unavailable, retry"` + retry button.
- **Portals Updated:** [manufacturer.js](frontend/js/manufacturer.js), [repair.js](frontend/js/repair.js), [recycler.js](frontend/js/recycler.js), [owner.js](frontend/js/owner.js), [admin.js](frontend/js/admin.js), [product.js](frontend/js/product.js), [verify.js](frontend/js/verify.js), [contract.js](frontend/js/contract.js), [index.html](frontend/index.html), and [dashboard.html](frontend/dashboard.html) wired to use connect/read spinners, `AbortController` fetch timeouts, backend countdown + retry, wrong-network banners, and `ReLifeWallet.parseError()`.
- **[test/Item2_LoadingAndErrors.test.js](test/Item2_LoadingAndErrors.test.js)**: Added automated tests covering `AbortController` timeouts, backoff wake-up countdown, Retry button rendering, and plain-English error translations.

### Testing & Results
- **Mocha non-EVM / backend / frontend suites (`$env:NODE_ENV="test"; npx mocha ...` across 13 suites):** **122 passing (2s)** (`0` failing).
- **Hardhat EVM suite (`npx hardhat test`):** Remains blocked on this Windows host due to Application Control blocking `edr.win32-x64-msvc.node` (unchanged from Item 5).

---

## Item 5 — Shared Role-Aware Navigation (2026-12-24)

### Changes
- **[frontend/js/wallet.js](frontend/js/wallet.js)**:
  - Extended `ReLifeWallet.getUserRoles(account)` with `_checkUserOwnership()` (using `getProductsPaginated` / `getTotalProducts` / `getPendingOwner`) to return `{ isAdmin, isManufacturer, isRepairCenter, isRecycler, isOwner, ownedCount, hasIncomingTransfer, roles, primaryRole }`.
  - Added centralized `ReLifeWallet.PORTAL_ACCESS_RULES` and `ReLifeWallet.applyRoleAwareNavigation(rolesInfo)` called across `init()`, `connect()`, `accountsChanged`, and `chainChanged`.
  - Disconnected state keeps every link and dashboard card visible/enabled and displays `"Connect wallet to see your access"`.
  - Connected state keeps public pages (`index.html`, `dashboard.html`, `product.html`, `verify.html`) active while dimming/disabling restricted sidebar links (`.gd-nav-disabled`) and dashboard cards (`.gd-card-disabled`) with clear role reasons (`Requires MANUFACTURER_ROLE`, `Requires REPAIR_CENTER_ROLE`, `Requires owning a product`, `Requires RECYCLER_ROLE`, `Requires DEFAULT_ADMIN_ROLE`) and toast feedback on disabled link clicks.
- **[frontend/css/theme.css](frontend/css/theme.css)**: Added `.gd-nav-link.gd-nav-disabled`, `.gd-nav-reason`, `.gd-nav-access-note`, `.gd-role-card.gd-card-disabled`, and `.gd-card-lock-note` styling.
- **[frontend/dashboard.html](frontend/dashboard.html)**: Replaced inline duplicated role checks with `ReLifeWallet.init()`, `ReLifeWallet.getUserRoles()`, `ReLifeWallet.applyRoleAwareNavigation()`, `switchToSepolia()`, and live `accountChanged` / `chainChanged` / `connected` listeners; added `Product Owner` count badge and `"Connect wallet to see your access"` disconnected state.
- **[frontend/index.html](frontend/index.html)**, **[frontend/js/owner.js](frontend/js/owner.js)**, **[frontend/js/recycler.js](frontend/js/recycler.js)**, **[frontend/js/admin.js](frontend/js/admin.js)**: Wired missing `chainChanged` (and `accountChanged`/`connected` on `index.html`) listeners so role access refreshes on account or network switches.
- **[test/Item5_RoleAwareNav.test.js](test/Item5_RoleAwareNav.test.js)**: Added unit tests covering disconnected state, all role + ownership checks, DOM dimming/unlocking across account & chain switches, and script inclusion across portal HTML files.

### Testing & Results
- **Mocha non-EVM / backend / frontend suites (`$env:NODE_ENV="test"; npx mocha ...` across 12 suites):** **116 passing (570ms)** (`0` failing).
- **Hardhat EVM suite (`npx hardhat test`):** **Blocked by host OS policy** — Windows Application Control blocked loading `node_modules\@nomicfoundation\edr-win32-x64-msvc\edr.win32-x64-msvc.node` (`ERR_DLOPEN_FAILED`). Held commit per checkpoint rule pending resolution or user confirmation to proceed.
