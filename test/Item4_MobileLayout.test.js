const { expect } = require("chai");
const fs = require("fs");
const path = require("path");

describe("Item 4: Mobile Layout, 44px Touch Targets & Camera Permission Flow", function () {
  const frontendDir = path.join(__dirname, "..", "frontend");

  it("should enforce viewport meta, mobile hamburger drawer bar, and theme.css on all 9 portals", function () {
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
      const html = fs.readFileSync(path.join(frontendDir, page), "utf8");
      expect(html).to.include("width=device-width, initial-scale=1.0", `${page} missing responsive viewport meta`);
      expect(html).to.include("gd-mobile-bar", `${page} missing mobile header bar`);
      expect(html).to.include("gdSidebarToggle", `${page} missing hamburger toggle`);
      expect(html).to.include("theme.css", `${page} missing theme.css`);
    }
  });

  it("should enforce overflow-x hidden, >=44px mobile tap targets, and header pill containment in theme.css", function () {
    const css = fs.readFileSync(path.join(frontendDir, "css", "theme.css"), "utf8");
    expect(css).to.include("overflow-x: hidden");
    expect(css).to.include("min-height: 44px");
    expect(css).to.include("@media (max-width: 768px)");
    expect(css).to.include("@media (max-width: 480px)");
    expect(css).to.include("#qr-reader button");
  });

  it("should configure product.html for single-column mobile search, QR scanner, and 44px+ buttons", function () {
    const html = fs.readFileSync(path.join(frontendDir, "product.html"), "utf8");
    expect(html).to.include("@media (max-width: 640px)");
    expect(html).to.include("flex-direction: column");
    expect(html).to.include("grid-template-columns: 1fr");
    expect(html).to.include("min-height: 48px");
  });

  it("should configure mobile rear camera preference and NotAllowedError permission handling in product.js", function () {
    const js = fs.readFileSync(path.join(frontendDir, "js", "product.js"), "utf8");
    expect(js).to.include('facingMode: "environment"');
    expect(js).to.include("navigator.mediaDevices.getUserMedia");
    expect(js).to.include("handleCameraError");
    expect(js).to.include("NotAllowedError");
  });

  it("should auto-close mobile drawer on link navigation inside ui-shell.js", function () {
    const shellJs = fs.readFileSync(path.join(frontendDir, "js", "ui-shell.js"), "utf8");
    expect(shellJs).to.include("gd-nav-link:not(.gd-nav-disabled)");
    expect(shellJs).to.include("setOpen(false)");
  });
});
