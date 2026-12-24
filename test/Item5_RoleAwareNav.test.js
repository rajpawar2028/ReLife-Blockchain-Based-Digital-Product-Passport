const { expect } = require("chai");
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

const ReLifeWallet = require("../frontend/js/wallet");

function createMockElement(tagName, attrs = {}) {
  const classes = new Set((attrs.className || "").split(/\s+/).filter(Boolean));
  const attrMap = { ...attrs };
  delete attrMap.className;

  const el = {
    tagName: String(tagName || "DIV").toUpperCase(),
    id: attrs.id || "",
    children: [],
    parentNode: null,
    style: {},
    listeners: {},
    _textContent: attrs.textContent || "",
    get textContent() {
      if (this.children.length === 0) return this._textContent;
      return this._textContent + this.children.map((c) => c.textContent).join("");
    },
    set textContent(v) {
      this._textContent = String(v || "");
      this.children = [];
    },
    get className() {
      return Array.from(classes).join(" ");
    },
    set className(v) {
      classes.clear();
      String(v || "").split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
    },
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
      toggle: (c, force) => {
        if (force === undefined) {
          classes.has(c) ? classes.delete(c) : classes.add(c);
        } else {
          force ? classes.add(c) : classes.delete(c);
        }
      },
    },
    setAttribute(k, v) {
      attrMap[k] = String(v);
    },
    getAttribute(k) {
      return Object.prototype.hasOwnProperty.call(attrMap, k) ? attrMap[k] : null;
    },
    removeAttribute(k) {
      delete attrMap[k];
    },
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    insertBefore(newNode, refNode) {
      newNode.parentNode = this;
      const idx = this.children.indexOf(refNode);
      if (idx === -1) this.children.push(newNode);
      else this.children.splice(idx, 0, newNode);
      return newNode;
    },
    remove() {
      if (!this.parentNode) return;
      this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
      this.parentNode = null;
    },
    querySelector(sel) {
      if (sel.startsWith(".")) {
        const cls = sel.slice(1);
        for (const c of this.children) {
          if (c.classList.contains(cls)) return c;
          const nested = c.querySelector(sel);
          if (nested) return nested;
        }
        return null;
      }
      if (sel === "a.btn") {
        return this.children.find((c) => c.tagName === "A" && c.classList.contains("btn")) || null;
      }
      return null;
    },
    addEventListener(evt, fn) {
      this.listeners[evt] = fn;
    },
  };
  return el;
}

describe("Item 5: Shared Role-Aware Navigation & Portal Gating", function () {
  let relife, admin, manufacturer, repairCenter, recycler, buyer, stranger;
  let origDoc, origWindow, origAccount, origChainId, origGetReadOnly;

  beforeEach(function () {
    admin = { address: "0xD75dC45aEDDa24Bc3d3e92B03D75b828f473530E" };
    manufacturer = { address: "0x75d9A3AfC4CfbC031991969b29fdd6F138dd24B9" };
    repairCenter = { address: "0xB21b0000000000000000000000000000000056C8" };
    recycler = { address: "0xB0D8000000000000000000000000000000008A02" };
    buyer = { address: "0x1111111111111111111111111111111111111111" };
    stranger = { address: "0x9999999999999999999999999999999999999999" };

    const ROLE_MAP = {
      [ethers.ZeroHash]: new Set([admin.address.toLowerCase()]),
      [ethers.keccak256(ethers.toUtf8Bytes("MANUFACTURER_ROLE"))]: new Set([manufacturer.address.toLowerCase()]),
      [ethers.keccak256(ethers.toUtf8Bytes("REPAIR_CENTER_ROLE"))]: new Set([repairCenter.address.toLowerCase()]),
      [ethers.keccak256(ethers.toUtf8Bytes("RECYCLER_ROLE"))]: new Set([recycler.address.toLowerCase()]),
    };

    relife = {
      hasRole: async (roleHash, account) => {
        const set = ROLE_MAP[roleHash];
        return set ? set.has(String(account).toLowerCase()) : false;
      },
      getProductsPaginated: async (offset, limit) => {
        const all = [
          {
            id: 1n,
            serialNumber: "SN-NAV-001",
            currentOwner: buyer.address,
          },
        ];
        const slice = all.slice(Number(offset), Number(offset) + Number(limit));
        return [slice, BigInt(all.length)];
      },
      getTotalProducts: async () => 1n,
      getPendingOwner: async () => ethers.ZeroAddress,
    };

    origDoc = global.document;
    origWindow = global.window;
    origAccount = ReLifeWallet.account;
    origChainId = ReLifeWallet.chainId;
    origGetReadOnly = ReLifeWallet.getReadOnlyContract;

    ReLifeWallet.getReadOnlyContract = () => relife;
  });

  afterEach(function () {
    global.document = origDoc;
    global.window = origWindow;
    ReLifeWallet.account = origAccount;
    ReLifeWallet.chainId = origChainId;
    ReLifeWallet.getReadOnlyContract = origGetReadOnly;
  });

  function setupMockDom() {
    const profileCard = createMockElement("div", { className: "gd-profile-card" });
    const navList = createMockElement("ul", { className: "gd-nav-list" });

    const navHrefs = [
      "index.html",
      "dashboard.html",
      "manufacturer.html",
      "repair.html",
      "owner.html",
      "recycler.html",
      "product.html",
      "admin.html",
    ];
    const linksByHref = {};
    for (const href of navHrefs) {
      const a = createMockElement("a", { className: "gd-nav-link", href });
      linksByHref[href] = a;
      navList.appendChild(a);
    }

    const cardsById = {};
    for (const cardId of ["cardManufacturer", "cardRepair", "cardOwner", "cardRecycler", "cardAdmin"]) {
      const card = createMockElement("div", { id: cardId, className: "gd-role-card" });
      const btn = createMockElement("a", { className: "btn btn-outline", href: "#" });
      card.appendChild(btn);
      cardsById[cardId] = card;
    }

    const allNodes = [profileCard, navList, ...Object.values(linksByHref), ...Object.values(cardsById)];

    global.document = {
      createElement: (tag) => createMockElement(tag),
      getElementById: (id) => {
        for (const n of allNodes) {
          if (n.id === id) return n;
          for (const c of n.children || []) {
            if (c.id === id) return c;
          }
        }
        return null;
      },
      querySelector: (sel) => {
        if (sel === ".gd-profile-card") return profileCard;
        return null;
      },
      querySelectorAll: (sel) => {
        if (sel === ".gd-nav-list") return [navList];
        if (sel === ".gd-nav-link") return Object.values(linksByHref);
        return [];
      },
    };
    global.window = { RELIFE_CONFIG: { chainId: 11155111 } };

    return { profileCard, navList, linksByHref, cardsById };
  }

  it("should keep all links unlocked and show 'Connect wallet to see your access' when disconnected", async function () {
    const dom = setupMockDom();
    ReLifeWallet.account = null;
    ReLifeWallet.chainId = 11155111;

    await ReLifeWallet.applyRoleAwareNavigation();

    const note = dom.profileCard.children.find((c) => c.id === "gdNavAccessNote");
    expect(note).to.exist;
    expect(note.textContent).to.equal("Connect wallet to see your access");

    for (const link of Object.values(dom.linksByHref)) {
      expect(link.classList.contains("gd-nav-disabled")).to.be.false;
      expect(link.getAttribute("aria-disabled")).to.be.null;
    }
    for (const card of Object.values(dom.cardsById)) {
      expect(card.classList.contains("gd-card-disabled")).to.be.false;
    }
  });

  it("should detect real on-chain Admin, Manufacturer, Repair Center, Recycler, and Product Owner roles", async function () {
    const adminRoles = await ReLifeWallet.getUserRoles(admin.address);
    expect(adminRoles.isAdmin).to.be.true;
    expect(adminRoles.isManufacturer).to.be.false;
    expect(adminRoles.isOwner).to.be.false;

    const mfgRoles = await ReLifeWallet.getUserRoles(manufacturer.address);
    expect(mfgRoles.isManufacturer).to.be.true;
    expect(mfgRoles.isAdmin).to.be.false;

    const repairRoles = await ReLifeWallet.getUserRoles(repairCenter.address);
    expect(repairRoles.isRepairCenter).to.be.true;

    const recRoles = await ReLifeWallet.getUserRoles(recycler.address);
    expect(recRoles.isRecycler).to.be.true;

    const buyerRoles = await ReLifeWallet.getUserRoles(buyer.address);
    expect(buyerRoles.isOwner).to.be.true;
    expect(buyerRoles.ownedCount).to.equal(1);
    expect(buyerRoles.isManufacturer).to.be.false;

    const strangerRoles = await ReLifeWallet.getUserRoles(stranger.address);
    expect(strangerRoles.roles).to.deep.equal([]);
    expect(strangerRoles.primaryRole).to.equal("Public User");
  });

  it("should dim restricted portals with 'Requires ...' note and keep public pages enabled per role", async function () {
    const dom = setupMockDom();
    ReLifeWallet.chainId = 11155111;

    // 1. Manufacturer wallet
    ReLifeWallet.account = manufacturer.address;
    await ReLifeWallet.applyRoleAwareNavigation();

    expect(dom.linksByHref["index.html"].classList.contains("gd-nav-disabled")).to.be.false;
    expect(dom.linksByHref["dashboard.html"].classList.contains("gd-nav-disabled")).to.be.false;
    expect(dom.linksByHref["product.html"].classList.contains("gd-nav-disabled")).to.be.false;
    expect(dom.linksByHref["manufacturer.html"].classList.contains("gd-nav-disabled")).to.be.false;

    expect(dom.linksByHref["repair.html"].classList.contains("gd-nav-disabled")).to.be.true;
    expect(dom.linksByHref["repair.html"].getAttribute("title")).to.equal("Requires REPAIR_CENTER_ROLE");
    expect(dom.linksByHref["admin.html"].classList.contains("gd-nav-disabled")).to.be.true;
    expect(dom.linksByHref["admin.html"].getAttribute("title")).to.equal("Requires DEFAULT_ADMIN_ROLE");
    expect(dom.cardsById["cardAdmin"].classList.contains("gd-card-disabled")).to.be.true;
    expect(dom.cardsById["cardManufacturer"].classList.contains("gd-card-disabled")).to.be.false;

    // 2. Account switches dynamically to Product Owner (Buyer)
    ReLifeWallet.account = buyer.address;
    await ReLifeWallet.applyRoleAwareNavigation();

    expect(dom.linksByHref["owner.html"].classList.contains("gd-nav-disabled")).to.be.false;
    expect(dom.linksByHref["manufacturer.html"].classList.contains("gd-nav-disabled")).to.be.true;
    expect(dom.linksByHref["manufacturer.html"].getAttribute("title")).to.equal("Requires MANUFACTURER_ROLE");
    expect(dom.cardsById["cardOwner"].classList.contains("gd-card-disabled")).to.be.false;
    expect(dom.cardsById["cardManufacturer"].classList.contains("gd-card-disabled")).to.be.true;

    // 3. Wrong network warning appears inside sidebar access note without breaking public pages
    ReLifeWallet.chainId = 1; // Mainnet (wrong network)
    await ReLifeWallet.applyRoleAwareNavigation();
    const note = dom.profileCard.children.find((c) => c.id === "gdNavAccessNote");
    expect(note.textContent).to.include("Switch to Sepolia");
    expect(dom.linksByHref["product.html"].classList.contains("gd-nav-disabled")).to.be.false;
  });

  it("should load role-aware navigation & wallet/ui-shell cleanly across portal HTML files", function () {
    const portalsWithWallet = [
      "index.html",
      "dashboard.html",
      "manufacturer.html",
      "repair.html",
      "owner.html",
      "recycler.html",
      "product.html",
      "admin.html",
    ];
    for (const file of portalsWithWallet) {
      const html = fs.readFileSync(path.join(__dirname, "..", "frontend", file), "utf8");
      expect(html).to.include("js/wallet.js", `${file} missing js/wallet.js`);
    }
    const dashboardHtml = fs.readFileSync(path.join(__dirname, "..", "frontend", "dashboard.html"), "utf8");
    expect(dashboardHtml).to.include("ReLifeWallet.applyRoleAwareNavigation");
    expect(dashboardHtml).to.include("switchToSepolia");
  });
});
