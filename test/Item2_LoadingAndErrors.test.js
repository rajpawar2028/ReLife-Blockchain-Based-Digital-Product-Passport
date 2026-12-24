const { expect } = require("chai");
const fs = require("fs");
const path = require("path");

const ReLifeWallet = require("../frontend/js/wallet");
const config = require("../frontend/js/config");

describe("Item 2: Loading Spinners, Render Wake-Up Backoff & Plain-Language Errors", function () {
  let origFetch, origWindow, origDoc;

  beforeEach(function () {
    origFetch = global.fetch;
    origWindow = global.window;
    origDoc = global.document;
  });

  afterEach(function () {
    global.fetch = origFetch;
    global.window = origWindow;
    global.document = origDoc;
  });

  describe("1. fetchWithTimeout & AbortController", function () {
    it("should abort slow requests via AbortController and throw friendly timeout message", async function () {
      let aborted = false;
      global.fetch = (_url, opts) =>
        new Promise((_resolve, reject) => {
          opts.signal.addEventListener("abort", () => {
            aborted = true;
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        });

      let caught = null;
      try {
        await ReLifeWallet.fetchWithTimeout("https://relife-test.example/api/health", {}, 25);
      } catch (e) {
        caught = e;
      }

      expect(aborted).to.be.true;
      expect(caught).to.exist;
      expect(caught.isTimeout).to.be.true;
      expect(caught.message).to.include("timed out");
    });

    it("should use AbortController/timeouts across all frontend fetch callers", function () {
      const jsDir = path.join(__dirname, "..", "frontend", "js");
      const files = ["config.js", "wallet.js", "contract.js", "manufacturer.js", "repair.js", "recycler.js", "product.js", "verify.js"];
      for (const f of files) {
        const txt = fs.readFileSync(path.join(jsDir, f), "utf8");
        const usesTimeoutGuard = txt.includes("AbortController") || txt.includes("fetchWithTimeout");
        expect(usesTimeoutGuard, `${f} must guard fetches with AbortController or fetchWithTimeout`).to.be.true;
      }
    });
  });

  describe("2. waitForBackend Countdown, Exponential Backoff & Retry Button", function () {
    it("should show waking-up countdown, retry with backoff, and resolve when backend wakes", async function () {
      global.window = { location: { hostname: "app.vercel.app" }, API_BASE_URL: "https://mock-render.example" };
      let calls = 0;
      global.fetch = async () => {
        calls += 1;
        if (calls < 3) {
          throw new Error("Connection refused");
        }
        return { status: 200, json: async () => ({ ok: true }) };
      };

      const progressMessages = [];
      const res = await ReLifeWallet.waitForBackend(
        (msg, pct) => progressMessages.push({ msg, pct }),
        2000,
        { backoffBaseMs: 15, probeTimeoutMs: 500 }
      );

      expect(res.ok).to.be.true;
      expect(calls).to.equal(3);
      expect(progressMessages.some((p) => p.msg.includes("The server is waking up, this can take up to a minute..."))).to.be.true;
    });

    it("should render a clear Retry button after final wake-up timeout failure", async function () {
      global.window = { location: { hostname: "app.vercel.app" }, API_BASE_URL: "https://mock-render.example" };
      global.fetch = async () => {
        throw new Error("ECONNREFUSED");
      };

      const mkNode = (tag) => {
        const node = {
          tagName: String(tag || "DIV").toUpperCase(),
          children: [],
          style: {},
          className: "",
          _text: "",
          listeners: {},
          get textContent() {
            return this._text + this.children.map((c) => c.textContent).join("");
          },
          set textContent(v) {
            this._text = String(v || "");
            this.children = [];
          },
          setAttribute() {},
          appendChild(c) {
            this.children.push(c);
          },
          addEventListener(evt, fn) {
            this.listeners[evt] = fn;
          },
        };
        return node;
      };
      global.document = {
        createElement: (t) => mkNode(t),
        createTextNode: (t) => ({ textContent: String(t || "") }),
      };

      const containerEl = mkNode("div");
      const statusCardEl = mkNode("div");
      let retried = false;

      let thrown = null;
      try {
        await ReLifeWallet.waitForBackend(() => {}, 70, {
          backoffBaseMs: 15,
          probeTimeoutMs: 25,
          containerEl,
          statusCardEl,
          onRetry: () => {
            retried = true;
          },
        });
      } catch (e) {
        thrown = e;
      }

      expect(thrown).to.exist;
      expect(thrown.isBackendTimeout).to.be.true;
      expect(statusCardEl.className).to.include("alert-danger");
      const wrap = containerEl.children[0];
      const retryBtn = wrap.children.find((c) => c.className === "gd-retry-btn");
      expect(retryBtn).to.exist;
      expect(retryBtn.textContent).to.equal("Retry");
      retryBtn.listeners.click();
      expect(retried).to.be.true;
    });
  });

  describe("3. Plain-Language parseError & IPFS Slow/Unreachable Handling", function () {
    it("should translate common Web3 & IPFS failures into plain English without stack traces", function () {
      expect(ReLifeWallet.parseError({ message: "MetaMask was not detected in browser" })).to.include("MetaMask is not installed");
      expect(ReLifeWallet.parseError({ code: 4001, message: "User rejected request" })).to.include("cancelled in MetaMask");
      expect(ReLifeWallet.parseError({ message: "Wrong network chain mismatch 11155111" })).to.include("Switch to Sepolia");
      expect(ReLifeWallet.parseError({ reason: "EnforcedPause()" })).to.include("Contract is Paused");
      expect(ReLifeWallet.parseError({ message: "IPFS gateway slow or unreachable" })).to.include("IPFS gateway is slow or unreachable");

      const stackBomb = new Error("Internal boom\n    at someInternalFn (webpack://foo/bar.js:99:1)");
      const parsed = ReLifeWallet.parseError(stackBomb);
      expect(parsed).to.not.include("at someInternalFn");
      expect(parsed).to.not.include("webpack://");
    });

    it("should render friendly IPFS slow/unreachable message with retry button", async function () {
      global.fetch = async () => {
        const err = new Error("Aborted");
        err.name = "AbortError";
        throw err;
      };
      const out = await config.fetchIpfsMetadata("ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi", 20);
      expect(out.ok).to.be.false;
      expect(out.error).to.include("IPFS gateway slow or unreachable");
    });
  });
});
