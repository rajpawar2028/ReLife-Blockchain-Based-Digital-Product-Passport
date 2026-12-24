/**
 * ReLife - Public Verification Logic (verify.js)
 * Queries product verification on Sepolia without requiring a connected MetaMask wallet.
 * Renders QR codes with PNG download support.
 */

document.addEventListener("DOMContentLoaded", async () => {
  const form = document.getElementById("verifySearchForm");
  const input = document.getElementById("searchProductId");
  const spinner = document.getElementById("searchSpinner");
  const btnVerify = document.getElementById("btnVerify");
  const alertCard = document.getElementById("verifyAlert");
  const skeleton = document.getElementById("verifySkeleton");
  const resultCard = document.getElementById("passportResultCard");

  const passportIdBadge = document.getElementById("passportIdBadge");
  const passportProductName = document.getElementById("passportProductName");
  const passportStatusBadge = document.getElementById("passportStatusBadge");
  const resSerialNumber = document.getElementById("resSerialNumber");
  const resBrandModel = document.getElementById("resBrandModel");
  const resManufacturer = document.getElementById("resManufacturer");
  const resCurrentOwner = document.getElementById("resCurrentOwner");
  const resIpfsUri = document.getElementById("resIpfsUri");
  const btnIpfsGateway = document.getElementById("btnIpfsGateway");
  const btnEtherscanTx = document.getElementById("btnEtherscanTx");
  const qrcodeContainer = document.getElementById("qrcodeContainer");
  const btnDownloadQr = document.getElementById("btnDownloadQr");
  const repairRecordsList = document.getElementById("repairRecordsList");
  const verifyCarbon = document.getElementById("verifyCarbon");
  const verifyRecyclability = document.getElementById("verifyRecyclability");
  const verifyOrigin = document.getElementById("verifyOrigin");
  const verifyMaterials = document.getElementById("verifyMaterials");

  let qrInstance = null;
  let currentProductId = null;

  // Hydrate canonical contract-data.json & sync footer Etherscan link
  try {
    if (typeof fetch === "function" && window.location?.protocol?.startsWith("http")) {
      const cfgController = typeof AbortController !== "undefined" ? new AbortController() : null;
      const cfgTimer = cfgController ? setTimeout(() => cfgController.abort(), 5000) : null;
      const cfgRes = await fetch(`contract-data.json?v=${Date.now()}`, {
        cache: "no-store",
        signal: cfgController ? cfgController.signal : undefined,
      });
      if (cfgTimer) clearTimeout(cfgTimer);
      if (cfgRes.ok) {
        const jsonCfg = await cfgRes.json();
        if (jsonCfg && jsonCfg.address && jsonCfg.abi) {
          window.RELIFE_CONFIG = {
            ...jsonCfg,
            contractAddress: jsonCfg.contractAddress || jsonCfg.address,
            apiBase: window.API_BASE_URL || jsonCfg.apiBase || "https://relife-blockchain-based-digital-product.onrender.com",
          };
        }
      }
    }
  } catch (_) {}
  const footerLink = document.getElementById("footerContractLink");
  const activeAddr = window.RELIFE_CONFIG?.contractAddress || window.RELIFE_CONFIG?.address;
  if (footerLink && activeAddr) {
    footerLink.textContent = activeAddr;
    footerLink.href = `https://sepolia.etherscan.io/address/${activeAddr}`;
  }

  function showAlert(type, html) {
    alertCard.className = `alert alert-${type}`;
    alertCard.innerHTML = html;
    alertCard.style.display = "block";
  }

  function hideAlert() {
    alertCard.style.display = "none";
  }

  /**
   * Returns a read-only Sepolia contract instance.
   */
  function getReadOnlyContract() {
    const config = window.RELIFE_CONFIG;
    if (!config || !config.address || !config.abi) {
      throw new Error("ReLife contract configuration is missing or incomplete.");
    }

    const rpcUrls = [
      "https://ethereum-sepolia-rpc.publicnode.com",
      "https://rpc2.sepolia.org",
      "https://rpc.sepolia.org"
    ];

    const provider = new ethers.JsonRpcProvider(rpcUrls[0], {
      chainId: 11155111,
      name: "sepolia"
    });

    return new ethers.Contract(config.address, config.abi, provider);
  }

  /**
   * Fetches and verifies a product by ID.
   */
  async function verifyProduct(productId) {
    if (!productId || isNaN(productId) || Number(productId) <= 0) {
      showAlert("warning", "Please provide a valid numeric product ID.");
      return;
    }

    hideAlert();
    resultCard.style.display = "none";
    skeleton.style.display = "block";
    spinner.style.display = "inline-block";
    btnVerify.disabled = true;

    try {
      const contract = getReadOnlyContract();
      const pId = BigInt(productId);

      // Call verifyProduct or getProduct view method
      let product = null;
      try {
        product = await contract.getProduct(pId);
      } catch (err) {
        if (err.message && (err.message.includes("NotFound") || err.message.includes("revert"))) {
          skeleton.style.display = "none";
          showAlert("danger", `<strong>Product Not Found:</strong> Product Passport #${productId} does not exist on-chain.`);
          return;
        }
        throw err;
      }

      if (!product || !product.serialNumber || product.id === 0n) {
        skeleton.style.display = "none";
        showAlert("danger", `<strong>Product Not Found:</strong> No passport exists for ID #${productId}.`);
        return;
      }

      currentProductId = productId;

      // Populate UI safely via toSafeString + textContent
      const safeStr = typeof window.toSafeString === "function" ? window.toSafeString : (v) => String(v || "");
      const serialText = safeStr(product.serialNumber);
      const modelText = safeStr(product.modelName || product.productName) || "Verified Product";
      const brandText = safeStr(product.brand) || "ReLife";
      const mfgText = safeStr(product.manufacturer);
      const ownerText = safeStr(product.currentOwner);
      const ipfs = safeStr(product.metadataURI);

      passportIdBadge.textContent = `Product #${productId}`;
      passportProductName.textContent = modelText;
      resSerialNumber.textContent = serialText || "Not provided";
      resBrandModel.textContent = `${brandText} ${modelText}`.trim();
      resManufacturer.textContent = mfgText;
      resCurrentOwner.textContent = ownerText;

      resIpfsUri.textContent = ipfs || "No off-chain metadata attached";
      const httpGatewayUrl = typeof window.ipfsToHttp === "function"
        ? window.ipfsToHttp(ipfs)
        : (ipfs.startsWith("ipfs://") ? `https://azure-obedient-capybara-150.mypinata.cloud/ipfs/${ipfs.replace("ipfs://", "")}` : "");
      if (httpGatewayUrl) {
        btnIpfsGateway.href = httpGatewayUrl;
        btnIpfsGateway.target = "_blank";
        btnIpfsGateway.rel = "noopener noreferrer";
        btnIpfsGateway.style.display = "inline-flex";
      } else {
        btnIpfsGateway.style.display = "none";
      }

      btnEtherscanTx.href = `https://sepolia.etherscan.io/address/${window.RELIFE_CONFIG.address}`;

      // Fetch and render IPFS metadata cards via shared helper
      if (window.ReLifeIPFS && typeof window.ReLifeIPFS.renderIpfsMetadataCards === "function") {
        window.ReLifeIPFS.renderIpfsMetadataCards(
          {
            carbonEl: verifyCarbon,
            recyclabilityEl: verifyRecyclability,
            originEl: verifyOrigin,
            materialsEl: verifyMaterials,
            metadataLinkEl: btnIpfsGateway,
          },
          ipfs,
          { timeoutMs: 8000 }
        );
      }

      // Status Badge
      if (product.isRecycled) {
        passportStatusBadge.className = "badge badge-danger";
        passportStatusBadge.innerHTML = "&#x267B; Decommissioned & Recycled";
      } else if (product.status === 2) {
        passportStatusBadge.className = "badge badge-warning";
        passportStatusBadge.innerHTML = "&#x1F527; In Repair";
      } else {
        passportStatusBadge.className = "badge badge-success";
        passportStatusBadge.innerHTML = "&#x2713; Authentic & Active On-Chain";
      }

      // Render QR Code
      const verifyUrl = `https://relife-blockchain-based-digital-pro.vercel.app/verify.html?id=${productId}`;
      qrcodeContainer.innerHTML = "";
      qrInstance = new QRCode(qrcodeContainer, {
        text: verifyUrl,
        width: 140,
        height: 140,
        colorDark: "#0b1120",
        colorLight: "#ffffff",
        correctLevel: QRCode.CorrectLevel.H,
      });

      // Load Repair & Custody Records safely using DOM APIs + textContent
      try {
        const repairs = await contract.getRepairs(pId).catch(() => []);
        repairRecordsList.textContent = "";
        if (!repairs || repairs.length === 0) {
          const em = document.createElement("em");
          em.textContent = "No repairs logged. Product is in pristine factory condition.";
          repairRecordsList.appendChild(em);
        } else {
          const safeStr2 = typeof window.toSafeString === "function" ? window.toSafeString : (v) => String(v || "");
          repairs.forEach((r, i) => {
            const rowDiv = document.createElement("div");
            rowDiv.style.cssText = "padding: 0.6rem 0; border-bottom: 1px solid rgba(255,255,255,0.05);";

            const strong = document.createElement("strong");
            strong.textContent = `Repair #${i + 1}: ${safeStr2(r.repairType) || "Maintenance"}`;
            rowDiv.appendChild(strong);
            rowDiv.appendChild(document.createElement("br"));

            const centerAddr = safeStr2(r.repairCenter);
            const centerShort = centerAddr ? `${centerAddr.slice(0, 6)}...${centerAddr.slice(-4)}` : "Center";
            const metaSpan = document.createElement("span");
            metaSpan.style.cssText = "font-size:0.8rem; color: var(--text-muted);";
            metaSpan.textContent = `${safeStr2(r.description)} (Logged by: ${centerShort})`;
            rowDiv.appendChild(metaSpan);

            repairRecordsList.appendChild(rowDiv);
          });
        }
      } catch (e) {
        repairRecordsList.textContent = "Maintenance history recorded on-chain.";
      }

      skeleton.style.display = "none";
      resultCard.style.display = "block";
    } catch (err) {
      console.error("Verification error:", err);
      skeleton.style.display = "none";
      const safeMsg = (window.ReLifeWallet && ReLifeWallet.parseError)
        ? ReLifeWallet.parseError(err)
        : "Could not reach Ethereum Sepolia right now. Please try again shortly.";
      showAlert("danger", `<strong>Verification Error:</strong> ${safeMsg}`);
    } finally {
      spinner.style.display = "none";
      btnVerify.disabled = false;
    }
  }

  // QR PNG Download Handler
  if (btnDownloadQr) {
    btnDownloadQr.addEventListener("click", () => {
      const img = qrcodeContainer.querySelector("img");
      if (img && img.src) {
        const link = document.createElement("a");
        link.download = `ReLife-Passport-QR-#${currentProductId || "verify"}.png`;
        link.href = img.src;
        link.click();
      } else {
        const canvas = qrcodeContainer.querySelector("canvas");
        if (canvas) {
          const link = document.createElement("a");
          link.download = `ReLife-Passport-QR-#${currentProductId || "verify"}.png`;
          link.href = canvas.toDataURL("image/png");
          link.click();
        }
      }
    });
  }

  // Form submit handler
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = input.value.trim();
    if (id) {
      const url = new URL(window.location);
      url.searchParams.set("id", id);
      window.history.pushState({}, "", url);
      verifyProduct(id);
    }
  });

  // URL Query Param Parsing (?id=N)
  const urlParams = new URLSearchParams(window.location.search);
  const paramId = urlParams.get("id");
  if (paramId) {
    input.value = paramId;
    verifyProduct(paramId);
  }
});
