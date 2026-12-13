const { expect } = require("chai");
const request = require("supertest");
const fs = require("fs");
const path = require("path");

const app = require("../backend/server");
const passportRoute = require("../backend/routes/passport");

describe("Task A3: Public Read-Only Verification API & Swagger Docs", function () {
  afterEach(function () {
    passportRoute.resetContractFactory();
  });

  function installMockContract(overrides = {}) {
    const sampleProduct = {
      id: 1n,
      serialNumber: "SN-RELIFE-001",
      modelName: "EcoBook Pro 14",
      brand: "CircuTech",
      manufacturer: "0x75d9A3AfC4CfbC031991969b29fdd6F138dd24B9",
      currentOwner: "0x75d9A3AfC4CfbC031991969b29fdd6F138dd24B9",
      manufacturingTimestamp: 1765600000n,
      metadataURI: "ipfs://bafkreigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi",
      isRecycled: false,
      status: 0n,
    };

    const mockContract = {
      verifyProduct: async (id) => {
        if (BigInt(id) !== 1n) {
          return { isValid: false };
        }
        return {
          isValid: true,
          manufacturer: sampleProduct.manufacturer,
          modelName: sampleProduct.modelName,
          brand: sampleProduct.brand,
          serialNumber: sampleProduct.serialNumber,
          currentOwner: sampleProduct.currentOwner,
          manufacturingTimestamp: sampleProduct.manufacturingTimestamp,
          metadataURI: sampleProduct.metadataURI,
          isRecycled: sampleProduct.isRecycled,
        };
      },
      getProductStatus: async () => 0n,
      getWarranty: async () => [
        {
          warrantyStart: 1765600000n,
          warrantyEnd: 1827808000n,
          expiryTimestamp: 1827808000n,
          warrantyType: "24-Month Standard Warranty",
          termsUri: "ipfs://bafkreiterms001",
          isActive: true,
        },
        false,
      ],
      isWarrantyValid: async () => true,
      getRepairs: async () => [
        {
          id: 1n,
          productId: 1n,
          repairCenter: "0xb21B000000000000000000000000000000000003",
          repairType: "Battery Replacement",
          description: "Replaced degraded cell pack",
          serviceUri: "ipfs://bafkreirepair001",
          timestamp: 1766000000n,
        },
      ],
      getOwnershipHistory: async () => [
        {
          previousOwner: sampleProduct.manufacturer,
          newOwner: "0x1111111111111111111111111111111111111111",
          timestamp: 1765700000n,
        },
      ],
      getRecyclingRecord: async () => null,
      isSerialRegistered: async (serial) => serial === "SN-RELIFE-001",
      getProductBySerial: async (serial) => {
        if (serial !== "SN-RELIFE-001") {
          throw new Error("ReLife__ProductNotFound");
        }
        return sampleProduct;
      },
      getRepairCount: async () => 1n,
      ...overrides,
    };

    passportRoute.setContractFactory(() => mockContract);
    return mockContract;
  }

  describe("1. GET /api/passport/:id (Read-Only)", function () {
    it("should return serialized read-only passport JSON for a valid existing ID", async function () {
      installMockContract();

      const res = await request(app)
        .get("/api/passport/1")
        .set("X-Skip-Rate-Limit", "true");

      expect(res.status).to.equal(200);
      expect(res.body.success).to.be.true;
      expect(res.body.readOnly).to.be.true;
      expect(res.body.chainId).to.equal(11155111);
      expect(res.body.passport.productId).to.equal(1);
      expect(res.body.passport.serialNumber).to.equal("SN-RELIFE-001");
      expect(res.body.passport.status).to.equal("Manufactured");
      expect(res.body.passport.warranty.isCurrentlyValid).to.be.true;
      expect(res.body.passport.repairHistory).to.have.lengthOf(1);
      expect(res.body.passport.ownershipHistory).to.have.lengthOf(1);
      expect(res.body.passport.metadataGatewayUrls[2]).to.include("dweb.link/ipfs/");
    });

    it("should return 400 Bad Request for non-integer, zero, or negative IDs", async function () {
      for (const badId of ["0", "-5", "abc", "1.5"]) {
        const res = await request(app)
          .get(`/api/passport/${badId}`)
          .set("X-Skip-Rate-Limit", "true");

        expect(res.status).to.equal(400);
        expect(res.body.success).to.be.false;
        expect(res.body.error).to.include("positive integer");
      }
    });

    it("should return 404 Not Found when product does not exist on-chain", async function () {
      installMockContract();

      const res = await request(app)
        .get("/api/passport/9999")
        .set("X-Skip-Rate-Limit", "true");

      expect(res.status).to.equal(404);
      expect(res.body.success).to.be.false;
      expect(res.body.error).to.include("9999");
    });

    it("should return clean 502 error if upstream RPC fails", async function () {
      installMockContract({
        verifyProduct: async () => {
          throw new Error("RPC upstream timeout");
        },
      });

      const res = await request(app)
        .get("/api/passport/1")
        .set("X-Skip-Rate-Limit", "true");

      expect(res.status).to.equal(502);
      expect(res.body.success).to.be.false;
      expect(res.body.error).to.include("blockchain RPC");
    });
  });

  describe("2. GET /api/verify/:serial (Read-Only)", function () {
    it("should verify registered serial and return structured read-only proof JSON", async function () {
      installMockContract();

      const res = await request(app)
        .get("/api/verify/SN-RELIFE-001")
        .set("X-Skip-Rate-Limit", "true");

      expect(res.status).to.equal(200);
      expect(res.body.success).to.be.true;
      expect(res.body.authentic).to.be.true;
      expect(res.body.verified).to.be.true;
      expect(res.body.readOnly).to.be.true;
      expect(res.body.product.productId).to.equal(1);
      expect(res.body.product.serialNumber).to.equal("SN-RELIFE-001");
      expect(res.body.product.stats.repairCount).to.equal(1);
      expect(res.body.product.stats.ownershipTransferCount).to.equal(1);
    });

    it("should return 404 Not Found when serial is not registered", async function () {
      installMockContract();

      const res = await request(app)
        .get("/api/verify/UNKNOWN-SERIAL-XYZ")
        .set("X-Skip-Rate-Limit", "true");

      expect(res.status).to.equal(404);
      expect(res.body.success).to.be.false;
      expect(res.body.authentic).to.be.false;
      expect(res.body.verified).to.be.false;
    });

    it("should return 400 Bad Request for over-length or whitespace serials", async function () {
      const longSerial = "A".repeat(130);
      const res = await request(app)
        .get(`/api/verify/${longSerial}`)
        .set("X-Skip-Rate-Limit", "true");

      expect(res.status).to.equal(400);
      expect(res.body.success).to.be.false;
      expect(res.body.error).to.include("Invalid serial number");

      const spaceRes = await request(app)
        .get("/api/verify/%20%20%20")
        .set("X-Skip-Rate-Limit", "true");
      expect(spaceRes.status).to.equal(400);
    });
  });

  describe("3. CORS Allowlist, Rate-Limit Headers & Zero Secret/Disk Footprint", function () {
    it("should attach CORS headers for Vercel frontend and reject untrusted origins", async function () {
      installMockContract();

      const allowedRes = await request(app)
        .get("/api/passport/1")
        .set("Origin", "https://relife-blockchain-based-digital-pro.vercel.app")
        .set("X-Skip-Rate-Limit", "true");

      expect(allowedRes.status).to.equal(200);
      expect(allowedRes.headers["access-control-allow-origin"]).to.equal(
        "https://relife-blockchain-based-digital-pro.vercel.app"
      );

      const blockedRes = await request(app)
        .get("/api/passport/1")
        .set("Origin", "https://malicious-phishing-site.example")
        .set("X-Skip-Rate-Limit", "true");

      expect(blockedRes.status).to.equal(403);
      expect(blockedRes.body.error).to.include("CORS");
    });

    it("should include RateLimit headers on read-only API endpoints", async function () {
      installMockContract();

      const res = await request(app).get("/api/passport/1");
      expect(res.status).to.equal(200);
      expect(res.headers).to.have.property("ratelimit-limit");
      expect(res.headers).to.have.property("ratelimit-remaining");
    });

    it("should perform zero disk writes on read-only queries and zero key exposure", async function () {
      installMockContract();
      const scansPath = path.join(__dirname, "..", "backend", "data", "scans.json");
      const beforeStat = fs.existsSync(scansPath) ? fs.statSync(scansPath).mtimeMs : null;

      const res = await request(app)
        .get("/api/verify/SN-RELIFE-001")
        .set("X-Skip-Rate-Limit", "true");

      expect(res.status).to.equal(200);
      const afterStat = fs.existsSync(scansPath) ? fs.statSync(scansPath).mtimeMs : null;
      expect(afterStat).to.equal(beforeStat);
      expect(JSON.stringify(res.body)).to.not.include("PINATA_JWT");
      expect(JSON.stringify(res.body)).to.not.include("PRIVATE_KEY");
    });
  });

  describe("4. Swagger / OpenAPI Documentation Endpoints & API.md", function () {
    it("should serve valid OpenAPI 3.0.3 JSON on /api/openapi.json", async function () {
      const res = await request(app).get("/api/openapi.json");
      expect(res.status).to.equal(200);
      expect(res.body.openapi).to.equal("3.0.3");
      expect(res.body.paths).to.have.property("/api/passport/{id}");
      expect(res.body.paths).to.have.property("/api/verify/{serial}");
      expect(res.body.paths).to.have.property("/api/health");
    });

    it("should serve Swagger UI HTML on /api/docs", async function () {
      const res = await request(app).get("/api/docs");
      expect(res.status).to.equal(200);
      expect(res.headers["content-type"]).to.include("text/html");
      expect(res.text).to.include("SwaggerUIBundle");
      expect(res.text).to.include("/api/openapi.json");
    });

    it("should have API.md documenting the new endpoints", function () {
      const apiMd = fs.readFileSync(path.join(__dirname, "..", "API.md"), "utf8");
      expect(apiMd).to.include("GET /api/passport/:id");
      expect(apiMd).to.include("GET /api/verify/:serial");
      expect(apiMd).to.include("/api/docs");
    });
  });
});
