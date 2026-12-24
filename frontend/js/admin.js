/**
 * ReLife - Admin Dashboard & Role Governance Controller
 * Manages participant onboarding, direct role grant/revocation, and queries on-chain directory.
 */

document.addEventListener("DOMContentLoaded", async () => {
  const connectBtn = document.getElementById("connectWalletBtn");
  const walletBadge = document.getElementById("walletBadge");
  const authSection = document.getElementById("authSection");
  const unauthorizedSection = document.getElementById("unauthorizedSection");
  const unauthAccount = document.getElementById("unauthAccount");
  const adminWorkspace = document.getElementById("adminWorkspace");
  const adminAlert = document.getElementById("adminAlert");

  const statAdminAddress = document.getElementById("statAdminAddress");
  const statContractAddress = document.getElementById("statContractAddress");
  const statNetwork = document.getElementById("statNetwork");

  // Onboarding forms
  const formRegisterMfg = document.getElementById("formRegisterMfg");
  const btnRegisterMfg = document.getElementById("btnRegisterMfg");
  const formRegisterRepair = document.getElementById("formRegisterRepair");
  const btnRegisterRepair = document.getElementById("btnRegisterRepair");
  const formRegisterRecycler = document.getElementById("formRegisterRecycler");
  const btnRegisterRecycler = document.getElementById("btnRegisterRecycler");

  // Direct Role Management
  const roleSelect = document.getElementById("roleSelect");
  const targetRoleAddress = document.getElementById("targetRoleAddress");
  const btnCheckRole = document.getElementById("btnCheckRole");
  const btnGrantRole = document.getElementById("btnGrantRole");
  const btnRevokeRole = document.getElementById("btnRevokeRole");
  const roleCheckResult = document.getElementById("roleCheckResult");

  // Emergency Pause Circuit Breaker
  const pauseStatusBadge = document.getElementById("pauseStatusBadge");
  const btnTogglePause = document.getElementById("btnTogglePause");

  // Table
  const participantsTableBody = document.getElementById("participantsTableBody");
  const btnRefreshParticipants = document.getElementById("btnRefreshParticipants");

  let userAccount = null;
  let isAdmin = false;

  await ReLifeWallet.init();
  await updateWalletUI();

  // Connect button click
  connectBtn.addEventListener("click", async () => {
    try {
      ReLifeWallet.setButtonLoading(connectBtn, true, "Connecting...");
      await ReLifeWallet.connect();
      await updateWalletUI();
    } catch (e) {
      showAlert(ReLifeWallet.parseError(e), "danger");
    } finally {
      ReLifeWallet.setButtonLoading(connectBtn, false);
    }
  });

  // Account and chain change listeners
  ReLifeWallet.on("accountChanged", async () => {
    await updateWalletUI();
  });

  ReLifeWallet.on("chainChanged", async () => {
    await updateWalletUI();
  });

  function showAlert(message, type = "success") {
    adminAlert.className = `alert alert-${type}`;
    adminAlert.innerHTML = message;
    adminAlert.style.display = "flex";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function hideAlert() {
    adminAlert.style.display = "none";
  }

  async function updateWalletUI() {
    hideAlert();
    userAccount = ReLifeWallet.account;
    ReLifeWallet.renderWrongNetworkBanner(authSection);

    if (!userAccount) {
      walletBadge.innerHTML = `<span class="badge badge-warning">Disconnected</span>`;
      authSection.style.display = "block";
      unauthorizedSection.style.display = "none";
      adminWorkspace.style.display = "none";
      return;
    }

    const shortAddr = `${userAccount.slice(0, 6)}...${userAccount.slice(-4)}`;
    walletBadge.innerHTML = `<span class="badge badge-info">${shortAddr}</span>`;

    try {
      const contractAddress = window.RELIFE_CONFIG?.address;
      if (!contractAddress) {
        showAlert("Contract address missing from configuration. Please ensure contract-data.js is loaded.", "danger");
        return;
      }

      // Check for wrong network or un-deployed contract code before calling contract methods
      const provider = ReLifeWallet.provider || (window.ethereum ? new ethers.BrowserProvider(window.ethereum) : null);
      if (provider) {
        const code = await provider.getCode(contractAddress);
        if (code === "0x") {
          authSection.style.display = "none";
          unauthorizedSection.style.display = "none";
          adminWorkspace.style.display = "none";

          const isSepolia = (ReLifeWallet.chainId === 11155111n);
          const networkDesc = isSepolia ? "Ethereum Sepolia" : `Network Chain ID ${ReLifeWallet.chainId || "unknown"}`;
          const switchButtonHtml = !isSepolia 
            ? `<button id="btnSwitchSepolia" class="btn btn-primary" style="margin-top: 0.75rem; padding: 0.4rem 1rem;">Switch MetaMask to Ethereum Sepolia</button>`
            : "";

          showAlert(`
            <div>
              <strong>Contract Not Found On Connected Network:</strong><br/>
              No smart contract bytecode exists at address <code>${contractAddress}</code> on ${networkDesc}.<br/>
              ${!isSepolia ? "Your wallet is on the wrong network. Please switch to Ethereum Sepolia." : "The contract has not been deployed to Sepolia yet. Run deployment to generate live Sepolia bytecode."}
              <br/>
              ${switchButtonHtml}
            </div>
          `, "warning");

          const switchBtn = document.getElementById("btnSwitchSepolia");
          if (switchBtn) {
            switchBtn.addEventListener("click", () => ReLifeWallet.switchToSepolia());
          }
          return;
        }
      }

      const contract = ReLifeWallet.contract || ReLifeWallet.getReadOnlyContract();
      if (!contract) return;

      const adminRole = await contract.DEFAULT_ADMIN_ROLE();
      isAdmin = await contract.hasRole(adminRole, userAccount);

      if (isAdmin) {
        authSection.style.display = "none";
        unauthorizedSection.style.display = "none";
        adminWorkspace.style.display = "block";

        // Fill stats
        statAdminAddress.innerText = userAccount;
        statContractAddress.innerText = window.RELIFE_CONFIG?.address || "-";
        
        let networkName = "Sepolia / Local";
        if (ReLifeWallet.chainId === 11155111n) {
          networkName = "Sepolia Testnet (11155111)";
        } else if (ReLifeWallet.chainId === 31337n) {
          networkName = "Hardhat Local (31337)";
        }
        statNetwork.innerText = networkName;

        // Refresh Circuit Breaker pause status
        await refreshPauseStatus();

        // Load directory
        loadParticipantsDirectory();
      } else {
        authSection.style.display = "none";
        adminWorkspace.style.display = "none";
        ReLifeWallet.renderAccessDeniedCard(unauthorizedSection, {
          requiredRoleName: "Admin Role",
          requiredRoleCode: "DEFAULT_ADMIN_ROLE",
          userAddress: userAccount
        });
      }
    } catch (err) {
      console.error("Admin verification error:", err);
      showAlert("Failed to verify admin status: " + ReLifeWallet.parseError(err), "danger");
    }
  }

  async function resolveRoleHash(roleName) {
    const contract = ReLifeWallet.contract || ReLifeWallet.getReadOnlyContract();
    if (!contract) throw new Error("Contract not initialized");

    switch (roleName) {
      case "DEFAULT_ADMIN_ROLE":
        return await contract.DEFAULT_ADMIN_ROLE();
      case "MANUFACTURER_ROLE":
        return await contract.MANUFACTURER_ROLE();
      case "REPAIR_CENTER_ROLE":
        return await contract.REPAIR_CENTER_ROLE();
      case "RECYCLER_ROLE":
        return await contract.RECYCLER_ROLE();
      default:
        return ethers.ZeroHash;
    }
  }

  // -------------------------------------------------------------
  // FORM 1: REGISTER MANUFACTURER
  // -------------------------------------------------------------
  formRegisterMfg.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isAdmin || !ReLifeWallet.contract) return;

    const account = document.getElementById("mfgAddress").value.trim();
    const name = document.getElementById("mfgName").value.trim();

    btnRegisterMfg.disabled = true;
    btnRegisterMfg.innerHTML = `<span class="spinner"></span> Registering on-chain...`;
    hideAlert();

    try {
      const tx = await ReLifeWallet.contract.registerManufacturer(account, name);
      showAlert(`Transaction submitted: <code>${tx.hash}</code>. Waiting for confirmation...`, "info");
      await tx.wait();

      showAlert(`Manufacturer <strong>${name}</strong> (${account}) successfully registered and granted MANUFACTURER_ROLE!`, "success");
      formRegisterMfg.reset();
      loadParticipantsDirectory();
    } catch (err) {
      showAlert(ReLifeWallet.parseError(err), "danger");
    } finally {
      btnRegisterMfg.disabled = false;
      btnRegisterMfg.innerText = "Register Manufacturer";
    }
  });

  // -------------------------------------------------------------
  // FORM 2: REGISTER REPAIR CENTER
  // -------------------------------------------------------------
  formRegisterRepair.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isAdmin || !ReLifeWallet.contract) return;

    const account = document.getElementById("repairAddress").value.trim();
    const name = document.getElementById("repairName").value.trim();

    btnRegisterRepair.disabled = true;
    btnRegisterRepair.innerHTML = `<span class="spinner"></span> Registering on-chain...`;
    hideAlert();

    try {
      const tx = await ReLifeWallet.contract.registerRepairCenter(account, name);
      showAlert(`Transaction submitted: <code>${tx.hash}</code>. Waiting for confirmation...`, "info");
      await tx.wait();

      showAlert(`Repair Center <strong>${name}</strong> (${account}) successfully registered and granted REPAIR_CENTER_ROLE!`, "success");
      formRegisterRepair.reset();
      loadParticipantsDirectory();
    } catch (err) {
      showAlert(ReLifeWallet.parseError(err), "danger");
    } finally {
      btnRegisterRepair.disabled = false;
      btnRegisterRepair.innerText = "Register Repair Center";
    }
  });

  // Check Repair Role Helper
  const btnCheckRepairRole = document.getElementById("btnCheckRepairRole");
  const checkRepairAddress = document.getElementById("checkRepairAddress");
  const checkRepairRoleResult = document.getElementById("checkRepairRoleResult");

  if (btnCheckRepairRole && checkRepairAddress && checkRepairRoleResult) {
    btnCheckRepairRole.addEventListener("click", async () => {
      const addr = checkRepairAddress.value.trim();
      if (!addr || !ethers.isAddress(addr)) {
        checkRepairRoleResult.style.display = "block";
        checkRepairRoleResult.innerHTML = `<span style="color: var(--danger);">&#10005; Invalid Ethereum address format.</span>`;
        return;
      }
      try {
        const contract = ReLifeWallet.contract || ReLifeWallet.getReadOnlyContract();
        const role = await contract.REPAIR_CENTER_ROLE();
        const has = await contract.hasRole(role, addr);
        checkRepairRoleResult.style.display = "block";
        if (has) {
          checkRepairRoleResult.innerHTML = `<span style="color: var(--success);">&#10003; <strong>Authorized:</strong> This wallet possesses <code>REPAIR_CENTER_ROLE</code>.</span>`;
        } else {
          checkRepairRoleResult.innerHTML = `<span style="color: var(--warning);">&#9888; <strong>Not Authorized:</strong> This wallet does not hold <code>REPAIR_CENTER_ROLE</code>.</span>`;
        }
      } catch (e) {
        checkRepairRoleResult.style.display = "block";
        checkRepairRoleResult.innerHTML = `<span style="color: var(--danger);">Error checking role: ${e.message}</span>`;
      }
    });
  }

  // -------------------------------------------------------------
  // FORM 3: REGISTER RECYCLER
  // -------------------------------------------------------------
  formRegisterRecycler.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isAdmin || !ReLifeWallet.contract) return;

    const account = document.getElementById("recyclerAddress").value.trim();
    const name = document.getElementById("recyclerName").value.trim();

    btnRegisterRecycler.disabled = true;
    btnRegisterRecycler.innerHTML = `<span class="spinner"></span> Registering on-chain...`;
    hideAlert();

    try {
      const tx = await ReLifeWallet.contract.registerRecycler(account, name);
      showAlert(`Transaction submitted: <code>${tx.hash}</code>. Waiting for confirmation...`, "info");
      await tx.wait();

      showAlert(`Recycler <strong>${name}</strong> (${account}) successfully registered and granted RECYCLER_ROLE!`, "success");
      formRegisterRecycler.reset();
      loadParticipantsDirectory();
    } catch (err) {
      showAlert(ReLifeWallet.parseError(err), "danger");
    } finally {
      btnRegisterRecycler.disabled = false;
      btnRegisterRecycler.innerText = "Register Recycler";
    }
  });

  // -------------------------------------------------------------
  // DIRECT ROLE GOVERNANCE
  // -------------------------------------------------------------
  btnCheckRole.addEventListener("click", async () => {
    const roleName = roleSelect.value;
    const account = targetRoleAddress.value.trim();

    if (!account || !account.startsWith("0x") || account.length !== 42) {
      alert("Please provide a valid 42-character Ethereum address (0x...)");
      return;
    }

    try {
      const contract = ReLifeWallet.contract || ReLifeWallet.getReadOnlyContract();
      const roleHash = await resolveRoleHash(roleName);
      const has = await contract.hasRole(roleHash, account);

      roleCheckResult.style.display = "block";
      if (has) {
        roleCheckResult.innerHTML = `&#9989; <strong>Active:</strong> Account <code>${account}</code> holds <strong>${roleName}</strong>.`;
        roleCheckResult.style.borderColor = "var(--primary)";
        roleCheckResult.style.color = "var(--primary-light)";
      } else {
        roleCheckResult.innerHTML = `&#10060; <strong>Inactive:</strong> Account <code>${account}</code> DOES NOT hold <strong>${roleName}</strong>.`;
        roleCheckResult.style.borderColor = "var(--danger)";
        roleCheckResult.style.color = "var(--danger-light)";
      }
    } catch (err) {
      showAlert(ReLifeWallet.parseError(err), "danger");
    }
  });

  btnGrantRole.addEventListener("click", async () => {
    if (!isAdmin || !ReLifeWallet.contract) return;

    const roleName = roleSelect.value;
    const account = targetRoleAddress.value.trim();

    if (!account || !account.startsWith("0x") || account.length !== 42) {
      alert("Please provide a valid 42-character Ethereum address (0x...)");
      return;
    }

    btnGrantRole.disabled = true;
    hideAlert();

    try {
      const roleHash = await resolveRoleHash(roleName);
      const tx = await ReLifeWallet.contract.grantRole(roleHash, account);
      showAlert(`Granting role... TX: <code>${tx.hash}</code>`, "info");
      await tx.wait();

      showAlert(`Successfully granted <strong>${roleName}</strong> to <code>${account}</code>!`, "success");
      btnCheckRole.click();
      loadParticipantsDirectory();
    } catch (err) {
      showAlert(ReLifeWallet.parseError(err), "danger");
    } finally {
      btnGrantRole.disabled = false;
    }
  });

  btnRevokeRole.addEventListener("click", async () => {
    if (!isAdmin || !ReLifeWallet.contract) return;

    const roleName = roleSelect.value;
    const account = targetRoleAddress.value.trim();

    if (!account || !account.startsWith("0x") || account.length !== 42) {
      alert("Please provide a valid 42-character Ethereum address (0x...)");
      return;
    }

    // Role-specific confirmation prompt
    let confirmMsg = `Are you sure you want to revoke ${roleName} from ${account}? This will immediately prevent them from performing authorized lifecycle actions.`;
    if (roleName === "DEFAULT_ADMIN_ROLE") {
      confirmMsg = `⚠️ CAUTION: You are about to revoke the Contract Administrator role (DEFAULT_ADMIN_ROLE) from ${account}.\n\nNote: The contract strictly requires at least one active administrator at all times to prevent governance lockouts. Do you wish to proceed?`;
    }

    if (!confirm(confirmMsg)) {
      return;
    }

    btnRevokeRole.disabled = true;
    hideAlert();

    try {
      const roleHash = await resolveRoleHash(roleName);
      const tx = await ReLifeWallet.contract.revokeRole(roleHash, account);
      showAlert(`Revoking role... TX: <code>${tx.hash}</code>`, "info");
      await tx.wait();

      showAlert(`Successfully revoked <strong>${roleName}</strong> from <code>${account}</code>!`, "success");
      btnCheckRole.click();
      loadParticipantsDirectory();
    } catch (err) {
      showAlert(ReLifeWallet.parseError(err), "danger");
    } finally {
      btnRevokeRole.disabled = false;
    }
  });

  // -------------------------------------------------------------
  // EMERGENCY CIRCUIT BREAKER (PAUSE / UNPAUSE)
  // -------------------------------------------------------------
  async function refreshPauseStatus() {
    if (!pauseStatusBadge || !btnTogglePause) return;
    try {
      const contract = ReLifeWallet.contract || ReLifeWallet.getReadOnlyContract();
      if (!contract || typeof contract.paused !== "function") {
        pauseStatusBadge.className = "badge badge-info";
        pauseStatusBadge.innerText = "Contract Active";
        btnTogglePause.style.display = "none";
        return;
      }

      const isPaused = await contract.paused();
      if (isPaused) {
        pauseStatusBadge.className = "badge badge-danger";
        pauseStatusBadge.innerText = "CONTRACT PAUSED";
        btnTogglePause.className = "btn btn-success";
        btnTogglePause.innerText = "Unpause Contract";
      } else {
        pauseStatusBadge.className = "badge badge-success";
        pauseStatusBadge.innerText = "Contract Active";
        btnTogglePause.className = "btn btn-warning";
        btnTogglePause.innerText = "Pause Contract";
      }
      btnTogglePause.style.display = "inline-block";
    } catch (err) {
      console.warn("Pause status check failed:", err.message);
    }
  }

  if (btnTogglePause) {
    btnTogglePause.addEventListener("click", async () => {
      if (!isAdmin || !ReLifeWallet.contract) return;

      try {
        const isPaused = await ReLifeWallet.contract.paused();
        if (isPaused) {
          const confirmUnpause = confirm("Are you sure you want to UNPAUSE the ReLife smart contract? Normal lifecycle operations will resume.");
          if (!confirmUnpause) return;

          btnTogglePause.disabled = true;
          btnTogglePause.innerHTML = `<span class="spinner"></span> Unpausing...`;
          hideAlert();

          const tx = await ReLifeWallet.contract.unpause();
          showAlert(`Unpause transaction submitted: <code>${tx.hash}</code>. Waiting for block confirmation...`, "info");
          await tx.wait();

          showAlert("Smart contract has been successfully UNPAUSED! Lifecycle operations are restored.", "success");
        } else {
          const confirmPause = confirm("⚠️ EMERGENCY CIRCUIT BREAKER:\n\nAre you sure you want to PAUSE the ReLife smart contract?\n\nWhile paused, ALL state-changing transactions (product passport creation, ownership transfers, status updates, repair logs, recycling logs) will be blocked immediately. Read-only verification will remain available.");
          if (!confirmPause) return;

          btnTogglePause.disabled = true;
          btnTogglePause.innerHTML = `<span class="spinner"></span> Pausing...`;
          hideAlert();

          const tx = await ReLifeWallet.contract.pause();
          showAlert(`Pause transaction submitted: <code>${tx.hash}</code>. Waiting for block confirmation...`, "warning");
          await tx.wait();

          showAlert("Emergency Pause activated! Smart contract state-changing operations are now paused.", "warning");
        }

        await refreshPauseStatus();
        if (window.checkAndRenderPauseBanner) {
          await window.checkAndRenderPauseBanner();
        }
      } catch (err) {
        showAlert(ReLifeWallet.parseError(err), "danger");
      } finally {
        btnTogglePause.disabled = false;
        await refreshPauseStatus();
      }
    });
  }

  // -------------------------------------------------------------
  // PARTICIPANT DIRECTORY / EVENT AUDIT LOG
  // -------------------------------------------------------------
  btnRefreshParticipants.addEventListener("click", () => {
    loadParticipantsDirectory();
  });

  async function loadParticipantsDirectory() {
    try {
      const readContract = ReLifeWallet.getReadOnlyContract() || ReLifeWallet.contract;
      const contract = ReLifeWallet.contract || readContract;
      if (!contract) return;

      const safeStr = typeof window.toSafeString === "function"
        ? window.toSafeString
        : (v) => (v === undefined || v === null ? "" : String(v));

      participantsTableBody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">
            <span class="gd-inline-spinner"></span> Querying smart contract registration events from block ${Number(window.RELIFE_CONFIG?.deploymentBlock || ReLifeWallet.CANONICAL_DEPLOYMENT_BLOCK || 12300951)}...
          </td>
        </tr>
      `;

      // Prefer read-only Sepolia RPC contract so slow browser extensions don't drop getLogs / hasRole
      const queryContract = readContract || contract;
      const mfgRole = ethers.keccak256(ethers.toUtf8Bytes("MANUFACTURER_ROLE"));
      const repairRole = ethers.keccak256(ethers.toUtf8Bytes("REPAIR_CENTER_ROLE"));
      const recyclerRole = ethers.keccak256(ethers.toUtf8Bytes("RECYCLER_ROLE"));

      const rawDeployBlock = Number(window.RELIFE_CONFIG?.deploymentBlock || ReLifeWallet.CANONICAL_DEPLOYMENT_BLOCK || 12300951);
      const startBlock = Number.isFinite(rawDeployBlock) && rawDeployBlock > 0 ? rawDeployBlock : 12300951;
      const activeProvider =
        ReLifeWallet.getReadOnlyProvider?.() ||
        ReLifeWallet.provider ||
        queryContract.runner?.provider ||
        null;

      const latestBlock = typeof ReLifeWallet.getLatestBlockResilient === "function"
        ? await ReLifeWallet.getLatestBlockResilient(startBlock, activeProvider)
        : Number(await activeProvider.getBlockNumber());

      const queryBatchedStrict = async (filter) => {
        if (typeof ReLifeWallet.queryFilterBatched === "function") {
          return await ReLifeWallet.queryFilterBatched(
            queryContract,
            filter,
            startBlock,
            latestBlock,
            2000,
            { strict: true, maxRetries: 2 }
          );
        }
        return await queryContract.queryFilter(filter, startBlock, latestBlock);
      };

      // Query ALL registration & RoleGranted events sequentially in 2000-block batches to avoid RPC rate-limit bursts
      const mfgEvents = await queryBatchedStrict(queryContract.filters.ManufacturerRegistered());
      const repairEvents = await queryBatchedStrict(queryContract.filters.RepairCenterRegistered());
      const recyclerEvents = await queryBatchedStrict(queryContract.filters.RecyclerRegistered());
      const grantedEvents = await queryBatchedStrict(queryContract.filters.RoleGranted());

      const roleHashToName = {
        [safeStr(mfgRole).toLowerCase()]: "MANUFACTURER",
        [safeStr(repairRole).toLowerCase()]: "REPAIR_CENTER",
        [safeStr(recyclerRole).toLowerCase()]: "RECYCLER",
      };
      const roleNameToHash = {
        MANUFACTURER: mfgRole,
        REPAIR_CENTER: repairRole,
        RECYCLER: recyclerRole,
      };

      // Build and dedupe participant entries by lowercase Ethereum address
      const byAddress = new Map();
      const upsertEntry = (rawAddr, { orgName, roleName, registeredBy, blockNumber }) => {
        const account = safeStr(rawAddr).trim();
        if (!account || account === "0x0000000000000000000000000000000000000000") return;
        const key = account.toLowerCase();
        const blockNum = Number(blockNumber || 0);
        const byAddr = safeStr(registeredBy).trim();
        const cleanOrg = safeStr(orgName).trim();

        let entry = byAddress.get(key);
        if (!entry) {
          entry = {
            account,
            name: "",
            rolesSeen: new Set(),
            registeredBy: "",
            lastBlock: blockNum,
          };
          byAddress.set(key, entry);
        }

        if (cleanOrg) {
          entry.name = cleanOrg;
        }
        if (roleName) {
          entry.rolesSeen.add(roleName);
        }
        if (byAddr && (!entry.registeredBy || blockNum >= entry.lastBlock || cleanOrg)) {
          entry.registeredBy = byAddr;
        }
        if (blockNum > entry.lastBlock) {
          entry.lastBlock = blockNum;
        }
      };

      for (const ev of mfgEvents) {
        upsertEntry(ev.args?.account ?? ev.args?.[0], {
          orgName: ev.args?.name ?? ev.args?.[1],
          roleName: "MANUFACTURER",
          registeredBy: ev.args?.registeredBy ?? ev.args?.[2],
          blockNumber: ev.blockNumber,
        });
      }

      for (const ev of repairEvents) {
        upsertEntry(ev.args?.account ?? ev.args?.[0], {
          orgName: ev.args?.name ?? ev.args?.[1],
          roleName: "REPAIR_CENTER",
          registeredBy: ev.args?.registeredBy ?? ev.args?.[2],
          blockNumber: ev.blockNumber,
        });
      }

      for (const ev of recyclerEvents) {
        upsertEntry(ev.args?.account ?? ev.args?.[0], {
          orgName: ev.args?.name ?? ev.args?.[1],
          roleName: "RECYCLER",
          registeredBy: ev.args?.registeredBy ?? ev.args?.[2],
          blockNumber: ev.blockNumber,
        });
      }

      for (const ev of grantedEvents) {
        const rHash = safeStr(ev.args?.role ?? ev.args?.[0]).toLowerCase();
        const matchedRole = roleHashToName[rHash];
        if (!matchedRole) continue; // Skip DEFAULT_ADMIN_ROLE or non-partner roles
        upsertEntry(ev.args?.account ?? ev.args?.[1], {
          orgName: "",
          roleName: matchedRole,
          registeredBy: ev.args?.sender ?? ev.args?.[2],
          blockNumber: ev.blockNumber,
        });
      }

      // Check live on-chain hasRole() per deduped address & build final rows
      const records = [];
      for (const entry of byAddress.values()) {
        const seenList = Array.from(entry.rolesSeen);
        const roleChecks = await Promise.all(
          seenList.map(async (rName) => ({
            rName,
            active: typeof ReLifeWallet.hasRoleResilient === "function"
              ? await ReLifeWallet.hasRoleResilient(queryContract, roleNameToHash[rName], entry.account)
              : await queryContract.hasRole(roleNameToHash[rName], entry.account),
          }))
        );

        const activeRoles = roleChecks.filter((rc) => rc.active).map((rc) => rc.rName);
        const isNamedPartner = Boolean(entry.name);

        // Drop un-named RoleGranted-only addresses whose role was later revoked
        if (activeRoles.length === 0 && !isNamedPartner) {
          continue;
        }

        records.push({
          name: isNamedPartner ? entry.name : "Not named",
          roleName: activeRoles.length > 0 ? activeRoles.join(", ") : seenList.join(", "),
          account: entry.account,
          registeredBy: entry.registeredBy || "-",
          isActive: activeRoles.length > 0,
          blockNumber: entry.lastBlock,
        });
      }

      if (records.length === 0) {
        participantsTableBody.innerHTML = `
          <tr>
            <td colspan="5" style="text-align: center; color: var(--text-muted); padding: 2rem;">
              No participants registered on this network yet. Use the onboarding forms above to register partners.
            </td>
          </tr>
        `;
        return;
      }

      // Render table rows using safe escaping + Etherscan links
      participantsTableBody.innerHTML = records.map((r) => {
        const statusBadge = r.isActive
          ? `<span class="badge badge-success">Active</span>`
          : `<span class="badge badge-danger">Revoked</span>`;

        const shortAddr = `${r.account.slice(0, 6)}...${r.account.slice(-4)}`;
        const addrUrl = `https://sepolia.etherscan.io/address/${encodeURIComponent(r.account)}`;

        const hasValidBy = r.registeredBy && r.registeredBy.startsWith("0x") && r.registeredBy.length >= 10;
        const shortBy = hasValidBy ? `${r.registeredBy.slice(0, 6)}...${r.registeredBy.slice(-4)}` : escapeHtml(r.registeredBy);
        const byCell = hasValidBy
          ? `<a href="https://sepolia.etherscan.io/address/${encodeURIComponent(r.registeredBy)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(r.registeredBy)}" style="color: var(--gd-muted, #94a3b8); text-decoration: underline;"><code>${shortBy}</code></a>`
          : `<code>${shortBy}</code>`;

        return `
          <tr>
            <td><strong>${escapeHtml(r.name)}</strong></td>
            <td><code>${escapeHtml(r.roleName)}</code></td>
            <td title="${escapeHtml(r.account)}"><a href="${addrUrl}" target="_blank" rel="noopener noreferrer" style="color: var(--gd-cyan-400, #22d3ee); text-decoration: underline;"><code>${shortAddr}</code></a></td>
            <td>${byCell}</td>
            <td>${statusBadge}</td>
          </tr>
        `;
      }).join("");

    } catch (err) {
      console.error("Directory loading error:", err);
      const safeErrMsg = escapeHtml(ReLifeWallet.parseError ? ReLifeWallet.parseError(err) : (err.message || String(err)));
      participantsTableBody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align: center; color: #f87171; padding: 1.5rem;">
            <div>Unable to load participant directory: ${safeErrMsg}</div>
            <button type="button" id="btnRetryAdminDirectory" class="gd-retry-btn" style="margin-top: 0.75rem;">Retry</button>
          </td>
        </tr>
      `;
      const retryBtn = document.getElementById("btnRetryAdminDirectory");
      if (retryBtn) {
        retryBtn.addEventListener("click", () => loadParticipantsDirectory());
      }
    }
  }

  function escapeHtml(str) {
    if (!str) return "";
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
});

