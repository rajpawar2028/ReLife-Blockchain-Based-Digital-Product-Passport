const { expect } = require("chai");
const fs = require("fs");
const path = require("path");
const request = require("supertest");

const config = require("../frontend/js/config");
const pinataService = require("../backend/pinataService");
const app = require("../backend/server");

describe("Task A2: IPFS Resilience & Multi-Gateway Fallback", function () {
  const sampleCid = "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi";
  const sampleUri = `ipfs://${sampleCid}`;

  describe("1. Frontend ipfsToHttp & Fallback Gateways", function () {
    it("should expose Pinata dedicated, ipfs.io, dweb.link, and gateway.pinata.cloud gateways in order", function () {
      expect(config.IPFS_GATEWAYS).to.be.an("array").with.lengthOf.at.least(3);
      expect(config.IPFS_GATEWAYS[0]).to.include("azure-obedient-capybara-150.mypinata.cloud/ipfs/");
      expect(config.IPFS_GATEWAYS[1]).to.equal("https://ipfs.io/ipfs/");
      expect(config.IPFS_GATEWAYS[2]).to.equal("https://dweb.link/ipfs/");

      const urls = config.getIpfsGatewayUrls(sampleUri);
      expect(urls).to.have.lengthOf(config.IPFS_GATEWAYS.length);
      expect(urls[0]).to.equal(`https://azure-obedient-capybara-150.mypinata.cloud/ipfs/${sampleCid}`);
      expect(urls[1]).to.equal(`https://ipfs.io/ipfs/${sampleCid}`);
      expect(urls[2]).to.equal(`https://dweb.link/ipfs/${sampleCid}`);
    });

    it("should support index, custom gateway, and { all: true } in ipfsToHttp()", function () {
      expect(config.ipfsToHttp(sampleUri)).to.equal(`https://azure-obedient-capybara-150.mypinata.cloud/ipfs/${sampleCid}`);
      expect(config.ipfsToHttp(sampleUri, 1)).to.equal(`https://ipfs.io/ipfs/${sampleCid}`);
      expect(config.ipfsToHttp(sampleUri, 2)).to.equal(`https://dweb.link/ipfs/${sampleCid}`);
      expect(config.ipfsToHttp(sampleUri, { all: true })).to.have.lengthOf(config.IPFS_GATEWAYS.length);
      expect(config.ipfsToHttp("none")).to.equal("");
    });

    it("should load js/config.js on all frontend portals", function () {
      const pages = [
        "index.html",
        "dashboard.html",
        "manufacturer.html",
        "repair.html",
        "owner.html",
        "recycler.html",
        "product.html",
        "verify.html",
        "admin.html",
      ];
      for (const page of pages) {
        const html = fs.readFileSync(path.join(__dirname, "..", "frontend", page), "utf8");
        expect(html).to.include("js/config.js", `${page} missing js/config.js`);
      }
    });
  });

  describe("2. fetchIpfsMetadata Failover, Timeout & Retry UI", function () {
    let originalFetch;

    beforeEach(function () {
      originalFetch = global.fetch;
    });

    afterEach(function () {
      global.fetch = originalFetch;
    });

    it("should fail over through primary and ipfs.io to succeed on dweb.link", async function () {
      const attemptedUrls = [];
      global.fetch = async (url) => {
        attemptedUrls.push(url);
        if (url.includes("mypinata.cloud")) {
          return { ok: false, status: 502 };
        }
        if (url.includes("ipfs.io")) {
          throw new Error("Network reset");
        }
        if (url.includes("dweb.link")) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              name: "EcoPhone 12",
              carbonFootprint: 28.4,
              recyclabilityScore: 88,
              manufacturingCountry: "Japan",
              billOfMaterials: ["Recycled Glass", "Aluminum"],
            }),
          };
        }
        return { ok: false, status: 404 };
      };

      const res = await config.fetchIpfsMetadata(sampleUri, 8000);
      expect(res.ok).to.be.true;
      expect(res.gatewayUrl).to.equal(`https://dweb.link/ipfs/${sampleCid}`);
      expect(attemptedUrls).to.have.lengthOf(3);
      expect(res.data.carbonFootprint).to.equal(28.4);
    });

    it("should honor AbortController timeout when a gateway hangs", async function () {
      let abortedCount = 0;
      global.fetch = (_url, opts) =>
        new Promise((_resolve, reject) => {
          if (opts && opts.signal) {
            opts.signal.addEventListener("abort", () => {
              abortedCount += 1;
              const err = new Error("Aborted");
              err.name = "AbortError";
              reject(err);
            });
          }
        });

      const res = await config.fetchIpfsMetadata(sampleUri, 25);
      expect(res.ok).to.be.false;
      expect(abortedCount).to.equal(config.IPFS_GATEWAYS.length);
      expect(res.error).to.include("timeout");
    });

    it("should render friendly 'Metadata unavailable, retry' state with clickable retry button on total failure", async function () {
      global.fetch = async () => ({ ok: false, status: 503 });

      const originalDocument = global.document;
      const makeEl = () => {
        const el = {
          textContent: "",
          style: {},
          children: [],
          listeners: {},
          appendChild(child) {
            this.children.push(child);
            this.textContent += child.textContent || "";
          },
          setAttribute() {},
          addEventListener(evt, fn) {
            this.listeners[evt] = fn;
          },
        };
        return el;
      };

      global.document = {
        createElement: () => makeEl(),
      };

      try {
        const elements = {
          carbonEl: makeEl(),
          recyclabilityEl: makeEl(),
          originEl: makeEl(),
          materialsEl: makeEl(),
        };

        const out = await config.renderIpfsMetadataCards(elements, sampleUri, { timeoutMs: 100 });
        expect(out.ok).to.be.false;
        expect(elements.carbonEl.textContent).to.equal("Metadata unavailable, retry");
        expect(elements.carbonEl.children).to.have.lengthOf(1);
        expect(elements.carbonEl.children[0].className).to.equal("gd-retry-link");
        expect(typeof elements.carbonEl.children[0].listeners.click).to.equal("function");
      } finally {
        global.document = originalDocument;
      }
    });
  });

  describe("3. Backend Optional Non-Blocking Secondary Pinning Service", function () {
    it("should skip gracefully when SECONDARY_PIN_URL is not configured", async function () {
      const res = await pinataService.pinToSecondaryService(sampleCid, "Test-Passport", { url: "", token: "" });
      expect(res.attempted).to.be.false;
      expect(res.skipped).to.be.true;
    });

    it("should pin successfully when secondary endpoint responds 200 OK", async function () {
      let calledPayload = null;
      const res = await pinataService.pinToSecondaryService(sampleCid, "EcoBook-Test", {
        url: "https://api.filebase.io/v1/ipfs/pins",
        token: "mock-psa-token",
        postFn: async (_url, payload) => {
          calledPayload = payload;
          return { status: 202, data: { requestid: "req-123" } };
        },
      });
      expect(res.attempted).to.be.true;
      expect(res.pinned).to.be.true;
      expect(res.endpointHost).to.equal("api.filebase.io");
      expect(calledPayload.cid).to.equal(sampleCid);
    });

    it("should only warn and never throw when secondary pinning service fails or times out", async function () {
      const warnings = [];
      const origWarn = console.warn;
      console.warn = (msg) => warnings.push(String(msg));

      try {
        const res = await pinataService.pinToSecondaryService(sampleCid, "EcoBook-Fail", {
          url: "https://api.filebase.io/v1/ipfs/pins",
          token: "mock-psa-token",
          postFn: async () => {
            throw new Error("ETIMEDOUT connecting to secondary pinner");
          },
        });
        expect(res.attempted).to.be.true;
        expect(res.pinned).to.be.false;
        expect(res.warning).to.include("ETIMEDOUT");
        expect(warnings.some((w) => w.includes("Non-blocking backup pin failed"))).to.be.true;
      } finally {
        console.warn = origWarn;
      }
    });

    it("should keep POST /api/upload working seamlessly and expose additive secondaryPin metadata", async function () {
      const res = await request(app)
        .post("/api/upload")
        .send({
          name: "Resilient Tablet X1",
          brand: "ReLifeLabs",
          model: "RT-X1",
          serialNumber: "SN-A2-RESILIENT-001",
          category: "Electronics & Smartphones",
          warrantyMonths: 12,
        });

      expect(res.status).to.equal(200);
      expect(res.body.success).to.be.true;
      expect(res.body.cid).to.match(/^ipfs:\/\/bafybei/);
      expect(res.body).to.have.property("secondaryPin");
      expect(res.body.secondaryPin.skipped).to.be.true;
    });
  });
});
