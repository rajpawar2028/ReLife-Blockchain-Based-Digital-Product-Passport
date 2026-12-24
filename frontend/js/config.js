/**
 * ReLife - Global Application Configuration & Shared IPFS/Formatting Helpers
 * Centralized environment parameters for Ethereum Sepolia, Render IPFS API,
 * Pinata dedicated gateway resolution, metadata parsing, and safe Ethers formatting.
 */
const API_BASE_URL = 'https://relife-blockchain-based-digital-product.onrender.com';
const CHAIN_ID = 11155111;

// Centralized scan risk thresholds (easy to tune in one place)
const SCAN_SUSPICIOUS = 5;
const SCAN_HIGH_RISK = 10;
const SCAN_DISTINCT_IPS_SUSPICIOUS = 3;

function evaluateScanRisk(totalScans, distinctIps = 0, backendSuspicious = false) {
  const scans = Number(totalScans || 0);
  const ips = Number(distinctIps || 0);

  if (scans >= SCAN_HIGH_RISK || ips >= SCAN_DISTINCT_IPS_SUSPICIOUS * 2) {
    return { level: 'High risk', badgeClass: 'badge-danger', isAlert: true };
  }
  if (scans >= SCAN_SUSPICIOUS || ips >= SCAN_DISTINCT_IPS_SUSPICIOUS || Boolean(backendSuspicious)) {
    return { level: 'Suspicious', badgeClass: 'badge-warning', isAlert: true };
  }
  return { level: 'Normal', badgeClass: 'badge-success', isAlert: false };
}

/**
 * Computes keccak256 hash using the exact UTF-8 byte encoding Solidity uses: keccak256(bytes(secret)).
 * Never logs or persists the plaintext secret.
 */
function computeSecretHash(secret, ethersLib) {
  const clean = typeof secret === 'string' ? secret.trim() : '';
  if (!clean) return null;
  const eth = ethersLib || (typeof ethers !== 'undefined' ? ethers : null);
  if (!eth || typeof eth.keccak256 !== 'function' || typeof eth.toUtf8Bytes !== 'function') {
    throw new Error('Ethers keccak256 utility unavailable');
  }
  return eth.keccak256(eth.toUtf8Bytes(clean));
}

const IPFS_GATEWAYS = [
  'https://azure-obedient-capybara-150.mypinata.cloud/ipfs/',
  'https://ipfs.io/ipfs/',
  'https://dweb.link/ipfs/',
  'https://gateway.pinata.cloud/ipfs/',
];

/**
 * Safely converts an Ethers v6 value, Indexed event arg, BigInt, or primitive
 * into a clean string without ever returning "[object Object]".
 */
function toSafeString(val) {
  if (val === undefined || val === null) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'bigint' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }
  if (typeof val === 'object') {
    if (val._isIndexed && val.hash) {
      return String(val.hash);
    }
    if (typeof val.toString === 'function' && val.toString !== Object.prototype.toString) {
      const converted = String(val.toString());
      if (converted && converted !== '[object Object]') {
        return converted;
      }
    }
    return '';
  }
  return String(val);
}

/**
 * Extracts the raw CID (and optional subpath) from an ipfs:// URI, gateway URL, or bare CID.
 */
function extractIpfsPath(uri) {
  const clean = toSafeString(uri).trim();
  if (!clean || clean === 'none' || clean === '-') return '';
  if (clean.startsWith('ipfs://')) {
    return clean.slice('ipfs://'.length).replace(/^ipfs\//i, '').replace(/^\/+/, '');
  }
  const gwMatch = clean.match(/\/ipfs\/([^?#]+)/i);
  if (gwMatch && gwMatch[1]) {
    return gwMatch[1].replace(/^\/+/, '');
  }
  if (/^(Qm[1-9A-HJ-NP-Za-km-z]{44}|baf[a-z2-7]{20,})(\/.*)?$/i.test(clean)) {
    return clean;
  }
  return '';
}

/**
 * Converts an ipfs:// URI (or bare CID) to an HTTPS gateway URL.
 * Defaults to the dedicated Pinata gateway (azure-obedient-capybara-150.mypinata.cloud),
 * or accepts a custom gateway base string, numeric fallback index, or { all: true }.
 */
function ipfsToHttp(uri, gatewayBaseOrOptions) {
  const clean = toSafeString(uri).trim();
  if (!clean || clean === 'none' || clean === '-') return '';
  if (gatewayBaseOrOptions && typeof gatewayBaseOrOptions === 'object' && gatewayBaseOrOptions.all) {
    return getIpfsGatewayUrls(clean);
  }
  let chosenGateway = IPFS_GATEWAYS[0];
  if (typeof gatewayBaseOrOptions === 'number' && IPFS_GATEWAYS[gatewayBaseOrOptions]) {
    chosenGateway = IPFS_GATEWAYS[gatewayBaseOrOptions];
  } else if (typeof gatewayBaseOrOptions === 'string' && gatewayBaseOrOptions.trim()) {
    chosenGateway = gatewayBaseOrOptions.trim();
  }
  const base = chosenGateway.replace(/\/+$/, '') + '/';
  const cidPath = extractIpfsPath(clean);
  if (cidPath) {
    return base + cidPath;
  }
  if (clean.startsWith('https://') || clean.startsWith('http://')) {
    return clean;
  }
  return '';
}

/**
 * Returns an ordered list of HTTPS gateway URLs for fallback fetching.
 */
function getIpfsGatewayUrls(uri) {
  const clean = toSafeString(uri).trim();
  if (!clean || clean === 'none' || clean === '-') return [];
  const cidPath = extractIpfsPath(clean);
  if (cidPath) {
    return IPFS_GATEWAYS.map((gw) => gw.replace(/\/+$/, '') + '/' + cidPath);
  }
  if (clean.startsWith('https://') || clean.startsWith('http://')) {
    return [clean];
  }
  return [];
}

/**
 * Fetches JSON metadata from IPFS using dedicated Pinata gateway + public fallbacks.
 * Enforces an 8s timeout per gateway attempt and never throws uncaught errors.
 */
async function fetchIpfsMetadata(uri, timeoutMs = 8000) {
  const urls = getIpfsGatewayUrls(uri);
  if (urls.length === 0) {
    return { ok: false, error: 'Missing IPFS URI' };
  }

  let lastError = 'All IPFS gateways timed out or failed';
  for (let i = 0; i < urls.length; i++) {
    const url = urls[i];
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller ? controller.signal : undefined,
      });
      if (timer) clearTimeout(timer);

      if (!res.ok) {
        lastError = `HTTP ${res.status} from ${new URL(url).hostname}`;
        continue;
      }

      const data = await res.json();
      if (!data || typeof data !== 'object') {
        lastError = `Invalid JSON response from ${new URL(url).hostname}`;
        continue;
      }

      return { ok: true, data, gatewayUrl: url, uri };
    } catch (err) {
      if (timer) clearTimeout(timer);
      lastError = err && err.name === 'AbortError'
        ? `Gateway timeout after ${Math.round(timeoutMs / 1000)}s — IPFS gateway slow or unreachable`
        : 'IPFS gateway slow or unreachable';
    }
  }

  return { ok: false, error: lastError };
}

/**
 * Extracts standardized DPP metadata fields from both canonical and legacy JSON schemas.
 */
function extractPassportMetadata(data) {
  if (!data || typeof data !== 'object') {
    return {
      carbonFootprint: null,
      recyclabilityScore: null,
      manufacturingCountry: '',
      billOfMaterials: [],
      imageUri: '',
      warranty: null,
    };
  }

  const pickFiniteNum = (candidates) => {
    for (let i = 0; i < candidates.length; i++) {
      const raw = candidates[i];
      if (raw === undefined || raw === null || raw === '') continue;
      const num = Number(raw);
      if (!isNaN(num) && isFinite(num)) return num;
    }
    return null;
  };

  const sust = data.sustainability && typeof data.sustainability === 'object' ? data.sustainability : {};

  const carbonFootprint = pickFiniteNum([
    data.carbonFootprint,
    data.carbonFootprintKg,
    sust.carbonFootprint,
    sust.carbonFootprintKg,
  ]);

  let recyclabilityScore = pickFiniteNum([
    data.recyclabilityScore,
    sust.recyclabilityScore,
  ]);
  if (recyclabilityScore !== null) {
    recyclabilityScore = Math.max(0, Math.min(100, recyclabilityScore));
  }

  const countryCandidates = [
    data.manufacturingCountry,
    data.originCountry,
    sust.manufacturingCountry,
    sust.originCountry,
  ];
  let manufacturingCountry = '';
  for (let i = 0; i < countryCandidates.length; i++) {
    const val = toSafeString(countryCandidates[i]).trim();
    if (val && val !== 'Not Specified' && val !== 'N/A' && val !== 'null') {
      manufacturingCountry = val;
      break;
    }
  }

  const rawBom = data.billOfMaterials !== undefined ? data.billOfMaterials : data.materials;
  let billOfMaterials = [];
  if (Array.isArray(rawBom)) {
    billOfMaterials = rawBom.map((item) => toSafeString(item).trim()).filter(Boolean);
  } else if (typeof rawBom === 'string') {
    billOfMaterials = rawBom.split(',').map((item) => item.trim()).filter(Boolean);
  }

  const rawImage = toSafeString(data.imageUri || data.image || data.documentCid || '').trim();
  const imageUri = rawImage ? ipfsToHttp(rawImage) : '';

  return {
    carbonFootprint,
    recyclabilityScore,
    manufacturingCountry,
    billOfMaterials,
    imageUri,
    warranty: data.warranty || null,
  };
}

/**
 * Shared UI helper to fetch and render Carbon Footprint, Recyclability Score (with bar),
 * Country of Origin, and Bill of Materials chips using strict DOM textContent (no innerHTML).
 */
async function renderIpfsMetadataCards(elements, metadataURI, options = {}) {
  const { carbonEl, recyclabilityEl, originEl, materialsEl, docLinkEl, metadataLinkEl } = elements || {};
  const timeoutMs = options.timeoutMs || 8000;

  const setLoadingAll = () => {
    [carbonEl, recyclabilityEl, originEl, materialsEl].forEach((el) => {
      if (!el) return;
      el.textContent = 'Loading...';
      if (el.classList && typeof el.classList.add === 'function') {
        el.classList.add('gd-is-loading');
      }
    });
  };

  const clearLoadingAll = () => {
    [carbonEl, recyclabilityEl, originEl, materialsEl].forEach((el) => {
      if (el && el.classList && typeof el.classList.remove === 'function') {
        el.classList.remove('gd-is-loading');
      }
    });
  };

  setLoadingAll();
  if (docLinkEl) docLinkEl.style.display = 'none';

  const cleanUri = toSafeString(metadataURI).trim();
  if (!cleanUri || cleanUri === 'none' || cleanUri === '-') {
    clearLoadingAll();
    [carbonEl, recyclabilityEl, originEl, materialsEl].forEach((el) => {
      if (el) el.textContent = 'Not provided';
    });
    return { ok: false, reason: 'missing_uri' };
  }

  const res = await fetchIpfsMetadata(cleanUri, timeoutMs);
  clearLoadingAll();
  if (!res.ok) {
    const renderUnavailable = (el) => {
      if (!el) return;
      el.textContent = 'Metadata unavailable, ';
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'gd-retry-link';
      retryBtn.textContent = 'retry';
      retryBtn.setAttribute('aria-label', 'Retry loading metadata from IPFS');
      retryBtn.addEventListener('click', () => {
        renderIpfsMetadataCards(elements, cleanUri, options);
      });
      el.appendChild(retryBtn);
    };

    renderUnavailable(carbonEl);
    renderUnavailable(recyclabilityEl);
    renderUnavailable(originEl);
    renderUnavailable(materialsEl);
    return res;
  }

  if (metadataLinkEl && res.gatewayUrl) {
    metadataLinkEl.href = res.gatewayUrl;
    metadataLinkEl.target = '_blank';
    metadataLinkEl.rel = 'noopener noreferrer';
  }

  const parsed = extractPassportMetadata(res.data);

  if (carbonEl) {
    carbonEl.textContent = parsed.carbonFootprint !== null
      ? `${parsed.carbonFootprint} kg CO₂e`
      : 'Not provided';
  }

  if (recyclabilityEl) {
    recyclabilityEl.textContent = '';
    if (parsed.recyclabilityScore !== null) {
      const wrap = document.createElement('div');
      wrap.className = 'gd-score-wrap';

      const pctText = document.createElement('span');
      pctText.textContent = `${parsed.recyclabilityScore}%`;
      wrap.appendChild(pctText);

      const bar = document.createElement('div');
      bar.className = 'gd-score-bar';
      const fill = document.createElement('div');
      fill.className = 'gd-score-fill';
      fill.style.width = `${parsed.recyclabilityScore}%`;
      bar.appendChild(fill);
      wrap.appendChild(bar);

      recyclabilityEl.appendChild(wrap);
    } else {
      recyclabilityEl.textContent = 'Not provided';
    }
  }

  if (originEl) {
    originEl.textContent = parsed.manufacturingCountry || 'Not provided';
  }

  if (materialsEl) {
    materialsEl.textContent = '';
    if (parsed.billOfMaterials.length > 0) {
      const chipWrap = document.createElement('div');
      chipWrap.className = 'gd-bom-chips';
      parsed.billOfMaterials.forEach((mat) => {
        const chip = document.createElement('span');
        chip.className = 'gd-bom-chip';
        chip.textContent = mat;
        chipWrap.appendChild(chip);
      });
      materialsEl.appendChild(chipWrap);
    } else {
      materialsEl.textContent = 'Not provided';
    }
  }

  if (docLinkEl && parsed.imageUri) {
    docLinkEl.href = parsed.imageUri;
    docLinkEl.target = '_blank';
    docLinkEl.rel = 'noopener noreferrer';
    docLinkEl.style.display = 'inline-flex';
  }

  return { ok: true, parsed, gatewayUrl: res.gatewayUrl };
}

// Expose globally for browser multi-page scripts
if (typeof window !== 'undefined') {
  window.API_BASE_URL = API_BASE_URL;
  window.CHAIN_ID = CHAIN_ID;
  window.IPFS_GATEWAYS = IPFS_GATEWAYS;
  window.SCAN_SUSPICIOUS = SCAN_SUSPICIOUS;
  window.SCAN_HIGH_RISK = SCAN_HIGH_RISK;
  window.SCAN_RISK_CONFIG = {
    SCAN_SUSPICIOUS,
    SCAN_HIGH_RISK,
    DISTINCT_IPS_SUSPICIOUS: SCAN_DISTINCT_IPS_SUSPICIOUS,
  };
  window.evaluateScanRisk = evaluateScanRisk;
  window.computeSecretHash = computeSecretHash;
  window.ipfsToHttp = ipfsToHttp;
  window.toSafeString = toSafeString;
  window.ReLifeIPFS = {
    IPFS_GATEWAYS,
    ipfsToHttp,
    getIpfsGatewayUrls,
    extractIpfsPath,
    fetchIpfsMetadata,
    extractPassportMetadata,
    renderIpfsMetadataCards,
    toSafeString,
  };
}

// Support CommonJS / Node.js environments if required by tests
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    API_BASE_URL,
    CHAIN_ID,
    SCAN_SUSPICIOUS,
    SCAN_HIGH_RISK,
    SCAN_DISTINCT_IPS_SUSPICIOUS,
    evaluateScanRisk,
    computeSecretHash,
    IPFS_GATEWAYS,
    ipfsToHttp,
    getIpfsGatewayUrls,
    extractIpfsPath,
    fetchIpfsMetadata,
    extractPassportMetadata,
    renderIpfsMetadataCards,
    toSafeString,
  };
}
