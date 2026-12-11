# UI Text Map — Exact Visible Copy Baseline ("Name Perfectly Match")

> **Hard Rule:** Keep every page title, navigation label, heading, subtitle, form label, required `*`, button text, helper hint, badge text, and alert message word-for-word identical during the Glass Dashboard re-skin.

---

## 1. Shared Navigation & Footer Text
- **Brand Name:** `ReLife` (or `ReLife DPP` on `dashboard.html` / `verify.html`)
- **Primary 7 Navigation Links (exact wording):**
  1. `Home` (`index.html`)
  2. `Manufacturer` (`manufacturer.html`)
  3. `Repair Center` (`repair.html`)
  4. `Owner Dashboard` (`owner.html`)
  5. `Recycler Portal` (`recycler.html`)
  6. `Verify Product` (`product.html`)
  7. `Admin Portal` (`admin.html`)
- **Wallet Bar:** `Disconnected`, `Connect Wallet`
- **Footer:** `Sepolia Contract:` + `0xB13c5E5855E7dfa3dCBC25791a2afB5d6AbE5AA0`

---

## 2. Page-by-Page Text Inventory

### A. `frontend/index.html`
- **`<title>`:** `ReLife - Digital Product Passport Platform`
- **Eyebrow:** `Ethereum Sepolia • Pinata IPFS • ERC AccessControl`
- **`<h1>`:** `Transparent, Circular Product Lifecycles on Ethereum`
- **Hero Subtext:** `ReLife is a decentralized Digital Product Passport (DPP) system providing immutable origin tracking, verifiable repair histories, and anti-counterfeit protection backed by Sepolia and Pinata IPFS.`
- **Hero CTAs:** `Manufacturer Portal →`, `Verify a Product`
- **Stats Labels & Initial Values:** `Total Passports Minted` (`—`), `Network` (`Sepolia / Local`), `Storage Architecture` (`IPFS`), `Chain ID` (`11155111`)
- **`<h2>`:** `Circular Product Lifecycle Pillars`
- **Pillar Cards (`<h3>` + `<p>`):**
  1. `1. Manufacturing & Origin` — `Certified manufacturers mint passports containing immutable bills of materials, carbon metrics, and cryptographic serial numbers.`
  2. `2. Verifiable Maintenance` — `Approved service centers log component replacements and diagnostics directly on-chain in chronological order.`
  3. `3. Consumer Verification` — `Anyone can scan a QR code to audit pedigree, authenticity status, and service records without trusting centralized middlemen.`
  4. `4. Circular Recycling` — `Authorized recyclers record end-of-life deconstruction, permanently retiring passports to prevent counterfeit reuse.`

### B. `frontend/dashboard.html`
- **`<title>`:** `ReLife - Role-Aware Operations Dashboard`
- **`<h1>`:** `Circular Lifecycle Dashboard`
- **Subtitle:** `Role-aware workspace for manufacturing, maintenance, ownership provenance, and decommissioning.`
- **Status Badge:** `Checking Wallet...` | **Account Label:** `Connected Account:` (`Not Connected`)
- **Network Banner:** `Network Notice: You are not connected to Ethereum Sepolia Testnet.` / `Switch to Sepolia`
- **6 Cards:**
  1. `Manufacturer Portal` (`MANUFACTURER_ROLE`) — `Open Manufacturer Portal →`
  2. `Repair Center Portal` (`REPAIR_CENTER_ROLE`) — `Open Repair Portal →`
  3. `Owner & Resale Portal` (`CURRENT_OWNER`) — `Open Owner Portal →`
  4. `Recycler Portal` (`RECYCLER_ROLE`) — `Open Recycler Portal →`
  5. `Admin Governance` (`ADMIN_ROLE`) — `Open Admin Portal →`
  6. `Public Verification` (`PUBLIC / NO WALLET`) — `Open Verification Portal →`

### C. `frontend/manufacturer.html`
- **`<title>`:** `ReLife - Manufacturer Portal`
- **`<h1>`:** `Manufacturer Portal`
- **Subtitle:** `Mint tamper-proof Digital Product Passports with verified supply chain metadata on Sepolia.`
- **Auth Card:** `Connect Your Wallet to Continue` / `Connect MetaMask`
- **Wrong Network Alert:** `Wrong Network Detected:` / `Switch to Ethereum Sepolia`
- **Unauthorized Alert:** `Access Denied:` (`MANUFACTURER_ROLE`)
- **Form Card Header:** `Register New Product Passport` | Badge: `Authorized Manufacturer`
- **Form Labels & Hints (13 fields, every label preserved identically):**
  1. `Product Name *`
  2. `Brand Name *`
  3. `Model Identifier *`
  4. `Physical Serial Number *` — Hint: `Must be globally unique. Reverts if duplicate.`
  5. `Product Category` (`Electronics & Smartphones`, `Computers & Laptops`, `Home Appliances`, `Automotive & Batteries`, `Apparel & Textiles`, `Other`)
  6. `Carbon Footprint (kg CO₂e)`
  7. `Manufacturing Country`
  8. `Recyclability Score (0-100%)`
  9. `Warranty Period` + Unit (`Months`, `Years`) — Hint: `Default 12 months. Set to 0 for no warranty (cap: 120 months).`
  10. `Warranty Coverage / Terms (Optional)` — Hint: `Coverage details stored on-chain & in IPFS passport metadata.`
  11. `Product Description *`
  12. `Bill of Materials (comma-separated)`
  13. `Product Photo or Technical Document (Optional)` — Hint: `Uploaded securely to Pinata IPFS; linked in decentralized passport metadata.`
- **Primary Button & Helper:** `Mint Product Passport` | `Requires a MetaMask signature to commit to Sepolia testnet.`
- **Table Card:** `Registered Passports by Connected Manufacturer` (`ID`, `Serial Number`, `Product`, `Warranty`, `Registered Date`, `Actions`, `Rows per page:`, `Page 1 of 1`, `← Prev`, `Next →`)

### D. `frontend/repair.html`
- **`<title>`:** `ReLife - Repair Center Portal`
- **`<h1>`:** `🔧 Repair Center Portal`
- **Subtitle:** `Log certified service records, replaced components, and maintenance reports on Ethereum.`
- **Pause Banner:** `⚠ EMERGENCY CIRCUIT BREAKER ACTIVE:` ...
- **Wrong Network Alert:** `Wrong Network:` / `Switch Network`
- **Auth Card:** `Connect Certified Repair Center Wallet` / `Connect MetaMask`
- **Unauthorized Alert:** `🚫 Access Denied: Certified Repair Center Role Required`
- **Form Card Header:** `🔧 Log Service / Maintenance Record` | Badge: `✓ Certified Facility Active`
- **Labels & Buttons:**
  - `Product Serial Number or Token ID *` + `🔍 Verify Product` — Hint: `Enter either the on-chain numeric Token ID or the etched physical Serial Number.`
  - Preview labels: `📱 Verified Product Passport` (`Active`), `Product Model`, `Brand`, `Serial Number`, `Current Owner`
  - `Service / Repair Type *` (8 options)
  - `Repair Cost ($ USD / Units) (Optional)` — Hint: `Optional service or parts cost for customer warranty accounting.`
  - `Technical Diagnostics & Service Summary *`
  - `Parts & Components Replaced *` — Hint: `Comma-separated list of genuine components replaced during service.`
  - `Diagnostic Report / Receipt / Component Proof (Optional IPFS Upload)` — Hint: `Securely pinned to Pinata IPFS and permanently linked to the service record on Ethereum.`
  - Submit button: `Log Service Record On-Chain`
- **History Card:** `🕒 Verifiable Service History for This Product` (`0 Records`)

### E. `frontend/owner.html`
- **`<title>`:** `ReLife - Product Owner Dashboard`
- **`<h1>`:** `Product Owner Dashboard`
- **Subtitle:** `Manage authentic products registered in your wallet, view active warranties, and transfer ownership on-chain.`
- **Auth Card:** `Connect Wallet to View Your Passports` / `Connect MetaMask`
- **Sections & Buttons:** `📥 Incoming Transfers Awaiting Your Acceptance`, `Owned Products (0)`, `Verified cryptographically against current ownership records.`, `↻ Refresh Assets`, `No products currently owned by this wallet address.`

### F. `frontend/recycler.html`
- **`<title>`:** `ReLife - Authorized Recycler Portal`
- **`<h1>`:** `Authorized Recycler Portal`
- **Subtitle:** `Record end-of-life deconstruction, recover circular materials, and permanently retire digital product passports on-chain.`
- **Auth Card:** `Connect Authorized Recycler Wallet` / `Connect MetaMask`
- **Unauthorized Alert:** `Access Denied:` (`RECYCLER_ROLE`)
- **Form Card Header:** `Decommission Product Passport` | Badge: `♻ Irreversible Action`
- **Warning Alert:** `Important: Decommissioning permanently marks this product passport as RECYCLED on Ethereum. Once confirmed, the passport cannot be transferred, edited, or serviced again.`
- **Labels & Button:**
  - `Product ID to Decommission *` — Hint: `Enter the ID of the physical product being shredded or disassembled.`
  - `Certified Facility Name *`
  - `Materials Recovery Notes & Circularity Data *`
  - `Official Recycling Certificate / Destruction Manifest (Optional)` — Hint: `Uploaded securely to Pinata IPFS; cryptographically linked to the deconstruction record.`
  - Button: `Permanently Decommission Passport`

### G. `frontend/product.html` & `frontend/verify.html`
- **`product.html` `<title>`:** `ReLife - Product Passport Verification` | **`<h1>`:** `Digital Product Passport Verification`
  - **Subtitle:** `Verify product authenticity, origin, carbon metrics, and servicing history directly from Ethereum Sepolia.`
  - **Search:** `Look Up Product Passport (by ID or Serial Number):`, `Verify Passport`, `📷 Scan QR Code`, `✎ Enter ID Manually Instead`, `× Close Scanner`
  - **States/Badges:** `⚠ NOT REGISTERED / POTENTIAL COUNTERFEIT` (`No On-Chain Passport Found`), `COUNTERFEIT / CLONED QR ALERT (Suspicious Scan Activity)`, `✓ VERIFIED AUTHENTIC PASSPORT`, `Authentic`, `♻ RECYCLED / DECOMMISSIONED`, `No Warranty`
  - **Sections:** `Blockchain Registry Details`, `Environmental & Circularity Footprint`, `Verifiable Product Lifecycle & Event Timeline`, `Important Anti-Fraud Notice:`
- **`verify.html` `<title>`:** `ReLife - Public Product Passport Verification` | **`<h1>`:** `Public Digital Product Passport Verification`
  - **Nav Badge:** `✓ Public Verification (No Wallet Needed)`
  - **Buttons:** `Verify Passport`, `💾 Download QR Code (PNG)`, `View on Etherscan →`, `Open Gateway →`
  - **Sections:** `Serial Number`, `Brand / Model`, `Manufacturer`, `Current Custody`, `Decentralized Passport QR`, `Decentralized IPFS Metadata URI`, `Immutable Maintenance & Custody Log`

### H. `frontend/admin.html`
- **`<title>`:** `ReLife - Admin Portal & Role Governance`
- **`<h1>`:** `Admin Portal & Role Governance`
- **Subtitle:** `Onboard supply chain participants, issue cryptographic roles, and inspect participant registrations on Ethereum.`
- **Auth & Unauth:** `Connect Contract Administrator Wallet` / `Connect Admin Wallet`; `Access Denied: Admin Role Required`
- **Overview Cards:** `Admin Account`, `Contract Address`, `Network / Chain ID`
- **Circuit Breaker:** `Emergency Circuit Breaker` (`Checking Status...`), `Pause Contract`
- **Onboarding (`Onboard Lifecycle Participants`):**
  - `🏭 Register Manufacturer` (`Manufacturer Wallet Address *`, `Organization / Brand Name *`, `Register Manufacturer`)
  - `🔧 Register Repair Center` (`Repair Center Wallet Address *`, `Facility / Service Name *`, `Register Repair Center`, `Verify Existing Repair Center Status:`, `Check Role`)
  - `♻ Register Recycler` (`Recycler Wallet Address *`, `Facility / Plant Name *`, `Register Recycler`)
- **Direct Governance:** `Direct Role Governance & Revocation` (`Target Role *`, `Target Wallet Address *`, `Check Role Status`, `Grant Role`, `Revoke Role`)
- **Directory Table:** `Participant Directory & Audit Trail`, `↻ Refresh Directory` (`Organization / Facility`, `Role`, `Ethereum Address`, `Registered By`, `Status`)
