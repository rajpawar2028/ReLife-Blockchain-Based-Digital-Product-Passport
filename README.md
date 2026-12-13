# ReLife: Blockchain-Based Digital Product Passport (DPP)

> **An immutable, transparent, and circular Digital Product Passport system built on Ethereum Sepolia and decentralized IPFS, tracking physical products from manufacturing to circular recycling.**

[![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636?logo=solidity)](https://soliditylang.org/)
[![Hardhat](https://img.shields.io/badge/Framework-Hardhat-yellow?logo=hardhat)](https://hardhat.org/)
[![Ethers.js](https://img.shields.io/badge/Web3-Ethers.js%20v6-2535a0)](https://docs.ethers.org/v6/)
[![Ethereum](https://img.shields.io/badge/Network-Sepolia%20Testnet-627EEA?logo=ethereum)](https://sepolia.etherscan.io/)
[![IPFS](https://img.shields.io/badge/Storage-Pinata%20IPFS-65C9C6?logo=ipfs)](https://pinata.cloud/)
[![Tests](https://img.shields.io/badge/Tests-356%20Passing-brightgreen)]()
[![Coverage](https://img.shields.io/badge/Coverage-97.32%25%20Lines-brightgreen)]()
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

---

## 1. Executive Summary: Problem & Solution

### The Problem
Physical consumer products (electronics, luxury goods, industrial machinery) suffer from opaque supply chains, rampant counterfeiting, fraudulent warranty claims, and zero visibility into circular recycling. Secondary market buyers have no reliable way to verify authentic repair history or component authenticity, and manufacturers lack auditable mechanisms to comply with emerging environmental regulations such as the **European Union Digital Product Passport (EU DPP) mandate**.

### The ReLife Solution
**ReLife** establishes a verifiable, tamper-evident digital identity for every physical product on the Ethereum blockchain:
* **Cryptographic Identity**: Each product receives a 1-based sequential on-chain ID anchored to its physical etched serial number and decentralized IPFS metadata (origin, materials, carbon footprint).
* **Role-Governed Lifecycle**: Granular access control ensures that only authorized manufacturers can mint passports, only certified repair centers can record maintenance, and only licensed recyclers can decommission assets.
* **Deterministic Status State Machine (Feature 1)**: Enforces a formal on-chain state machine (`Manufactured -> Sold -> InRepair -> Recycled`) with invalid move guards, repair transfer locks, and terminal recycling freeze.
* **Dynamic Warranty Expiry Tracking (Feature 2)**: Stores verifiable `warrantyStart` and `warrantyEnd` timestamps configured at registration or extended by authorized sellers; computes expiry on-chain (`block.timestamp + months * 30 days`), evaluates real-time validity on-chain via free `isWarrantyValid` view function with days-remaining countdown and coverage details.
* **Resilient 2-Step Ownership Transfer (Feature 3)**: Implements `initiateTransfer` and `acceptTransfer` with `cancelTransfer` fallback, eliminating accidental loss of passports to mistyped addresses and enforcing locks during repairs or decommissioning.
* **Authenticity Secret Commitment (Feature 4)**: Generates ephemeral 32-byte off-chain secrets printed on tamper-evident packaging QR links and stores only `keccak256(secret)` on-chain; consumers verify physical authenticity via free `verifySecret` view function without exposing the plaintext secret.
* **Scan Counter & Counterfeit Alert (Feature 5)**: Express backend scan telemetry tracking verification frequency and distinct network origins via salted HMAC-SHA256 IP anonymization (strictly zero raw PII). Automatically flags passports when scans exceed thresholds (>5 scans or $\ge 3$ distinct networks in 10 min).
* **Comprehensive Lifecycle Timeline (Feature 6)**: Dynamic chronological vertical timeline reconstructed from 8 on-chain indexed events (`ProductRegistered`, `StatusChanged`, `WarrantyAdded`, `TransferInitiated`, `TransferAccepted`, `TransferCancelled`, `RepairRecordAdded`, `ProductRecycled`) using safe DOM `textContent`, direct Sepolia Etherscan actor links, and IPFS document links.
* **Mobile-Optimized Camera QR Scanner (Feature 7)**: In-browser camera scanning via `html5-qrcode` with secure context detection (HTTPS/localhost), permission error handling, universal multi-format QR payload parsing (`parseQrPayload`), and graceful fallback to manual ID entry.
* **Secondary Market Pedigree**: Auditable chain of custody records every owner transition on-chain without exposing customer Personally Identifiable Information (PII).
* **Terminal Recycling Freeze**: Decommissioned hardware is permanently flagged as recycled on-chain, preventing counterfeit resurrection of discarded serial numbers.
* **Frictionless Consumer Verification**: Anyone can scan a physical QR code on a smartphone to audit product pedigree and warranty status **without installing a wallet or paying gas fees**.

---

## 2. System Architecture & Components

```mermaid
flowchart TD
    subgraph Clients["Frontend Portals - Pure HTML5, CSS3, Vanilla JS"]
        UI_Admin["Admin Portal<br>admin.html"]
        UI_Mfg["Manufacturer Portal<br>manufacturer.html"]
        UI_Owner["Owner Dashboard<br>owner.html"]
        UI_Recycler["Recycler Portal<br>recycler.html"]
        UI_Verify["Consumer Verification<br>product.html and QR Scanner"]
    end

    subgraph Wallet["Web3 Layer"]
        MM["MetaMask Wallet<br>Signer"]
        EthersJS["Ethers.js v6<br>ReLifeWallet"]
        PublicRPC["Dedicated Sepolia RPC<br>Read-Only Fallback"]
    end

    subgraph Backend["Secure Backend - Express API"]
        ExpressApp["Express Server on Port 5000"]
        Multer["Multer Memory Buffer<br>MIME and Size Filter"]
        PinataService["Pinata IPFS Gateway<br>JWT and API Key Shielded"]
    end

    subgraph Storage["Decentralized Storage and Blockchain"]
        IPFS["Pinata IPFS<br>Metadata, Invoices and Certificates"]
        SmartContract["ReLife Smart Contract<br>Sepolia Testnet"]
    end

    %% Client to Web3
    UI_Admin -->|"Signs Admin Tx"| MM
    UI_Mfg -->|"Signs Mint Tx"| MM
    UI_Owner -->|"Signs Transfer Tx"| MM
    UI_Recycler -->|"Signs Recycle Tx"| MM
    MM --> EthersJS
    UI_Verify -->|"Direct Read - No Wallet"| PublicRPC
    PublicRPC --> SmartContract

    %% Client to Backend IPFS
    UI_Mfg -->|"Upload Spec or Metadata"| ExpressApp
    UI_Recycler -->|"Upload Destruction Cert"| ExpressApp
    ExpressApp --> Multer
    Multer --> PinataService
    PinataService -->|"Pin JSON or Files"| IPFS

    %% Web3 to Smart Contract
    EthersJS -->|"Execute Transactions"| SmartContract
    PinataService -.->|"Returns ipfs CID"| UI_Mfg
```

### Components Matrix

| Component | Technology | File Location | Responsibility |
| :--- | :--- | :--- | :--- |
| **Smart Contract** | Solidity `0.8.24` + OpenZeppelin | `contracts/ReLife.sol` | Single source of truth for passports, roles, repair logs, warranties, custody, and recycling locks. |
| **Backend API** | Node.js + Express | `backend/server.js` | Shields Pinata IPFS keys from the browser; enforces MIME validation and payload sanity. |
| **IPFS Gateway** | Pinata REST API / Mock | `backend/pinataService.js` | Pins passport metadata JSON, technical manuals, and destruction certificates to IPFS. |
| **Web3 Client** | Ethers.js v6 | `frontend/js/wallet.js` | Manages MetaMask connections, multi-provider resolution, error decoding, and data normalization. |
| **Admin Portal** | HTML5 / CSS3 / ES6 JS | `frontend/admin.html` | Participant onboarding, role governance, and event-driven audit directory. |
| **Manufacturer Portal** | HTML5 / CSS3 / ES6 JS | `frontend/manufacturer.html` | Passport registration, metadata generation, and registered inventory tracking. |
| **Owner Dashboard** | HTML5 / CSS3 / ES6 JS | `frontend/owner.html` | Displays owned assets, active warranty status, and peer-to-peer ownership transfers. |
| **Recycler Portal** | HTML5 / CSS3 / ES6 JS | `frontend/recycler.html` | Certificate upload and permanent terminal lifecycle decommissioning. |
| **Verification Portal** | HTML5 + `html5-qrcode` | `frontend/product.html` | Public authenticity lookup via URL parameter or camera QR scanner (zero gas/wallet needed). |

---

## 3. Technology Stack

* **Smart Contracts**: Solidity `0.8.24`, OpenZeppelin Contracts v5 (`AccessControl`).
* **Development Framework**: Hardhat 2 (`@nomicfoundation/hardhat-toolbox`, Chai matchers, Mocha).
* **Blockchain Client**: Ethers.js `v6.11`.
* **Target Network**: Ethereum Sepolia Testnet (Chain ID: `11155111` / `0xaa36a7`).
* **Backend Runtime**: Node.js v18+, Express, Multer (in-memory buffer storage), Axios, dotenv.
* **Decentralized Storage**: Pinata IPFS (with seamless offline mock fallback for local development).
* **Frontend Architecture**: Pure HTML5, CSS3, Vanilla ES6+ JavaScript (Zero complex bundlers like Webpack/Vite for beginner clarity and instant serving).
* **QR Tooling**: `qrcode.min.js` (client-side dynamic SVG/canvas rendering) & `html5-qrcode.min.js` (camera scanner).

---

## 4. Live Deployed Sepolia Contract

The ReLife core contract is deployed and verified on Ethereum Sepolia:

* **Contract Address**: [`0xB13c5E5855E7dfa3dCBC25791a2afB5d6AbE5AA0`](https://sepolia.etherscan.io/address/0xB13c5E5855E7dfa3dCBC25791a2afB5d6AbE5AA0)
* **Contract Administrator**: `0xd75dC45aEDDa24Bc3d3e92B03D75b828f473530E`
* **Deployment Block Number**: `12300951`
* **Network**: Ethereum Sepolia Testnet
* **Chain ID**: `11155111` (`0xaa36a7`)
* **Bytecode Verified**: 28,188 bytes deployed on-chain (`getCode != "0x"`)
* **Live Etherscan Explorer**: [View Verified Contract on Sepolia Etherscan](https://sepolia.etherscan.io/address/0xB13c5E5855E7dfa3dCBC25791a2afB5d6AbE5AA0)

---

## 5. Role-Based Access Control & Admin Governance

ReLife implements OpenZeppelin's `AccessControl` pattern with cryptographic `bytes32` role identifiers:

```text
[ DEFAULT_ADMIN_ROLE (Contract Deployer) ]
       │
       ├──► Grants/Revokes MANUFACTURER_ROLE   ──► Authorized to mint new Passports
       ├──► Grants/Revokes REPAIR_CENTER_ROLE  ──► Authorized to log Repair Records
       └──► Grants/Revokes RECYCLER_ROLE       ──► Authorized to decommission Passports
```

### Participant Roles Overview

1. **Contract Administrator (`DEFAULT_ADMIN_ROLE`)**:
   Holds super-admin governance rights. Can register authorized entities and grant or revoke operational roles.
2. **Manufacturer (`MANUFACTURER_ROLE`)**:
   Authorized to issue new product passports (`registerProduct`) and issue manufacturer warranties (`addWarranty`).
3. **Certified Repair Center (`REPAIR_CENTER_ROLE`)**:
   Authorized to append verifiable service logs and maintenance records (`addRepairRecord`).
4. **Authorized Recycler (`RECYCLER_ROLE`)**:
   Authorized to execute permanent terminal decommissioning (`addRecyclingRecord`).
5. **Product Owner**:
   Any standard Ethereum wallet holding custody of a product passport. Authorized to transfer ownership (`transferOwnership`) to another address.

### How to Onboard Participants via the Admin Portal
1. Open the Admin Portal at `http://localhost:5000/admin.html`.
2. Connect the **Contract Administrator Wallet** (`0xd75dC45...30E`).
3. Navigate to **"Onboard New Participant"**:
   * Select the participant role (e.g. *Manufacturer*).
   * Enter the participant's Ethereum address (`0x...`).
   * Enter the entity organization name (e.g. *"Acme Electronics Corp"*).
   * Click **"Authorize Participant On-Chain"** and approve the MetaMask transaction.
4. The participant is instantly granted the role on Ethereum and added to the on-chain event directory.

---

## 6. Project Structure

```text
relife-dpp/
├── contracts/
│   └── ReLife.sol            # Core smart contract with AccessControl, passports, repairs, ownership & recycling
├── test/
│   ├── setup.test.js         # Harness & environment verification
│   ├── ReLife.test.js        # Core contract unit tests (100% method coverage)
│   ├── Deployment.test.js    # Deployment artifact and ABI export verification
│   ├── backend.test.js       # Express API, Pinata IPFS, input validation & secret isolation tests
│   ├── frontend.test.js      # Frontend files, form validation, wallet module & routing tests
│   ├── verification.test.js  # Verification portal, dynamic QR generator & camera scanner tests
│   ├── owner.test.js         # Owner dashboard & transfer frontend verification
│   ├── recycler.test.js      # Recycler portal & decommissioning frontend verification
│   ├── admin.test.js         # Admin dashboard, role governance & participant directory verification
│   └── gasReport.test.js     # Gas consumption profiling and optimization benchmarks
├── scripts/
│   ├── checkNetwork.js       # Pre-flight network and RPC connectivity verification
│   ├── deploy.js             # Universal deployment script (Hardhat, Localhost, Sepolia)
│   └── verify-deployment.js   # Verifies live deployed contract bytecode and admin status
├── backend/
│   ├── server.js             # Express API server entry point & static frontend server
│   ├── pinataService.js       # Pinata IPFS service with local mock fallback
│   ├── routes/
│   │   └── ipfs.js           # Metadata & file upload routes with validation
│   └── contract-data.json    # Exported contract configuration for backend
├── frontend/                  # Vanilla HTML5, CSS3, JavaScript frontend (Zero Bundlers)
│   ├── index.html            # Landing page with live blockchain stats
│   ├── manufacturer.html     # Manufacturer portal with role-gated product registration
│   ├── owner.html            # Owner dashboard for managing assets & transferring ownership
│   ├── recycler.html         # Recycler portal for terminal decommissioning & recovery logs
│   ├── product.html          # Consumer verification portal with live QR & camera scanner
│   ├── admin.html            # Admin portal for participant onboarding & role governance
│   ├── css/
│   │   └── styles.css        # Clean, modern responsive stylesheet
│   ├── js/
│   │   ├── wallet.js         # Shared MetaMask Ethers.js v6 wallet manager & friendly error parser
│   │   ├── manufacturer.js   # Manufacturer dashboard controller
│   │   ├── owner.js          # Owner dashboard controller & transfer logic
│   │   ├── recycler.js       # Recycler dashboard controller & decommissioning logic
│   │   ├── product.js        # Consumer verification controller & scanner logic
│   │   └── admin.js          # Admin dashboard controller & event directory
│   ├── contract-data.json    # Exported contract configuration
│   └── contract-data.js      # Browser script export for zero-bundler integration
├── hardhat.config.js         # Hardhat configuration & network settings
├── .env.example              # Template for environment variables and API keys
├── .gitignore                # Git ignore rules (secrets & build artifacts)
├── PROGRESS.md               # Project phase tracking & status
├── DECISIONS.md              # Architectural design decisions (ADR log)
├── LEARN.md                  # Comprehensive concept guide & 36 university viva questions
├── DEMO_SCRIPT.md            # 5-minute live demo and presentation script
└── PROJECT_SPEC.md           # Complete system specification
```

---

## 7. Step-by-Step Setup & Installation

### Prerequisites
* **Node.js**: `v18.0.0` or higher (tested on Node v20 & v24)
* **npm**: `v9.0.0` or higher
* **MetaMask Extension**: Installed in Chrome, Brave, or Firefox
* **Git**: Installed on your system

### 1. Clone the Repository
```bash
git clone https://github.com/YOUR_USERNAME/relife-dpp.git
cd relife-dpp
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy the `.env.example` template to `.env`:
```bash
cp .env.example .env
```
Open `.env` and fill in your keys (if deploying to Sepolia or using live Pinata):
```env
SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_ALCHEMY_KEY
PRIVATE_KEY=your_64_character_hex_private_key_without_0x
PINATA_JWT=your_pinata_jwt_token_here
PORT=5000
```
> **Note**: If you don't have a Pinata account yet, ReLife automatically runs in **Development Mock Mode** out of the box, generating deterministic cryptographic CIDs locally!

### 4. Compile Smart Contracts
```bash
npx hardhat compile
```

### 5. Run the Automated Test Suite & Coverage
```bash
# Run all 356 automated unit, integration, and failure-case tests
npm test

# Generate full code coverage report (97.32% lines, 98.73% statements)
npm run coverage
```
*Executes all 356 tests across 29 test suites covering contract logic, gas benchmarks, state machines, warranty validity, 2-step ownership transfers, authenticity secret verification, backend API validation, failure cases, and frontend integration (`98.73%` statements, `88.61%` branches, `98.15%` functions, `97.32%` lines — see [`SECURITY_REPORT.md`](SECURITY_REPORT.md)).*

### 6. Sepolia Faucet & Deployment Steps

#### Step 6.1: Acquire Sepolia Testnet ETH
To deploy smart contracts and submit transactions on Ethereum Sepolia, you need a small amount of test ETH to cover gas fees. You can obtain free Sepolia ETH from any of these official faucets:
* **Google Cloud Web3 Faucet**: [https://cloud.google.com/application/web3/faucet/ethereum/sepolia](https://cloud.google.com/application/web3/faucet/ethereum/sepolia) (Instant, 0.05 Sepolia ETH/day)
* **Alchemy Sepolia Faucet**: [https://sepoliafaucet.com](https://sepoliafaucet.com) (0.5 Sepolia ETH/day with free Alchemy account)
* **QuickNode Sepolia Faucet**: [https://faucet.quicknode.com/ethereum/sepolia](https://faucet.quicknode.com/ethereum/sepolia)
* **PoW Faucet**: [https://sepolia-faucet.pk910.de](https://sepolia-faucet.pk910.de) (Mining in browser, no account needed)

#### Step 6.2: Deploy Smart Contract to Sepolia
```bash
npx hardhat run scripts/deploy.js --network sepolia
```
*This script compiles the contract, broadcasts the deployment transaction to Sepolia, confirms bytecode on-chain, and automatically saves the deployed address and ABI to `frontend/contract-data.json`, `frontend/contract-data.js`, and `frontend/js/contract-address.json`.*

#### Step 6.3: Verify Contract on Etherscan
```bash
npx hardhat verify --network sepolia <DEPLOYED_CONTRACT_ADDRESS>
```
*Example verified contract on Sepolia: [`0xB13c5E5855E7dfa3dCBC25791a2afB5d6AbE5AA0`](https://sepolia.etherscan.io/address/0xB13c5E5855E7dfa3dCBC25791a2afB5d6AbE5AA0#code)*

### 7. Backend & Frontend Run Steps

#### Backend Run Steps
1. Navigate to `/backend` or run from project root:
   ```bash
   npm run backend
   # or: cd backend && npm start
   ```
2. Verify backend endpoints locally using `curl`:
   ```bash
   # Test health check:
   curl -i http://localhost:5000/api/health

   # Test metadata IPFS upload:
   curl -i -X POST http://localhost:5000/api/upload \
     -H "Content-Type: application/json" \
     -d '{"name":"EcoPhone 15","brand":"CircuTech","serialNumber":"SN-TEST-001"}'
   ```

#### Frontend Run Steps
* **Local Development**:
  ```bash
  npm start
  ```
  Open [http://localhost:5000](http://localhost:5000) (serves both Express backend API and frontend portals).
* **Standalone Static Serving**:
  ```bash
  npx serve frontend -p 3000
  ```
  Open [http://localhost:3000](http://localhost:3000) (connects to Render or local backend).

### 🌐 Cloud Deployment Setup (Render & Vercel)

#### Render Backend Web Service Setup
1. Create a new **Web Service** on [Render](https://render.com) connected to your GitHub repository.
2. Configure settings:
   * **Root Directory**: *(Leave EMPTY / BLANK)*
   * **Build Command**: `npm install`
   * **Start Command**: `npm start` (or `node backend/server.js`)
3. Set **Environment Variables** in the Render Dashboard:
   | Variable | Value / Description | Required |
   | :--- | :--- | :--- |
   | `PINATA_JWT` | Your Pinata API JWT token | Yes |
   | `PINATA_GATEWAY` | `https://gateway.pinata.cloud/ipfs/` | Yes |
   | `NODE_ENV` | `production` | Yes |
   | `PORT` | `10000` (Render sets automatically) | Yes |
   | `FRONTEND_URL` | `https://relife-blockchain-based-digital-pro.vercel.app` | Optional |

#### Vercel Frontend Deployment Setup
1. Import your GitHub repository into [Vercel](https://vercel.com).
2. Configure settings:
   * **Root Directory**: `frontend`
   * **Framework Preset**: *Other*
   * **Build Command**: *(None required - vanilla HTML/CSS/JS)*
   * **Output Directory**: `.`
3. **Configuration**:
   All frontend portals import `js/config.js` which sets `API_BASE_URL` to `https://relife-blockchain-backend.onrender.com` and `CHAIN_ID` to `11155111`. No build-time environment variables are needed on Vercel.

---

## 8. End-to-End Demo Walkthrough

Follow these steps for a complete live demonstration:

```text
[Step 1: Admin Onboards Manufacturer]
       │
       ▼
[Step 2: Manufacturer Registers Product #1 ("Colorful RP-2024")]
       │
       ▼
[Step 3: Consumer Verifies Authenticity via Public QR]
       │
       ▼
[Step 4: Certified Repair Center Appends Maintenance Record]
       │
       ▼
[Step 5: Current Owner Transfers Passport to Buyer]
       │
       ▼
[Step 6: Authorized Recycler Decommissions Product (Terminal Freeze)]
```

1. **Step 1 — Admin Onboarding**:
   Open `http://localhost:5000/admin.html` with your Admin wallet. Authorize a manufacturer address.
2. **Step 2 — Mint Digital Product Passport**:
   Open `http://localhost:5000/manufacturer.html` with the Manufacturer wallet. Fill in:
   * **Model**: `RP-2024`
   * **Brand**: `Colorful`
   * **Serial Number**: `SN-CRN-2056-5823`
   * **Materials**: `80% Aluminum, 15% Recycled Plastic, 5% Silicon`
   * **Carbon Footprint**: `42 kg CO2e`
   * Click **"Upload to IPFS & Mint Digital Passport"**. MetaMask prompts for approval.
3. **Step 3 — Consumer Verification (No Wallet Needed)**:
   Visit `http://localhost:5000/product.html?id=1` or scan the generated QR code. Notice that product details, IPFS metadata, and active warranty display instantly without asking for a wallet connection.
4. **Step 4 — Owner Transfer**:
   Open `http://localhost:5000/owner.html` with the owner wallet. Enter a recipient Ethereum address and click **"Confirm Transfer"**. The chain of custody updates immutably.
5. **Step 5 — Terminal Decommissioning**:
   Open `http://localhost:5000/recycler.html` with an authorized recycler wallet. Enter Product ID `1`, upload a manifest, and confirm recycling.
   Return to `product.html?id=1`: a red **"RECYCLED & DECOMMISSIONED"** badge appears, and any attempt to transfer or repair the product on-chain reverts automatically.

---

## 9. EVM Gas Consumption Profile

Every state mutation in `ReLife.sol` has been benchmarked for gas efficiency using `hardhat-gas-reporter`. For an in-depth breakdown of opcodes, SSTORE slot analysis, and optimization opportunities, see the complete [GAS_REPORT.md](file:///E:/Ethereum%20Projects/GAS_REPORT.md).

| Operation | Gas Used | Design Optimization |
| :--- | :---: | :--- |
| **Contract Deployment** | `2,716,076 gas` | Solidity `0.8.24` optimizer (200 runs), OpenZeppelin v5 minimal overhead. |
| **registerManufacturer** | `54,847 gas` | Role grant via `bytes32` constants + custom gas errors. |
| **registerRepairCenter** | `54,871 gas` | Indexed event emission instead of unbounded storage arrays. |
| **registerRecycler** | `54,934 gas` | Reusable admin onboarding state machine. |
| **registerProduct (Passport Minting)** | `418,353 gas` | Stores off-chain IPFS hash (`metadataURI`) rather than heavy strings; enforces global serial mapping. |
| **registerProductWithWarranty** | `536,946 gas` | Combined passport registration + on-chain warranty initialization. |
| **addWarranty** | `126,156 gas` | Single `expiryTimestamp` slot; dynamic verification via free `view` function. |
| **addRepairRecord** | `260,854 gas` | Chronological dynamic array push (`O(1)` append) with off-chain diagnostics URI. |
| **transferOwnership** | `105,608 gas` | Direct storage update + immutable custody array push without PII storage. |
| **addRecyclingRecord** | `280,925 gas` | Terminal lifecycle state flip (`isRecycled = true`) preventing subsequent mutations. |
| **Read Operations (`getProduct`, `verifyProduct`)** | **`0 gas` (Free)** | EVM `view` functions executed locally via JSON-RPC node without mining fees. |

> **Optimization Summary**: The most gas-intensive function is `registerProductWithWarranty` due to 6 cold storage writes (`SSTORE` at 22,100 gas each) and dynamic string allocations. Proposed production optimizations (struct bit-packing and off-chain string normalization) would yield a ~20% gas reduction. Detailed analysis in [`GAS_REPORT.md`](GAS_REPORT.md).

---

## 10. Security & Anti-Fraud Features

1. **Physical-to-Digital Anti-Cloning Notice**:
   A QR code on a physical sticker can be photocopied. ReLife's consumer verification UI explicitly educates consumers to cross-reference the physical etched hardware serial with the on-chain passport record and check tamper-evident seals.
2. **Terminal Decommissioning Freeze**:
   Once recycled, `_products[productId].isRecycled` is permanently set to `true`. All mutating functions (`transferOwnership`, `addRepairRecord`, `addWarranty`) strictly revert, eliminating "zombie passport" counterfeiting.
3. **Zero Secret Leakage**:
   The frontend browser contains zero private keys or Pinata secrets. All IPFS interactions pass through an Express backend that enforces strict MIME type validation and file size limits.
4. **Defensive Data Formatting & XSS Sanitization**:
   All contract outputs are passed through `ReLifeWallet.formatProduct()` and rendered using `textContent` rather than raw `innerHTML`, shielding the application from Cross-Site Scripting (XSS).
5. **Cryptographic Authenticity Secret Commitment (Feature 4)**:
   Stores only a 32-byte `keccak256(secret)` hash commitment on-chain, keeping the ephemeral 256-bit randomness off the ledger until verified via gas-free `view` calls.
6. **Scan Velocity & Counterfeit Anomaly Alert (Feature 5)**:
   Off-chain scan analytics engine in the Express backend tracking verification frequency and distinct network origins via salted HMAC-SHA256 IP anonymization (zero PII stored). Automatically flags passports as suspicious when cumulative scans exceed 5 or when scanned across $\ge 3$ distinct networks within 10 minutes, displaying prominent warnings on the verification portal.
7. **Comprehensive Event-Driven Lifecycle Timeline (Feature 6)**:
   Reconstructs the complete lifecycle history directly from indexed EVM events (`ProductRegistered`, `StatusChanged`, `WarrantyAdded`, `TransferInitiated`, `TransferAccepted`, `TransferCancelled`, `RepairRecordAdded`, `ProductRecycled`). Renders a chronological vertical timeline with safe DOM `textContent`, direct Sepolia Etherscan actor links, action icons, and IPFS document links.
8. **Mobile-Optimized Camera QR Scanner (Feature 7)**:
   In-browser camera QR code scanner using `html5-qrcode` with secure context pre-flight (HTTPS / localhost), graceful permission degradation, universal multi-format payload parsing (`parseQrPayload` for URLs, query strings, JSON, or serial numbers), and automatic manual entry fallback.
9. **Complete State Change Events & Batched Historical Indexing (Area 1)**:
   Every state modification emits an indexed event log (`AuthenticityHashSet`, `StatusChanged`, `TransferInitiated/Accepted`, `WarrantyAdded`, `RepairRecordAdded`, `ProductRecycled`). History is dynamically queried in batches starting from `deploymentBlock` (`12169456`), eliminating unbounded RPC scans and preventing `-32005` limits.
10. **On-Chain Pagination & Bounded Retrieval (Area 2)**:
    View methods (`getProductsPaginated`, `getProductsByManufacturerPaginated`) enforce hard caps of 50 items and per-manufacturer indices (`_manufacturerProducts`), preventing memory Denial-of-Service and supporting safe out-of-bounds offsets.
11. **Emergency Circuit Breaker & Last-Admin Protection (Area 3)**:
    Inherits OpenZeppelin `Pausable` with `whenNotPaused` on all 13 mutating methods, retaining full read-only customer verification during pauses. Overridden role methods prevent the last administrator from revoking or renouncing their own role (`ReLife__CannotRevokeLastAdmin`), permanently preventing orphaned contracts.
12. **Server-Side Validation, Magic Byte Inspection & Rate Limiting (Area 4)**:
    All input fields undergo strict server-side validation against a category whitelist, trimmed lengths, numeric bounds, and `ethers.isAddress`. File uploads inspect binary magic signatures (PNG, JPEG, WEBP, PDF), reject executables, stream directly via in-memory buffers (5 MB limit), and enforce two-tiered rate limiting (10 req/min for uploads, 429 on 11th; 100 req/min general API).
13. **Secrets Hygiene & Automated Pre-Commit Defense (Area 5)**:
    Private keys and Pinata JWT credentials reside strictly on the server and never touch client-side bundles or git history. Automated pre-commit hooks (`scripts/check-secrets.js`) inspect staged diffs on every commit to block accidental credential leaks.
14. **Comprehensive Failure Matrix, Gas Profiling & Security Audit**:
    356 automated tests covering unauthorized callers, duplicate serials, nonexistent IDs, zero addresses, state invariant locks, and boundary limits. Rigorous gas profiling in [`GAS_REPORT.md`](GAS_REPORT.md), Slither static analysis in [`SECURITY_REPORT.md`](SECURITY_REPORT.md), and `97.32%` line coverage (`98.73%` statements, `98.15%` functions, `88.61%` branches).

### Mobile Phone Camera Testing Guide
Because modern mobile operating systems (iOS Safari & Android Chrome) mandate a Secure Context (HTTPS or localhost) for camera access via `getUserMedia`:
1. **Free HTTPS Tunnel (Recommended)**:
   ```bash
   npx cloudflared tunnel --url http://localhost:5000
   # OR
   npx localtunnel --port 5000
   ```
   Open the generated secure HTTPS URL on your phone's browser to test live camera scanning.
2. **Android USB Port Forwarding**:
   Connect via USB, open `chrome://inspect` on PC, forward port `5000 -> localhost:5000`, and navigate to `http://localhost:5000` on mobile Chrome.




---

## 11. Limitations (Honest Engineering Assessment)

Every architectural limitation below is explicitly labeled **Fixed**, **Mitigated**, or **Only Documented** so evaluators have a realistic engineering view of what v1 solves and what remains open for v2:

| # | Limitation | Honest Status | Details & Evidence |
| :--- | :--- | :--- | :--- |
| 1 | **QR Code Stickers Can Be Copied** | **Mitigated (Not Solved)** | Anyone can photograph or photocopy a printed QR code onto counterfeit hardware. ReLife mitigates cloning via a 32-byte random physical secret committed on-chain as `keccak256(secret)` (`verifySecret`) plus IP-anonymized scan velocity tracking (`POST /api/scans/:id` flags `> 5` scans or `>= 3` networks/10m), **but only cryptographic NFC / Secure Element challenge-response hardware prevents cloning**. |
| 2 | **Blockchain Proves Records, Not Physical Reality** | **Only Documented** | Ethereum guarantees that submitted claims (carbon footprint, origin, battery repair notes) cannot be altered *after* confirmation, **not** whether the physical device actually weighs or uses what was claimed before submission. |
| 3 | **Single `DEFAULT_ADMIN_ROLE` Account** | **Mitigated Off-Chain / Proposed for v2** | One deployer EOA controls role onboarding (`registerManufacturer`, `grantRole`, `revokeRole`) and emergency circuit-breaker `pause()`/`unpause()`. Compromising that key compromises governance. Last-admin self-revocation is blocked in contract (`Fixed`), while multi-sig custody is **Proposed for v2** ([`SECURITY_REPORT.md`](SECURITY_REPORT.md)). |
| 4 | **Manufacturer & Partner Honesty** | **Mitigated (Role-Gated Trust)** | `AccessControl` blocks anonymous wallets from registering fake passports (`Fixed`), **but authorized manufacturers, repair centers, and recyclers are still trusted to enter truthful sustainability, diagnostic, and recycling claims**. |
| 5 | **Public Data & Privacy Constraints** | **Only Documented** | All Ethereum Sepolia state (`Product`, repair history, custody addresses, event logs) and public IPFS JSON metadata are readable worldwide. Consumer scan analytics mitigate IP PII using salted HMAC-SHA256 digests (`Mitigated`), **but no PII, invoices, or trade secrets may ever be pinned to public IPFS or stored on-chain**. |
| 6 | **Sepolia Testnet Only & EIP-170 Bytecode Cap** | **Only Documented (v1 Scope)** | Live contract [`0xB13c5E5855E7dfa3dCBC25791a2afB5d6AbE5AA0`](https://sepolia.etherscan.io/address/0xB13c5E5855E7dfa3dCBC25791a2afB5d6AbE5AA0) runs on Ethereum Sepolia test ETH with zero real-world financial finality. Compiled bytecode is **`28,188` bytes**, exceeding Ethereum Mainnet's **`24,576`-byte EIP-170** cap ([`SECURITY_REPORT.md`](SECURITY_REPORT.md)); Mainnet deployment requires modularizing v2 first. |

---

## 12. Future Scope & Roadmap

* **Multisig Governance & EIP-170 Modularization (v2 Contract):** Split view/overloaded helpers or deploy behind a lightweight proxy so bytecode drops comfortably below `24,576` bytes, and transfer `DEFAULT_ADMIN_ROLE` to a 2-of-3 / 3-of-5 **Gnosis Safe** multisig with a governance timelock.
* **Layer 2 Rollup Migration:** Deploy ReLife v2 to Arbitrum, Optimism, or Base for sub-\$0.01 passport minting fees and ~2s confirmation UX in high-volume retail supply chains.
* **Cryptographic NFC / Secure Element Pairing:** Replace printed static QR codes with tamper-evident NFC tags capable of ECDSA challenge-response signatures verified against an on-chain hardware public key.
* **Zero-Knowledge & Selective Disclosure (ZKP / Encrypted IPFS):** Allow manufacturers to prove EU Digital Product Passport regulatory thresholds (e.g. recycled-content compliance) without exposing proprietary Bill of Materials suppliers.
* **ERC-721 / ERC-1155 Passport Interoperability:** Represent transferable device custody via standard NFT interfaces for circular insurance, refurbished marketplaces, and warranty-backed resale financing.

---

## 13. Security, API & Demo Resources

* **Short 3-Minute Live Demo Script**: [`DEMO_QUICK.md`](DEMO_QUICK.md) (concise judge/viva walkthrough on Vercel + Render + Swagger UI).
* **Full 5-Minute Viva Presentation Script**: [`DEMO_SCRIPT.md`](DEMO_SCRIPT.md) (detailed talking points and extended scenarios).
* **Security Audit & Coverage Report**: [`SECURITY_REPORT.md`](SECURITY_REPORT.md) (`Slither 0.11.6`, `solidity-coverage v0.8.17` at `97.32%` lines / `98.73%` statements across `356+` tests, accepted vs v2 fixes).
* **Public REST API Reference & Swagger Docs**: [`API.md`](API.md) and live interactive `/api/docs` / `/api/openapi.json` (`GET /api/passport/:id`, `GET /api/verify/:serial`, Pinata + PSA secondary IPFS pinning).
* **Architecture Decision Records (ADRs)**: [`DECISIONS.md`](DECISIONS.md) for engineering trade-offs and design rationale.
* **Comprehensive Viva & Study Guide**: [`LEARN.md`](LEARN.md) for plain-English explanations and viva Q&A across every phase.
* **Project Progress & Rollback Plan**: [`PROGRESS.md`](PROGRESS.md) and [`ROLLBACK.md`](ROLLBACK.md).

---

## 14. License

This project is open-source software licensed under the [MIT License](LICENSE).
