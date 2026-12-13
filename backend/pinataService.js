const axios = require("axios");
const FormData = require("form-data");
const crypto = require("crypto");
try {
  require("dotenv").config();
} catch (_) {
  // In cloud production containers (Render), environment variables are provided directly by the host
}

/**
 * Service encapsulating Pinata IPFS integration.
 * Supports both Pinata JWT (recommended) and API Key/Secret.
 * Falls back gracefully to deterministic cryptographic IPFS simulation
 * when API keys are not yet configured in local development.
 */
class PinataService {
  constructor() {
    this.jwt = (process.env.PINATA_JWT || "").trim();
    this.apiKey = (process.env.PINATA_API_KEY || "").trim();
    this.apiSecret = (process.env.PINATA_API_SECRET || "").trim();

    // Defensive gateway URL normalization: ensures valid scheme and /ipfs/ path
    let rawGateway = (process.env.PINATA_GATEWAY || "https://azure-obedient-capybara-150.mypinata.cloud/ipfs/").trim();
    if (!rawGateway.startsWith("http://") && !rawGateway.startsWith("https://")) {
      rawGateway = "https://" + rawGateway;
    }
    if (!rawGateway.endsWith("/ipfs/") && !rawGateway.endsWith("/ipfs")) {
      rawGateway = rawGateway.replace(/\/?$/, "/ipfs/");
    } else {
      rawGateway = rawGateway.replace(/\/?$/, "/");
    }
    this.gateway = rawGateway;

    // Warn cleanly if JWT is configured without an explicit gateway (never log key values)
    if (this.jwt && this.jwt !== "your_pinata_jwt_here" && !process.env.PINATA_GATEWAY) {
      console.warn("[Pinata Warning] PINATA_JWT is configured but custom PINATA_GATEWAY is missing; using dedicated default gateway.");
    }

    // Optional secondary IPFS Pinning Service API (PSA) configuration (non-blocking backup)
    this.secondaryPinUrl = (process.env.SECONDARY_PIN_URL || "").trim();
    this.secondaryPinToken = (process.env.SECONDARY_PIN_TOKEN || "").trim();

    // Local simulation storage for offline development & testing
    this.localMockStore = new Map();
  }

  /**
   * Optional best-effort secondary IPFS pinning (e.g., IPFS Pinning Service API:
   * Filebase, 4EVERLAND, or custom Pinning Service endpoint).
   * Runs strictly AFTER Pinata succeeds; failures log a warning and NEVER fail the upload/mint.
   * @param {string} cid - Confirmed IPFS Content Identifier from Pinata.
   * @param {string} [customName] - Optional label for the pinned object.
   * @param {Object} [options] - Optional overrides (e.g. postFn for unit testing).
   */
  async pinToSecondaryService(cid, customName = "ReLife-Passport-Backup", options = {}) {
    const endpoint = ((options.url !== undefined ? options.url : process.env.SECONDARY_PIN_URL) || this.secondaryPinUrl || "").trim();
    const token = ((options.token !== undefined ? options.token : process.env.SECONDARY_PIN_TOKEN) || this.secondaryPinToken || "").trim();

    if (!endpoint || endpoint === "your_secondary_pin_url_here" || !cid) {
      return { attempted: false, skipped: true, reason: "Secondary pinning service not configured" };
    }

    let safeHost = "secondary-ipfs-service";
    try {
      safeHost = new URL(endpoint).hostname;
    } catch (_) {
      // Keep generic label if endpoint URL is malformed
    }

    try {
      const headers = { "Content-Type": "application/json" };
      if (token && token !== "your_secondary_pin_token_here") {
        headers.Authorization = `Bearer ${token}`;
      }

      const postFn = typeof options.postFn === "function" ? options.postFn : axios.post;
      const response = await postFn(
        endpoint,
        {
          cid: String(cid),
          name: String(customName || "ReLife-Passport-Backup").slice(0, 128),
        },
        {
          timeout: options.timeoutMs || 5000,
          headers,
        }
      );

      if (!response || response.status < 200 || response.status >= 300) {
        const msg = `Unexpected HTTP ${response ? response.status : "unknown"} from ${safeHost}`;
        console.warn(`[IPFS Secondary Pin Warning] ${msg} (CID: ${cid}; primary Pinata pin unaffected)`);
        return { attempted: true, pinned: false, endpointHost: safeHost, warning: msg };
      }

      return {
        attempted: true,
        pinned: true,
        endpointHost: safeHost,
        requestId: response.data?.requestid || response.data?.requestId || response.data?.pin?.cid || cid,
      };
    } catch (secErr) {
      const reason = secErr?.response?.data?.error?.details || secErr?.response?.data?.error || secErr?.message || "Secondary pin failed";
      console.warn(`[IPFS Secondary Pin Warning] Non-blocking backup pin failed at ${safeHost} for CID ${cid}: ${reason}`);
      return {
        attempted: true,
        pinned: false,
        endpointHost: safeHost,
        warning: reason,
      };
    }
  }

  /**
   * Checks if live Pinata credentials are configured.
   */
  isConfigured() {
    // During automated test suite runs (Hardhat / Mocha), use deterministic mock store
    if (
      process.env.NODE_ENV === "test" ||
      typeof hre !== "undefined" ||
      (typeof process !== "undefined" && process.argv && process.argv.includes("test"))
    ) {
      if (process.env.TEST_LIVE_PINATA !== "true") {
        return false;
      }
    }

    const hasJwt = Boolean(this.jwt && this.jwt !== "your_pinata_jwt_here" && this.jwt.trim().length > 10);
    const hasApiKeys = Boolean(
      this.apiKey &&
      this.apiKey !== "your_pinata_api_key_here" &&
      this.apiSecret &&
      this.apiSecret !== "your_pinata_api_secret_here"
    );
    return hasJwt || hasApiKeys;
  }

  /**
   * Generates authorization headers for Pinata API requests.
   */
  _getHeaders() {
    if (this.jwt && this.jwt !== "your_pinata_jwt_here") {
      return {
        Authorization: `Bearer ${this.jwt}`,
      };
    }
    return {
      pinata_api_key: this.apiKey,
      pinata_secret_api_key: this.apiSecret,
    };
  }

  /**
   * Generates a realistic IPFS v1 multihash CID from data buffer
   * for mock/offline testing.
   */
  _generateMockCID(buffer) {
    const hash = crypto.createHash("sha256").update(buffer).digest("hex");
    // Standard IPFS CIDv1 starts with "bafybei" followed by base32
    return `bafybei${hash.slice(0, 52)}`;
  }

  /**
   * Pins a JSON metadata object to IPFS.
   * @param {Object} metadataObject - Product passport metadata.
   * @param {string} [customName] - Optional name tag in Pinata dashboard.
   */
  async pinJSONToIPFS(metadataObject, customName = "ReLife-Passport-Metadata") {
    if (!this.isConfigured()) {
      const jsonBuffer = Buffer.from(JSON.stringify(metadataObject));
      const cid = this._generateMockCID(jsonBuffer);
      this.localMockStore.set(cid, metadataObject);

      return {
        success: true,
        isMock: true,
        cid: cid,
        ipfsUri: `ipfs://${cid}`,
        gatewayUrl: `${this.gateway}${cid}`,
        timestamp: new Date().toISOString(),
        secondaryPin: { attempted: false, skipped: true, reason: "Mock mode active" },
      };
    }

    try {
      const payload = {
        pinataOptions: { cidVersion: 1 },
        pinataMetadata: { name: customName },
        pinataContent: metadataObject,
      };

      const response = await axios.post(
        "https://api.pinata.cloud/pinning/pinJSONToIPFS",
        payload,
        {
          timeout: 15000,
          headers: {
            "Content-Type": "application/json",
            ...this._getHeaders(),
          },
        }
      );

      const cid =
        response && response.data && typeof response.data.IpfsHash === "string"
          ? response.data.IpfsHash.trim()
          : "";
      if (!cid || response.status < 200 || response.status >= 300) {
        throw new Error("Pinata did not return a confirmed IpfsHash for metadata JSON.");
      }

      const secondaryPin = await this.pinToSecondaryService(cid, customName);

      return {
        success: true,
        isMock: false,
        pinned: true,
        cid: cid,
        ipfsUri: `ipfs://${cid}`,
        gatewayUrl: `${this.gateway}${cid}`,
        timestamp: response.data.Timestamp || new Date().toISOString(),
        secondaryPin,
      };
    } catch (error) {
      const errMsg =
        error.response?.data?.error?.details ||
        error.response?.data?.error ||
        error.response?.data?.message ||
        error.message;
      const customErr = new Error(`Pinata pinJSONToIPFS failed: ${errMsg}`);
      customErr.statusCode = 502;
      customErr.details = errMsg;
      throw customErr;
    }
  }

  /**
   * Pins a binary file (image, PDF, diagnostic log) to IPFS.
   * @param {Buffer} fileBuffer - The binary file contents.
   * @param {string} originalName - Original filename.
   * @param {string} mimeType - File MIME type.
   */
  async pinFileToIPFS(fileBuffer, originalName, mimeType) {
    if (!this.isConfigured()) {
      const cid = this._generateMockCID(fileBuffer);
      this.localMockStore.set(cid, { originalName, mimeType, size: fileBuffer.length });

      return {
        success: true,
        isMock: true,
        cid: cid,
        ipfsUri: `ipfs://${cid}`,
        gatewayUrl: `${this.gateway}${cid}`,
        filename: originalName,
        size: fileBuffer.length,
        timestamp: new Date().toISOString(),
        secondaryPin: { attempted: false, skipped: true, reason: "Mock mode active" },
      };
    }

    try {
      const formData = new FormData();
      formData.append("file", fileBuffer, {
        filename: originalName,
        contentType: mimeType,
      });

      const pinataMetadata = JSON.stringify({
        name: `ReLife-${originalName}`,
      });
      formData.append("pinataMetadata", pinataMetadata);

      const pinataOptions = JSON.stringify({
        cidVersion: 1,
      });
      formData.append("pinataOptions", pinataOptions);

      const response = await axios.post(
        "https://api.pinata.cloud/pinning/pinFileToIPFS",
        formData,
        {
          maxBodyLength: "Infinity",
          timeout: 30000,
          headers: {
            ...formData.getHeaders(),
            ...this._getHeaders(),
          },
        }
      );

      const cid =
        response && response.data && typeof response.data.IpfsHash === "string"
          ? response.data.IpfsHash.trim()
          : "";
      if (!cid || response.status < 200 || response.status >= 300) {
        throw new Error("Pinata did not return a confirmed IpfsHash for uploaded file.");
      }

      const secondaryPin = await this.pinToSecondaryService(cid, `ReLife-${originalName}`);

      return {
        success: true,
        isMock: false,
        pinned: true,
        cid: cid,
        ipfsUri: `ipfs://${cid}`,
        gatewayUrl: `${this.gateway}${cid}`,
        filename: originalName,
        size: fileBuffer.length,
        timestamp: response.data.Timestamp || new Date().toISOString(),
        secondaryPin,
      };
    } catch (error) {
      const errMsg =
        error.response?.data?.error?.details ||
        error.response?.data?.error ||
        error.response?.data?.message ||
        error.message;
      const customErr = new Error(`Pinata pinFileToIPFS failed: ${errMsg}`);
      customErr.statusCode = 502;
      customErr.details = errMsg;
      throw customErr;
    }
  }
}

module.exports = new PinataService();

