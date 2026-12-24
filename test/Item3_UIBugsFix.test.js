const { expect } = require("chai");
const fs = require("fs");
const path = require("path");

const ReLifeWallet = require("../frontend/js/wallet");

describe("Item 3: Admin Participant Directory & Metadata Card Bug Fixes", function () {
  let origWindow;

  beforeEach(function () {
    origWindow = global.window;
  });

  afterEach(function () {
    global.window = origWindow;
  });

  describe("1. Admin Participant Directory Query & RPC Resilience", function () {
    it("should default startBlock to canonical deploymentBlock (12300951) and query in 2000-block batches", async function () {
      global.window = { RELIFE_CONFIG: { chainId: 11155111, deploymentBlock: 12300951 } };

      const queriedRanges = [];
      const mockContract = {
        runner: {
          provider: {
            getBlockNumber: async () => 12305000,
          },
        },
        queryFilter: async (_filter, fromB, toB) => {
          queriedRanges.push([fromB, toB]);
          if (fromB <= 12301035 && toB >= 12301035) {
            return [{ blockNumber: 12301035, args: ["0x75d9A3AfC4CfbC031991969b29fdd6F138dd24B9", "CircuTech"] }];
          }
          return [];
        },
      };

      const events = await ReLifeWallet.queryFilterBatched(mockContract, {});
      expect(events).to.have.lengthOf(1);
      expect(queriedRanges).to.deep.equal([
        [12300951, 12302950],
        [12302951, 12304950],
        [12304951, 12305000],
      ]);
    });

    it("should fall back via getLatestBlockResilient instead of truncating at startBlock + 10000 when primary provider fails", async function () {
      const failingProvider = {
        getBlockNumber: async () => {
          throw new Error("Primary RPC 503");
        },
      };
      const workingFallbackProvider = {
        getBlockNumber: async () => 12345000,
      };

      const origGetReadOnlyProvider = ReLifeWallet.getReadOnlyProvider;
      ReLifeWallet.getReadOnlyProvider = () => workingFallbackProvider;
      try {
        const latest = await ReLifeWallet.getLatestBlockResilient(12300951, failingProvider);
        expect(latest).to.equal(12345000);
      } finally {
        ReLifeWallet.getReadOnlyProvider = origGetReadOnlyProvider;
      }
    });

    it("should wire admin.js to canonical block 12300951, sequential 2000-block batches, hasRoleResilient, and Retry UI", function () {
      const adminJs = fs.readFileSync(path.join(__dirname, "..", "frontend", "js", "admin.js"), "utf8");
      expect(adminJs).to.include("12300951");
      expect(adminJs).to.include("getLatestBlockResilient");
      expect(adminJs).to.include("hasRoleResilient");
      expect(adminJs).to.include("btnRetryAdminDirectory");
      expect(adminJs).to.include("2000");
    });
  });

  describe("2. Zero Placeholder Metadata Cards & Fallback Retry", function () {
    it("should contain zero hardcoded legacy IPFS placeholder labels across frontend HTML/JS", function () {
      const targets = ["product.html", "verify.html", "owner.html", "js/product.js", "js/verify.js", "js/owner.js"];
      const forbidden = ["Available via IPFS", "Verified in Passport", "Auditable via IPFS URI"];
      for (const rel of targets) {
        const content = fs.readFileSync(path.join(__dirname, "..", "frontend", rel), "utf8");
        for (const str of forbidden) {
          expect(content, `${rel} must not contain placeholder '${str}'`).to.not.include(str);
        }
      }
    });

    it("should ensure product.js never sticks permanently on Loading... if shared helper is unavailable", function () {
      const productJs = fs.readFileSync(path.join(__dirname, "..", "frontend", "js", "product.js"), "utf8");
      expect(productJs).to.include("renderIpfsMetadataCards");
      expect(productJs).to.include("Metadata unavailable, ");
    });
  });
});
