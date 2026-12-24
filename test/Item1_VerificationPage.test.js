const { expect } = require("chai");
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");
const request = require("supertest");

const config = require("../frontend/js/config");
const app = require("../backend/server");

describe("Item 1: Verification Page Secret Hash, Risk Levels & Hardware Reminder", function () {
  const frontendDir = path.join(__dirname, "..", "frontend");

  describe("1. Solidity-Exact Secret Hashing & Parity with Backend", function () {
    it("should compute keccak256(bytes(secret)) via UTF-8 bytes matching Solidity & backend", async function () {
      const genRes = await request(app).get("/api/authenticity/generate-secret");
      expect(genRes.status).to.equal(200);
      const { secret, hash } = genRes.body;

      // Client helper must match Solidity keccak256(bytes(secret)) bit-for-bit, even with whitespace
      const clientHash = config.computeSecretHash(`  ${secret}  `, ethers);
      expect(clientHash.toLowerCase()).to.equal(hash.toLowerCase());
      expect(clientHash).to.equal(ethers.keccak256(ethers.toUtf8Bytes(secret)));
      expect(config.computeSecretHash("   ", ethers)).to.be.null;
    });
  });

  describe("2. Centralized Scan Risk Config (SCAN_SUSPICIOUS & SCAN_HIGH_RISK)", function () {
    it("should classify Normal, Suspicious, and High risk cleanly from centralized config constants", function () {
      expect(config.SCAN_SUSPICIOUS).to.be.a("number").and.equal(5);
      expect(config.SCAN_HIGH_RISK).to.be.a("number").and.equal(10);

      expect(config.evaluateScanRisk(1, 1, false).level).to.equal("Normal");
      expect(config.evaluateScanRisk(4, 2, false).level).to.equal("Normal");
      expect(config.evaluateScanRisk(5, 1, false).level).to.equal("Suspicious");
      expect(config.evaluateScanRisk(2, 3, true).level).to.equal("Suspicious");
      expect(config.evaluateScanRisk(10, 1, true).level).to.equal("High risk");
    });
  });

  describe("3. Secret Hygiene, Status Labels & Hardware Serial Reminder", function () {
    it("should render all 3 explicit secret statuses cleanly without false RPC mismatch", function () {
      const productJs = fs.readFileSync(path.join(frontendDir, "js", "product.js"), "utf8");
      expect(productJs).to.include("Secret verified");
      expect(productJs).to.include("Secret not provided");
      expect(productJs).to.include("Secret does NOT match");
      expect(productJs).to.include("Secret check unavailable");
      expect(productJs).to.include("getAuthenticityHash");
      expect(productJs).to.include("window.history.replaceState");
      expect(productJs).to.not.include("localStorage.setItem");
    });

    it("should never append secret parameters into manufacturer passport links", function () {
      const mfgJs = fs.readFileSync(path.join(frontendDir, "js", "manufacturer.js"), "utf8");
      expect(mfgJs).to.not.include("&secret=${authenticitySecret}");
      expect(mfgJs).to.not.include("localStorage.setItem");
    });

    it("should display the prominent hardware serial match reminder and risk badge container in product.html", function () {
      const html = fs.readFileSync(path.join(frontendDir, "product.html"), "utf8");
      expect(html).to.include(
        "Match the serial number etched on the hardware with the serial shown here. A QR code alone does not prove authenticity."
      );
      expect(html).to.include('id="viewProdRiskLevel"');
    });
  });
});
