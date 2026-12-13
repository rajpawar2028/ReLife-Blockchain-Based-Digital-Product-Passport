# ReLife Digital Product Passport — Public REST & IPFS API Reference

This document describes the Express API (`backend/server.js`) backing the **ReLife Digital Product Passport (DPP)** system.  
The public verification endpoints are **strictly read-only** (no private keys, no transactions, no disk writes) and read live state from Ethereum Sepolia (`0xB13c5E5855E7dfa3dCBC25791a2afB5d6AbE5AA0`, Chain ID `11155111`).

- **Local Base URL:** `http://localhost:5000`
- **Production Base URL (Render):** `https://relife-blockchain-based-digital-product.onrender.com`
- **Interactive Swagger UI:** `GET /api/docs`
- **OpenAPI 3.0.3 JSON Schema:** `GET /api/openapi.json`

---

## Security, CORS & Rate Limiting

- **CORS Allowlist:** Permits requests from the Vercel frontend (`https://relife-blockchain-based-digital-pro.vercel.app`), `*.vercel.app` ReLife previews, `localhost` / `127.0.0.1` ports, and server-to-server `curl` calls (no `Origin` header). Disallowed browser origins receive HTTP `403`.
- **Rate Limits (`RateLimit-*` standard headers):**
  - Read-only verification & authenticity routes (`/api/passport/*`, `/api/verify/*`, `/api/authenticity/*`): **100 requests / minute** per IP (`429 Too Many Requests` when exceeded).
  - IPFS upload routes (`/api/upload`, `/api/ipfs/*`): **10 requests / minute** per IP.
  - Health probes (`/api/health`, `/health`): Unthrottled for Render uptime checks.
- **Zero Secrets & Zero Disk Writes:** Read-only endpoints use public Sepolia RPC failover (`SEPOLIA_RPC_URL` if set, otherwise Tenderly/PublicNode/Sepolia RPCs) and never log or return `.env` credentials.

---

## 1. Public Read-Only Blockchain Endpoints

### `GET /api/passport/:id`
Returns the complete on-chain Digital Product Passport for a registered product ID, including lifecycle status, warranty status, repair history, ownership transfers, and optional recycling certificate.

- **Path Parameter:** `id` — Positive integer (`>= 1`).

#### Example Request
```bash
curl -s http://localhost:5000/api/passport/1
```

#### Example `200 OK` Response
```json
{
  "success": true,
  "readOnly": true,
  "network": "sepolia",
  "chainId": 11155111,
  "contractAddress": "0xB13c5E5855E7dfa3dCBC25791a2afB5d6AbE5AA0",
  "passport": {
    "productId": 1,
    "serialNumber": "SN-2026-001",
    "brand": "CircuTech",
    "modelName": "EcoBook Pro 14",
    "manufacturer": "0x75d9A3AfC4CfbC031991969b29fdd6F138dd24B9",
    "currentOwner": "0x75d9A3AfC4CfbC031991969b29fdd6F138dd24B9",
    "manufacturingDate": 1765600000,
    "manufacturingISO": "2025-12-13T04:26:40.000Z",
    "metadataURI": "ipfs://bafkrei...",
    "metadataGatewayUrls": [
      "https://azure-obedient-capybara-150.mypinata.cloud/ipfs/bafkrei...",
      "https://ipfs.io/ipfs/bafkrei...",
      "https://dweb.link/ipfs/bafkrei...",
      "https://gateway.pinata.cloud/ipfs/bafkrei..."
    ],
    "statusCode": 0,
    "status": "Manufactured",
    "isRecycled": false,
    "warranty": {
      "isActive": true,
      "isCurrentlyValid": true,
      "isExpired": false,
      "warrantyType": "24-Month Standard Warranty",
      "warrantyStart": 1765600000,
      "warrantyStartISO": "2025-12-13T04:26:40.000Z",
      "warrantyEnd": 1827808000,
      "warrantyEndISO": "2027-12-03T04:26:40.000Z",
      "termsUri": "ipfs://bafkrei...",
      "termsGatewayUrl": "https://azure-obedient-capybara-150.mypinata.cloud/ipfs/bafkrei..."
    },
    "repairHistory": [],
    "ownershipHistory": [],
    "recyclingRecord": null
  },
  "queriedAt": "2026-12-13T12:45:00.000Z"
}
```

#### Error Responses
- **`400 Bad Request`** (non-integer or `0` ID):
```json
{
  "success": false,
  "error": "Invalid product ID: must be a positive integer."
}
```
- **`404 Not Found`** (ID does not exist on-chain):
```json
{
  "success": false,
  "error": "Product passport #9999 not found on-chain."
}
```
- **`502 Bad Gateway`** (Sepolia RPC nodes unreachable).

---

### `GET /api/verify/:serial`
Verifies product authenticity by physical serial number (`isSerialRegistered` + `getProductBySerial`), returning custody, lifecycle status, warranty status, and summary counts.

- **Path Parameter:** `serial` — URL-encoded serial string (`1–128` printable characters).

#### Example Request
```bash
curl -s http://localhost:5000/api/verify/SN-2026-001
```

#### Example `200 OK` Response
```json
{
  "success": true,
  "authentic": true,
  "verified": true,
  "readOnly": true,
  "network": "sepolia",
  "chainId": 11155111,
  "contractAddress": "0xB13c5E5855E7dfa3dCBC25791a2afB5d6AbE5AA0",
  "product": {
    "productId": 1,
    "serialNumber": "SN-2026-001",
    "modelName": "EcoBook Pro 14",
    "brand": "CircuTech",
    "manufacturer": "0x75d9A3AfC4CfbC031991969b29fdd6F138dd24B9",
    "currentOwner": "0x75d9A3AfC4CfbC031991969b29fdd6F138dd24B9",
    "manufacturingDate": 1765600000,
    "manufacturingISO": "2025-12-13T04:26:40.000Z",
    "metadataURI": "ipfs://bafkrei...",
    "metadataGatewayUrl": "https://azure-obedient-capybara-150.mypinata.cloud/ipfs/bafkrei...",
    "statusCode": 0,
    "status": "Manufactured",
    "isRecycled": false,
    "warranty": {
      "isActive": true,
      "isCurrentlyValid": true,
      "isExpired": false,
      "warrantyType": "24-Month Standard Warranty"
    },
    "stats": {
      "repairCount": 0,
      "ownershipTransferCount": 0
    }
  },
  "queriedAt": "2026-12-13T12:45:00.000Z"
}
```

#### Error Responses
- **`400 Bad Request`**: Empty, over-128 chars, or invalid characters.
- **`404 Not Found`**:
```json
{
  "success": false,
  "authentic": false,
  "verified": false,
  "serialNumber": "FAKE-SN-999",
  "error": "Serial number \"FAKE-SN-999\" is not registered on-chain."
}
```

---

## 2. Health & Interactive Swagger Docs

### `GET /api/health` (Alias: `GET /health`)
Returns service status, active Sepolia contract address, deployment block, and boolean `pinataConfigured` flag (never prints keys).

```bash
curl -s http://localhost:5000/api/health
```

### `GET /api/docs` & `GET /api/openapi.json`
- Open `/api/docs` in a browser for interactive **Swagger UI**.
- Fetch `/api/openapi.json` (or `/api/docs.json`) for the raw **OpenAPI 3.0.3** machine specification.

---

## 3. Existing Write / Upload / Anti-Counterfeit Endpoints (Unchanged)

| Method & Path | Rate Limit | Purpose |
| :--- | :--- | :--- |
| `POST /api/upload` | `10 req/min` | Validate canonical DPP metadata JSON and pin to Pinata IPFS (+ optional non-blocking secondary PSA pin). |
| `POST /api/ipfs/upload-metadata` | `10 req/min` | Alias metadata JSON validator & Pinata pinning route requiring `description`. |
| `POST /api/ipfs/upload-file` | `10 req/min` | Multipart document/image upload (max `5MB`, magic-byte inspected) pinned to Pinata IPFS. |
| `GET /api/authenticity/generate-secret` | `100 req/min` | Generate 32-byte random physical QR tag secret and `keccak256` hash. |
| `POST /api/scans/:productId` | `20 req/min` | Log physical QR scan event and evaluate counterfeit scan velocity. |
| `GET /api/scans/:productId` | Exempt | Query current scan count & anomaly flag without incrementing. |

---

## Render Deployment Notes

- Binds cleanly to `process.env.PORT || 5000` on `0.0.0.0`.
- All new read-only routes (`/api/passport/:id`, `/api/verify/:serial`, `/api/docs`, `/api/openapi.json`) perform **zero filesystem writes**, making them safe on Render's ephemeral container filesystem.
- Required/optional Render env vars (configure in Render Dashboard, never commit): `PORT`, `PINATA_JWT`, `PINATA_GATEWAY`, `FRONTEND_URL`, optional `SEPOLIA_RPC_URL`, optional `SECONDARY_PIN_URL`, `SECONDARY_PIN_TOKEN`.
