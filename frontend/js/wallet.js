/**
 * ReLife - Web3 Wallet Management Module (Ethers.js v6)
 * Handles MetaMask connection, network verification, account switching, contract binding & friendly error decoding.
 */

if (typeof ethers === "undefined" && typeof require === "function") {
  // Allow Node/Mocha automated tests to load wallet.js without browser globals
  var ethers = require("ethers");
}

const SEPOLIA_CHAIN_ID = 11155111;
const SEPOLIA_CHAIN_HEX = "0xaa36a7";
const HARDHAT_CHAIN_ID = 31337;
const HARDHAT_CHAIN_HEX = "0x7a69";

const ReLifeWallet = {
  provider: null,
  rawProvider: null,
  signer: null,
  account: null,
  chainId: null,
  contract: null,
  listeners: [],

  SEPOLIA_CHAIN_ID: 11155111,
  SEPOLIA_CHAIN_HEX: "0xaa36a7",
  HARDHAT_CHAIN_ID: 31337,
  HARDHAT_CHAIN_HEX: "0x7a69",
  CANONICAL_DEPLOYMENT_BLOCK: 12300951,

  /**
   * Safely normalizes any chainId (hex string "0xaa36a7", BigInt 11155111n, or Number 11155111) to a standard Number.
   * @param {string|bigint|number|null} [id] - Optional chainId to normalize, defaults to this.chainId.
   * @returns {number|null}
   */
  getNormalizedChainId(id) {
    const raw = id !== undefined ? id : this.chainId;
    if (raw === null || raw === undefined) return null;
    try {
      if (typeof raw === "string" && raw.startsWith("0x")) {
        return parseInt(raw, 16);
      }
      return Number(raw);
    } catch (_) {
      return null;
    }
  },

  /**
   * Returns whether the connected wallet is on a supported network (Sepolia or Hardhat testnet).
   */
  get isCorrectNetwork() {
    const id = this.getNormalizedChainId();
    if (!id) return false;
    const targetChainId = window.RELIFE_CONFIG?.chainId
      ? Number(window.RELIFE_CONFIG.chainId)
      : this.SEPOLIA_CHAIN_ID;
    return id === targetChainId || id === this.HARDHAT_CHAIN_ID;
  },

  /**
   * Returns whether the connected wallet is strictly on Sepolia (11155111).
   */
  get isSepolia() {
    return this.getNormalizedChainId() === this.SEPOLIA_CHAIN_ID;
  },

  /**
   * Resolves the genuine Ethereum provider (handling file:// protocol and multi-wallet collisions).
   * @returns {Object|null} The resolved provider or null if none detected.
   */
  getEthereumProvider() {
    // 1. Detect if opened directly from local disk (file://)
    if (typeof window !== "undefined" && window.location && window.location.protocol === "file:") {
      return { isFileProtocol: true };
    }

    if (typeof window === "undefined" || !window.ethereum) {
      return null;
    }

    // 2. Handle multiple injected wallet extensions (EIP-5749 / window.ethereum.providers)
    if (window.ethereum.providers?.length) {
      // Find the genuine MetaMask provider among multiple extensions (e.g. Phantom, Coinbase, Brave)
      const metamask = window.ethereum.providers.find((p) => p.isMetaMask && !p.isPhantom);
      return metamask || window.ethereum.providers.find((p) => p.isMetaMask) || window.ethereum.providers[0];
    }

    return window.ethereum;
  },

  /**
   * Loads canonical contract-data.json and synchronizes window.RELIFE_CONFIG & footer links.
   */
  async loadContractConfig() {
    try {
      if (typeof fetch === "function" && typeof window !== "undefined" && window.location?.protocol?.startsWith("http")) {
        const res = await this.fetchWithTimeout(`contract-data.json?v=${Date.now()}`, { cache: "no-store" }, 5000);
        if (res.ok) {
          const jsonCfg = await res.json();
          if (jsonCfg && jsonCfg.address && jsonCfg.abi) {
            const apiBase = window.API_BASE_URL || jsonCfg.apiBase || "https://relife-blockchain-based-digital-product.onrender.com";
            window.RELIFE_CONFIG = {
              ...jsonCfg,
              contractAddress: jsonCfg.contractAddress || jsonCfg.address,
              apiBase,
            };
          }
        }
      }
    } catch (_) {}
    this.syncFooterContractLink();
  },

  /**
   * Updates the footer Sepolia Etherscan contract link from window.RELIFE_CONFIG.
   */
  syncFooterContractLink() {
    if (typeof document === "undefined") return;
    const addr = window.RELIFE_CONFIG?.contractAddress || window.RELIFE_CONFIG?.address;
    if (!addr) return;
    const link = document.getElementById("footerContractLink");
    if (link) {
      link.textContent = addr;
      link.href = `https://sepolia.etherscan.io/address/${addr}`;
    }
  },

  /**
   * Initializes the wallet provider and checks for an active session.
   */
  async init() {
    await this.loadContractConfig();
    const rawProvider = this.getEthereumProvider();

    if (!rawProvider) {
      console.warn("MetaMask is not installed.");
      await this.applyRoleAwareNavigation(null);
      return false;
    }

    if (rawProvider.isFileProtocol) {
      console.warn("ReLife is currently loaded via file://. Browser wallet extensions cannot inject into local files. Please access the application at http://localhost:5000");
      await this.applyRoleAwareNavigation(null);
      return false;
    }

    this.rawProvider = rawProvider;
    this.provider = new ethers.BrowserProvider(rawProvider);

    // Listen for account changes
    if (rawProvider.on) {
      rawProvider.on("accountsChanged", async (accounts) => {
        console.log("Account changed:", accounts[0] || null);
        this.account = accounts[0] || null;
        if (this.account) {
          try {
            this.signer = await this.provider.getSigner();
            await this._attachContract();
            await this.updateHeaderRoleBadge(this.account);
          } catch (err) {
            console.warn("Signer update error:", err.message);
          }
        } else {
          this.signer = null;
          this.contract = null;
          await this.updateHeaderRoleBadge(null);
        }
        await this.applyRoleAwareNavigation();
        this._notifyListeners("accountChanged", this.account);
      });

      // Listen for chain/network changes live
      rawProvider.on("chainChanged", async (chainIdHex) => {
        console.log("Chain changed:", chainIdHex);
        this.chainId = chainIdHex;
        if (this.rawProvider) {
          try {
            this.provider = new ethers.BrowserProvider(this.rawProvider);
            if (this.account) {
              this.signer = await this.provider.getSigner();
              await this._attachContract();
            }
          } catch (_) {}
        }
        await this.applyRoleAwareNavigation();
        this._notifyListeners("chainChanged", this.chainId);
      });
    }

    // Check if user is already connected without popping up the MetaMask prompt
    try {
      const accounts = await this.provider.listAccounts();
      if (accounts && accounts.length > 0) {
        this.signer = await this.provider.getSigner();
        this.account = await this.signer.getAddress();
        const network = await this.provider.getNetwork();
        this.chainId = network.chainId;
        await this._attachContract();
        const rolesInfo = await this.getUserRoles(this.account);
        await this.updateHeaderRoleBadge(this.account, rolesInfo);
        await this.applyRoleAwareNavigation(rolesInfo);
        this._notifyListeners("connected", { account: this.account, chainId: this.chainId });
      } else {
        // Query current network even if no accounts are connected yet
        try {
          const rawChain = await rawProvider.request({ method: "eth_chainId" });
          if (rawChain) {
            this.chainId = rawChain;
          }
        } catch (_) {}
        await this.applyRoleAwareNavigation(null);
      }
    } catch (err) {
      console.warn("Session check notice:", err.message);
      await this.applyRoleAwareNavigation(null);
    }

    // Check pause status and render global banner if paused
    try {
      await this.checkAndRenderPauseBanner();
    } catch (_) {}

    return true;
  },

  /**
   * Prompts user to connect MetaMask wallet with robust error handling and multi-provider support.
   */
  async connect() {
    const rawProvider = this.getEthereumProvider();

    if (rawProvider?.isFileProtocol) {
      const fileErrMsg = "Cannot connect MetaMask from a local file (file:// protocol). Open http://localhost:5000 or the hosted site.";
      this.showToast(fileErrMsg, "warning");
      throw new Error(fileErrMsg);
    }

    if (!rawProvider) {
      const noProviderMsg = "MetaMask is not installed. Install the MetaMask extension from https://metamask.io/download/ to connect your wallet.";
      this.showToast(noProviderMsg, "warning");
      if (typeof window !== "undefined") {
        window.open("https://metamask.io/download/", "_blank");
      }
      throw new Error(noProviderMsg);
    }

    this.rawProvider = rawProvider;
    this.provider = new ethers.BrowserProvider(rawProvider);

    try {
      const accounts = await rawProvider.request({ method: "eth_requestAccounts" });
      if (!accounts || accounts.length === 0) {
        throw new Error("No accounts returned from MetaMask.");
      }
      this.account = accounts[0];
      this.signer = await this.provider.getSigner();

      const network = await this.provider.getNetwork();
      this.chainId = network.chainId;

      await this._attachContract();
      const rolesInfo = await this.getUserRoles(this.account);
      await this.updateHeaderRoleBadge(this.account, rolesInfo);
      await this.applyRoleAwareNavigation(rolesInfo);
      this._notifyListeners("connected", { account: this.account, chainId: this.chainId });

      return { account: this.account, chainId: this.chainId };
    } catch (err) {
      const friendlyMsg = this.parseError(err);
      console.error("Wallet connection failed:", err);
      if (err.code === 4001 || err.code === "ACTION_REJECTED") {
        this.showToast("Connection request was rejected in MetaMask.", "danger");
      }
      throw new Error(friendlyMsg);
    }
  },

  /**
   * Displays an accessible floating toast notification
   * @param {string} message - Text or HTML message to display
   * @param {"info"|"success"|"warning"|"danger"} [type="info"] - Notification category
   * @param {number} [duration=4000] - Display duration in milliseconds
   */
  showToast(message, type = "info", duration = 4000) {
    if (typeof document === "undefined") return;
    let container = document.getElementById("toastContainer");
    if (!container) {
      container = document.createElement("div");
      container.id = "toastContainer";
      container.className = "toast-container";
      document.body.appendChild(container);
    }
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, duration);
  },

  /**
   * Connects to the deployed ReLife contract using contract-data.js configuration.
   */
  async _attachContract() {
    const contractAddr = window.RELIFE_CONFIG?.contractAddress || window.RELIFE_CONFIG?.address;
    if (!window.RELIFE_CONFIG || !contractAddr || !window.RELIFE_CONFIG.abi) {
      console.error("RELIFE_CONFIG missing. Make sure contract-data.js is loaded.");
      this.showToast("Configuration Error: RELIFE_CONFIG missing. Make sure contract-data.js is loaded.", "danger");
      return;
    }

    if (this.signer) {
      this.contract = new ethers.Contract(
        contractAddr,
        window.RELIFE_CONFIG.abi,
        this.signer
      );
    } else if (this.provider) {
      this.contract = new ethers.Contract(
        contractAddr,
        window.RELIFE_CONFIG.abi,
        this.provider
      );
    }
  },

  _readProvider: null,

  /**
   * Returns ordered list of public Sepolia RPC endpoints (archive-capable gateways first).
   */
  getReadOnlyRpcUrls() {
    return [
      window.RELIFE_CONFIG?.readRpcUrl,
      "https://gateway.tenderly.co/public/sepolia",
      "https://sepolia.gateway.tenderly.co",
      "https://ethereum-sepolia-rpc.publicnode.com",
      "https://rpc2.sepolia.org",
    ].filter(Boolean);
  },

  /**
   * Returns a resilient read-only provider for fast blockchain reads without waiting on MetaMask.
   */
  getReadOnlyProvider() {
    if (this._readProvider) return this._readProvider;

    const endpoints = this.getReadOnlyRpcUrls();
    const primaryUrl = endpoints[0];
    try {
      this._readProvider = new ethers.JsonRpcProvider(primaryUrl, 11155111, {
        staticNetwork: ethers.Network.from(11155111)
      });
      return this._readProvider;
    } catch (_) {
      this._readProvider = new ethers.JsonRpcProvider("https://ethereum-sepolia-rpc.publicnode.com", 11155111);
      return this._readProvider;
    }
  },

  /**
   * Gets a read-only instance of the contract (works even if wallet is disconnected or MetaMask RPC is slow).
   */
  getReadOnlyContract() {
    const contractAddr = window.RELIFE_CONFIG?.contractAddress || window.RELIFE_CONFIG?.address;
    if (!window.RELIFE_CONFIG || !contractAddr || !window.RELIFE_CONFIG.abi) {
      this.showToast("Configuration Error: RELIFE_CONFIG missing. Make sure contract-data.js is loaded.", "danger");
      return null;
    }
    const readProvider = this.getReadOnlyProvider();
    return new ethers.Contract(
      contractAddr,
      window.RELIFE_CONFIG.abi,
      readProvider
    );
  },

  /**
   * Checks efficiently whether a wallet currently owns (or has incoming transfer for) any product.
   */
  async _checkUserOwnership(contract, targetAddress) {
    if (!contract || !targetAddress) {
      return { isOwner: false, ownedCount: 0, hasIncomingTransfer: false };
    }
    const targetLower = String(targetAddress).toLowerCase();
    let ownedCount = 0;
    let hasIncomingTransfer = false;

    const raceWithTimeout = (promise, ms = 4000) => {
      const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), ms));
      return Promise.race([promise, timeout]);
    };

    try {
      if (typeof contract.getProductsPaginated === "function") {
        let offset = 0;
        const pageSize = 50;
        let total = 0;

        do {
          const page = await raceWithTimeout(contract.getProductsPaginated(offset, pageSize));
          const items = page?.items || page?.[0] || [];
          total = Number(page?.total ?? page?.[1] ?? items.length);

          for (let i = 0; i < items.length; i++) {
            const ownerAddr = String(items[i]?.currentOwner || "").toLowerCase();
            if (ownerAddr === targetLower) {
              ownedCount += 1;
            }
          }
          offset += pageSize;
          if (!items.length) break;
        } while (offset < total && offset < 250);
      } else if (typeof contract.getTotalProducts === "function" && typeof contract.getProduct === "function") {
        const total = Number(await raceWithTimeout(contract.getTotalProducts()));
        const maxScan = Math.min(total, 50);
        for (let id = 1; id <= maxScan; id++) {
          const prod = await raceWithTimeout(contract.getProduct(BigInt(id)));
          if (String(prod?.currentOwner || "").toLowerCase() === targetLower) {
            ownedCount += 1;
          }
        }
      }

      // Check incoming 2-step transfer offers if no owned products yet (only if pending check available)
      if (ownedCount === 0 && typeof contract.getTotalProducts === "function" && typeof contract.getPendingOwner === "function") {
        const total = Math.min(Number(await raceWithTimeout(contract.getTotalProducts()).catch(() => 0)), 50);
        if (total > 0) {
          const checks = [];
          for (let id = 1; id <= total; id++) {
            checks.push(
              raceWithTimeout(contract.getPendingOwner(BigInt(id)))
                .then((p) => String(p || "").toLowerCase() === targetLower)
                .catch(() => false)
            );
          }
          const results = await Promise.all(checks);
          hasIncomingTransfer = results.some(Boolean);
        }
      }
    } catch (_) {
      // Fail gracefully without blocking role navigation
    }

    return {
      isOwner: ownedCount > 0 || hasIncomingTransfer,
      ownedCount,
      hasIncomingTransfer,
    };
  },

  /**
   * Queries on-chain roles & product ownership for a target address using the resilient read provider.
   * @param {string} [account] - Address to query (defaults to connected account)
   */
  async getUserRoles(account) {
    const target = account || this.account;
    const emptyState = {
      isAdmin: false,
      isManufacturer: false,
      isRepairCenter: false,
      isRecycler: false,
      isOwner: false,
      ownedCount: 0,
      hasIncomingTransfer: false,
      roles: [],
      primaryRole: "Public User",
    };

    if (!target) {
      return emptyState;
    }

    try {
      const contract = this.getReadOnlyContract();
      if (!contract) {
        return emptyState;
      }

      const DEFAULT_ADMIN_ROLE = ethers.ZeroHash;
      const MANUFACTURER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("MANUFACTURER_ROLE"));
      const REPAIR_CENTER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("REPAIR_CENTER_ROLE"));
      const RECYCLER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("RECYCLER_ROLE"));

      // 4-second timeout per role query so UI never blocks
      const queryRole = async (hash) => {
        try {
          const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 4000));
          return await Promise.race([contract.hasRole(hash, target), timeout]);
        } catch (_) {
          return false;
        }
      };

      const [isAdmin, isManufacturer, isRepairCenter, isRecycler, ownership] = await Promise.all([
        queryRole(DEFAULT_ADMIN_ROLE),
        queryRole(MANUFACTURER_ROLE),
        queryRole(REPAIR_CENTER_ROLE),
        queryRole(RECYCLER_ROLE),
        this._checkUserOwnership(contract, target),
      ]);

      const roles = [];
      if (isAdmin) roles.push("Admin");
      if (isManufacturer) roles.push("Manufacturer");
      if (isRepairCenter) roles.push("Repair Center");
      if (isRecycler) roles.push("Recycler");
      if (ownership.isOwner) roles.push("Product Owner");

      const primaryRole = roles.length > 0 ? roles.join(" / ") : "Public User";
      return {
        isAdmin,
        isManufacturer,
        isRepairCenter,
        isRecycler,
        isOwner: ownership.isOwner,
        ownedCount: ownership.ownedCount,
        hasIncomingTransfer: ownership.hasIncomingTransfer,
        roles,
        primaryRole,
      };
    } catch (_) {
      return emptyState;
    }
  },

  /**
   * Central portal access policy used across sidebar links and dashboard cards.
   */
  PORTAL_ACCESS_RULES: [
    {
      hrefMatch: "manufacturer.html",
      cardId: "cardManufacturer",
      roleKey: "isManufacturer",
      reason: "Requires MANUFACTURER_ROLE",
    },
    {
      hrefMatch: "repair.html",
      cardId: "cardRepair",
      roleKey: "isRepairCenter",
      reason: "Requires REPAIR_CENTER_ROLE",
    },
    {
      hrefMatch: "owner.html",
      cardId: "cardOwner",
      roleKey: "isOwner",
      reason: "Requires owning a product",
    },
    {
      hrefMatch: "recycler.html",
      cardId: "cardRecycler",
      roleKey: "isRecycler",
      reason: "Requires RECYCLER_ROLE",
    },
    {
      hrefMatch: "admin.html",
      cardId: "cardAdmin",
      roleKey: "isAdmin",
      reason: "Requires DEFAULT_ADMIN_ROLE",
    },
  ],

  /**
   * Shared role-aware navigation & dashboard card updater.
   * - Disconnected wallet: keeps every link/card accessible and shows "Connect wallet to see your access".
   * - Connected wallet: keeps public pages active and dims/disables restricted portals with clear reasons.
   */
  async applyRoleAwareNavigation(preloadedRoles) {
    if (typeof document === "undefined") return null;

    const target = this.account;
    const isConnected = Boolean(target);
    const rolesInfo = isConnected
      ? (preloadedRoles || (await this.getUserRoles(target)))
      : null;

    // Ensure an access hint note exists cleanly inside the sidebar profile card
    const profileCard = document.querySelector(".gd-profile-card");
    let accessNote = document.getElementById("gdNavAccessNote");
    if (!accessNote && profileCard) {
      accessNote = document.createElement("div");
      accessNote.id = "gdNavAccessNote";
      accessNote.className = "gd-nav-access-note";
      profileCard.appendChild(accessNote);
    }
    if (accessNote) {
      if (!isConnected) {
        accessNote.textContent = "Connect wallet to see your access";
      } else if (!this.isCorrectNetwork && this.chainId !== null && this.chainId !== undefined) {
        accessNote.textContent = `Role: ${rolesInfo.primaryRole} (Switch to Sepolia for writes)`;
      } else {
        accessNote.textContent = `Access: ${rolesInfo.primaryRole}`;
      }
    }

    // Bind one delegated guard handler on sidebar nav lists so disabled links explain why on click
    document.querySelectorAll(".gd-nav-list").forEach((navList) => {
      if (navList.getAttribute("data-role-guard-bound") === "1") return;
      navList.setAttribute("data-role-guard-bound", "1");
      navList.addEventListener("click", (e) => {
        const disabledLink = e.target && e.target.closest ? e.target.closest("a.gd-nav-disabled") : null;
        if (disabledLink) {
          e.preventDefault();
          const reason = disabledLink.getAttribute("data-role-reason") || "Authorized wallet role required.";
          this.showToast(`Portal locked: ${reason}`, "warning");
        }
      });
    });

    const navLinks = document.querySelectorAll(".gd-nav-link");
    navLinks.forEach((link) => {
      const href = (link.getAttribute("href") || "").toLowerCase();
      const rule = this.PORTAL_ACCESS_RULES.find((r) => href.includes(r.hrefMatch));
      const existingReason = link.querySelector(".gd-nav-reason");
      if (existingReason) existingReason.remove();

      if (!rule || !isConnected) {
        link.classList.remove("gd-nav-disabled");
        link.removeAttribute("aria-disabled");
        link.removeAttribute("data-role-reason");
        if (!rule) {
          link.setAttribute("title", "Public access (no wallet role required)");
        } else {
          link.setAttribute("title", "Connect wallet to see your access");
        }
        return;
      }

      const allowed = Boolean(rolesInfo && rolesInfo[rule.roleKey]);
      if (allowed) {
        link.classList.remove("gd-nav-disabled");
        link.removeAttribute("aria-disabled");
        link.removeAttribute("data-role-reason");
        link.setAttribute("title", "Access granted");
      } else {
        link.classList.add("gd-nav-disabled");
        link.setAttribute("aria-disabled", "true");
        link.setAttribute("data-role-reason", rule.reason);
        link.setAttribute("title", rule.reason);

        const reasonEl = document.createElement("span");
        reasonEl.className = "gd-nav-reason";
        reasonEl.textContent = rule.reason;
        link.appendChild(reasonEl);
      }
    });

    // Update dashboard portal cards when present
    this.PORTAL_ACCESS_RULES.forEach((rule) => {
      const card = document.getElementById(rule.cardId);
      if (!card) return;
      const oldLock = card.querySelector(".gd-card-lock-note");
      if (oldLock) oldLock.remove();
      const actionBtn = card.querySelector("a.btn");

      if (!isConnected) {
        card.classList.remove("gd-card-disabled");
        card.removeAttribute("title");
        if (actionBtn) {
          actionBtn.removeAttribute("aria-disabled");
          actionBtn.removeAttribute("tabindex");
          actionBtn.removeAttribute("title");
        }
        return;
      }

      const allowed = Boolean(rolesInfo && rolesInfo[rule.roleKey]);
      if (allowed) {
        card.classList.remove("gd-card-disabled");
        card.removeAttribute("title");
        if (actionBtn) {
          actionBtn.removeAttribute("aria-disabled");
          actionBtn.removeAttribute("tabindex");
          actionBtn.setAttribute("title", "Access granted");
        }
      } else {
        card.classList.add("gd-card-disabled");
        card.setAttribute("title", rule.reason);
        if (actionBtn) {
          actionBtn.setAttribute("aria-disabled", "true");
          actionBtn.setAttribute("tabindex", "-1");
          actionBtn.setAttribute("title", rule.reason);
          const lockNote = document.createElement("div");
          lockNote.className = "gd-card-lock-note";
          lockNote.textContent = rule.reason;
          actionBtn.parentNode.insertBefore(lockNote, actionBtn);
        }
      }
    });

    return rolesInfo;
  },

  /**
   * Updates the role badge in the navigation header across all portals.
   */
  async updateHeaderRoleBadge(account, preloadedRoles) {
    const target = account || this.account;
    const badgeEl = document.getElementById("headerRoleBadge") || document.getElementById("userRoleBadge");
    if (!badgeEl) return;

    if (!target) {
      badgeEl.style.display = "none";
      return;
    }

    badgeEl.style.display = "inline-flex";
    badgeEl.style.alignItems = "center";
    badgeEl.className = "badge";
    badgeEl.style.fontSize = "0.78rem";
    badgeEl.style.padding = "0.3rem 0.65rem";
    badgeEl.style.fontWeight = "600";
    badgeEl.style.borderRadius = "9999px";

    const { isAdmin, isManufacturer, isRepairCenter, isRecycler, isOwner } =
      preloadedRoles || (await this.getUserRoles(target));

    if (isAdmin) {
      badgeEl.style.background = "linear-gradient(135deg, #f59e0b, #d97706)";
      badgeEl.style.color = "#ffffff";
      badgeEl.innerHTML = "👑 Admin";
    } else if (isManufacturer) {
      badgeEl.style.background = "linear-gradient(135deg, #0284c7, #0369a1)";
      badgeEl.style.color = "#ffffff";
      badgeEl.innerHTML = "🏭 Manufacturer";
    } else if (isRepairCenter) {
      badgeEl.style.background = "linear-gradient(135deg, #ea580c, #c2410c)";
      badgeEl.style.color = "#ffffff";
      badgeEl.innerHTML = "🔧 Repair Center";
    } else if (isRecycler) {
      badgeEl.style.background = "linear-gradient(135deg, #10b981, #059669)";
      badgeEl.style.color = "#ffffff";
      badgeEl.innerHTML = "♻️ Recycler";
    } else if (isOwner) {
      badgeEl.style.background = "linear-gradient(135deg, #8b5cf6, #6d28d9)";
      badgeEl.style.color = "#ffffff";
      badgeEl.innerHTML = "📦 Product Owner";
    } else {
      badgeEl.style.background = "rgba(148, 163, 184, 0.18)";
      badgeEl.style.color = "#cbd5e1";
      badgeEl.style.border = "1px solid rgba(148, 163, 184, 0.3)";
      badgeEl.innerHTML = "👤 Public User";
    }
  },

  /**
   * Standardized component rendering an informative "Access Denied" state.
   * Displays the connected address (short), required role, real admin address, clear steps, and copy button.
   */
  renderAccessDeniedCard(containerOrId, { requiredRoleName, requiredRoleCode, userAddress, adminAddress }) {
    const el = typeof containerOrId === "string" ? document.getElementById(containerOrId) : containerOrId;
    if (!el) return;

    const user = userAddress || this.account || "0x0000...0000";
    const shortUser = user.length > 10 ? `${user.slice(0, 6)}...${user.slice(-4)}` : user;
    const admin = adminAddress || window.RELIFE_CONFIG?.deployer || "0xd75dC45aEDDa24Bc3d3e92B03D75b828f473530E";
    const shortAdmin = admin.length > 10 ? `${admin.slice(0, 6)}...${admin.slice(-4)}` : admin;

    el.innerHTML = `
      <div class="card access-denied-box" style="border: 1px solid var(--danger); background: rgba(239, 68, 68, 0.06); padding: 2rem 1.5rem; text-align: center; border-radius: var(--radius-lg); margin-bottom: 2rem;">
        <div style="font-size: 2.5rem; margin-bottom: 0.5rem;">🚫</div>
        <h2 style="color: var(--danger); font-size: 1.35rem; margin-bottom: 0.5rem; font-weight: 700;">
          Access Denied: ${requiredRoleName || "Authorized Role Required"}
        </h2>
        <p style="color: var(--text-muted); max-width: 640px; margin: 0 auto 1.25rem auto; font-size: 0.95rem; line-height: 1.5;">
          Connected wallet <code style="color: #f1f5f9; background: rgba(15, 23, 42, 0.8); padding: 0.25rem 0.55rem; border-radius: 4px; font-weight: 600; font-size: 0.88rem;">${shortUser}</code> does not hold the <strong>${requiredRoleCode || requiredRoleName}</strong> on the ReLife Sepolia contract.
        </p>

        <div style="display: flex; justify-content: center; gap: 0.75rem; margin-bottom: 1.5rem; flex-wrap: wrap;">
          <button type="button" class="btn btn-outline btn-copy-my-address" style="padding: 0.45rem 1.1rem; font-size: 0.85rem; display: inline-flex; align-items: center; gap: 0.35rem;">
            📋 Copy My Address
          </button>
        </div>

        <div style="background: rgba(15, 23, 42, 0.75); border: 1px solid var(--dark-border); border-radius: var(--radius-md); max-width: 640px; margin: 0 auto; padding: 1.25rem; text-align: left; font-size: 0.875rem;">
          <div style="font-weight: 600; color: #f8fafc; margin-bottom: 0.65rem; display: flex; align-items: center; gap: 0.4rem;">
            <span>💡 How to Get Access (Onboarding Steps):</span>
          </div>
          <ol style="margin: 0; padding-left: 1.25rem; color: #cbd5e1; line-height: 1.7;">
            <li>Click <strong>Copy My Address</strong> above to copy your full address to your clipboard.</li>
            <li>Send your address to the contract administrator:
              <div style="margin: 0.35rem 0; display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
                <code style="color: #38bdf8; background: rgba(2, 132, 199, 0.15); padding: 0.2rem 0.45rem; border-radius: 4px; font-size: 0.82rem; word-break: break-all;">${shortAdmin}</code>
                <button type="button" class="btn btn-secondary btn-copy-admin-address" style="padding: 0.2rem 0.6rem; font-size: 0.75rem;">Copy Admin</button>
                <a href="https://sepolia.etherscan.io/address/${admin}" target="_blank" style="color: #94a3b8; font-size: 0.75rem; text-decoration: underline;">View on Etherscan &nearr;</a>
              </div>
            </li>
            <li>Ask the administrator to grant your wallet the <strong>${requiredRoleCode || requiredRoleName}</strong> via the <a href="admin.html" style="color: var(--primary); text-decoration: underline;">Admin Portal</a> or the <code>grantRoles.js</code> CLI script.</li>
            <li>Once granted on Sepolia, simply refresh this page or re-select your account in MetaMask!</li>
          </ol>
        </div>
      </div>
    `;

    el.style.display = "block";

    const copyUserBtn = el.querySelector(".btn-copy-my-address");
    if (copyUserBtn) {
      copyUserBtn.addEventListener("click", () => {
        navigator.clipboard.writeText(user).then(() => {
          copyUserBtn.textContent = "✅ Address Copied!";
          setTimeout(() => {
            copyUserBtn.textContent = "📋 Copy My Address";
          }, 2500);
        });
      });
    }

    const copyAdminBtn = el.querySelector(".btn-copy-admin-address");
    if (copyAdminBtn) {
      copyAdminBtn.addEventListener("click", () => {
        navigator.clipboard.writeText(admin).then(() => {
          copyAdminBtn.textContent = "✅ Copied!";
          setTimeout(() => {
            copyAdminBtn.textContent = "Copy Admin";
          }, 2000);
        });
      });
    }
  },

  /**
   * Resolves the single centralized API base URL for backend communication.
   * - When running on localhost / 127.0.0.1, routes to http://localhost:5000.
   * - In production (Vercel), routes to window.API_BASE_URL or window.RELIFE_CONFIG.apiBase (Render).
   */
  getApiBase() {
    if (typeof window !== "undefined" && window.location) {
      const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
      if (isLocalhost) {
        return window.location.origin.includes("5000")
          ? window.location.origin
          : "http://localhost:5000";
      }
      if (window.API_BASE_URL) {
        return window.API_BASE_URL.replace(/\/+$/, "");
      }
      if (window.RELIFE_CONFIG && window.RELIFE_CONFIG.apiBase) {
        return window.RELIFE_CONFIG.apiBase.replace(/\/+$/, "");
      }
    }
    return "http://localhost:5000";
  },

  /**
   * Executes fetch() with an AbortController timeout so requests never hang indefinitely.
   */
  async fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    try {
      const res = await fetch(url, {
        ...options,
        signal: controller ? controller.signal : options.signal,
      });
      if (timer) clearTimeout(timer);
      return res;
    } catch (err) {
      if (timer) clearTimeout(timer);
      if (err && err.name === "AbortError") {
        const timeoutErr = new Error(
          `Request timed out after ${Math.max(1, Math.round(timeoutMs / 1000))}s. The service may be busy or waking up.`
        );
        timeoutErr.isTimeout = true;
        throw timeoutErr;
      }
      const netErr = new Error(
        `Network request could not reach the server. Please check your internet connection or try again.`
      );
      netErr.isNetworkError = true;
      throw netErr;
    }
  },

  /**
   * Toggles a visible inline loading spinner and text on any button cleanly.
   */
  setButtonLoading(btn, isLoading, loadingLabel = "Loading...") {
    if (!btn) return;
    if (isLoading) {
      if (!btn.getAttribute("data-orig-label")) {
        btn.setAttribute("data-orig-label", btn.textContent || "");
      }
      btn.disabled = true;
      btn.textContent = "";
      const spinner = document.createElement("span");
      spinner.className = "gd-inline-spinner";
      spinner.setAttribute("aria-hidden", "true");
      btn.appendChild(spinner);
      btn.appendChild(document.createTextNode(loadingLabel));
    } else {
      btn.disabled = false;
      const orig = btn.getAttribute("data-orig-label");
      if (orig !== null) {
        btn.textContent = orig;
      }
    }
  },

  /**
   * Ensures a clear wrong-network notice with a "Switch to Sepolia" button appears whenever needed.
   */
  renderWrongNetworkBanner(anchorContainerOrId) {
    if (typeof document === "undefined") return;
    const isWrong = Boolean(this.account && this.chainId !== null && this.chainId !== undefined && !this.isCorrectNetwork);

    let banner = document.getElementById("wrongNetworkAlert") || document.getElementById("globalWrongNetworkBanner");
    if (!banner && anchorContainerOrId) {
      const container = typeof anchorContainerOrId === "string"
        ? document.getElementById(anchorContainerOrId)
        : anchorContainerOrId;
      if (container && container.parentNode) {
        banner = document.createElement("div");
        banner.id = "globalWrongNetworkBanner";
        banner.className = "alert alert-warning";
        banner.style.cssText = "border-radius: 16px; margin-bottom: 1rem; display: none; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap;";

        const msgSpan = document.createElement("span");
        msgSpan.textContent = "Wrong network detected. Please switch MetaMask to Ethereum Sepolia Testnet (Chain ID 11155111).";

        const swBtn = document.createElement("button");
        swBtn.type = "button";
        swBtn.className = "btn btn-secondary";
        swBtn.textContent = "Switch to Sepolia";
        swBtn.addEventListener("click", async () => {
          this.setButtonLoading(swBtn, true, "Switching...");
          try {
            await this.switchToSepolia();
          } catch (err) {
            this.showToast(this.parseError(err), "danger");
          } finally {
            this.setButtonLoading(swBtn, false);
          }
        });

        banner.appendChild(msgSpan);
        banner.appendChild(swBtn);
        container.parentNode.insertBefore(banner, container);
      }
    }

    if (banner) {
      banner.style.display = isWrong ? "flex" : "none";
    }
  },

  /**
   * Renders a plain-language failure notice with a Retry button inside a status box.
   */
  renderRetryBanner(statusCardEl, statusMessageEl, message, onRetry) {
    if (!statusMessageEl) return;
    if (statusCardEl) {
      statusCardEl.style.display = "block";
      statusCardEl.className = "alert alert-danger";
    }
    statusMessageEl.textContent = "";
    const wrap = document.createElement("div");
    wrap.className = "gd-wakeup-box";

    const msgP = document.createElement("div");
    msgP.textContent = message;
    wrap.appendChild(msgP);

    if (typeof onRetry === "function") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gd-retry-btn";
      btn.textContent = "Retry";
      btn.addEventListener("click", () => onRetry());
      wrap.appendChild(btn);
    }
    statusMessageEl.appendChild(wrap);
  },

  /**
   * Pings the backend /api/health endpoint with up to a 60-second timeout and exponential backoff.
   * Shows a live countdown ("The server is waking up, this can take up to a minute...") and
   * renders an optional progress bar / Retry button when a DOM container is supplied.
   */
  async waitForBackend(onProgress = () => {}, timeoutMs = 60000, options = {}) {
    const apiBase = this.getApiBase();
    const startTime = Date.now();
    const probeTimeoutMs = options.probeTimeoutMs || 5000;
    const baseDelayMs = options.backoffBaseMs || 2000;
    let attempt = 0;
    let lastErrorType = "network";

    const emitCountdown = (pct, text) => {
      if (typeof onProgress === "function") {
        onProgress(text, pct);
      }
      if (options.containerEl && typeof document !== "undefined") {
        const box = options.containerEl;
        box.textContent = "";
        const wrap = document.createElement("div");
        wrap.className = "gd-wakeup-box";

        const label = document.createElement("div");
        const sp = document.createElement("span");
        sp.className = "gd-inline-spinner";
        label.appendChild(sp);
        label.appendChild(document.createTextNode(text));
        wrap.appendChild(label);

        const bar = document.createElement("div");
        bar.className = "gd-wakeup-bar";
        const fill = document.createElement("div");
        fill.className = "gd-wakeup-fill";
        fill.style.width = `${Math.max(8, Math.min(100, pct))}%`;
        bar.appendChild(fill);
        wrap.appendChild(bar);
        box.appendChild(wrap);
      }
    };

    while (Date.now() - startTime < timeoutMs) {
      attempt += 1;
      const elapsedMs = Date.now() - startTime;
      const remainingSec = Math.max(0, Math.ceil((timeoutMs - elapsedMs) / 1000));
      const pct = Math.min(95, Math.round((elapsedMs / timeoutMs) * 100));

      if (attempt > 1 || elapsedMs >= 1500) {
        emitCountdown(
          pct,
          `The server is waking up, this can take up to a minute... (${remainingSec}s remaining, attempt #${attempt})`
        );
      } else {
        emitCountdown(5, "Connecting to backend service...");
      }

      try {
        const res = await this.fetchWithTimeout(
          `${apiBase}/api/health`,
          { method: "GET", headers: { Accept: "application/json" } },
          probeTimeoutMs
        );

        if (res.status === 200) {
          const data = await res.json().catch(() => ({}));
          return { ok: true, status: 200, data, awake: true };
        }
        return { ok: true, status: res.status, awake: true };
      } catch (err) {
        lastErrorType = err && err.isTimeout ? "timeout" : "network";
      }

      const elapsedAfter = Date.now() - startTime;
      if (elapsedAfter >= timeoutMs) break;

      // Exponential backoff (2s, 4s, 8s, capped at 10s) clamped cleanly to remaining timeout budget
      const backoffDelay = Math.min(
        baseDelayMs * Math.pow(2, attempt - 1),
        10000,
        Math.max(0, timeoutMs - elapsedAfter)
      );
      if (backoffDelay <= 0) break;

      await new Promise((r) => setTimeout(r, backoffDelay));
    }

    const finalMsg =
      lastErrorType === "timeout"
        ? "The server took too long to respond while waking up (60s timeout). Please check your connection and click Retry."
        : "Unable to reach the backend server right now. It may still be starting on Render — click Retry in a moment.";

    if (options.containerEl && typeof options.onRetry === "function") {
      this.renderRetryBanner(options.statusCardEl, options.containerEl, finalMsg, options.onRetry);
    }

    const wakeErr = new Error(finalMsg);
    wakeErr.isBackendTimeout = true;
    wakeErr.canRetry = true;
    throw wakeErr;
  },

  /**
   * Requests network switch to Sepolia or Localhost if needed.
   */
  async switchToSepolia() {
    const rawProvider = this.rawProvider || this.getEthereumProvider();
    if (!rawProvider || !rawProvider.request) {
      throw new Error("No Ethereum provider available to switch networks.");
    }
    try {
      await rawProvider.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: "0xaa36a7" }], // 11155111 in hex
      });
    } catch (switchError) {
      // 4902 indicates chain has not been added to MetaMask
      if (
        switchError.code === 4902 ||
        switchError.data?.originalError?.code === 4902 ||
        switchError.message?.includes("Unrecognized chain ID")
      ) {
        await rawProvider.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: "0xaa36a7",
              chainName: "Sepolia Testnet",
              rpcUrls: [
                "https://ethereum-sepolia-rpc.publicnode.com",
                "https://rpc2.sepolia.org",
                "https://rpc.sepolia.org"
              ],
              nativeCurrency: { name: "Sepolia ETH", symbol: "SEP", decimals: 18 },
              blockExplorerUrls: ["https://sepolia.etherscan.io"],
            },
          ],
        });
      } else {
        throw switchError;
      }
    }

    // Refresh state after successful switch
    try {
      const updatedHex = await rawProvider.request({ method: "eth_chainId" });
      this.chainId = updatedHex;
      if (this.rawProvider) {
        this.provider = new ethers.BrowserProvider(this.rawProvider);
        if (this.account) {
          this.signer = await this.provider.getSigner();
          await this._attachContract();
        }
      }
      this._notifyListeners("chainChanged", this.chainId);
    } catch (_) {}
  },

  /**
   * Decodes confusing Web3/MetaMask/RPC errors into friendly plain-English messages.
   * @param {Error|Object} err - The error caught from an ethers call or transaction.
   * @returns {string} Human-readable friendly error message.
   */
  parseError(err) {
    if (!err) return "Something went wrong. Please try again.";

    const rawMsg = String(err.reason || err.shortMessage || err.data?.message || err.message || "");
    const lower = rawMsg.toLowerCase();

    // Missing MetaMask
    if (lower.includes("metamask") && (lower.includes("not detected") || lower.includes("not installed") || lower.includes("missing"))) {
      return "MetaMask is not installed. Please install the MetaMask extension from https://metamask.io/download/ to continue.";
    }

    // Wrong network
    if (lower.includes("wrong network") || lower.includes("chain mismatch") || (lower.includes("network") && lower.includes("11155111"))) {
      return "Wrong network selected in MetaMask. Please click 'Switch to Sepolia' to continue.";
    }

    // User cancelled / rejected in MetaMask
    if (err.code === 4001 || err.code === "ACTION_REJECTED" || lower.includes("user rejected") || lower.includes("rejected")) {
      return "Request cancelled in MetaMask. Click the button again whenever you're ready to approve.";
    }

    // MetaMask request already pending (-32002)
    if (err.code === -32002 || lower.includes("already pending")) {
      return "A MetaMask popup is already open. Click the MetaMask extension icon in your browser toolbar to approve it.";
    }

    // Insufficient gas or funds
    if (err.code === "INSUFFICIENT_FUNDS" || lower.includes("insufficient funds")) {
      return "Insufficient Sepolia ETH in your wallet to pay for gas fees. Get free test ETH from a Sepolia faucet.";
    }

    // Contract paused
    if (rawMsg.includes("EnforcedPause") || lower.includes("paused")) {
      return "Contract is Paused: Writes are temporarily paused by administrators. Public verification still works normally.";
    }

    // IPFS gateway timeout / unreachable
    if (lower.includes("ipfs") && (lower.includes("timeout") || lower.includes("slow") || lower.includes("unreachable") || lower.includes("gateway"))) {
      return "IPFS gateway is slow or unreachable right now. Please click Retry in a moment.";
    }

    // Request timeouts / backend cold start
    if (err.isTimeout || err.name === "AbortError" || lower.includes("timed out")) {
      return "The request timed out before receiving a response. Please try again.";
    }

    // Custom contract revert decoding
    if (rawMsg.includes("AccessControlUnauthorizedAccount")) {
      return "Access Denied: Your connected wallet does not hold the required role for this action.";
    }
    if (rawMsg.includes("ReLife__CannotRevokeLastAdmin")) {
      return "Action Blocked: You cannot remove the last administrator account. Add another admin first.";
    }
    if (rawMsg.includes("ReLife__SerialAlreadyExists")) {
      return "Duplicate Serial Number: A product passport with this serial number is already registered.";
    }
    if (rawMsg.includes("ReLife__ProductNotFound")) {
      return "Product Not Found: No product passport exists for this ID on Sepolia.";
    }
    if (rawMsg.includes("ReLife__NotProductOwner")) {
      return "Permission Denied: Only the current product owner can initiate a transfer.";
    }
    if (rawMsg.includes("ReLife__ProductAlreadyRecycled")) {
      return "Product Recycled: This product has been permanently decommissioned and can no longer be modified.";
    }
    if (rawMsg.includes("ReLife__ZeroAddress")) {
      return "Invalid Address: Please enter a valid Ethereum wallet address (not 0x000...).";
    }
    if (rawMsg.includes("ReLife__CannotTransferToSelf")) {
      return "Invalid Recipient: You cannot transfer ownership to your own wallet address.";
    }
    if (rawMsg.includes("ReLife__InvalidWarrantyExpiry")) {
      return "Invalid Warranty Date: Warranty expiration must be set to a future date.";
    }
    if (rawMsg.includes("ReLife__EmptyString")) {
      return "Missing Field: One or more required text fields were left blank.";
    }
    if (rawMsg.includes("ReLife__InvalidStatusTransition")) {
      return "Invalid Status Change: That status transition is not allowed from the product's current state.";
    }
    if (rawMsg.includes("ReLife__UnauthorizedStatusUpdater")) {
      return "Permission Denied: Your wallet is not authorized to update this product's status.";
    }
    if (rawMsg.includes("ReLife__ProductInRepair")) {
      return "In Repair: Ownership transfers are locked while the product is marked In Repair.";
    }

    // Strip raw stack lines, hex calldata blobs, and JSON-RPC wrappers
    if (rawMsg && !rawMsg.includes("\n    at ") && rawMsg.length <= 220 && !rawMsg.includes('{"')) {
      return rawMsg;
    }
    return "The operation could not be completed. Please check your Sepolia connection and try again.";
  },

  /**
   * Converts an Ethers v6 Result or raw product struct into a clean, safe JavaScript object.
   * Converts BigInts to Number/String, formats dates, and safely handles strings.
   * @param {Object|Array} raw - The raw product returned by getProduct, getProductBySerial, or an event.
   * @returns {Object} Clean JS object with safe primitive types.
   */
  formatProduct(raw) {
    if (!raw) return null;

    // Helper to safely extract BigInt or Number to primitive Number
    const toNumber = (val) => {
      if (val === undefined || val === null) return 0;
      if (typeof val === "bigint") return Number(val);
      if (typeof val === "number") return val;
      const parsed = Number(val);
      return isNaN(parsed) ? 0 : parsed;
    };

    // Helper to safely resolve a string, guarding against Ethers Indexed objects, Proxies, and undefined
    const toStringSafe = (val) => {
      if (val === undefined || val === null) return "";
      if (typeof val === "string") return val;
      if (val && typeof val === "object") {
        // Guard against Ethers Indexed topic objects from event logs
        if (val._isIndexed && val.hash) return String(val.hash);
        if (typeof val.toString === "function" && val.toString !== Object.prototype.toString) {
          return val.toString();
        }
      }
      return String(val);
    };

    // Support both named struct keys and numeric positional indices
    const idNum = toNumber(raw.id !== undefined ? raw.id : raw[0]);
    const serialStr = toStringSafe(raw.serialNumber !== undefined ? raw.serialNumber : raw[1]);
    const modelStr = toStringSafe(raw.modelName !== undefined ? raw.modelName : raw[2]);
    const brandStr = toStringSafe(raw.brand !== undefined ? raw.brand : raw[3]);
    const mfgAddr = toStringSafe(raw.manufacturer !== undefined ? raw.manufacturer : raw[4]);
    const ownerAddr = toStringSafe(raw.currentOwner !== undefined ? raw.currentOwner : raw[5]);
    const mfgTime = toNumber(raw.manufacturingTimestamp !== undefined ? raw.manufacturingTimestamp : raw[6]);
    const metaUri = toStringSafe(raw.metadataURI !== undefined ? raw.metadataURI : raw[7]);
    const recycled = Boolean(raw.isRecycled !== undefined ? raw.isRecycled : raw[8]);

    const STATUS_MAP = ["Manufactured", "Sold", "InRepair", "Recycled"];
    const statusVal = toNumber(raw.status !== undefined ? raw.status : raw[9]);
    const statusName = STATUS_MAP[statusVal] || (recycled ? "Recycled" : "Manufactured");

    return {
      id: idNum,
      idStr: idNum.toString(),
      serialNumber: serialStr,
      modelName: modelStr,
      brand: brandStr,
      displayName: brandStr ? `${brandStr} ${modelStr}`.trim() : modelStr,
      manufacturer: mfgAddr,
      currentOwner: ownerAddr,
      manufacturingTimestamp: mfgTime,
      date: mfgTime > 0 ? new Date(mfgTime * 1000) : null,
      formattedDate: mfgTime > 0 ? new Date(mfgTime * 1000).toLocaleDateString() : "N/A",
      formattedDateTime: mfgTime > 0 ? new Date(mfgTime * 1000).toLocaleString() : "N/A",
      metadataURI: metaUri,
      isRecycled: recycled,
      status: statusVal,
      statusName: statusName,
    };
  },

  /**
   * Converts an on-chain Warranty struct and expiry flag into a clean, safe JavaScript object.
   * Safely parses BigInt values to primitive numbers.
   * Strictly prevents "[object Object]", "undefined", and "NaN".
   * @param {Object|Array} warranty - The warranty struct from getWarranty(productId)
   * @param {boolean} isExpired - The isExpired boolean returned by getWarranty(productId)
   * @returns {Object} Safe JS object with formatted strings and status badges
   */
  formatWarranty(warranty, isExpired = false) {
    if (!warranty) {
      return {
        hasWarranty: false,
        isValid: false,
        isExpired: false,
        daysLeft: 0,
        badgeHtml: '<span class="badge badge-secondary" style="background:rgba(255,255,255,0.08);">No Warranty</span>',
        statusText: "No Warranty",
        badgeClass: "badge-secondary",
        coverage: "None",
        startDateFormatted: "N/A",
        endDateFormatted: "N/A",
        termsUri: "",
      };
    }

    const toNumber = (val) => {
      if (val === undefined || val === null) return 0;
      if (typeof val === "bigint") return Number(val);
      if (typeof val === "number") return val;
      const parsed = Number(val);
      return isNaN(parsed) ? 0 : parsed;
    };

    const toStringSafe = (val) => {
      if (val === undefined || val === null) return "";
      if (typeof val === "string") return val;
      return String(val);
    };

    // Support both named properties and positional indices
    const startTs = toNumber(warranty.warrantyStart !== undefined ? warranty.warrantyStart : warranty[0]);
    const endTs = toNumber(warranty.warrantyEnd !== undefined ? warranty.warrantyEnd : (warranty.expiryTimestamp !== undefined ? warranty.expiryTimestamp : warranty[1]));
    const coverage = toStringSafe(warranty.warrantyType !== undefined ? warranty.warrantyType : warranty[3]) || "Standard Warranty";
    const termsUri = toStringSafe(warranty.termsUri !== undefined ? warranty.termsUri : warranty[4]);
    const isActive = Boolean(warranty.isActive !== undefined ? warranty.isActive : warranty[5]);

    if (!isActive || endTs === 0) {
      return {
        hasWarranty: false,
        isValid: false,
        isExpired: false,
        daysLeft: 0,
        badgeHtml: '<span class="badge badge-secondary" style="background:rgba(255,255,255,0.08);">No Warranty</span>',
        statusText: "No Warranty",
        badgeClass: "badge-secondary",
        coverage: "None",
        startDateFormatted: "N/A",
        endDateFormatted: "N/A",
        termsUri: "",
      };
    }

    const nowTs = Math.floor(Date.now() / 1000);
    const expired = Boolean(isExpired || (nowTs >= endTs));
    const secondsRemaining = Math.max(0, endTs - nowTs);
    const daysLeft = Math.ceil(secondsRemaining / 86400);

    const startDateFormatted = startTs > 0 ? new Date(startTs * 1000).toLocaleDateString() : "Registration Date";
    const endDateFormatted = endTs > 0 ? new Date(endTs * 1000).toLocaleDateString() : "N/A";

    let statusText = "";
    let badgeClass = "";

    if (expired) {
      statusText = "Expired";
      badgeClass = "badge-danger";
    } else {
      statusText = `Valid (${daysLeft} day${daysLeft === 1 ? "" : "s"} left)`;
      badgeClass = "badge-success";
    }

    const badgeHtml = `<span class="badge ${badgeClass}">${statusText}</span>`;

    return {
      hasWarranty: true,
      isValid: !expired,
      isExpired: expired,
      daysLeft,
      badgeHtml,
      statusText,
      badgeClass,
      coverage,
      startDateFormatted,
      endDateFormatted,
      termsUri,
    };
  },

  /**
   * Internal cache for block timestamps to minimize redundant RPC roundtrips.
   */
  _blockTimestampCache: new Map(),

  /**
   * Resolves the timestamp for a given block number using in-memory caching.
   * @param {number} blockNumber Block number.
   * @param {Object} [provider] Provider instance.
   * @returns {Promise<number>} UNIX timestamp in seconds.
   */
  async getBlockTimestamp(blockNumber, provider) {
    if (!blockNumber || blockNumber <= 0) return 0;
    if (this._blockTimestampCache.has(blockNumber)) {
      return this._blockTimestampCache.get(blockNumber);
    }
    const resolvedProvider = provider || this.provider || this.getReadOnlyProvider();
    if (!resolvedProvider) return 0;
    try {
      const block = await resolvedProvider.getBlock(blockNumber);
      const ts = block ? Number(block.timestamp) : 0;
      this._blockTimestampCache.set(blockNumber, ts);
      return ts;
    } catch (_) {
      return 0;
    }
  },

  /**
   * Resolves the latest block number by rotating across available RPC providers with timeouts.
   */
  async getLatestBlockResilient(minFallbackBlock = 12300951, primaryProvider = null) {
    const candidates = [];
    if (primaryProvider && typeof primaryProvider.getBlockNumber === "function") {
      candidates.push(primaryProvider);
    }
    const readProv = this.getReadOnlyProvider?.();
    if (readProv && readProv !== primaryProvider) {
      candidates.push(readProv);
    }

    const tryProvider = async (prov) => {
      const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("getBlockNumber timeout")), 6000));
      const num = Number(await Promise.race([prov.getBlockNumber(), timeout]));
      if (Number.isFinite(num) && num >= Number(minFallbackBlock || 0)) {
        return num;
      }
      throw new Error("Invalid or lagging block height");
    };

    for (const prov of candidates) {
      try {
        return await tryProvider(prov);
      } catch (_) {}
    }

    const urls = this.getReadOnlyRpcUrls();
    const chainId = Number(window.RELIFE_CONFIG?.chainId || this.SEPOLIA_CHAIN_ID);
    for (const url of urls) {
      try {
        const prov = new ethers.JsonRpcProvider(url, chainId, {
          staticNetwork: ethers.Network.from(chainId),
        });
        return await tryProvider(prov);
      } catch (_) {}
    }

    return Math.max(Number(minFallbackBlock || 12300951), 12300951) + 50000;
  },

  /**
   * Queries hasRole() reliably across primary contract and fallback Sepolia RPCs.
   */
  async hasRoleResilient(contract, roleHash, account) {
    const raceCall = async (c) => {
      const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("hasRole timeout")), 5000));
      return Boolean(await Promise.race([c.hasRole(roleHash, account), timeout]));
    };

    if (contract && typeof contract.hasRole === "function") {
      try {
        return await raceCall(contract);
      } catch (_) {}
    }

    const contractAddr = window.RELIFE_CONFIG?.contractAddress || window.RELIFE_CONFIG?.address;
    const contractAbi = window.RELIFE_CONFIG?.abi;
    const chainId = Number(window.RELIFE_CONFIG?.chainId || this.SEPOLIA_CHAIN_ID);
    if (contractAddr && contractAbi) {
      for (const url of this.getReadOnlyRpcUrls()) {
        try {
          const prov = new ethers.JsonRpcProvider(url, chainId, {
            staticNetwork: ethers.Network.from(chainId),
          });
          const fallbackContract = new ethers.Contract(contractAddr, contractAbi, prov);
          return await raceCall(fallbackContract);
        } catch (_) {}
      }
    }
    return false;
  },

  /**
   * Queries contract event logs in batches of block ranges to respect RPC rate limits,
   * with per-batch retries and fallback Sepolia RPC rotation on pruned history / log limits.
   * Automatically starts from RELIFE_CONFIG.deploymentBlock (default 12300951) rather than block 0.
   * @param {Object} contract Ethers Contract instance.
   * @param {Object} filter Ethers event filter.
   * @param {number} [fromBlock] Starting block number.
   * @param {number|string} [toBlock] Ending block number.
   * @param {number} [batchSize=2000] Maximum block range per eth_getLogs RPC call.
   * @param {Object} [options] Optional flags: { strict: false, maxRetries: 2 }
   * @returns {Promise<Array>} Array of merged event logs.
   */
  async queryFilterBatched(contract, filter, fromBlock, toBlock, batchSize = 2000, options = {}) {
    if (!contract || typeof contract.queryFilter !== "function") {
      return [];
    }

    const strict = Boolean(options && options.strict);
    const maxRetries = options && typeof options.maxRetries === "number" ? options.maxRetries : 2;
    const provider = contract.runner?.provider || this.provider || this.getReadOnlyProvider();

    // Helper: query a single block range with retries and bounded timeout
    const runChunkWithRetry = async (targetContract, f, startB, endB) => {
      let lastErr = null;
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("eth_getLogs timeout")), 8000));
          return await Promise.race([targetContract.queryFilter(f, startB, endB), timeout]);
        } catch (err) {
          lastErr = err;
          if (attempt < maxRetries) {
            await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
          }
        }
      }
      throw lastErr;
    };

    // Query across a given contract/provider in fixed-size block batches
    const queryAllBatchesOn = async (targetContract, startB, endB) => {
      const collected = [];
      for (let currentFrom = startB; currentFrom <= endB; currentFrom += batchSize) {
        const currentTo = Math.min(currentFrom + batchSize - 1, endB);
        const events = await runChunkWithRetry(targetContract, filter, currentFrom, currentTo);
        if (Array.isArray(events) && events.length > 0) {
          collected.push(...events);
        }
      }
      return collected;
    };

    // 1. Resolve fromBlock starting cleanly at canonical deploymentBlock (12300951), never arbitrary block 0
    const rawFrom = fromBlock !== undefined && fromBlock !== null
      ? Number(fromBlock)
      : Number(window.RELIFE_CONFIG?.deploymentBlock || this.CANONICAL_DEPLOYMENT_BLOCK || 12300951);
    const startBlock = Number.isFinite(rawFrom) && rawFrom > 0 ? rawFrom : 12300951;

    // 2. Resolve toBlock reliably across RPC endpoints
    let endBlock = toBlock;
    if (endBlock === undefined || endBlock === null || endBlock === "latest") {
      endBlock = await this.getLatestBlockResilient(startBlock, provider);
    } else {
      endBlock = Number(endBlock);
    }

    if (startBlock > endBlock) {
      return [];
    }

    // 3. Try primary contract first (small range or full batch loop)
    let primaryErr = null;
    try {
      if ((endBlock - startBlock) <= batchSize) {
        return await runChunkWithRetry(contract, filter, startBlock, endBlock);
      }
      return await queryAllBatchesOn(contract, startBlock, endBlock);
    } catch (err) {
      primaryErr = err;
      console.warn("Primary queryFilterBatched error:", err.message || err);
    }

    // 4. On Sepolia, rotate through fallback public RPCs (handles MetaMask/PublicNode pruned history)
    const targetChain = Number(window.RELIFE_CONFIG?.chainId || this.SEPOLIA_CHAIN_ID);
    const contractAddr = window.RELIFE_CONFIG?.contractAddress || window.RELIFE_CONFIG?.address;
    const contractAbi = window.RELIFE_CONFIG?.abi;

    if (targetChain === this.SEPOLIA_CHAIN_ID && contractAddr && contractAbi) {
      const rpcUrls = this.getReadOnlyRpcUrls();
      let lastRpcErr = primaryErr;
      for (let i = 0; i < rpcUrls.length; i++) {
        try {
          const fallbackProv = new ethers.JsonRpcProvider(urlFor(rpcUrls[i]), 11155111, {
            staticNetwork: ethers.Network.from(11155111),
          });
          const fallbackEnd = toBlock === undefined || toBlock === null || toBlock === "latest"
            ? await this.getLatestBlockResilient(startBlock, fallbackProv)
            : endBlock;
          const fallbackContract = new ethers.Contract(contractAddr, contractAbi, fallbackProv);
          return await queryAllBatchesOn(fallbackContract, startBlock, fallbackEnd);
        } catch (rpcErr) {
          lastRpcErr = rpcErr;
          console.warn(`Fallback RPC ${rpcUrls[i]} log query failed:`, rpcErr.message || rpcErr);
        }
      }
      if (strict && lastRpcErr) {
        throw lastRpcErr;
      }
    } else if (strict && primaryErr) {
      throw primaryErr;
    }

    return [];

    function urlFor(u) { return u; }
  },

  /**
   * Checks whether the contract is currently paused, and displays/removes a global sticky banner.
   * Can be invoked from any page with or without an active wallet connection.
   * @returns {Promise<boolean>} True if paused, false otherwise.
   */
  async checkAndRenderPauseBanner() {
    try {
      const contract = this.contract || this.getReadOnlyContract();
      if (!contract || typeof contract.paused !== "function") {
        return false;
      }

      const isPaused = await contract.paused();
      let banner = document.getElementById("globalPauseBanner");

      if (isPaused) {
        if (!banner) {
          banner = document.createElement("div");
          banner.id = "globalPauseBanner";
          banner.style.cssText = "background: linear-gradient(90deg, #b91c1c, #dc2626); color: #ffffff; padding: 0.75rem 1rem; text-align: center; font-weight: 600; font-size: 0.9rem; position: sticky; top: 0; z-index: 10000; box-shadow: 0 4px 12px rgba(220, 38, 38, 0.4); display: flex; align-items: center; justify-content: center; gap: 0.5rem;";
          banner.innerHTML = `<span>⚠️ <strong>EMERGENCY PAUSE ACTIVE:</strong> Smart contract operations are temporarily suspended by administrators. Passport verification and view functions remain accessible.</span>`;
          document.body.prepend(banner);
        } else {
          banner.style.display = "flex";
        }
      } else {
        if (banner) {
          banner.style.display = "none";
        }
      }
      return Boolean(isPaused);
    } catch (err) {
      console.warn("Pause banner check error:", err.message);
      return false;
    }
  },

  /**
   * Subscribes to wallet events (e.g., account changed, connected).
   */
  on(event, callback) {
    this.listeners.push({ event, callback });
  },

  _notifyListeners(event, data) {
    this.listeners
      .filter((l) => l.event === event)
      .forEach((l) => l.callback(data));
  },
};

if (typeof window !== "undefined") {
  window.ReLifeWallet = ReLifeWallet;
  window.formatProduct = ReLifeWallet.formatProduct;
  window.formatWarranty = ReLifeWallet.formatWarranty;
  window.queryFilterBatched = ReLifeWallet.queryFilterBatched.bind(ReLifeWallet);
  window.checkAndRenderPauseBanner = ReLifeWallet.checkAndRenderPauseBanner.bind(ReLifeWallet);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = ReLifeWallet;
}
