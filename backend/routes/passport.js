const express = require("express");
const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

const STATUS_NAMES = ["Manufactured", "Sold", "InRepair", "Recycled"];
const IPFS_GATEWAY_BASES = [
  (process.env.PINATA_GATEWAY || "https://azure-obedient-capybara-150.mypinata.cloud/ipfs/").replace(/\/+$/, "") + "/",
  "https://ipfs.io/ipfs/",
  "https://dweb.link/ipfs/",
  "https://gateway.pinata.cloud/ipfs/",
];

const PUBLIC_SEPOLIA_RPCS = [
  "https://gateway.tenderly.co/public/sepolia",
  "https://sepolia.gateway.tenderly.co",
  "https://ethereum-sepolia-rpc.publicnode.com",
  "https://rpc2.sepolia.org",
];

let customContractFactory = null;

function setContractFactory(factory) {
  customContractFactory = typeof factory === "function" ? factory : null;
}

function resetContractFactory() {
  customContractFactory = null;
}

function loadContractData() {
  const candidates = [
    path.join(__dirname, "..", "..", "frontend", "contract-data.json"),
    path.join(__dirname, "..", "contract-data.json"),
  ];
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        return JSON.parse(fs.readFileSync(filePath, "utf8"));
      }
    } catch (_) {
      // Ignore malformed candidate and fall back
    }
  }
  return {};
}

function getRpcUrls() {
  const configured = (process.env.SEPOLIA_RPC_URL || "").trim();
  const list = [];
  if (
    configured &&
    !configured.includes("your_api_key_here") &&
    configured !== "https://rpc.sepolia.org"
  ) {
    list.push(configured);
  }
  for (const rpc of PUBLIC_SEPOLIA_RPCS) {
    if (!list.includes(rpc)) list.push(rpc);
  }
  return list;
}

function ipfsToHttp(uri, gatewayBase) {
  const clean = String(uri || "").trim();
  if (!clean || clean === "none" || clean === "-") return "";
  const base = (gatewayBase || IPFS_GATEWAY_BASES[0]).replace(/\/+$/, "") + "/";
  if (clean.startsWith("ipfs://")) {
    return base + clean.slice("ipfs://".length).replace(/^ipfs\//i, "").replace(/^\/+/, "");
  }
  if (clean.startsWith("https://") || clean.startsWith("http://")) {
    return clean;
  }
  if (/^(Qm[1-9A-HJ-NP-Za-km-z]{44}|baf[a-z2-7]{20,})(\/.*)?$/i.test(clean)) {
    return base + clean;
  }
  return "";
}

function toNumber(val, fallback = 0) {
  if (val === undefined || val === null || val === "") return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function toIsoDate(unixSec) {
  const sec = toNumber(unixSec, 0);
  if (sec <= 0) return null;
  try {
    return new Date(sec * 1000).toISOString();
  } catch (_) {
    return null;
  }
}

function isProductNotFoundError(err) {
  const msg = String(err?.shortMessage || err?.reason || err?.message || "");
  const dataHex = String(err?.data || "");
  return (
    msg.includes("ReLife__ProductNotFound") ||
    msg.includes("Product not found") ||
    dataHex.startsWith("0x8b6e7828")
  );
}

/**
 * Executes a read-only smart contract callback with RPC failover rotation.
 * Zero private keys, zero signers, zero state writes, zero disk writes.
 */
async function withReadContract(callback) {
  const cfg = loadContractData();
  const address = cfg.contractAddress || cfg.address;
  const abi = cfg.abi;
  const chainId = Number(cfg.chainId || 11155111);

  if (!address || !Array.isArray(abi)) {
    const err = new Error("Contract configuration (address/ABI) unavailable on server.");
    err.statusCode = 500;
    throw err;
  }

  if (customContractFactory) {
    const contract = await customContractFactory({ address, abi, chainId });
    return await callback(contract, { address, chainId });
  }

  const rpcs = getRpcUrls();
  let lastErr = null;
  for (const rpcUrl of rpcs) {
    try {
      const provider = new ethers.JsonRpcProvider(rpcUrl, chainId, {
        staticNetwork: ethers.Network.from(chainId),
      });
      const contract = new ethers.Contract(address, abi, provider);
      return await callback(contract, { address, chainId });
    } catch (err) {
      if (isProductNotFoundError(err)) {
        throw err;
      }
      lastErr = err;
    }
  }

  const upstreamErr = new Error(
    `Unable to reach Sepolia RPC nodes for read-only verification: ${lastErr?.message || "RPC timeout"}`
  );
  upstreamErr.statusCode = 502;
  throw upstreamErr;
}

function validateProductId(rawId) {
  const trimmed = String(rawId || "").trim();
  if (!/^[1-9]\d{0,18}$/.test(trimmed)) {
    return { valid: false, error: "Invalid product ID: must be a positive integer." };
  }
  return { valid: true, idStr: trimmed, idBigInt: BigInt(trimmed) };
}

function validateSerial(rawSerial) {
  let decoded = String(rawSerial || "");
  try {
    decoded = decodeURIComponent(decoded);
  } catch (_) {
    return { valid: false, error: "Malformed URL encoding in serial number." };
  }
  const trimmed = decoded.trim();
  if (!trimmed || trimmed.length > 128 || /[\x00-\x1f\x7f]/.test(trimmed)) {
    return {
      valid: false,
      error: "Invalid serial number: must be a non-empty string up to 128 printable characters.",
    };
  }
  return { valid: true, serial: trimmed };
}

function serializeWarranty(warrantyTuple, isValidFlag) {
  if (!warrantyTuple) return null;
  const w = warrantyTuple.warranty || warrantyTuple[0] || warrantyTuple;
  const isExpired = Boolean(warrantyTuple.isExpired !== undefined ? warrantyTuple.isExpired : warrantyTuple[1]);
  const warrantyStart = toNumber(w.warrantyStart, 0);
  const warrantyEnd = toNumber(w.warrantyEnd || w.expiryTimestamp, 0);
  const isActive = Boolean(w.isActive);
  const termsUri = String(w.termsUri || "");
  return {
    isActive,
    isCurrentlyValid: Boolean(isValidFlag),
    isExpired,
    warrantyType: String(w.warrantyType || ""),
    warrantyStart,
    warrantyStartISO: toIsoDate(warrantyStart),
    warrantyEnd,
    warrantyEndISO: toIsoDate(warrantyEnd),
    termsUri,
    termsGatewayUrl: ipfsToHttp(termsUri) || null,
  };
}

function serializeRepairs(repairsRaw) {
  if (!Array.isArray(repairsRaw)) return [];
  return repairsRaw.map((r) => {
    const serviceUri = String(r.serviceUri || "");
    const ts = toNumber(r.timestamp, 0);
    return {
      repairId: toNumber(r.id, 0),
      productId: toNumber(r.productId, 0),
      repairCenter: String(r.repairCenter || ""),
      repairType: String(r.repairType || "Maintenance"),
      description: String(r.description || ""),
      serviceUri,
      serviceGatewayUrl: ipfsToHttp(serviceUri) || null,
      timestamp: ts,
      timestampISO: toIsoDate(ts),
    };
  });
}

function serializeOwnershipHistory(historyRaw) {
  if (!Array.isArray(historyRaw)) return [];
  return historyRaw.map((h) => {
    const ts = toNumber(h.timestamp, 0);
    return {
      previousOwner: String(h.previousOwner || ""),
      newOwner: String(h.newOwner || ""),
      timestamp: ts,
      timestampISO: toIsoDate(ts),
    };
  });
}

function serializeRecyclingRecord(recRaw) {
  if (!recRaw || (!recRaw.recycler && !recRaw.recyclingFacility)) return null;
  const certUri = String(recRaw.certificateUri || "");
  const ts = toNumber(recRaw.timestamp, 0);
  return {
    recycler: String(recRaw.recycler || ""),
    recyclingFacility: String(recRaw.recyclingFacility || ""),
    notes: String(recRaw.notes || ""),
    certificateUri: certUri,
    certificateGatewayUrl: ipfsToHttp(certUri) || null,
    timestamp: ts,
    timestampISO: toIsoDate(ts),
  };
}

async function fetchFullPassportById(contract, productIdBigInt) {
  let verifiedTuple;
  try {
    verifiedTuple = await contract.verifyProduct(productIdBigInt);
  } catch (err) {
    if (isProductNotFoundError(err)) return null;
    throw err;
  }

  const isValid = Boolean(
    verifiedTuple?.isValid !== undefined ? verifiedTuple.isValid : verifiedTuple?.[0]
  );
  if (!isValid) return null;

  const [
    statusIndexRaw,
    warrantyTuple,
    warrantyValid,
    repairsRaw,
    ownershipRaw,
  ] = await Promise.all([
    contract.getProductStatus(productIdBigInt).catch(() => 0),
    contract.getWarranty(productIdBigInt).catch(() => null),
    contract.isWarrantyValid(productIdBigInt).catch(() => false),
    contract.getRepairs(productIdBigInt).catch(() => []),
    contract.getOwnershipHistory(productIdBigInt).catch(() => []),
  ]);

  const isRecycled = Boolean(
    verifiedTuple.isRecycled !== undefined ? verifiedTuple.isRecycled : verifiedTuple[8]
  );
  const recyclingRaw = isRecycled
    ? await contract.getRecyclingRecord(productIdBigInt).catch(() => null)
    : null;

  const manufacturer = String(verifiedTuple.manufacturer ?? verifiedTuple[1] ?? "");
  const modelName = String(verifiedTuple.modelName ?? verifiedTuple[2] ?? "");
  const brand = String(verifiedTuple.brand ?? verifiedTuple[3] ?? "");
  const serialNumber = String(verifiedTuple.serialNumber ?? verifiedTuple[4] ?? "");
  const currentOwner = String(verifiedTuple.currentOwner ?? verifiedTuple[5] ?? "");
  const manufacturingTimestamp = toNumber(
    verifiedTuple.manufacturingTimestamp ?? verifiedTuple[6],
    0
  );
  const metadataURI = String(verifiedTuple.metadataURI ?? verifiedTuple[7] ?? "");
  const statusIdx = toNumber(statusIndexRaw, isRecycled ? 3 : 0);

  return {
    productId: Number(productIdBigInt),
    serialNumber,
    brand,
    modelName,
    manufacturer,
    currentOwner,
    manufacturingDate: manufacturingTimestamp,
    manufacturingISO: toIsoDate(manufacturingTimestamp),
    metadataURI,
    metadataGatewayUrls: IPFS_GATEWAY_BASES.map((gw) => ipfsToHttp(metadataURI, gw)).filter(Boolean),
    statusCode: statusIdx,
    status: STATUS_NAMES[statusIdx] || "Unknown",
    isRecycled,
    warranty: serializeWarranty(warrantyTuple, warrantyValid),
    repairHistory: serializeRepairs(repairsRaw),
    ownershipHistory: serializeOwnershipHistory(ownershipRaw),
    recyclingRecord: serializeRecyclingRecord(recyclingRaw),
  };
}

// Router mounted at /api/passport -> GET /api/passport/:id
const passportRouter = express.Router();

passportRouter.get("/", (_req, res) => {
  return res.status(400).json({
    success: false,
    error: "Invalid product ID: provide /api/passport/:id with a positive integer ID.",
  });
});

passportRouter.get("/:id", async (req, res) => {
  const check = validateProductId(req.params.id);
  if (!check.valid) {
    return res.status(400).json({
      success: false,
      error: check.error,
    });
  }

  try {
    const result = await withReadContract(async (contract, meta) => {
      const passport = await fetchFullPassportById(contract, check.idBigInt);
      return { passport, meta };
    });

    if (!result.passport) {
      return res.status(404).json({
        success: false,
        error: `Product passport #${check.idStr} not found on-chain.`,
      });
    }

    return res.status(200).json({
      success: true,
      readOnly: true,
      network: "sepolia",
      chainId: result.meta.chainId,
      contractAddress: result.meta.address,
      passport: result.passport,
      queriedAt: new Date().toISOString(),
    });
  } catch (err) {
    const status = err.statusCode || 502;
    console.error(`[API /api/passport/${check.idStr} Error]:`, err.message);
    return res.status(status).json({
      success: false,
      error: status >= 500 ? "Failed to read product passport from blockchain RPC." : err.message,
    });
  }
});

// Router mounted at /api/verify -> GET /api/verify/:serial
const verifyRouter = express.Router();

verifyRouter.get("/", (_req, res) => {
  return res.status(400).json({
    success: false,
    error: "Invalid serial number: provide /api/verify/:serial.",
  });
});

verifyRouter.get("/:serial", async (req, res) => {
  const check = validateSerial(req.params.serial);
  if (!check.valid) {
    return res.status(400).json({
      success: false,
      error: check.error,
    });
  }

  try {
    const result = await withReadContract(async (contract, meta) => {
      const registered = await contract.isSerialRegistered(check.serial);
      if (!registered) {
        return { found: false, meta };
      }

      const prod = await contract.getProductBySerial(check.serial);
      const idVal = BigInt(prod.id !== undefined ? prod.id : prod[0]);
      if (idVal <= 0n) {
        return { found: false, meta };
      }

      const [statusIdxRaw, warrantyTuple, warrantyValid, repairCountRaw, ownershipRaw] =
        await Promise.all([
          contract.getProductStatus(idVal).catch(() => prod.status ?? 0),
          contract.getWarranty(idVal).catch(() => null),
          contract.isWarrantyValid(idVal).catch(() => false),
          contract.getRepairCount(idVal).catch(() => 0),
          contract.getOwnershipHistory(idVal).catch(() => []),
        ]);

      const isRecycled = Boolean(prod.isRecycled !== undefined ? prod.isRecycled : prod[8]);
      const statusIdx = toNumber(statusIdxRaw, isRecycled ? 3 : 0);
      const mfgTs = toNumber(prod.manufacturingTimestamp ?? prod[6], 0);
      const metadataURI = String(prod.metadataURI ?? prod[7] ?? "");

      return {
        found: true,
        meta,
        verification: {
          productId: Number(idVal),
          serialNumber: String(prod.serialNumber ?? prod[1] ?? check.serial),
          modelName: String(prod.modelName ?? prod[2] ?? ""),
          brand: String(prod.brand ?? prod[3] ?? ""),
          manufacturer: String(prod.manufacturer ?? prod[4] ?? ""),
          currentOwner: String(prod.currentOwner ?? prod[5] ?? ""),
          manufacturingDate: mfgTs,
          manufacturingISO: toIsoDate(mfgTs),
          metadataURI,
          metadataGatewayUrl: ipfsToHttp(metadataURI) || null,
          statusCode: statusIdx,
          status: STATUS_NAMES[statusIdx] || "Unknown",
          isRecycled,
          warranty: serializeWarranty(warrantyTuple, warrantyValid),
          stats: {
            repairCount: toNumber(repairCountRaw, 0),
            ownershipTransferCount: Array.isArray(ownershipRaw) ? ownershipRaw.length : 0,
          },
        },
      };
    });

    if (!result.found) {
      return res.status(404).json({
        success: false,
        authentic: false,
        verified: false,
        serialNumber: check.serial,
        error: `Serial number "${check.serial}" is not registered on-chain.`,
      });
    }

    return res.status(200).json({
      success: true,
      authentic: true,
      verified: true,
      readOnly: true,
      network: "sepolia",
      chainId: result.meta.chainId,
      contractAddress: result.meta.address,
      product: result.verification,
      queriedAt: new Date().toISOString(),
    });
  } catch (err) {
    const status = err.statusCode || 502;
    console.error(`[API /api/verify/${check.serial} Error]:`, err.message);
    return res.status(status).json({
      success: false,
      error: status >= 500 ? "Failed to verify serial number against blockchain RPC." : err.message,
    });
  }
});

module.exports = {
  passportRouter,
  verifyRouter,
  validateProductId,
  validateSerial,
  setContractFactory,
  resetContractFactory,
};
