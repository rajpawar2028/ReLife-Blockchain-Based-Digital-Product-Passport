/**
 * ReLife - Product Passport Verification Controller
 * Direct smart contract reading, dynamic QR generation, and camera scanner
 */

document.addEventListener("DOMContentLoaded", async () => {
  const productIdInput = document.getElementById("productIdInput");
  const secretInput = document.getElementById("secretInput");
  const verifyBtn = document.getElementById("verifyBtn");
  const toggleScannerBtn = document.getElementById("toggleScannerBtn");
  const closeScannerBtn = document.getElementById("closeScannerBtn");
  const fallbackManualBtn = document.getElementById("fallbackManualBtn");
  const scannerWrapper = document.getElementById("scannerWrapper");
  const scannerStatusMessage = document.getElementById("scannerStatusMessage");
  const loadingCard = document.getElementById("loadingCard");
  const notFoundCard = document.getElementById("notFoundCard");
  const searchedIdDisplay = document.getElementById("searchedIdDisplay");
  const passportCard = document.getElementById("passportCard");

  // Passport Elements
  const viewProdTitle = document.getElementById("viewProdTitle");
  const viewProdBrand = document.getElementById("viewProdBrand");
  const viewProdId = document.getElementById("viewProdId");
  const viewProdSerial = document.getElementById("viewProdSerial");
  const viewProdManufacturer = document.getElementById("viewProdManufacturer");
  const viewProdOwner = document.getElementById("viewProdOwner");
  const viewProdDate = document.getElementById("viewProdDate");
  const viewProdIpfs = document.getElementById("viewProdIpfs");
  const viewProdWarranty = document.getElementById("viewProdWarranty");
  const viewProdWarrantyDetails = document.getElementById("viewProdWarrantyDetails");
  const viewProdWarrantyCoverage = document.getElementById("viewProdWarrantyCoverage");
  const viewProdWarrantyStart = document.getElementById("viewProdWarrantyStart");
  const viewProdWarrantyEnd = document.getElementById("viewProdWarrantyEnd");
  const viewProdScanCount = document.getElementById("viewProdScanCount");
  const viewProdRiskLevel = document.getElementById("viewProdRiskLevel");
  const counterfeitWarningBanner = document.getElementById("counterfeitWarningBanner");
  const counterfeitWarningDetails = document.getElementById("counterfeitWarningDetails");
  const authenticityBadge = document.getElementById("authenticityBadge");
  const secretBadge = document.getElementById("secretBadge");
  const recycledBadge = document.getElementById("recycledBadge");
  const qrcodeContainer = document.getElementById("qrcodeContainer");

  const API_BASE = (typeof ReLifeWallet !== "undefined" && ReLifeWallet.getApiBase)
    ? ReLifeWallet.getApiBase()
    : (window.API_BASE_URL || window.RELIFE_CONFIG?.apiBase || "http://localhost:5000");

  // IPFS Metadata Elements
  const viewProdCarbon = document.getElementById("viewProdCarbon");
  const viewProdRecyclability = document.getElementById("viewProdRecyclability");
  const viewProdOrigin = document.getElementById("viewProdOrigin");
  const viewProdMaterials = document.getElementById("viewProdMaterials");

  // Timeline
  const repairTimeline = document.getElementById("repairTimeline");
  const noRepairsNotice = document.getElementById("noRepairsNotice");

  // Wallet elements
  const connectBtn = document.getElementById("connectWalletBtn");
  const walletBadge = document.getElementById("walletBadge");

  let html5QrcodeScanner = null;

  // Initialize wallet helper
  await ReLifeWallet.init();
  updateWalletUI();

  if (connectBtn) {
    connectBtn.addEventListener("click", async () => {
      try {
        ReLifeWallet.setButtonLoading(connectBtn, true, "Connecting...");
        await ReLifeWallet.connect();
        updateWalletUI();
      } catch (err) {
        ReLifeWallet.showToast(ReLifeWallet.parseError(err), "danger");
      } finally {
        ReLifeWallet.setButtonLoading(connectBtn, false);
      }
    });
  }

  ReLifeWallet.on("accountChanged", updateWalletUI);
  ReLifeWallet.on("connected", updateWalletUI);

  function updateWalletUI() {
    if (!walletBadge) return;
    if (ReLifeWallet.account) {
      const a = ReLifeWallet.account;
      walletBadge.innerHTML = `<span class="badge badge-info">${a.slice(0, 6)}...${a.slice(-4)}</span>`;
      if (connectBtn) connectBtn.style.display = "none";
    } else {
      walletBadge.innerHTML = `<span class="badge badge-warning">Disconnected</span>`;
      if (connectBtn) connectBtn.style.display = "inline-flex";
    }
  }

  // 1. Check for URL Query Param (?id=N or ?serial=SN...) — never keep or persist secrets in URL/localStorage
  const urlParams = new URLSearchParams(window.location.search);
  const idFromUrl = urlParams.get("id");
  const serialFromUrl = urlParams.get("serial");

  if (urlParams.has("secret")) {
    const legacySecret = urlParams.get("secret");
    if (legacySecret && secretInput) {
      secretInput.value = legacySecret;
    }
    urlParams.delete("secret");
    if (window.history && typeof window.history.replaceState === "function") {
      const cleanedQuery = urlParams.toString();
      const cleanedUrl = window.location.pathname + (cleanedQuery ? `?${cleanedQuery}` : "") + (window.location.hash || "");
      window.history.replaceState({}, document.title, cleanedUrl);
    }
  }

  if (idFromUrl) {
    productIdInput.value = idFromUrl;
    await verifyProductPassport(idFromUrl);
  } else if (serialFromUrl) {
    productIdInput.value = serialFromUrl;
    await verifyBySerial(serialFromUrl);
  }

  // 2. Manual Search Button Listener
  verifyBtn.addEventListener("click", async () => {
    const query = productIdInput.value.trim();
    if (!query) {
      alert("Please enter a valid Product ID or Serial Number.");
      return;
    }

    if (/^\d+$/.test(query)) {
      await verifyProductPassport(query);
    } else {
      await verifyBySerial(query);
    }
  });

  productIdInput.addEventListener("keypress", async (e) => {
    if (e.key === "Enter") {
      verifyBtn.click();
    }
  });

  if (secretInput) {
    secretInput.addEventListener("keypress", async (e) => {
      if (e.key === "Enter") {
        verifyBtn.click();
      }
    });
  }

  // 3. Camera Scanner Controls & Mobile QR Decoding
  if (toggleScannerBtn) {
    toggleScannerBtn.addEventListener("click", () => {
      startCameraScanner();
    });
  }

  if (closeScannerBtn) {
    closeScannerBtn.addEventListener("click", () => {
      stopCameraScanner();
    });
  }

  if (fallbackManualBtn) {
    fallbackManualBtn.addEventListener("click", () => {
      stopCameraScanner();
      if (productIdInput) {
        productIdInput.focus();
        productIdInput.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  }

  function showScannerAlert(type, message) {
    if (!scannerStatusMessage) return;
    scannerStatusMessage.style.display = "block";
    scannerStatusMessage.className = `alert alert-${type === "error" ? "danger" : type === "warning" ? "warning" : "info"}`;
    scannerStatusMessage.style.background = type === "error" ? "rgba(239, 68, 68, 0.2)" : "rgba(245, 158, 11, 0.2)";
    scannerStatusMessage.style.border = `1px solid ${type === "error" ? "#ef4444" : "#f59e0b"}`;
    scannerStatusMessage.textContent = message;
  }

  function hideScannerAlert() {
    if (scannerStatusMessage) {
      scannerStatusMessage.style.display = "none";
      scannerStatusMessage.textContent = "";
    }
  }

  /**
   * Pure function parsing a decoded QR string into passport identifiers
   */
  function parseQrPayload(raw) {
    if (!raw || typeof raw !== "string") {
      return { invalid: true, reason: "Empty or invalid QR content" };
    }
    const text = raw.trim();

    // 1. JSON payload support: {"id": 1, "secret": "..."}
    if (text.startsWith("{") && text.endsWith("}")) {
      try {
        const parsed = JSON.parse(text);
        const id = parsed.id || parsed.productId;
        const serial = parsed.serial || parsed.serialNumber;
        const secret = parsed.secret || null;
        if (id) {
          return { productId: id.toString(), secret, isUrl: false };
        }
        if (serial) {
          return { serial: serial.toString(), secret, isUrl: false };
        }
      } catch (_) {}
    }

    // 2. URL parsing (absolute or relative)
    try {
      let urlObj = null;
      if (text.startsWith("http://") || text.startsWith("https://")) {
        urlObj = new URL(text);
      } else if (text.includes("product.html") || text.startsWith("/") || text.startsWith("?")) {
        urlObj = new URL(text, "https://relife.local");
      }

      if (urlObj) {
        const id = urlObj.searchParams.get("id") || urlObj.searchParams.get("productId");
        const secret = urlObj.searchParams.get("secret");
        const serial = urlObj.searchParams.get("serial") || urlObj.searchParams.get("serialNumber");

        if (id) {
          return { productId: id.toString(), secret: secret || null, isUrl: true, host: urlObj.host };
        }
        if (serial) {
          return { serial: serial.toString(), secret: secret || null, isUrl: true };
        }
        return { invalid: true, reason: "URL does not contain a product ID or serial number", raw: text };
      }
    } catch (_) {}

    // 3. Query string only (e.g. "id=12&secret=xyz")
    if (text.includes("id=") || text.includes("serial=")) {
      try {
        const params = new URLSearchParams(text.startsWith("?") ? text.slice(1) : text);
        const id = params.get("id") || params.get("productId");
        const secret = params.get("secret");
        const serial = params.get("serial") || params.get("serialNumber");
        if (id) {
          return { productId: id.toString(), secret: secret || null, isUrl: false };
        }
        if (serial) {
          return { serial: serial.toString(), secret: secret || null, isUrl: false };
        }
      } catch (_) {}
    }

    // 4. Raw numeric ID (e.g. "42")
    if (/^\d+$/.test(text)) {
      return { productId: text, secret: null, isUrl: false };
    }

    // 5. Serial number format (e.g. "SN-...", alphanumeric with hyphens)
    if (/^[A-Za-z0-9\-_]{4,}$/.test(text)) {
      return { serial: text, secret: null, isUrl: false };
    }

    return { invalid: true, reason: "Unrecognized QR format", raw: text };
  }

  // Expose parser globally for testability and verification
  window.ReLifeScanner = {
    parseQrPayload,
    startCameraScanner,
    stopCameraScanner,
  };

  async function startCameraScanner() {
    if (!scannerWrapper) return;
    scannerWrapper.style.display = "block";
    hideScannerAlert();

    // Check secure context for mobile devices
    const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
    const isSecure = window.isSecureContext || window.location.protocol === "https:" || isLocalhost;

    if (!isSecure) {
      showScannerAlert(
        "warning",
        "Camera blocked: Mobile browsers require HTTPS. Please connect via HTTPS tunnel (ngrok / cloudflared) or use manual entry below."
      );
      if (productIdInput) productIdInput.focus();
    }

    if (!window.Html5QrcodeScanner && !window.Html5Qrcode) {
      showScannerAlert(
        "error",
        "QR Scanner library could not be loaded. Please enter Product ID manually below."
      );
      if (productIdInput) productIdInput.focus();
      return;
    }

    if (html5QrcodeScanner) {
      return; // Already initialized
    }

    // Explicitly probe camera permission on mobile browsers so NotAllowedError surfaces immediately
    if (isSecure && typeof navigator !== "undefined" && navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function") {
      try {
        const testStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        testStream.getTracks().forEach((t) => t.stop());
      } catch (permErr) {
        handleCameraError(permErr);
        return;
      }
    }

    try {
      const boxEdge = typeof window !== "undefined" && window.innerWidth && window.innerWidth <= 420 ? 200 : 250;
      html5QrcodeScanner = new Html5QrcodeScanner(
        "qr-reader",
        {
          fps: 10,
          qrbox: { width: boxEdge, height: boxEdge },
          videoConstraints: { facingMode: "environment" },
          rememberLastUsedCamera: true,
        },
        /* verbose= */ false
      );

      html5QrcodeScanner.render(
        (decodedText) => {
          console.log("[QR Scanner] Passport identifier scanned");
          handleScannedPayload(decodedText);
        },
        (errorMessage) => {
          // Frame callback - ignore frame noise
        }
      );
    } catch (err) {
      console.warn("Failed to initialize Html5QrcodeScanner:", err);
      handleCameraError(err);
    }
  }

  function handleCameraError(err) {
    const errName = err?.name || "";
    const errMsg = err?.message || err?.toString() || "";

    if (errName === "NotAllowedError" || errName === "PermissionDeniedError" || errMsg.includes("Permission denied")) {
      showScannerAlert(
        "error",
        "Camera permission was denied. Please allow camera access in your browser site permissions or use manual entry below."
      );
    } else if (errName === "NotFoundError" || errName === "DevicesNotFoundError" || errMsg.includes("NotFound")) {
      showScannerAlert(
        "error",
        "No camera device detected on this hardware. Please enter your Product ID or Serial manually below."
      );
    } else {
      showScannerAlert(
        "error",
        `Unable to access camera (${errName || "Notice"}). Please enter your Product ID or Serial manually below.`
      );
    }

    if (productIdInput) productIdInput.focus();
  }

  function handleScannedPayload(decodedText) {
    const result = parseQrPayload(decodedText);

    if (result.invalid) {
      showScannerAlert(
        "warning",
        `Invalid QR code: ${result.reason || "Unrecognized content"}. Please scan an official ReLife passport QR or enter ID manually.`
      );
      if (productIdInput) {
        productIdInput.value = decodedText.slice(0, 50);
        productIdInput.focus();
      }
      return;
    }

    // Valid scan: Stop camera
    stopCameraScanner();

    if (result.secret && secretInput) {
      secretInput.value = result.secret;
    }

    if (result.productId) {
      productIdInput.value = result.productId;
      verifyProductPassport(result.productId);
    } else if (result.serial) {
      productIdInput.value = result.serial;
      verifyBySerial(result.serial);
    }
  }

  function stopCameraScanner() {
    if (html5QrcodeScanner) {
      try {
        html5QrcodeScanner.clear().catch((e) => console.warn("Scanner clear:", e));
      } catch (_) {}
      html5QrcodeScanner = null;
    }
    if (scannerWrapper) {
      scannerWrapper.style.display = "none";
    }
    hideScannerAlert();
  }

  /**
   * Primary verification logic querying the smart contract
   */
  async function verifyProductPassport(productIdNum) {
    showLoading();

    try {
      const contract = ReLifeWallet.contract || ReLifeWallet.getReadOnlyContract();
      if (!contract) {
        throw new Error("Smart contract configuration not loaded.");
      }

      const pId = BigInt(productIdNum);
      const result = await contract.verifyProduct(pId);

      if (!result.isValid) {
        showNotFound(productIdNum);
        return;
      }

      // Populate core blockchain details safely (preventing [object Object] coercion)
      const [
        isValid,
        manufacturerRaw,
        modelNameRaw,
        brandRaw,
        serialNumberRaw,
        currentOwnerRaw,
        manufacturingTimestamp,
        metadataURIRaw,
        isRecycled,
      ] = result;

      const safeStr = typeof window.toSafeString === "function" ? window.toSafeString : (v) => String(v || "");
      const manufacturer = safeStr(manufacturerRaw);
      const modelName = safeStr(modelNameRaw);
      const brand = safeStr(brandRaw);
      const serialNumber = safeStr(serialNumberRaw);
      const currentOwner = safeStr(currentOwnerRaw);
      const metadataURI = safeStr(metadataURIRaw);

      viewProdId.textContent = `#${pId.toString()}`;
      viewProdTitle.textContent = `${brand} ${modelName}`.trim();
      viewProdBrand.textContent = `${brand} — Serial: ${serialNumber}`;
      viewProdSerial.textContent = serialNumber;
      viewProdManufacturer.textContent = manufacturer;
      viewProdOwner.textContent = currentOwner;
      viewProdDate.textContent = new Date(Number(manufacturingTimestamp) * 1000).toLocaleString();

      // Metadata URI display (converted cleanly to Pinata HTTPS gateway)
      viewProdIpfs.textContent = metadataURI || "Not provided";
      const gatewayUrl = typeof window.ipfsToHttp === "function"
        ? window.ipfsToHttp(metadataURI)
        : metadataURI.replace("ipfs://", "https://gateway.pinata.cloud/ipfs/");
      viewProdIpfs.href = gatewayUrl || "#";
      viewProdIpfs.target = "_blank";
      viewProdIpfs.rel = "noopener noreferrer";

      // Recycled status badge
      if (isRecycled) {
        recycledBadge.style.display = "inline-flex";
      } else {
        recycledBadge.style.display = "none";
      }

      // Render Dynamic QR Code linking directly to this passport
      renderPassportQR(pId.toString());

      // Fetch IPFS Metadata for environmental & circularity cards
      await loadIpfsMetadata(metadataURI);

      // Fetch Verifiable Repair History (pass plaintext serialNumber so indexed event topic isn't printed as [object Object])
      await loadRepairHistory(contract, pId, serialNumber);

      // Fetch Verifiable Warranty Status
      await loadWarrantyStatus(contract, pId);

      // Verify Authenticity Secret if provided
      await loadAuthenticitySecret(contract, pId);

      // Log scan in backend and check counterfeit alert thresholds
      await logAndCheckScanCounter(pId);

      showPassport();
    } catch (err) {
      console.error("Verification error:", err);
      showNotFound(productIdNum);
    }
  }

  /**
   * Lookup passport by serial number
   */
  async function verifyBySerial(serial) {
    showLoading();
    try {
      const contract = ReLifeWallet.contract || ReLifeWallet.getReadOnlyContract();
      const product = await contract.getProductBySerial(serial);
      if (product && product.id) {
        await verifyProductPassport(product.id.toString());
      } else {
        showNotFound(serial);
      }
    } catch (err) {
      console.warn("Serial lookup error:", err);
      showNotFound(serial);
    }
  }

  /**
   * Generates dynamic QR code client-side
   */
  function renderPassportQR(productId) {
    qrcodeContainer.innerHTML = "";
    const passportUrl = `${window.location.origin}/product.html?id=${productId}`;

    if (window.QRCode) {
      new QRCode(qrcodeContainer, {
        text: passportUrl,
        width: 140,
        height: 140,
        colorDark: "#0b1120",
        colorLight: "#ffffff",
        correctLevel: QRCode.CorrectLevel.M,
      });
    }
  }

  /**
   * Loads off-chain metadata from IPFS using shared gateway fallback helper & textContent
   */
  async function loadIpfsMetadata(metadataURI) {
    if (window.ReLifeIPFS && typeof window.ReLifeIPFS.renderIpfsMetadataCards === "function") {
      await window.ReLifeIPFS.renderIpfsMetadataCards(
        {
          carbonEl: viewProdCarbon,
          recyclabilityEl: viewProdRecyclability,
          originEl: viewProdOrigin,
          materialsEl: viewProdMaterials,
          metadataLinkEl: viewProdIpfs,
        },
        metadataURI,
        { timeoutMs: 8000 }
      );
      return;
    }

    // Graceful fallback if shared helper is unavailable: never stick permanently on Loading...
    [viewProdCarbon, viewProdRecyclability, viewProdOrigin, viewProdMaterials].forEach((el) => {
      if (!el) return;
      el.textContent = "Metadata unavailable, ";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gd-retry-link";
      btn.textContent = "retry";
      btn.addEventListener("click", () => loadIpfsMetadata(metadataURI));
      el.appendChild(btn);
    });
  }

  /**
   * Loads full lifecycle history and events from contract, rendering a chronological timeline
   */
  async function loadRepairHistory(contract, productId, knownSerial = "") {
    if (!repairTimeline || !noRepairsNotice) return;

    const safeStr = typeof window.toSafeString === "function" ? window.toSafeString : (v) => String(v || "");
    const STATUS_NAMES = ["Manufactured", "Sold", "InRepair", "Recycled"];
    const timelineEvents = [];

    // Helper to query filter in batches starting from deploymentBlock
    const queryEvents = async (filter) => {
      if (!contract || !filter) return [];
      if (typeof ReLifeWallet?.queryFilterBatched === "function") {
        return await ReLifeWallet.queryFilterBatched(contract, filter);
      }
      if (typeof contract.queryFilter === "function") {
        return await contract.queryFilter(filter);
      }
      return [];
    };

    // 1. Query on-chain events via filters if queryFilter is supported
    if (contract && (typeof contract.queryFilter === "function" || typeof ReLifeWallet?.queryFilterBatched === "function")) {
      try {
        // ProductRegistered
        if (contract.filters?.ProductRegistered) {
          const events = await queryEvents(contract.filters.ProductRegistered(productId));
          events.forEach((ev) => {
            // Note: ProductRegistered declares serialNumber as `string indexed`, so EVM logs topic hash
            // and Ethers v6 decodes Indexed object instead of plaintext. Prefer plaintext knownSerial.
            const rawSerial = ev.args?.serialNumber;
            const eventSerial = knownSerial || (rawSerial && !rawSerial._isIndexed ? safeStr(rawSerial) : "Verified On-Chain");
            timelineEvents.push({
              blockNumber: Number(ev.blockNumber || 0),
              logIndex: Number(ev.index !== undefined ? ev.index : (ev.transactionIndex || 0)),
              timestamp: Number(ev.args?.timestamp || 0),
              icon: "🏭",
              title: "Product Manufactured & Registered",
              actor: safeStr(ev.args?.manufacturer),
              description: `Model: ${safeStr(ev.args?.modelName)} | Brand: ${safeStr(ev.args?.brand)} | Serial: ${eventSerial}`,
              linkUri: safeStr(ev.args?.metadataURI),
              linkLabel: "View Passport Metadata (IPFS)",
            });
          });
        }
      } catch (e) {
        console.warn("ProductRegistered query:", e.message);
      }

      try {
        // AuthenticityHashSet
        if (contract.filters?.AuthenticityHashSet) {
          const events = await queryEvents(contract.filters.AuthenticityHashSet(productId));
          events.forEach((ev) => {
            const hashShort = ev.args?.authenticityHash ? `${ev.args.authenticityHash.slice(0, 10)}...` : "";
            timelineEvents.push({
              blockNumber: Number(ev.blockNumber || 0),
              logIndex: Number(ev.index !== undefined ? ev.index : (ev.transactionIndex || 0)),
              timestamp: Number(ev.args?.timestamp || 0),
              icon: "🔐",
              title: "Authenticity Commitment Set",
              actor: ev.args?.actor || "",
              description: `Cryptographic keccak256 commitment registered on-chain (${hashShort}).`,
            });
          });
        }
      } catch (e) {
        console.warn("AuthenticityHashSet query:", e.message);
      }

      try {
        // StatusChanged
        if (contract.filters?.StatusChanged) {
          const events = await queryEvents(contract.filters.StatusChanged(productId));
          events.forEach((ev) => {
            const oldStatus = STATUS_NAMES[Number(ev.args?.oldStatus)] || "Unknown";
            const newStatus = STATUS_NAMES[Number(ev.args?.newStatus)] || "Unknown";
            timelineEvents.push({
              blockNumber: Number(ev.blockNumber || 0),
              logIndex: Number(ev.index !== undefined ? ev.index : (ev.transactionIndex || 0)),
              timestamp: Number(ev.args?.timestamp || 0),
              icon: "🔄",
              title: `Status Changed: ${oldStatus} ➔ ${newStatus}`,
              actor: ev.args?.actor || "",
              description: `Lifecycle state updated from ${oldStatus} to ${newStatus}.`,
            });
          });
        }
      } catch (e) {
        console.warn("StatusChanged query:", e.message);
      }

      try {
        // WarrantyAdded
        if (contract.filters?.WarrantyAdded) {
          const events = await queryEvents(contract.filters.WarrantyAdded(productId));
          events.forEach((ev) => {
            const expiryStr = ev.args?.expiryTimestamp
              ? new Date(Number(ev.args.expiryTimestamp) * 1000).toLocaleDateString()
              : "N/A";
            timelineEvents.push({
              blockNumber: Number(ev.blockNumber || 0),
              logIndex: Number(ev.index !== undefined ? ev.index : (ev.transactionIndex || 0)),
              timestamp: Number(ev.args?.expiryTimestamp || 0),
              icon: "🛡️",
              title: `Warranty Issued: ${ev.args?.warrantyType || "Standard Warranty"}`,
              actor: ev.args?.issuer || "",
              description: `Coverage active through ${expiryStr}`,
              linkUri: ev.args?.termsUri || "",
              linkLabel: "View Warranty Policy (IPFS)",
            });
          });
        }
      } catch (e) {
        console.warn("WarrantyAdded query:", e.message);
      }

      try {
        // TransferInitiated
        if (contract.filters?.TransferInitiated) {
          const events = await queryEvents(contract.filters.TransferInitiated(productId));
          events.forEach((ev) => {
            const toShort = ev.args?.to ? `${ev.args.to.slice(0, 6)}...${ev.args.to.slice(-4)}` : "";
            timelineEvents.push({
              blockNumber: Number(ev.blockNumber || 0),
              logIndex: Number(ev.index !== undefined ? ev.index : (ev.transactionIndex || 0)),
              timestamp: Number(ev.args?.timestamp || 0),
              icon: "📤",
              title: "Ownership Transfer Proposed",
              actor: ev.args?.from || "",
              description: `Transfer initiated to pending recipient: ${toShort}`,
            });
          });
        }
      } catch (e) {
        console.warn("TransferInitiated query:", e.message);
      }

      try {
        // TransferAccepted
        if (contract.filters?.TransferAccepted) {
          const events = await queryEvents(contract.filters.TransferAccepted(productId));
          events.forEach((ev) => {
            const prevShort = ev.args?.previousOwner ? `${ev.args.previousOwner.slice(0, 6)}...${ev.args.previousOwner.slice(-4)}` : "";
            const newShort = ev.args?.newOwner ? `${ev.args.newOwner.slice(0, 6)}...${ev.args.newOwner.slice(-4)}` : "";
            timelineEvents.push({
              blockNumber: Number(ev.blockNumber || 0),
              logIndex: Number(ev.index !== undefined ? ev.index : (ev.transactionIndex || 0)),
              timestamp: Number(ev.args?.timestamp || 0),
              icon: "🤝",
              title: "Ownership Transfer Accepted & Finalized",
              actor: ev.args?.newOwner || "",
              description: `Ownership transfer completed from ${prevShort} to ${newShort}.`,
            });
          });
        }
      } catch (e) {
        console.warn("TransferAccepted query:", e.message);
      }

      try {
        // TransferCancelled
        if (contract.filters?.TransferCancelled) {
          const events = await queryEvents(contract.filters.TransferCancelled(productId));
          events.forEach((ev) => {
            const pendingShort = ev.args?.pendingOwner ? `${ev.args.pendingOwner.slice(0, 6)}...${ev.args.pendingOwner.slice(-4)}` : "";
            timelineEvents.push({
              blockNumber: Number(ev.blockNumber || 0),
              logIndex: Number(ev.index !== undefined ? ev.index : (ev.transactionIndex || 0)),
              timestamp: Number(ev.args?.timestamp || 0),
              icon: "❌",
              title: "Ownership Transfer Cancelled",
              actor: ev.args?.owner || "",
              description: `Pending transfer to ${pendingShort} was cancelled by owner.`,
            });
          });
        }
      } catch (e) {
        console.warn("TransferCancelled query:", e.message);
      }

      try {
        // RepairRecordAdded
        if (contract.filters?.RepairRecordAdded) {
          const events = await queryEvents(contract.filters.RepairRecordAdded(productId));
          events.forEach((ev) => {
            timelineEvents.push({
              blockNumber: Number(ev.blockNumber || 0),
              logIndex: Number(ev.index !== undefined ? ev.index : (ev.transactionIndex || 0)),
              timestamp: Number(ev.args?.timestamp || 0),
              icon: "🔧",
              title: `Service Record: ${safeStr(ev.args?.repairType) || "Maintenance"} (#${safeStr(ev.args?.repairId)})`,
              actor: safeStr(ev.args?.repairCenter),
              description: safeStr(ev.args?.description) || "Maintenance completed.",
              linkUri: safeStr(ev.args?.serviceUri),
              linkLabel: "View Diagnostic Report (IPFS)",
            });
          });
        }
      } catch (e) {
        console.warn("RepairRecordAdded query:", e.message);
      }

      try {
        // ProductRecycled
        if (contract.filters?.ProductRecycled) {
          const events = await queryEvents(contract.filters.ProductRecycled(productId));
          events.forEach((ev) => {
            timelineEvents.push({
              blockNumber: Number(ev.blockNumber || 0),
              logIndex: Number(ev.index !== undefined ? ev.index : (ev.transactionIndex || 0)),
              timestamp: Number(ev.args?.timestamp || 0),
              icon: "♻️",
              title: "Product Recycled & Decommissioned",
              actor: safeStr(ev.args?.recycler),
              description: `Facility: ${safeStr(ev.args?.recyclingFacility) || "Certified Recycler"} | Notes: ${safeStr(ev.args?.notes) || "End-of-life processed"}`,
              linkUri: safeStr(ev.args?.certificateUri),
              linkLabel: "View Destruction Certificate (IPFS)",
            });
          });
        }
      } catch (e) {
        console.warn("ProductRecycled query:", e.message);
      }
    }

    // 2. Query getProductHistory as reliable backup only if no events could be fetched
    try {
      if (timelineEvents.length === 0 && typeof contract.getProductHistory === "function") {
        const repairs = await contract.getProductHistory(productId);
        if (repairs && repairs.length > 0) {
          repairs.forEach((record) => {
            timelineEvents.push({
              blockNumber: 0,
              logIndex: 0,
              timestamp: Number(record.timestamp || 0),
              icon: "🔧",
              title: `Service Record: ${safeStr(record.repairType) || "Maintenance"} (#${safeStr(record.id)})`,
              actor: safeStr(record.repairCenter),
              description: safeStr(record.description) || "Diagnostics report filed.",
              linkUri: safeStr(record.serviceUri),
              linkLabel: "View Diagnostic Report (IPFS)",
            });
          });
        }
      }
    } catch (e) {
      console.warn("getProductHistory lookup:", e.message);
    }

    // Resolve any missing timestamps from block data
    for (const ev of timelineEvents) {
      if ((!ev.timestamp || ev.timestamp === 0) && ev.blockNumber > 0 && typeof ReLifeWallet?.getBlockTimestamp === "function") {
        ev.timestamp = await ReLifeWallet.getBlockTimestamp(ev.blockNumber, contract.runner?.provider);
      }
    }

    if (timelineEvents.length === 0) {
      noRepairsNotice.style.display = "block";
      repairTimeline.style.display = "none";
      return;
    }

    // 3. Chronological sorting (ascending by blockNumber, then logIndex, then timestamp)
    timelineEvents.sort((a, b) => {
      if (a.blockNumber && b.blockNumber && a.blockNumber !== b.blockNumber) {
        return a.blockNumber - b.blockNumber;
      }
      if (a.logIndex !== undefined && b.logIndex !== undefined && a.blockNumber === b.blockNumber && a.logIndex !== b.logIndex) {
        return a.logIndex - b.logIndex;
      }
      return a.timestamp - b.timestamp;
    });

    noRepairsNotice.style.display = "none";
    repairTimeline.style.display = "block";
    repairTimeline.innerHTML = "";

    // 4. Render timeline entries safely using DOM APIs and textContent
    timelineEvents.forEach((ev) => {
      const item = document.createElement("div");
      item.className = "timeline-item";

      // Date & Actor Row
      const dateRow = document.createElement("div");
      dateRow.className = "timeline-date";

      const dateSpan = document.createElement("span");
      dateSpan.textContent = ev.timestamp > 0
        ? new Date(ev.timestamp * 1000).toLocaleString()
        : "On-Chain Verified Record";
      dateRow.appendChild(dateSpan);

      const zeroAddr = "0x0000000000000000000000000000000000000000";
      if (ev.actor && ev.actor.toLowerCase() !== zeroAddr) {
        const actorSpan = document.createElement("span");
        actorSpan.style.marginLeft = "0.5rem";
        actorSpan.style.color = "var(--text-muted)";
        actorSpan.textContent = " • Actor: ";

        const actorLink = document.createElement("a");
        const shortAddr = `${ev.actor.slice(0, 6)}...${ev.actor.slice(-4)}`;
        actorLink.href = `https://sepolia.etherscan.io/address/${encodeURIComponent(ev.actor)}`;
        actorLink.target = "_blank";
        actorLink.rel = "noopener noreferrer";
        actorLink.style.color = "var(--secondary)";
        actorLink.style.textDecoration = "underline";
        actorLink.style.fontFamily = "monospace";
        actorLink.textContent = shortAddr; // Safe textContent

        actorSpan.appendChild(actorLink);
        dateRow.appendChild(actorSpan);
      }

      // Title & Icon Row
      const typeRow = document.createElement("div");
      typeRow.className = "timeline-type";

      const iconSpan = document.createElement("span");
      iconSpan.style.marginRight = "0.4rem";
      iconSpan.textContent = ev.icon || "•";
      typeRow.appendChild(iconSpan);

      const titleSpan = document.createElement("span");
      titleSpan.textContent = ev.title || "Passport Event"; // Safe textContent
      typeRow.appendChild(titleSpan);

      // Description Row
      const descRow = document.createElement("div");
      descRow.className = "timeline-desc";
      descRow.textContent = ev.description || ""; // Safe textContent

      item.appendChild(dateRow);
      item.appendChild(typeRow);
      item.appendChild(descRow);

      // IPFS Document Link if present
      if (ev.linkUri && typeof ev.linkUri === "string" && ev.linkUri.trim().length > 0 && ev.linkUri.trim() !== "none") {
        const linkDiv = document.createElement("div");
        linkDiv.style.marginTop = "0.35rem";

        const link = document.createElement("a");
        const gatewayUrl = typeof window.ipfsToHttp === "function"
          ? window.ipfsToHttp(ev.linkUri)
          : ev.linkUri.replace("ipfs://", "https://gateway.pinata.cloud/ipfs/");
        link.href = gatewayUrl || ev.linkUri;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.style.color = "var(--secondary)";
        link.style.fontSize = "0.82rem";
        link.style.textDecoration = "underline";
        link.textContent = `${ev.linkLabel || "View On-Chain Document (IPFS)"} →`; // Safe textContent

        linkDiv.appendChild(link);
        item.appendChild(linkDiv);
      }

      repairTimeline.appendChild(item);
    });
  }

  /**
   * Loads and displays warranty status, dates, and coverage from contract using formatWarranty
   */
  async function loadWarrantyStatus(contract, productId) {
    if (!viewProdWarranty) return;
    try {
      const [rawWarranty, isExpired] = await contract.getWarranty(productId);
      const wInfo = ReLifeWallet.formatWarranty(rawWarranty, isExpired);

      // Render badge safely
      viewProdWarranty.innerHTML = wInfo.badgeHtml;

      if (viewProdWarrantyDetails) {
        if (wInfo.hasWarranty) {
          viewProdWarrantyDetails.style.display = "block";
          if (viewProdWarrantyCoverage) {
            viewProdWarrantyCoverage.textContent = wInfo.coverage;
          }
          if (viewProdWarrantyStart) {
            viewProdWarrantyStart.textContent = wInfo.startDateFormatted;
          }
          if (viewProdWarrantyEnd) {
            viewProdWarrantyEnd.textContent = wInfo.endDateFormatted;
          }
        } else {
          viewProdWarrantyDetails.style.display = "none";
        }
      }
    } catch (err) {
      console.warn("Could not query warranty status:", err.message);
      viewProdWarranty.innerHTML = `<span class="badge badge-secondary" style="background:rgba(255,255,255,0.08);">No Warranty</span>`;
      if (viewProdWarrantyDetails) viewProdWarrantyDetails.style.display = "none";
    }
  }

  /**
   * Verifies off-chain authenticity secret strictly in memory using exact Solidity encoding:
   * keccak256(bytes(secret)) == getAuthenticityHash(productId).
   * Never logs, transmits, or persists the secret.
   */
  async function loadAuthenticitySecret(contract, productId) {
    if (!secretBadge) return;
    const secret = secretInput ? secretInput.value.trim() : "";

    secretBadge.style.display = "inline-flex";

    if (!secret) {
      secretBadge.className = "badge badge-secondary";
      secretBadge.style.background = "rgba(148, 163, 184, 0.16)";
      secretBadge.style.color = "#cbd5e1";
      secretBadge.textContent = "Secret not provided";
      return;
    }

    secretBadge.style.background = "";
    secretBadge.style.color = "";

    try {
      const localHash = typeof window.computeSecretHash === "function"
        ? window.computeSecretHash(secret)
        : ethers.keccak256(ethers.toUtf8Bytes(secret));

      let isMatch = false;
      if (typeof contract.getAuthenticityHash === "function") {
        const storedHash = await contract.getAuthenticityHash(productId);
        const zeroHash = ethers.ZeroHash || "0x0000000000000000000000000000000000000000000000000000000000000000";
        isMatch = Boolean(
          storedHash &&
          String(storedHash).toLowerCase() !== zeroHash.toLowerCase() &&
          localHash.toLowerCase() === String(storedHash).toLowerCase()
        );
      } else if (typeof contract.verifySecret === "function") {
        isMatch = Boolean(await contract.verifySecret(productId, secret));
      }

      if (isMatch) {
        secretBadge.className = "badge badge-success";
        secretBadge.textContent = "Secret verified";
      } else {
        secretBadge.className = "badge badge-danger";
        secretBadge.textContent = "Secret does NOT match";
      }
    } catch (_) {
      // Never log plaintext secret or falsely show "does NOT match" on transient RPC errors
      secretBadge.className = "badge badge-warning";
      secretBadge.textContent = "Secret check unavailable (RPC error)";
    }
  }

  /**
   * Logs passport scan with backend and renders risk tier (Normal / Suspicious / High risk)
   * driven by centralized SCAN_SUSPICIOUS & SCAN_HIGH_RISK constants.
   */
  async function logAndCheckScanCounter(productId) {
    if (!viewProdScanCount) return;
    try {
      const fetchFn = (typeof ReLifeWallet !== "undefined" && ReLifeWallet.fetchWithTimeout)
        ? ReLifeWallet.fetchWithTimeout.bind(ReLifeWallet)
        : fetch;
      const res = await fetchFn(`${API_BASE}/api/scans/${productId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }, 10000);

      if (!res.ok) {
        if (res.status === 429) {
          viewProdScanCount.innerHTML = `<span class="badge badge-warning" style="background:#f59e0b; color:#000;">Scan Rate Limit Reached</span>`;
        }
        return;
      }

      const data = await res.json();
      if (!data.success) return;

      const evalRisk = typeof window.evaluateScanRisk === "function"
        ? window.evaluateScanRisk(data.totalScans, data.allTimeDistinctIps, data.isSuspicious)
        : { level: data.isSuspicious ? "Suspicious" : "Normal", badgeClass: data.isSuspicious ? "badge-danger" : "badge-success", isAlert: Boolean(data.isSuspicious) };

      if (evalRisk.isAlert) {
        if (counterfeitWarningBanner) {
          counterfeitWarningBanner.style.display = "block";
        }
        if (counterfeitWarningDetails && data.warning) {
          counterfeitWarningDetails.innerText = data.warning;
        }
      } else if (counterfeitWarningBanner) {
        counterfeitWarningBanner.style.display = "none";
      }

      viewProdScanCount.textContent = "";
      const scanSpan = document.createElement("span");
      scanSpan.className = "badge badge-info";
      scanSpan.textContent = `${data.totalScans} scan(s)`;
      viewProdScanCount.appendChild(scanSpan);

      const riskTarget = viewProdRiskLevel || viewProdScanCount;
      if (viewProdRiskLevel) riskTarget.textContent = "";
      const riskBadge = document.createElement("span");
      riskBadge.className = `badge ${evalRisk.badgeClass}`;
      riskBadge.textContent = `Risk: ${evalRisk.level}`;
      riskTarget.appendChild(riskBadge);
    } catch (err) {
      console.warn("Scan counter service unreachable:", err.message);
      viewProdScanCount.innerHTML = `<span class="badge badge-secondary" style="background:rgba(255,255,255,0.08);">&mdash;</span>`;
      if (viewProdRiskLevel) viewProdRiskLevel.textContent = "";
    }
  }

  function showLoading() {
    loadingCard.style.display = "block";
    notFoundCard.style.display = "none";
    passportCard.style.display = "none";
  }

  function showNotFound(id) {
    loadingCard.style.display = "none";
    searchedIdDisplay.innerText = id;
    notFoundCard.style.display = "block";
    passportCard.style.display = "none";
  }

  function showPassport() {
    loadingCard.style.display = "none";
    notFoundCard.style.display = "none";
    passportCard.style.display = "block";
  }
});

