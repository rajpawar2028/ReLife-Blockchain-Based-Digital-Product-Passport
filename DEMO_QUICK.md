# ReLife DPP — Short 3-Minute Live Demo Script

**Live Frontend (Vercel):** `https://relife-blockchain-based-digital-pro.vercel.app`  
**Live Backend (Render):** `https://relife-blockchain-based-digital-product.onrender.com`  
**Sepolia Contract:** `0xB13c5E5855E7dfa3dCBC25791a2afB5d6AbE5AA0` (Block `12300951`)

---

## 1. Opening Pitch (20 Seconds)
> *"ReLife creates a tamper-proof **Digital Product Passport (DPP)** on Ethereum Sepolia and Pinata IPFS. Manufacturers mint certified passports, repair centers and recyclers append verifiable history, and consumers scan a QR code to verify origin, carbon footprint, materials, warranty, and ownership—with zero wallet required."*

---

## 2. Live Walkthrough (2 Minutes)

### Step A — Manufacturer Portal (`0:30`)
1. Open `/manufacturer.html` and connect the **Manufacturer** MetaMask wallet on **Sepolia**.
2. Fill in a **unique serial** (e.g. `SN-DEMO-2026-01`), carbon footprint (`38.5`), recyclability (`91`), country (`Germany`), BOM (`Recycled Aluminum, LFP Cell`), and warranty (`12` months).
3. Submit -> point out backend Pinata IPFS pin (plus automatic fallback gateways & non-blocking backup hook) -> confirm MetaMask tx -> copy QR/Verify link.

### Step B — Consumer Verification & IPFS Hydration (`0:45`)
1. Open `/product.html?id=<newId>` (no MetaMask needed).
2. Show the four hydrated sustainability cards (**Carbon Footprint**, **Recyclability Score bar**, **Country of Origin**, **Bill of Materials chips**) loaded from IPFS (`mypinata.cloud` -> `ipfs.io` -> `dweb.link` fallback).
3. Show the **Authenticity Secret** check (`verifySecret`), active **Warranty badge**, and chronological **Lifecycle Timeline** linked to Sepolia Etherscan.

### Step C — Public Read-Only REST API & Swagger Docs (`0:45`)
1. Open `https://relife-blockchain-based-digital-product.onrender.com/api/docs` to show interactive **Swagger UI**.
2. Hit two read-only endpoints (zero private keys, zero writes):
   ```bash
   curl -s https://relife-blockchain-based-digital-product.onrender.com/api/passport/1
   curl -s https://relife-blockchain-based-digital-product.onrender.com/api/verify/SN-DEMO-2026-01
   ```
3. Mention automated safety & quality: **`379` passing tests**, **`97.32%` line coverage**, `Slither 0.11.6` static audit in [`SECURITY_REPORT.md`](SECURITY_REPORT.md), and honest limitations (static QR cloning, single admin EOA, Sepolia testnet + EIP-170 `28,188`-byte size cap documented for v2).
