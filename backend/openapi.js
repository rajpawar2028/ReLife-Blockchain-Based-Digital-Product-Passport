/**
 * ReLife Digital Product Passport (DPP) - OpenAPI 3.0.3 Specification & Swagger UI HTML
 */

function buildOpenApiSpec(contractData = {}, baseUrl = "https://relife-blockchain-backend.onrender.com") {
  const contractAddress = contractData.address || contractData.contractAddress || "0xB13c5E5855E7dfa3dCBC25791a2afB5d6AbE5AA0";
  const chainId = Number(contractData.chainId || 11155111);

  return {
    openapi: "3.0.3",
    info: {
      title: "ReLife Digital Product Passport (DPP) API",
      version: "1.0.0",
      description:
        `Public read-only blockchain verification API, Pinata IPFS gateway upload proxy, cryptographic authenticity secret generator, and counterfeit scan telemetry for the ReLife DPP system on Ethereum Sepolia (Chain ID ${chainId}, Contract \`${contractAddress}\`).`,
      license: {
        name: "MIT",
      },
    },
    servers: [
      { url: baseUrl, description: "Production Render API" },
      { url: "http://localhost:5000", description: "Local Development Server" },
    ],
    tags: [
      { name: "Public Verification", description: "Read-only Sepolia smart contract queries (no keys, no writes)" },
      { name: "Health", description: "Service readiness & contract configuration" },
      { name: "IPFS", description: "Passport metadata & binary document pinning to Pinata IPFS" },
      { name: "Anti-Counterfeit", description: "Physical QR scan tracking & secret generation" },
    ],
    paths: {
      "/api/health": {
        get: {
          tags: ["Health"],
          summary: "Check backend health & active contract config",
          responses: {
            "200": {
              description: "Service healthy",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      ok: { type: "boolean", example: true },
                      status: { type: "string", example: "healthy" },
                      contractAddress: { type: "string", example: contractAddress },
                      chainId: { type: "integer", example: chainId },
                      pinataConfigured: { type: "boolean", example: true },
                      timestamp: { type: "string", format: "date-time" },
                    },
                  },
                },
              },
            },
          },
        },
      },
      "/api/passport/{id}": {
        get: {
          tags: ["Public Verification"],
          summary: "Get full Digital Product Passport by on-chain ID (read-only)",
          description:
            "Queries verifyProduct, getProductStatus, getWarranty, isWarrantyValid, getRepairs, getOwnershipHistory, and getRecyclingRecord via read-only Sepolia RPC.",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              description: "Positive integer product ID (>= 1)",
              schema: { type: "integer", minimum: 1, example: 1 },
            },
          ],
          responses: {
            "200": {
              description: "Product passport returned",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      readOnly: { type: "boolean", example: true },
                      network: { type: "string", example: "sepolia" },
                      chainId: { type: "integer", example: chainId },
                      contractAddress: { type: "string", example: contractAddress },
                      passport: { type: "object" },
                      queriedAt: { type: "string", format: "date-time" },
                    },
                  },
                },
              },
            },
            "400": { description: "Invalid product ID format" },
            "404": { description: "Product passport not found on-chain" },
            "429": { description: "Rate limit exceeded (max 100 req/min)" },
            "502": { description: "Sepolia RPC upstream failure" },
          },
        },
      },
      "/api/verify/{serial}": {
        get: {
          tags: ["Public Verification"],
          summary: "Verify product authenticity by physical serial number (read-only)",
          description: "Checks isSerialRegistered and returns current custody, lifecycle status, warranty validity, and summary counts.",
          parameters: [
            {
              name: "serial",
              in: "path",
              required: true,
              description: "Physical serial number printed on the device (1-128 chars)",
              schema: { type: "string", example: "SN-2026-001" },
            },
          ],
          responses: {
            "200": {
              description: "Serial verified on-chain",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      authentic: { type: "boolean", example: true },
                      verified: { type: "boolean", example: true },
                      readOnly: { type: "boolean", example: true },
                      contractAddress: { type: "string", example: contractAddress },
                      product: { type: "object" },
                    },
                  },
                },
              },
            },
            "400": { description: "Invalid serial number" },
            "404": { description: "Serial number not registered on-chain" },
            "429": { description: "Rate limit exceeded (max 100 req/min)" },
            "502": { description: "Sepolia RPC upstream failure" },
          },
        },
      },
      "/api/upload": {
        post: {
          tags: ["IPFS"],
          summary: "Pin canonical product passport JSON metadata to Pinata IPFS",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { type: "object" },
              },
            },
          },
          responses: {
            "200": { description: "Pinned JSON returning ipfs:// CID" },
            "400": { description: "Metadata validation failed" },
            "429": { description: "Upload rate limit exceeded (10 req/min)" },
            "502": { description: "Pinata pinning failure" },
          },
        },
      },
      "/api/ipfs/upload-file": {
        post: {
          tags: ["IPFS"],
          summary: "Pin product image or diagnostic/recycling PDF to Pinata IPFS (max 5MB)",
          responses: {
            "200": { description: "File pinned cleanly" },
            "400": { description: "Invalid file type or size > 5MB" },
            "429": { description: "Upload rate limit exceeded (10 req/min)" },
          },
        },
      },
      "/api/authenticity/generate-secret": {
        get: {
          tags: ["Anti-Counterfeit"],
          summary: "Generate 32-byte physical tag secret and keccak256 commitment hash",
          responses: {
            "200": { description: "Returns { secret, hash }" },
          },
        },
      },
      "/api/scans/{productId}": {
        get: {
          tags: ["Anti-Counterfeit"],
          summary: "Fetch scan count and anomaly status for a product ID",
          parameters: [
            { name: "productId", in: "path", required: true, schema: { type: "integer", minimum: 1 } },
          ],
          responses: { "200": { description: "Scan stats returned" } },
        },
        post: {
          tags: ["Anti-Counterfeit"],
          summary: "Record a physical QR scan and run counterfeit velocity detection",
          parameters: [
            { name: "productId", in: "path", required: true, schema: { type: "integer", minimum: 1 } },
          ],
          responses: { "200": { description: "Updated scan tally and anomaly alert flags" } },
        },
      },
    },
  };
}

function buildSwaggerHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ReLife DPP API Documentation (Swagger UI)</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
  <style>
    body { margin: 0; background: #0f172a; color: #e2e8f0; font-family: system-ui, sans-serif; }
    .topbar-banner { background: #1e293b; border-bottom: 1px solid rgba(255,255,255,0.1); padding: 12px 24px; display: flex; justify-content: space-between; align-items: center; }
    .topbar-banner h1 { margin: 0; font-size: 1rem; color: #38bdf8; }
    .topbar-banner a { color: #10b981; font-size: 0.85rem; text-decoration: none; font-weight: 600; }
    #swagger-ui { background: #ffffff; min-height: calc(100vh - 48px); }
  </style>
</head>
<body>
  <div class="topbar-banner">
    <h1>ReLife Digital Product Passport &mdash; Public REST &amp; IPFS API</h1>
    <a href="/api/openapi.json" target="_blank" rel="noopener noreferrer">Download OpenAPI 3.0 JSON &rarr;</a>
  </div>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.addEventListener("load", function () {
      if (typeof SwaggerUIBundle !== "undefined") {
        SwaggerUIBundle({
          url: "/api/openapi.json",
          dom_id: "#swagger-ui",
          presets: [SwaggerUIBundle.presets.apis],
          layout: "BaseLayout"
        });
      } else {
        document.getElementById("swagger-ui").innerHTML =
          '<p style="padding:24px;color:#0f172a;">Swagger UI script could not load from CDN. Raw OpenAPI JSON is available at <a href="/api/openapi.json">/api/openapi.json</a>.</p>';
      }
    });
  </script>
</body>
</html>`;
}

module.exports = {
  buildOpenApiSpec,
  buildSwaggerHtml,
};
