# Low-Risk Improvements Rollback Plan

This document records the exact known-good baseline before applying low-risk audit, IPFS resilience, read-only API, and documentation improvements on branch `low-risk-improvements`.

---

## 1. Baseline Snapshot
* **Branch:** `low-risk-improvements`
* **Safe Anchor Tag:** `stable-before-improvements`
* **Baseline Commit Hash:** `a017e35de688398451e1789c5b172f14c084707a` (`a017e35`)
* **Immutable Sepolia Contract Address:** `0xB13c5E5855E7dfa3dCBC25791a2afB5d6AbE5AA0` (Deployment Block: `12300951`, Chain ID: `11155111`)
* **Forbidden Changes Reminder:** Smart contracts (`contracts/*.sol`), ABI/address files, roles, existing API route behaviors, and existing UI element IDs/classes/labels remain strictly untouched.

---

## 2. Files Planned / Touched (Per Task)
* **Setup:** `ROLLBACK.md`
* **Task A1 (Security Audit):** `SECURITY_REPORT.md`, `README.md`, `PROGRESS.md`, `DECISIONS.md`, `LEARN.md`
* **Task A2 (IPFS Resilience):** `frontend/js/config.js`, `frontend/js/wallet.js`, `frontend/js/manufacturer.js`, `backend/pinataService.js`, `backend/routes/ipfs.js`, `backend/server.js`, HTML cache busters (`?v=`)
* **Task A3 (Public Read-Only API & Swagger):** `backend/routes/passport.js` (or read-only routes), `backend/server.js`, `API.md`, Swagger spec/docs
* **Task A4 (Documentation & Demo):** `README.md`, `DEMO_SCRIPT.md`, `SECURITY_REPORT.md`, `API.md`

---

## 3. Exact Rollback Commands

### Option A — Revert a Single File Back to Baseline
```powershell
git checkout stable-before-improvements -- <path-to-file>
```

### Option B — Discard All Uncommitted Work on `low-risk-improvements`
```powershell
git reset --hard stable-before-improvements
git clean -fd
```

### Option C — Abandon `low-risk-improvements` Completely & Return to `main`
```powershell
git checkout main
git reset --hard stable-before-improvements
git branch -D low-risk-improvements
```
*(No smart contract rollback is required because `contracts/ReLife.sol` and on-chain Sepolia state at `0xB13c5E5855E7dfa3dCBC25791a2afB5d6AbE5AA0` are never modified.)*
