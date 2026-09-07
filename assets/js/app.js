let currentUser = null;
let ideasCache = [];
let dashboardCache = null;
let selectedDashboardPlant = "all";
let selectedDashboardYear = new Date().getFullYear();
let masterPlants = [];
let ciPlantFilter = "all";
let ciTimeFilter = "all";
let ciPendingIdeaId = null;
let selectedMyPageYear = new Date().getFullYear();
let selectedMyPagePlant = "all";
let currentRoute = "home";
let cipBankAccountsCache = [];
let cipBankMatriculeFilter = "";

async function loadMasterPlants() {
  try {
    const data = await api("api/master_data.php");
    masterPlants = data.plants || [];
    refreshPlantDropdowns();
  } catch (error) {
    console.warn("Could not load master plants:", error);
  }
}

function getPlantCodes() {
  return masterPlants.map((plant) => plant.plant_code);
}

function getSegmentsForPlant(plantCode) {
  const plant = masterPlants.find((p) => p.plant_code === plantCode);
  return (plant?.segments || []).map((segment) => segment.segment_name);
}

function refreshPlantDropdowns() {
  const plantCodes = getPlantCodes();

  const dashboardFilter = document.getElementById("dashboardPlantFilter");
  if (dashboardFilter) {
    const currentValue = dashboardFilter.value || selectedDashboardPlant || "all";

    dashboardFilter.innerHTML = `
      <option value="all">All Plants / Country</option>
      ${plantCodes.map((plant) => `<option value="${plant}">${plant}</option>`).join("")}
    `;

    dashboardFilter.value = plantCodes.includes(currentValue) ? currentValue : "all";
  }

  const targetPlant = document.getElementById("bulkTargetPlant");
  if (targetPlant) {
    const currentValue = targetPlant.value || "";

    targetPlant.innerHTML = `
      <option value="">Select Plant</option>
      ${plantCodes.map((plant) => `<option value="${plant}">${plant}</option>`).join("")}
    `;

    targetPlant.value = plantCodes.includes(currentValue) ? currentValue : "";
  }

  const ideaPlant =
    document.getElementById("ideaPlant") ||
    document.querySelector('#ideaForm [name="plant"]');

  if (ideaPlant) {
    const currentValue = ideaPlant.value || "";

    ideaPlant.innerHTML = `
      <option value="">Select Plant</option>
      ${plantCodes.map((plant) => `<option value="${plant}">${plant}</option>`).join("")}
    `;

    ideaPlant.value = plantCodes.includes(currentValue) ? currentValue : "";
  }
  updateSegmentOptions();

  if (document.getElementById("bulkTargetPlant")) {
    renderBulkTargetRows();
  }
}

function savingKeuro(value) {
  return `${number(value)} K€`;
}

function updateSegmentOptions() {
  const plantSelect =
    document.getElementById("ideaPlant") ||
    document.querySelector('#ideaForm [name="plant"]');

  const segmentSelect =
    document.getElementById("ideaSegment") ||
    document.querySelector('#ideaForm [name="segment"]');

  if (!plantSelect || !segmentSelect) return;

  const plant = plantSelect.value;
  let segments = getSegmentsForPlant(plant);

  

  segmentSelect.innerHTML = `
    <option value="">Select Segment</option>
    ${segments.map((segment) => `
      <option value="${segment}">${segment}</option>
    `).join("")}
  `;
}

function setupIdeaTypeFields() {
  const form = document.getElementById("ideaForm");
  if (!form) return;

  if (form.querySelector('[name="idea_type"]')) {
    toggleIdeaTypeFields();
    return;
  }

  const titleInput = form.querySelector('[name="title"]');
  const titleLabel = titleInput ? titleInput.closest("label") : null;

  const typeHtml = `
    <label>
      Submission Type
      <select name="idea_type" id="ideaType" required>
        <option value="cip">CIP</option>
        <option value="innovation">Innovation</option>
      </select>
    </label>

    <div id="innovationFields" class="form-grid hidden">
      

      <label>
        Innovation Saving Amount (€)
        <input
          name="innovation_saving_euro"
          type="number"
          min="0"
          step="0.01"
          placeholder="Saving in Euro"
        />
      </label>
      <label>
      Innovation Saving Amount (TND)
      <input
       name="innovation_saving_tnd"
       type="number"
       min="0"
       step="0.01"
       placeholder="Saving in TND"
      />
     </label>

      <label>
        Innovation Prime Amount (TND)
        <input
          name="innovation_prime_tnd"
          type="number"
          min="0"
          max="4000"
          step="0.01"
          placeholder="Prime in TND"
        />
      </label>
      
    </div>
  `;

  if (titleLabel) {
    titleLabel.insertAdjacentHTML("beforebegin", typeHtml);
  } else {
    form.insertAdjacentHTML("afterbegin", typeHtml);
  }
  const innovationFields = document.getElementById("innovationFields");
  const submitButton = form.querySelector(
  'button[type="submit"], input[type="submit"]'
   );

  if (innovationFields && submitButton) {
  const submitArea =
    submitButton.closest(".form-actions") || submitButton;

  submitArea.insertAdjacentElement(
    "beforebegin",
    innovationFields
  );
  }
  const ideaType = document.getElementById("ideaType");
  if (ideaType) {
    ideaType.addEventListener("change", toggleIdeaTypeFields);
  }
  
  toggleIdeaTypeFields();
  
}

function toggleIdeaTypeFields() {
  const form = document.getElementById("ideaForm");
  if (!form) return;

  const ideaType = form.querySelector('[name="idea_type"]')?.value || "cip";
  const innovationFields = document.getElementById("innovationFields");

  const innovationInputs = [
    form.querySelector('[name="innovation_saving_euro"]'),
    form.querySelector('[name="innovation_saving_tnd"]'),
    form.querySelector('[name="innovation_prime_tnd"]'),
  ];

  if (innovationFields) {
    innovationFields.classList.toggle("hidden", ideaType !== "innovation");
  }

  innovationInputs.forEach((input) => {
    if (!input) return;

    if (ideaType === "innovation") {
      input.required = true;
    } else {
      input.required = false;
      input.value = "";
    }
  });
}




function innovationParticipantRowHtml() {
  return `
    <div class="leader-row innovation-participant-row">
      <label>
        Participant Name
        <input name="leader_name[]" required />
      </label>

      <label>
        Participant Matricule
        <input name="leader_matricule[]" required />
      </label>

      <label>
        Participant Email
        <input name="leader_email[]" type="email" required />
      </label>

      <label>
        Participant Department
        <select name="leader_department[]" required>
          <option value="">Select Department</option>
          ${TARGET_DEPARTMENTS.map((department) => `
            <option value="${escapeHtml(department)}">
              ${escapeHtml(department)}
            </option>
          `).join("")}
        </select>
      </label>

      <label>
        Prime Split %
        <input name="leader_percent[]" type="number" min="0" max="100" step="0.01" required />
      </label>

      <button class="btn small danger" type="button" data-remove-innovation-participant>
        Remove
      </button>
    </div>
  `;
}



const routeTitles = {
  home: 'Home Page',
  submit: 'Submit Idea',
  'my-page': 'My Page',
  tasks: 'Tasks',
  "account-requests": "Account Requests",
};

const roleLabels = {
  opex: 'OpEx interface',
  ci_coordinator: 'CI Coordinator interface',
  controlling: 'Controlling interface',
  plant_manager: 'Plant Manager interface',
  pai: 'Payroll interface',
  admin: 'Administrator interface',
};

const statusClass = {
  Pending: 'pending',
  Validated: 'validated',
  Rejected: 'rejected',
  'IDM Submitted': 'saving',
  'Saving Calculation': 'saving',
  'Saving Validation': 'saving',
  'CIP Validation': 'cip',
  'Payroll Conversion': 'Payroll',
  Closed: 'closed',
};

function getFileLabels() {
  return {
    presentation_path: "Presentation (PPTX)",
    kaizen_card_path: "Kaizen Card (Excel)",
    saving_sheet_path: "Saving Sheet (Excel)",
    idm_sheet_path: "IDM Sheet PDF Form",
    supporting_evidence_path: "Supporting Evidence (Optional)",
    final_saving_sheet_path: "Final Saving Sheet (Excel)",
  };
}

window.updateSegmentOptions = updateSegmentOptions;

async function loadIdeas() {
  try {
    const params = new URLSearchParams();

    const statusFilter = document.getElementById("statusFilter");
    if (statusFilter && statusFilter.value) {
      params.set("status", statusFilter.value);
    }

    if (currentRoute === "my-page") {
      const yearFilter = document.getElementById("myPageYearFilter");
      const plantFilter = document.getElementById("myPagePlantFilter");

      if (yearFilter && yearFilter.value && yearFilter.value !== "all") {
        params.set("year", yearFilter.value);
      }

      if (plantFilter && plantFilter.value && plantFilter.value !== "all") {
        params.set("plant", plantFilter.value);
      }


    }

    const url = params.toString()
      ? `api/ideas.php?${params.toString()}`
      : "api/ideas.php";

    console.log("loadIdeas URL:", url);


    const data = await api(url);

    ideasCache = Array.isArray(data)
      ? data
      : data.ideas || data.data || data.items || [];

    if (typeof renderIdeasTable === "function") {
      renderIdeasTable();
    }

    if (typeof renderTasks === "function") {
      renderTasks();
    }
  } catch (error) {
    console.error("loadIdeas error:", error);
    showAlert(error.message || "Could not load ideas.", "error");
  }
}

window.loadIdeas = loadIdeas;

async function handleIdeaSubmit(event) {
  event.preventDefault();

  const form = event.target;
  const formData = new FormData(form);
  const ideaType = formData.get("idea_type") || "cip";

  if (ideaType === "innovation") {
    const innovationSavingEuro = Number(
      formData.get("innovation_saving_euro") || 0
    );

    const innovationSavingTnd = Number(
      formData.get("innovation_saving_tnd") || 0
    );

    const innovationPrimeTnd = Number(
      formData.get("innovation_prime_tnd") || 0
    );

    if (
      innovationSavingEuro <= 0 ||
      innovationSavingTnd <= 0 ||
      innovationPrimeTnd <= 0 ||
      innovationPrimeTnd > 4000
    ) {
      showAlert(
        "Innovation saving amounts in EUR and TND are required. " +
        "The Innovation prime cannot exceed 4,000 TND.",
        "error"
      );
      return;
    }
  }

  try {
    const data = await api("api/ideas.php", {
      method: "POST",
      body: formData,
    });

    showAlert(
      data.message || "Idea submitted successfully.",
      "success"
    );

    form.reset();

    if (typeof updateSegmentOptions === "function") {
      updateSegmentOptions();
    }

    await loadIdeas();
    routeTo("my-page");
  } catch (error) {
    showAlert(
      error.message || "Could not submit idea.",
      "error"
    );
  }
}

window.handleIdeaSubmit = handleIdeaSubmit;
function renderCipDocumentsCell(idea) {
  const docs = [
    ["IDM Sheet", idea.idm_sheet_path],
    ["Presentation", idea.presentation_path],
    ["Kaizen Card", idea.kaizen_card_path],
    ["Saving Sheet", idea.saving_sheet_path],
    ["Final Saving Sheet", idea.final_saving_sheet_path],
    ["Supporting Evidence", idea.supporting_evidence_path],
    ["Validation Fiche", idea.validation_pdf_path],
  ].filter(([, path]) => path);

  if (!docs.length) return "-";

  return `
    <details class="cip-documents-menu">
      <summary>Open</summary>
      <div class="cip-documents-list">
        ${docs
      .map(
        ([label, path]) => `
              <a href="${escapeHtml(path)}" target="_blank" rel="noopener">
                ${escapeHtml(label)}
              </a>
            `
      )
      .join("")}
      </div>
    </details>
  `;
}
function renderIdeasTable() {
  const table = document.getElementById("ideasTable");
  if (!table) return;

  table.innerHTML = `
    <thead>
      <tr>
        <th>CIP IDM N°</th>
        <th>Title of CIP</th>
        <th>CIP Leader</th>
        <th>CIP Documents</th>
        <th>Plant</th>
        <th>Department</th>
        <th>Segment</th>
        <th>Year</th>
        <th>Month</th>
        <th>State of CIP</th>
        <th>Saving K€</th>
        <th>Actions</th>
      </tr>
    </thead>

    <tbody>
      ${ideasCache
      .map(
        (idea) => `
              <tr class="${
                 String(idea.idea_type || "").toLowerCase() === "innovation"
                  ? "innovation-row"
                  : ""
                  }">
                <td>${escapeHtml(idea.cip_idm_number || "-")}</td>
                <td>${escapeHtml(idea.title || "-")}</td>
                <td>${escapeHtml(idea.cip_leader_name || "-")}</td>
                <td>${renderCipDocumentsCell(idea)}</td>
                <td>${escapeHtml(idea.plant || "-")}</td>
                <td>${escapeHtml(idea.saving_departments_display || idea.department || "-")}</td>
                <td>${escapeHtml(idea.segment || "-")}</td>
                <td>${escapeHtml(idea.idea_year || "-")}</td>
                <td>${escapeHtml(idea.month || "-")}</td>
                <td>${badge(idea.status || "Pending")}</td>
                <td>${idea.final_saving_amount
            ? savingKeuro(idea.final_saving_amount)
            : "-"
          }</td>
                <td>
                  <button class="btn small" data-history="${idea.id}">
                    History
                  </button>
                </td>
              </tr>
            `
      )
      .join("") ||
    `<tr>
          <td colspan="12">No ideas found.</td>
        </tr>`
    }
    </tbody>
  `;
}

window.renderIdeasTable = renderIdeasTable;
function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function money(value) {
  const n = Number(value || 0);
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
}

function number(value) {
  return new Intl.NumberFormat().format(Number(value || 0));
}

function badge(status) {
  return `<span class="badge ${statusClass[status] || 'pending'}">${escapeHtml(status)}</span>`;
}

function showAlert(message, type = 'success') {
  const alert = document.getElementById('alert');
  alert.textContent = message;
  alert.className = `alert ${type}`;
  setTimeout(() => alert.classList.add('hidden'), 4500);
}

async function api(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    throw new Error(data.message || 'Request failed.');
  }
  return data;
}

function updateAdminNavigationLabel() {
  if (currentUser?.role !== "admin") return;

  const submitBtn = document.querySelector('[data-route="submit"]');
  if (submitBtn) {
    submitBtn.innerHTML = "+ Add Plant";
  }

  const myPageBtn = document.querySelector('[data-route="my-page"]');
  if (myPageBtn) {
    myPageBtn.remove();
  }

  const tasksBtn = document.querySelector('[data-route="tasks"]');
  if (tasksBtn) {
    tasksBtn.innerHTML = "▦ Submit Targets";
  }

  const sideNav = document.getElementById("sideNav");

  if (sideNav && !document.querySelector('[data-route="account-requests"]')) {
    sideNav.insertAdjacentHTML(
      "beforeend",
      `
        <button class="nav-link" type="button" data-route="account-requests">
          👤 Account Requests
        </button>
      `
    );
  }
}

function getPlantCodes() {
  return masterPlants.map((plant) => plant.plant_code);
}

function getSegmentsForPlant(plantCode) {
  const plant = masterPlants.find((p) => p.plant_code === plantCode);
  return (plant?.segments || []).map((segment) => segment.segment_name);
}

function refreshPlantDropdowns() {
  const plantCodes = getPlantCodes();

  const dashboardFilter = document.getElementById("dashboardPlantFilter");
  if (dashboardFilter) {
    const currentValue = dashboardFilter.value || selectedDashboardPlant || "all";

    dashboardFilter.innerHTML = `
      <option value="all">All Plants / Country</option>
      ${plantCodes.map((plant) => `<option value="${plant}">${plant}</option>`).join("")}
    `;

    dashboardFilter.value = plantCodes.includes(currentValue) ? currentValue : "all";
  }

  const targetPlant = document.getElementById("bulkTargetPlant");
  if (targetPlant) {
    const currentValue = targetPlant.value || "";

    targetPlant.innerHTML = `
      <option value="">Select Plant</option>
      ${plantCodes.map((plant) => `<option value="${plant}">${plant}</option>`).join("")}
    `;

    targetPlant.value = plantCodes.includes(currentValue) ? currentValue : "";
  }

  const ideaPlant =
    document.getElementById("ideaPlant") ||
    document.querySelector('#ideaForm [name="plant"]');

  if (ideaPlant) {
    const currentValue = ideaPlant.value || "";

    ideaPlant.innerHTML = `
      <option value="">Select Plant</option>
      ${plantCodes.map((plant) => `<option value="${plant}">${plant}</option>`).join("")}
    `;

    ideaPlant.value = plantCodes.includes(currentValue) ? currentValue : "";
  }
}

function populateDashboardYearOptions() {
  const yearSelect = document.getElementById("dashboardYearFilter");
  if (!yearSelect) return;

  const currentYear = new Date().getFullYear();
  const startYear = currentYear - 5;
  const endYear = currentYear + 5;

  yearSelect.innerHTML = "";

  for (let year = endYear; year >= startYear; year--) {
    yearSelect.insertAdjacentHTML(
      "beforeend",
      `<option value="${year}">${year}</option>`
    );
  }

  yearSelect.value = selectedDashboardYear;
}

function populateMyPageFilters() {
  const yearSelect = document.getElementById("myPageYearFilter");
  const plantSelect = document.getElementById("myPagePlantFilter");

  if (yearSelect) {
    const currentYear = new Date().getFullYear();
    const startYear = currentYear - 5;

    yearSelect.innerHTML = `<option value="all">All Years</option>`;

    for (let year = currentYear; year >= startYear; year--) {
      yearSelect.insertAdjacentHTML(
        "beforeend",
        `<option value="${year}">${year}</option>`
      );
    }

    yearSelect.value = selectedMyPageYear || currentYear;
  }

  if (plantSelect) {
    const plants = getPlantCodes();

    plantSelect.innerHTML = `
      <option value="all">All Plants</option>
      ${plants.map((plant) => `<option value="${plant}">${plant}</option>`).join("")}
    `;

    plantSelect.value = selectedMyPagePlant || "all";
  }
}

async function init() {
  try {
    const session = await api('api/session.php');
    if (!session.user) {
      window.location.href = 'index.html';
      return;
    }
    currentUser = session.user;
    buildNavigation();
    await loadMasterPlants();
    updateAdminNavigationLabel();
    attachEvents();
    fixSubmitIdeaLeaderFields();

    routeTo('home');
    // await loadIdeas();
    // await loadDashboard();
  } catch (error) {
    console.error("APP INIT ERROR:", error);
    alert("App error. Open Console to see details.");
  }
}

function buildNavigation() {
  document.getElementById('roleText').textContent = `${roleLabels[currentUser.role] || currentUser.role} · ${currentUser.name}`;
  const nav = document.getElementById('sideNav');
  const items = [
    ['home', '⌂ Home Page'],
    ['my-page', '▣ My Page'],
    ['tasks', '☷ Tasks'],
  ];
  if (['opex', 'admin'].includes(currentUser.role)) {
    items.splice(1, 0, ['submit', '+ Submit Idea']);
  }
  nav.innerHTML = items.map(([route, label]) => `<button data-route="${route}">${label}</button>`).join('');
}

async function handleCiDecision(ideaId, decision, comment = "") {
  try {
    const data = await api("api/actions.php", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        action: "ci_decision",
        idea_id: ideaId,
        decision: decision,
        comment: comment,
      }),
    });

    showAlert(data.message || "CI decision saved.", "success");

    await loadIdeas();
    renderTasks();
  } catch (error) {
    showAlert(error.message || "Could not save CI decision.", "error");
  }
}
function fixSubmitIdeaLeaderFields() {
  const form = document.getElementById("ideaForm");
  if (!form) return;

  const oldLeaderField = form.querySelector('[name="leader_percent[]"]');
  if (!oldLeaderField) return;

  const oldBlock =
    oldLeaderField.closest(".leader-section") ||
    oldLeaderField.closest(".full-row") ||
    oldLeaderField.closest("#leaderRows")?.parentElement;

  if (!oldBlock) return;

  oldBlock.insertAdjacentHTML(
    "beforebegin",
    `
      <label>
        CIP Leader Name
        <input name="cip_leader_name" placeholder="Leader name" required />
      </label>

      <label>
        CIP Leader Email
        <input
          name="cip_leader_email"
          type="email"
          placeholder="employee@company.com"
          required
        />
      </label>
    `
  );

  oldBlock.remove();
}
function fixSubmitIdeaLeaderFields() {
  const form = document.getElementById("ideaForm");
  if (!form) return;

  const oldLeaderField = form.querySelector('[name="leader_percent[]"]');
  if (!oldLeaderField) return;

  const oldBlock =
    oldLeaderField.closest(".leader-section") ||
    oldLeaderField.closest(".full-row") ||
    oldLeaderField.closest("#leaderRows")?.parentElement;

  if (!oldBlock) return;

  oldBlock.insertAdjacentHTML(
    "beforebegin",
    `
      <label>
        CIP Leader Name
        <input name="cip_leader_name" placeholder="Leader name" required />
      </label>

      <label>
        CIP Leader Email
        <input
          name="cip_leader_email"
          type="email"
          placeholder="employee@company.com"
          required
        />
      </label>
    `
  );

  oldBlock.remove();
}

async function saveBulkTargets() {
  const year = Number(document.getElementById("bulkTargetYear")?.value || 0);
  const plant = document.getElementById("bulkTargetPlant")?.value || "";

  if (!year || !plant) {
    showAlert("Please select year and plant first.", "error");
    return;
  }

  const rows = document.querySelectorAll("[data-target-row]");

  if (!rows.length) {
    showAlert("No target rows to save.", "error");
    return;
  }

  const payloads = Array.from(rows).map((row) => {
    const targetValue = Number(row.querySelector("[data-target-value]")?.value || 0);
    const stretchValue = Number(row.querySelector("[data-stretch-value]")?.value || 0);

    return {
      target_year: year,
      target_type: row.dataset.type,
      plant: plant,
      target_name: row.dataset.name,
      target_year_value: targetValue,
      stretch_year_value: stretchValue,
    };
  });

  try {
    for (const payload of payloads) {
      await api("api/targets.php", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
    }

    showAlert("All targets saved successfully.", "success");
    await loadBulkTargetsForPlant();
  } catch (error) {
    showAlert(error.message || "Could not save targets.", "error");
  }
}

document.addEventListener("input", (event) => {
  if (!event.target.classList.contains("cip-bank-price-input")) return;

  const form = event.target.closest(".cip-bank-purchase-form");
  if (!form) return;

  const price = Number(event.target.value || 0);
  const points = Math.round((price * 100 / 30) * 100) / 100;

  const preview = form.querySelector(".cip-bank-points-preview");

  if (preview) {
    preview.textContent = price > 0 ? `${number(points)} pts` : "Auto";
  }
});

function attachEvents() {
  document.addEventListener("change", async (event) => {
    if (event.target.id === "myPageYearFilter") {
      selectedMyPageYear = event.target.value;
      await loadIdeas();
    }

    if (event.target.id === "myPagePlantFilter") {
      selectedMyPagePlant = event.target.value;
      await loadIdeas();
    }
  });
  document.addEventListener("click", async (event) => {


   const addInnovationPrimeBtn = event.target.closest("[data-add-innovation-prime]");

   if (addInnovationPrimeBtn) {
     event.preventDefault();

    const form = addInnovationPrimeBtn.closest(".cip-bank-innovation-form");

    if (form) {
      await handleAddInnovationPrime(form);
    }

    return;
   }
    const approveAccountId = event.target.dataset.accountApprove;
    if (approveAccountId) {
      await handleAccountRequestAction(approveAccountId, "approve");
      return;
    }
    const cipBankSubtractBtn = event.target.closest("[data-cip-bank-subtract]");
    if (cipBankSubtractBtn) {
      event.preventDefault();
      event.stopPropagation();

      const form = cipBankSubtractBtn.closest(".cip-bank-purchase-form");

      if (form) {
        await handleCipBankPurchaseSubmit(form);
      }

      return;
    }
    const cipBankHistoryBtn = event.target.closest("[data-cip-bank-history]");
    if (cipBankHistoryBtn) {
      showCipBankHistory(cipBankHistoryBtn.dataset.cipBankHistory);
      return;
    }
    const rejectAccountId = event.target.dataset.accountReject;
    if (rejectAccountId) {
      if (!confirm("Reject this account request?")) return;

      await handleAccountRequestAction(rejectAccountId, "reject");
      return;
    }
    const addMasterSegmentRowBtn = event.target.closest("#addMasterSegmentRowBtn");
    if (addMasterSegmentRowBtn) {
      addMasterSegmentRow();
      return;
    }

    const removeMasterSegmentBtn = event.target.closest("[data-remove-master-segment]");
    if (removeMasterSegmentBtn) {
      const rows = document.querySelectorAll("#masterSegmentRows tr");

      if (rows.length > 1) {
        removeMasterSegmentBtn.closest("tr").remove();
      }

      return;
    }

    const saveMasterDataBtn = event.target.closest("#saveMasterDataBtn");
    if (saveMasterDataBtn) {
      await saveMasterData();
      return;
    }
    const addPlantBtn = event.target.closest("#addPlantBtn");
    if (addPlantBtn) {
      await addMasterPlant();
      return;
    }

    const addSegmentBtn = event.target.closest("#addSegmentBtn");
    if (addSegmentBtn) {
      await addMasterSegment();
      return;
    }
    const saveBulkTargetsBtn = event.target.closest("#saveBulkTargetsBtn");
    if (saveBulkTargetsBtn) {
      await saveBulkTargets();
      return;
    }
    //const loadTargetsBtn = event.target.closest("#loadTargetsBtn");
    //if (loadTargetsBtn) {
    //   await loadTargets();
    //  return;
    // }

    const deleteTargetBtn = event.target.closest("[data-delete-target]");
    if (deleteTargetBtn) {
      await deleteTarget(deleteTargetBtn.dataset.deleteTarget);
      return;
    }

    const addSplitBtn = event.target.closest("[data-add-split-participant]");
    if (addSplitBtn) {
      const ideaId = addSplitBtn.dataset.addSplitParticipant;
      const rows = document.getElementById(`splitRows-${ideaId}`);

      rows.insertAdjacentHTML(
        "beforeend",
        `
          <div class="leader-row">
            <label>
              Participant Name
              <input name="leader_name[]" required />
            </label>
            
            <label>
             Participant Matricule
            <input name="leader_matricule[]" required />
            </label>
            
            <label>
              Email
              <input name="leader_email[]" type="email" required />
            </label>
            <label>
              Participant Department
             <select name="leader_department[]" required>
               <option value="">Select Department</option>
               ${TARGET_DEPARTMENTS.map((department) => `
               <option value="${escapeHtml(department)}">
                 ${escapeHtml(department)}
               </option>
              `).join("")}
             </select>
           </label>
            <label>
              Percentage
              <input
                name="leader_percent[]"
                type="number"
                min="0"
                max="100"
                step="0.01"
                required
              />
            </label>

            <button class="btn small danger" type="button" data-remove-split-participant>
              Remove
            </button>
          </div>
        `
      );

      return;
    }

    const removeSplitBtn = event.target.closest("[data-remove-split-participant]");
    if (removeSplitBtn) {
      const row = removeSplitBtn.closest(".leader-row");
      if (row) row.remove();
      return;
    }

    const controllingRejectId = event.target.dataset.controllingReject;

    if (controllingRejectId) {
      await handleControllingReject(controllingRejectId);
      return;
    }

    const showCiPendingBtn = event.target.closest("[data-show-ci-pending]");

    if (showCiPendingBtn) {
      ciPendingIdeaId = showCiPendingBtn.dataset.showCiPending;
      renderTasks();
      return;
    }

    const routeBtn = event.target.closest("[data-route]");
    if (routeBtn) routeTo(routeBtn.dataset.route);

    const historyBtn = event.target.closest("[data-history]");
    if (historyBtn) openHistory(historyBtn.dataset.history);

    const ciBtn = event.target.closest("[data-ci-decision]");
    if (ciBtn) {
      await handleCiDecision(ciBtn.dataset.idea, ciBtn.dataset.ciDecision);
      return;
    }

    const plantBtn = event.target.closest("[data-plant-decision]");
    if (plantBtn) {
      handlePlantDecision(
        plantBtn.dataset.idea,
        plantBtn.dataset.plantDecision
      );
      return;
    }


  });

  document.addEventListener("submit", async (event) => {
    const targetForm = event.target.closest("#targetForm");

    if (targetForm) {
      event.preventDefault();
      await handleTargetSubmit(event);
      return;
    }
    const ciPendingForm = event.target.closest(".ci-pending-form");
    const opexPackageForm = event.target.closest(".opex-package-form");
    const opexSplitForm = event.target.closest(".opex-split-form");

    if (opexSplitForm) {
      event.preventDefault();
      await handleOpexSplitSubmit(event);
      return;
    }
    if (opexPackageForm) {
      event.preventDefault();
      await handleOpexPackageSubmit(event);
      return;
    }

    if (ciPendingForm) {
      event.preventDefault();
      await handleCiPendingSubmit(event);
      return;
    }

    const uploadForm = event.target.closest(".upload-form");

    if (uploadForm) {
      event.preventDefault();
      await handleUpload(event);
      return;
    }
  });

  document.addEventListener("change", (event) => {
    if (event.target.id === "ciPlantFilter") {
      ciPlantFilter = event.target.value || "all";
      renderTasks();
    }

    if (event.target.id === "ciTimeFilter") {
      ciTimeFilter = event.target.value || "all";
      renderTasks();
    }
  });

  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await fetch('api/logout.php', { method: 'POST' });
    window.location.href = 'index.html';
  });

  document.querySelectorAll('.icon-tab').forEach((btn) => btn.addEventListener('click', () => routeTo(btn.dataset.route)));
  const refreshDashboardBtn = document.getElementById("refreshDashboard");
  if (refreshDashboardBtn) {
    refreshDashboardBtn.addEventListener("click", loadDashboard);
  }

  const plantSelector = document.getElementById("plantSelector");
  if (plantSelector) {
    selectedDashboardPlant = plantSelector.value || "all";

    plantSelector.addEventListener("change", () => {
      selectedDashboardPlant = plantSelector.value || "all";
      loadDashboard();
    });
  }
  document.getElementById('refreshIdeas').addEventListener('click', loadIdeas);
  document.getElementById('statusFilter').addEventListener('change', loadIdeas);
  document.getElementById('closeHistory').addEventListener('click', () => document.getElementById('historyDialog').close());

  const ideaForm = document.getElementById('ideaForm');
  ideaForm.addEventListener('submit', handleIdeaSubmit);
  const ideaPlant = document.getElementById("ideaPlant");

  if (ideaPlant) {
    ideaPlant.addEventListener("change", updateSegmentOptions);
    updateSegmentOptions();
  }

  document.addEventListener("change", (event) => {
    if (
      event.target.closest("#bulkTargetPlant") ||
      event.target.closest("#bulkTargetYear")
    ) {
      renderBulkTargetRows();
    }
  });
  const dashboardPlantFilter = document.getElementById("dashboardPlantFilter");
  const dashboardYearFilter = document.getElementById("dashboardYearFilter");

  if (dashboardYearFilter) {
    dashboardYearFilter.addEventListener("change", async (event) => {
      selectedDashboardYear = Number(event.target.value);
      await loadDashboard();
    });
  }

  if (dashboardPlantFilter) {
    dashboardPlantFilter.addEventListener("change", async (event) => {
      selectedDashboardPlant = event.target.value;
      await loadDashboard();
    });
    document.addEventListener("change", async (event) => {
      if (event.target.id === "myPageYearFilter") {
        selectedMyPageYear = event.target.value;
        await loadIdeas();
      }

      if (event.target.id === "myPagePlantFilter") {
        selectedMyPagePlant = event.target.value;
        await loadIdeas();
      }
    });
  }
}
function populateMyPageFilters() {
  const yearSelect = document.getElementById("myPageYearFilter");
  const plantSelect = document.getElementById("myPagePlantFilter");

  if (yearSelect) {
    const currentYear = new Date().getFullYear();
    const startYear = currentYear - 5;

    yearSelect.innerHTML = `<option value="all">All Years</option>`;

    for (let year = currentYear; year >= startYear; year--) {
      yearSelect.insertAdjacentHTML(
        "beforeend",
        `<option value="${year}">${year}</option>`
      );
    }

    yearSelect.value = selectedMyPageYear;
  }

  if (plantSelect) {
    const plants = getPlantCodes();

    plantSelect.innerHTML = `
      <option value="all">All Plants</option>
      ${plants.map((plant) => `<option value="${plant}">${plant}</option>`).join("")}
    `;

    plantSelect.value = selectedMyPagePlant;
  }
}
async function renderAccountRequestsPage() {
  const container = document.getElementById("accountRequestsPage");

  if (!container) {
    console.error("accountRequestsPage container not found");
    return;
  }

  if (!currentUser || currentUser.role !== "admin") {
    container.innerHTML = `
      <div class="content-card">
        You do not have permission to view account requests.
      </div>
    `;
    return;
  }

  await loadAccountRequests();

  console.log("Account requests loaded:", accountRequestsCache);

  container.innerHTML = renderAccountRequests();
}

function populateIdeaYears() {
  const currentYear = new Date().getFullYear();

  const years = new Set([currentYear]);

  if (Array.isArray(ideasCache)) {
    ideasCache.forEach((idea) => {
      if (idea.idea_year) {
        years.add(Number(idea.idea_year));
      }
    });
  }

  const yearOptions = Array.from(years)
    .filter(Boolean)
    .sort((a, b) => b - a)
    .map((year) => `<option value="${year}">${year}</option>`)
    .join("");

  document.querySelectorAll("select[data-year-filter]").forEach((select) => {
    const currentValue = select.value || String(currentYear);

    select.innerHTML = `
      <option value="all">All years</option>
      ${yearOptions}
    `;

    select.value = currentValue;
  });
}

function routeTo(route) {
  currentRoute = route;
  document
    .querySelectorAll(".route-section")
    .forEach((section) => section.classList.add("hidden"));

  document.getElementById(route).classList.remove("hidden");
  document.getElementById("pageTitle").textContent =
    routeTitles[route] || "M2 Platform";

  document
    .querySelectorAll("[data-route]")
    .forEach((btn) =>
      btn.classList.toggle("active", btn.dataset.route === route)
    );

  if (route === "my-page") {
    loadIdeas();
  }

  if (route === "tasks") {
    loadIdeas();
    renderTasks();
  }
  if (route === "home" || route === "home-page") {
    loadDashboard();
  }
  if (route === "submit") {
   fixSubmitIdeaLeaderFields();
   setupIdeaTypeFields();
  }
  if (route === "submit" && currentUser?.role === "admin") {
    const submitSection = document.getElementById("submit");

    if (submitSection) {
      submitSection.innerHTML = renderMasterDataAdmin();
    }

    const pageTitle = document.getElementById("pageTitle");
    if (pageTitle) {
      pageTitle.textContent = "Master Data";
    }
  }
  if (currentUser?.role === "admin") {
    const submitNavLabel = document.querySelector('[data-route="submit"] span');

    if (submitNavLabel) {
      submitNavLabel.textContent = "Master Data";
    }
  }

  if (currentUser?.role === "admin" && route === "tasks") {
    const pageTitle = document.getElementById("pageTitle");
    if (pageTitle) pageTitle.textContent = "Submit Targets";

    const tasksHeading = document.querySelector("#tasks h2");
    if (tasksHeading) tasksHeading.textContent = "Submit Targets";
  }
  if (route === "submit" && currentUser?.role !== "admin") {
    populateIdeaYears();
    setupIdeaTypeFields();
  }
  if (route === "my-page") {
    populateMyPageFilters();
    loadIdeas();
  }
  if (route === "account-requests") {
    const pageTitle = document.getElementById("pageTitle");

    if (pageTitle) {
      pageTitle.textContent = "Account Requests";
    }

    renderAccountRequestsPage();
  }
  updateAdminNavigationLabel();
}

async function loadDashboard() {
  try {
    dashboardCache = await api(
      `api/dashboard.php?plant=${encodeURIComponent(selectedDashboardPlant)}&year=${encodeURIComponent(selectedDashboardYear)}`
    );

    renderDashboard(dashboardCache);
  } catch (error) {
    showAlert(error.message, "error");
  }
}

function renderDashboard(data) {
  populateDashboardYearOptions();
  const summary = data.summary || {};
  const monthly = data.monthly || [];
  const plants = data.plants || [];
  const segments = data.segments || [];
  const departments = data.departments || [];

  const isPlantView = data.selectedPlant && data.selectedPlant !== "all";

  const summaryCards = document.getElementById("summaryCards");
  const totalSaving = Number(summary.total_saving || 0);

  const yearlyTarget = monthly.reduce(
    (sum, item) => sum + Number(item.target || 0),
    0
  );

  const targetAchievement =
    yearlyTarget > 0 ? (totalSaving / yearlyTarget) * 100 : 0;

  const targetAchievementDisplay = Math.round(targetAchievement);
  const targetAchievementRing = Math.min(targetAchievement, 100);

  summaryCards.innerHTML = `
    <div class="stat-card">
      <span>Total Ideas</span>
      <strong>${number(summary.total)}</strong>
    </div>

    <div class="stat-card">
      <span>Closed Ideas</span>
      <strong>${number(summary.closed_count)}</strong>
    </div>

    <div class="stat-card">
      <span>Total Saving</span>
      <strong>${savingKeuro(summary.total_saving)}</strong>
    </div>
    <div class="stat-card target-progress-card">
  <span>Target Achievement</span>

  <div
    class="target-progress-ring"
    style="--progress:${targetAchievementRing};"
    title="${targetAchievementDisplay}% of target"
   >
    <span>${yearlyTarget > 0 ? `${targetAchievementDisplay}%` : "-"}</span>
   </div>
 </div>

    <div class="stat-card">
      <span>Dashboard View</span>
      <strong>${isPlantView ? escapeHtml(data.selectedPlant) : "Country"}</strong>
    </div>
  `;

  const monthlyTable = document.getElementById("monthlyTable");

  monthlyTable.innerHTML = `
    <thead>
      <tr>
        <th>Financial Management</th>
        ${monthly.map((m) => `<th>${escapeHtml(m.key)}</th>`).join("")}
        <th>Achieved Saving YTD</th>
        
      </tr>
    </thead>

    <tbody>
      <tr>
        <th>${isPlantView ? escapeHtml(data.selectedPlant) : "Country"}</th>
        ${monthly.map((m) => `<td>${number(m.achieved)}</td>`).join("")}
        <td>${number(monthly.reduce((a, m) => a + Number(m.achieved || 0), 0))}</td>
        
      </tr>

      <tr class="target-row">
        <th>Target</th>
        ${monthly.map((m) => `<td>${number(m.target)}</td>`).join("")}
        <td>${number(monthly.reduce((a, m) => a + Number(m.target || 0), 0))}</td>
        
      </tr>

      <tr class="stretch-row">
        <th>Stretch Target</th>
        ${monthly.map((m) => `<td>${number(m.stretch_target)}</td>`).join("")}
        <td>${number(
    monthly.reduce((a, m) => a + Number(m.stretch_target || 0), 0)
  )}</td>
        
      </tr>
    </tbody>
  `;

  const chartTitle = document.getElementById("chartTitle");
  if (chartTitle) {
    chartTitle.textContent = isPlantView
      ? `Saving per Segment - ${data.selectedPlant}`
      : "Country Saving per Plant";
  }

  if (isPlantView) {
    drawChart(segments, "segment");
  } else {
    drawChart(plants, "plant");
  }
  drawChart(departments, "department", "departmentChart");

  const plantTable = document.getElementById("plantTable");
  if (plantTable) {
    plantTable.innerHTML = `
      <thead>
        <tr>
          <th>Plant</th>
          <th>Ideas</th>
          <th>Saving YTD</th>
        </tr>
      </thead>

      <tbody>
        ${plants
        .map(
          (p) => `
                <tr>
                  <td>${escapeHtml(p.plant)}</td>
                  <td>${number(p.ideas_count)}</td>
                  <td>${savingKeuro(p.achieved_ytd)}</td>
                </tr>
              `
        )
        .join("") || `<tr><td colspan="3">No plant saving found.</td></tr>`
      }
      </tbody>
    `;
  }

  const segmentPanel = document.getElementById("segmentPanel");
  const segmentTable = document.getElementById("segmentTable");

  if (segmentPanel) {
    segmentPanel.classList.toggle("hidden", !isPlantView);
  }

  if (segmentTable) {
    segmentTable.innerHTML = `
      <thead>
        <tr>
          <th>Segment</th>
          <th>Ideas</th>
          <th>Saving YTD</th>
        </tr>
      </thead>

      <tbody>
        ${segments
        .map(
          (s) => `
                <tr>
                  <td>${escapeHtml(s.segment)}</td>
                  <td>${number(s.ideas_count)}</td>
                  <td>${savingKeuro(s.achieved_ytd)}</td>
                </tr>
              `
        )
        .join("") || `<tr><td colspan="3">No segment saving found.</td></tr>`
      }
      </tbody>
    `;
  }

  const departmentTable = document.getElementById("departmentTable");
  if (departmentTable) {
    departmentTable.innerHTML = `
      <thead>
        <tr>
          <th>Department</th>
          <th>Ideas</th>
          <th>Saving YTD</th>
        </tr>
      </thead>

      <tbody>
        ${departments
        .map(
          (d) => `
                <tr>
                  <td>${escapeHtml(d.department)}</td>
                  <td>${number(d.ideas_count)}</td>
                  <td>${savingKeuro(d.achieved_ytd)}</td>
                </tr>
              `
        )
        .join("") ||
      `<tr><td colspan="3">No department saving found.</td></tr>`
      }
      </tbody>
    `;
  }
}

function drawWrappedLabel(ctx, text, x, y, maxWidth, lineHeight = 13) {
  const words = String(text || "").split(" ");
  let line = "";
  const lines = [];

  words.forEach((word) => {
    const testLine = line ? `${line} ${word}` : word;

    if (ctx.measureText(testLine).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = testLine;
    }
  });

  if (line) lines.push(line);

  lines.slice(0, 3).forEach((lineText, index) => {
    ctx.fillText(lineText, x, y + index * lineHeight);
  });
}



function drawChart(rows, labelKey = "plant", canvasId = "savingChart") {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const ALL_PLANTS = getPlantCodes();

  let chartRows = Array.isArray(rows) ? [...rows] : [];

  // In country view, force all plants to appear even if saving/target is 0
  if (labelKey === "plant") {
    const rowMap = new Map(chartRows.map((row) => [row.plant, row]));

    chartRows = ALL_PLANTS.map((plant) => ({
      plant,
      achieved_ytd: Number(rowMap.get(plant)?.achieved_ytd || 0),
      target_ytd: Number(rowMap.get(plant)?.target_ytd || 0),
      stretch_target_ytd: Number(rowMap.get(plant)?.stretch_target_ytd || 0),
    }));
  }

  // Sort by target from biggest to smallest
  chartRows.sort((a, b) => Number(b.target_ytd || 0) - Number(a.target_ytd || 0));

  const padding = { left: 35, right: 35, top: 45, bottom: canvasId === "departmentChart" ? 125 : 80 };
  const width = canvas.width - padding.left - padding.right;
  const height = canvas.height - padding.top - padding.bottom;

  if (!chartRows.length) {
    ctx.fillStyle = "#64748b";
    ctx.font = "14px Arial";
    ctx.fillText("No saving data available yet.", padding.left, padding.top + 40);
    return;
  }

  const achievedValues = chartRows.map((r) => Number(r.achieved_ytd || 0));
  const targetValues = chartRows.map((r) => Number(r.target_ytd || 0));
  const stretchValues = chartRows.map((r) => Number(r.stretch_target_ytd || 0));

  const maxValue = Math.max(
    10000,
    ...achievedValues,
    ...targetValues,
    ...stretchValues
  );

  const max = maxValue * 1.18;

  function yScale(value) {
    return padding.top + height - (Number(value || 0) / max) * height;
  }

  function drawAchievementLabel(value, x, y) {
    if (value <= 0) return;

    const label = number(value);
    ctx.font = "bold 13px Arial";
    const textWidth = ctx.measureText(label).width;
    const boxW = textWidth + 12;
    const boxH = 20;

    ctx.fillStyle = "#e8edf5";
    ctx.fillRect(x - boxW / 2, y - boxH - 6, boxW, boxH);

    ctx.fillStyle = "#0f172a";
    ctx.fillText(label, x - textWidth / 2, y - 12);
  }

  const gap = width / chartRows.length;
  const barW = Math.min(54, gap * 0.45);

  const targetPoints = [];
  const stretchPoints = [];

  // Baseline only, no gridlines and no Y-axis
  ctx.strokeStyle = "#d8e2ef";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding.left, padding.top + height);
  ctx.lineTo(canvas.width - padding.right, padding.top + height);
  ctx.stroke();

  chartRows.forEach((row, idx) => {
    const achieved = Number(row.achieved_ytd || 0);
    const target = Number(row.target_ytd || 0);
    const stretch = Number(row.stretch_target_ytd || 0);
    const name = row[labelKey] || "N/A";

    const centerX = padding.left + idx * gap + gap / 2;
    const x = centerX - barW / 2;
    const y = yScale(achieved);
    const barH = padding.top + height - y;

    // Green if achieved >= target, red if below target.
    // If no target is defined, keep neutral blue.
    if (target <= 0) {
      ctx.fillStyle = "#002c6c";
    } else if (achieved >= target) {
      ctx.fillStyle = "#16a34a";
    } else {
      ctx.fillStyle = "#dc2626";
    }

    ctx.fillRect(x, y, barW, barH);
    drawAchievementLabel(achieved, centerX, y);

    if (target > 0) {
      targetPoints.push({
        x: centerX,
        y: yScale(target),
        value: target,
      });
    }

    if (stretch > 0) {
      stretchPoints.push({
        x: centerX,
        y: yScale(stretch),
        value: stretch,
      });
    }

    // Plant names horizontal
    ctx.fillStyle = "#334155";
    ctx.font = "bold 12px Arial";
    ctx.textAlign = "center";

    if (canvasId === "departmentChart") {
      drawWrappedLabel(
        ctx,
        name,
        x + barW / 2,
        padding.top + height + 28,
        Math.max(80, gap * 0.9),
        14
      );
    } else {
      ctx.fillText(name, x + barW / 2, padding.top + height + 28);
    }

    ctx.textAlign = "left";
  });

  function drawLine(points, color) {
    if (!points.length) return;

    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();

    points.forEach((point, idx) => {
      if (idx === 0) {
        ctx.moveTo(point.x, point.y);
      } else {
        ctx.lineTo(point.x, point.y);
      }
    });

    ctx.stroke();

    points.forEach((point) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  drawLine(targetPoints, "#1f78d1");     // Target = blue
  drawLine(stretchPoints, "#facc15");    // Stretch = yellow

  // Legend
  const legendY = canvas.height - 10;
  let legendX = padding.left;

  function legendItem(color, text) {
    ctx.fillStyle = color;
    ctx.fillRect(legendX, legendY - 10, 18, 8);

    ctx.fillStyle = "#334155";
    ctx.font = "9px Arial";
    ctx.fillText(text, legendX + 25, legendY - 2);

    legendX += ctx.measureText(text).width + 70;
  }

  legendItem("#1f78d1", "Target");
  legendItem("#facc15", "Stretch Target");
}

async function handleCiPendingSubmit(event) {
  event.preventDefault();

  const form = event.target;
  const ideaId = form.dataset.idea;
  const formData = new FormData(form);
  const comment = formData.get("pending_comment");

  if (!comment || !comment.trim()) {
    showAlert("Please write why the idea is pending.", "error");
    return;
  }

  try {
    const result = await api("api/actions.php", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        action: "ci_decision",
        idea_id: ideaId,
        decision: "pending",
        comment: comment.trim(),
      }),
    });

    showAlert(result.message || "Pending comment saved.", "success");

    ciPendingIdeaId = String(ideaId);

    await loadIdeas();
    renderTasks();
  } catch (error) {
    showAlert(error.message || "Could not save pending comment.", "error");
  }
}
async function handleOpexSplitSubmit(event) {
  event.preventDefault();

  const form = event.target.closest(".opex-split-form");
  const ideaId = form.dataset.idea;
  const formData = new FormData(form);

  const percents = Array.from(
    form.querySelectorAll('[name="leader_percent[]"]')
  ).map((input) => Number(input.value || 0));
  const totalPercent = percents.reduce((sum, value) => sum + value, 0);

  if (Math.abs(totalPercent - 100) > 0.01) {
    showAlert("Participant percentages must total exactly 100%.", "error");
    return;
  }

  const payload = {
    action: "opex_confirm_split",
    idea_id: ideaId,
    leader_name: formData.getAll("leader_name[]"),
    leader_matricule: formData.getAll("leader_matricule[]"),
    leader_email: formData.getAll("leader_email[]"),
    leader_department: formData.getAll("leader_department[]"),
    leader_percent: formData.getAll("leader_percent[]"),
  };

  try {
    const result = await api("api/actions.php", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    showAlert(result.message || "Participant split confirmed.", "success");

    await loadIdeas();
    await renderTasks();
    await loadDashboard();
  } catch (error) {
    showAlert(error.message || "Could not confirm participant split.", "error");
  }
}
async function loadTargets() {
  const year = document.getElementById("targetListYear")?.value || "2025";

  try {
    const data = await api(`api/targets.php?year=${encodeURIComponent(year)}`);
    renderTargetsTable(data.targets || []);
  } catch (error) {
    showAlert(error.message || "Could not load targets.", "error");
  }
}

function renderTargetsTable(targets) {
  const tbody = document.getElementById("targetsTableBody");
  if (!tbody) return;

  tbody.innerHTML =
    targets
      .map(
        (target) => `
          <tr>
            <td>${escapeHtml(target.target_year)}</td>
            <td>${escapeHtml(target.target_type)}</td>
            <td>${escapeHtml(target.plant)}</td>
            <td>${escapeHtml(target.target_name)}</td>
            <td>${number(target.target_year_value)}</td>
            <td>${number(target.stretch_year_value)}</td>
            <td>${number(Number(target.target_year_value || 0) / 12)}</td>
            <td>${number(Number(target.stretch_year_value || 0) / 12)}</td>
            <td>-</td>
          </tr>
        `
      )
      .join("") ||
    `
      <tr>
        <td colspan="9">No targets found.</td>
      </tr>
    `;
}

async function handleTargetSubmit(event) {
  event.preventDefault();

  const form = event.target;
  const formData = new FormData(form);

  const payload = {
    target_year: Number(formData.get("target_year")),
    target_type: formData.get("target_type"),
    plant: formData.get("plant"),
    target_name: formData.get("target_name"),
    target_year_value: Number(formData.get("target_year_value") || 0),
    stretch_year_value: Number(formData.get("stretch_year_value") || 0),
  };

  try {
    const result = await api("api/targets.php", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    showAlert(result.message || "Target saved successfully.", "success");

    const savedYear = payload.target_year || new Date().getFullYear();

    form.reset();

    const yearInput = form.querySelector('[name="target_year"]');
    if (yearInput) yearInput.value = savedYear;

    const targetListYear = document.getElementById("targetListYear");
    if (targetListYear) targetListYear.value = savedYear;

    await loadTargets();
  } catch (error) {
    showAlert(error.message || "Could not save target.", "error");
  }
}

async function deleteTarget(targetId) {
  if (!confirm("Delete this target?")) return;

  try {
    const result = await api("api/targets.php", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ id: targetId }),
    });

    showAlert(result.message || "Target deleted successfully.", "success");
    await loadTargets();
  } catch (error) {
    showAlert(error.message || "Could not delete target.", "error");
  }
}

let accountRequestsCache = [];

function roleLabel(role) {
  const labels = {
    opex: "OpEx",
    ci_coordinator: "CI Coordinator",
    controlling: "Controlling",
    plant_manager: "Plant Manager",
    pai: "Payroll",
    admin: "Admin",
  };

  return labels[role] || role || "-";
}

async function loadAccountRequests() {
  if (!currentUser || currentUser.role !== "admin") {
    accountRequestsCache = [];
    return;
  }

  try {
    const result = await api("api/account_requests.php?v=" + Date.now());
    accountRequestsCache = result.requests || [];
  } catch (error) {
    console.error("Could not load account requests:", error);
    accountRequestsCache = [];
  }
}

function renderAccountRequests() {
  if (!currentUser || currentUser.role !== "admin") {
    return "";
  }

  if (!accountRequestsCache.length) {
    return `
      <div class="content-card">
        <h3>Pending Account Requests</h3>
        <p>No pending account requests.</p>
      </div>
    `;
  }

  return `
    <div class="content-card">
      <h3>Pending Account Requests</h3>

      <div class="account-request-grid">
        ${accountRequestsCache
      .map(
        (request) => `
              <div class="account-request-card">
                <div class="account-request-main">
                  <div>
                    <span class="request-label">Name</span>
                    <strong>${escapeHtml(request.name || "-")}</strong>
                  </div>

                  <div>
                    <span class="request-label">Email</span>
                    <strong>${escapeHtml(request.email || "-")}</strong>
                  </div>

                  <div>
                    <span class="request-label">Function</span>
                    <strong>${escapeHtml(roleLabel(request.role))}</strong>
                  </div>

                  <div>
                    <span class="request-label">Plant</span>
                    <strong>${escapeHtml(request.plant || "-")}</strong>
                  </div>
                </div>

                <div class="account-request-actions">
                  <button
                    class="btn small primary"
                    type="button"
                    data-account-approve="${request.id}"
                  >
                    Approve
                  </button>

                  <button
                    class="btn small danger"
                    type="button"
                    data-account-reject="${request.id}"
                  >
                    Reject
                  </button>
                </div>
              </div>
            `
      )
      .join("")}
      </div>
    </div>
  `;
}

async function handleAccountRequestAction(userId, action) {
  const result = await api("api/account_requests.php", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      action,
      user_id: userId,
    }),
  });

  showAlert(result.message || "Account request updated.", "success");

  // Remove the approved/rejected request immediately from the visible list
  accountRequestsCache = accountRequestsCache.filter(
    (request) => String(request.id) !== String(userId)
  );

  // Re-render the current Account Requests page immediately
  if (currentRoute === "account-requests") {
    const container = document.getElementById("accountRequestsPage");
    if (container) {
      container.innerHTML = renderAccountRequests();
    }
    return;
  }

  await renderTasks();
}

function isTaskForUserPlant(idea) {
  if (!currentUser) return false;

  // Admin and CI Coordinator can process all plants
  if (["admin", "ci_coordinator"].includes(currentUser.role)) {
    return true;
  }

  // These roles are restricted by plant
  const plantRestrictedRoles = [
    "opex",
    "controlling",
    "plant_manager",

  ];

  if (!plantRestrictedRoles.includes(currentUser.role)) {
    return true;
  }

  const userPlant = String(currentUser.plant || "").trim().toUpperCase();
  const ideaPlant = String(idea.plant || "").trim().toUpperCase();

  if (!userPlant) return false;

  return userPlant === ideaPlant;
}

function attachTaskFormHandlers() {
  document.querySelectorAll(".plant-criteria-form").forEach((form) => {
    form.onsubmit = handlePlantCriteriaSubmit;
  });
}

async function renderTasks() {
  const list = document.getElementById("taskList");
  if (!currentUser || !list) return;

  let html = "";

  if (currentUser.role === "admin") {
    html = renderAdminTasks();

    list.innerHTML =
      html || '<div class="content-card">No tasks available.</div>';

    attachTaskFormHandlers();
    loadTargets();
    return;
  }

  if (currentUser.role === "opex") {
    html = renderOpexTasks();
  }

  if (currentUser.role === "ci_coordinator") {
    html = renderCiTasks();
  }

  if (currentUser.role === "controlling") {
    html = renderControllingTasks();
  }

  if (currentUser.role === "plant_manager") {
    html = renderPlantTasks();
  }

  if (currentUser.role === "pai") {
    await loadCipBankAccounts();
    html = renderPaiTasks();
  }

  list.innerHTML =
    html || '<div class="content-card">No tasks available.</div>';

  attachTaskFormHandlers();
}

function filePills(idea) {
  let files = [];

  if (currentUser?.role === "plant_manager") {
    files = [
      ["Presentation (PPTX)", idea.presentation_path],
      ["Kaizen Card (Excel)", idea.kaizen_card_path],
      ["IDM Sheet PDF Form", idea.idm_sheet_path],
      ["Supporting Evidence (Optional)", idea.supporting_evidence_path],
      ["Final Saving Sheet (Excel)", idea.final_saving_sheet_path],
    ];
  } else if (currentUser?.role === "controlling") {
    files = [
      ["Presentation (PPTX)", idea.presentation_path],
      ["Kaizen Card (Excel)", idea.kaizen_card_path],
      ["Saving Sheet (Excel)", idea.saving_sheet_path],
      ["IDM Sheet PDF Form", idea.idm_sheet_path],
      ["Supporting Evidence (Optional)", idea.supporting_evidence_path],
    ];
  } else {
    files = [
      ["Presentation (PPTX)", idea.presentation_path],
      ["Kaizen Card (Excel)", idea.kaizen_card_path],
      ["IDM Sheet PDF Form", idea.idm_sheet_path],
      ["Supporting Evidence (Optional)", idea.supporting_evidence_path],
      ["Final Saving Sheet (Excel)", idea.final_saving_sheet_path],
    ];
  }

  return files
    .map(([label, path]) => {
      if (path) {
        return `
          <a class="file-pill ok" href="${escapeHtml(path)}" target="_blank">
            ${escapeHtml(label)}: see
          </a>
        `;
      }

      return `
        <span class="file-pill missing">
          ${escapeHtml(label)}: Not Yet
        </span>
      `;
    })
    .join("");
}

function getUploadRule(fileType) {
  const rules = {
    presentation: {
      label: "Presentation",
      accept: ".pptx",
      required: true,
      help: "PPTX only",
    },
    kaizen_card: {
      label: "Kaizen Card",
      accept: ".xlsx,.xls,.xlsm",
      required: true,
      help: "Excel only",
    },
    saving_sheet: {
      label: "Saving Sheet",
      accept: ".xlsx,.xls,.xlsm",
      required: true,
      help: "Excel only",
    },
    supporting_evidence: {
      label: "Supporting Evidence",
      accept: ".pdf,.pptx,.xlsx,.xls,.xlsm,.docx,.doc,.png,.jpg,.jpeg,.zip,.rar",
      required: false,
      help: "Optional",
    },
    idm_sheet: {
      label: "IDM Sheet PDF Form",
      accept: ".pdf",
      required: true,
      help: "PDF only",
    },
    final_saving_sheet: {
      label: "Final Saving Sheet",
      accept: ".xlsx,.xls,.xlsm",
      required: true,
      help: "Excel only",
    },
  };

  return (
    rules[fileType] || {
      label: fileType.replaceAll("_", " "),
      accept: "",
      required: true,
      help: "",
    }
  );
}

function uploadControl(idea, fileType, submitToControlling = false) {
  const rule = getUploadRule(fileType);

  return `
    <form 
      class="inline-form upload-form" 
      data-upload-type="${fileType}" 
      data-idea="${idea.id}" 
      data-submit-controlling="${submitToControlling ? "1" : "0"}"
    >
      <label>
        ${rule.label}
        <small>${rule.help}</small>
        <input
        type="file"
        name="${fileType === "supporting_evidence" ? "files[]" : "file"}"
        ${fileType === "supporting_evidence" ? "multiple" : ""}
        ${rule.required ? "required" : ""}
        accept="${rule.accept}"
        />
      </label>

      <button class="btn small primary" type="submit">Upload</button>
    </form>
  `;
}

function renderOpexTasks() {
  const rows = ideasCache.filter(
    (idea) =>
      isTaskForUserPlant(idea) &&
      ["Validated", "Participant Split Confirmation"].includes(
        (idea.status || "").trim()
      )
  );

  return (
    rows
      .map((idea) => {
        const status = (idea.status || "").trim();
        const controllingComment = String(idea.rejection_reason || "").trim();

        // STEP 1: OpEx confirms participant split after Plant Manager validation
        if (status === "Participant Split Confirmation") {
          const savingAmountEuro = Number(idea.final_saving_amount || 0);
          const savingAmountTnd = Number(idea.final_saving_amount_tnd || 0);
          const totalRate = Number(idea.total_note_percent || 0);
          const calculatedPrize = Math.min(
            savingAmountTnd * (totalRate / 100),
            2000
          );

          const leaders =
            idea.leaders && idea.leaders.length
              ? idea.leaders
              : [
                {
                  leader_name: idea.cip_leader_name || "",
                  leader_matricule: idea.cip_leader_matricule || "",
                  leader_email: idea.cip_leader_email || "",
                  share_percent: 100,
                },
              ];

          return `
            <article class="task-card">
              <h3>${escapeHtml(idea.cip_idm_number || "-")} · ${escapeHtml(
            idea.title || "-"
          )}</h3>

              <p>
                ${badge("Participant Split")}
                Confirm participants and percentage split before closing the CIP and sending points to CIP Bank.
              </p>

              <div class="task-info">
                <p><strong>Saving amount:</strong> ${number(
            savingAmountEuro
          )} €</p>
                <p><strong>Saving amount in TND:</strong> ${number(
            savingAmountTnd
          )} TND</p>
                <p><strong>Total rate:</strong> ${number(totalRate)}%</p>
                <p><strong>Calculated prize:</strong> ${number(
            calculatedPrize
          )} TND</p>
              </div>

              <form class="opex-split-form" data-idea="${idea.id}">
                <div id="splitRows-${idea.id}" class="leader-rows">
                  ${leaders
              .map(
                (leader, index) => `
                        <div class="leader-row">
                          <label>
                            Participant Name
                            <input name="leader_name[]" value="${escapeHtml(
                  leader.leader_name || ""
                )}" required />
                          </label>

                          <label>
                            Participant Matricule
                            <input
                              name="leader_matricule[]"
                              value="${escapeHtml(
                  leader.leader_matricule ||
                  idea.cip_leader_matricule ||
                  ""
                )}"
                              required
                            >
                          </label>

                          <label>
                            Participant Email
                            <input name="leader_email[]" type="email" value="${escapeHtml(leader.leader_email || idea.cip_leader_email || "")}"
                            required
                            >
                          </label>
                          <label>
                           Participant Department
                           <select name="leader_department[]" required>
                            <option value="">Select Department</option>
                              ${TARGET_DEPARTMENTS.map((department) => `
                              <option
                                value="${escapeHtml(department)}"
                               ${String(leader.leader_department || idea.department || "") === department ? "selected" : ""}
                              >
                              ${escapeHtml(department)}
                             </option>
                              `).join("")}
                            </select>
                          </label>
                          <label>
                            Percentage
                            <input
                              name="leader_percent[]"
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              value="${escapeHtml(
                  String(leader.share_percent || 100)
                )}"
                              required
                            />
                          </label>

                          <button
                            class="btn small danger"
                            type="button"
                            data-remove-split-participant
                            ${index === 0 ? 'style="display:none;"' : ""}
                          >
                            Remove
                          </button>
                        </div>
                      `
              )
              .join("")}
                </div>

                <div class="task-actions">
                  <button
                    class="btn small secondary"
                    type="button"
                    data-add-split-participant="${idea.id}"
                  >
                    Add Participant
                  </button>

                  <button class="btn primary" type="submit">
                    Confirm Split 
                  </button>
                </div>
              </form>
            </article>
          `;
        }

        // STEP 2: Normal OpEx package upload after CI validation
        return `
          <article class="task-card">
            <h3>${escapeHtml(idea.cip_idm_number || "-")} · ${escapeHtml(
          idea.title || "-"
        )}</h3>

            <p>
              ${badge(idea.status)}
              Upload the saving package for the validated idea.
            </p>

            ${controllingComment
            ? `
                  <div
                    style="
                      margin: 12px 0;
                      padding: 12px 14px;
                      border-left: 5px solid #f59e0b;
                      background: #fff7ed;
                      color: #7c2d12;
                      border-radius: 10px;
                      font-size: 14px;
                      font-weight: 600;
                    "
                  >
                    <strong style="color:#9a3412;">Controlling comment:</strong>
                    ${escapeHtml(controllingComment)}
                  </div>
                `
            : ""
          }

            <div class="file-status">
              ${filePills(idea)}
            </div>

            <form class="opex-package-form" data-idea="${idea.id}">
              <div class="package-upload-grid">
                <label>
                  Presentation
                  <small>PPTX only</small>
                  <input type="file" name="presentation_file" accept=".pptx" required />
                </label>

                <label>
                  Saving Sheet
                  <small>Excel only</small>
                  <input type="file" name="saving_sheet_file" accept=".xlsx,.xls,.xlsm" required />
                </label>

                <label>
                  IDM Sheet
                  <small>PDF only</small>
                  <input type="file" name="idm_sheet_file" accept=".pdf" required />
                </label>

                <label>
                  Supporting Evidence
                  <small>Optional</small>
                  <input
                    type="file"
                    name="supporting_files"
                    accept=".pdf,.pptx,.xlsx,.xls,.xlsm,.docx,.doc,.png,.jpg,.jpeg,.zip,.rar"
                    multiple
                  />
                </label>
              </div>

              <div class="task-actions package-submit-row">
                <button class="btn primary" type="submit">
                  Submit Package
                </button>
              </div>
            </form>
          </article>
        `;
      })
      .join("") || '<div class="content-card">No OpEx tasks available.</div>'
  );
}
async function handleOpexPackageSubmit(event) {
  event.preventDefault();

  const form = event.target.closest(".opex-package-form");
  if (!form) return;

  if (form.dataset.submitting === "1") {
    return;
  }

  form.dataset.submitting = "1";

  const submitBtn = form.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;

  const ideaId = form.dataset.idea;
  if (!ideaId) {
    showAlert("Idea ID is missing.", "error");
    return;
  }
  const uploadOne = async (fileType, file) => {
    if (!file) return;

    const data = new FormData();
    data.append("idea_id", ideaId);
    data.append("file_type", fileType);
    data.append("file", file);

    await api("api/upload.php", {
      method: "POST",
      body: data,
    });
  };

  const uploadSupporting = async (files) => {
    if (!files || files.length === 0) return;

    const data = new FormData();
    data.append("idea_id", ideaId);
    data.append("file_type", "supporting_evidence");

    Array.from(files).forEach((file) => {
      data.append("files[]", file);
    });

    await api("api/upload.php", {
      method: "POST",
      body: data,
    });
  };

  try {
    const presentation = form.querySelector('[name="presentation_file"]').files[0];
    const savingSheet = form.querySelector('[name="saving_sheet_file"]').files[0];
    const idmSheet = form.querySelector('[name="idm_sheet_file"]').files[0];
    const supportingFiles = form.querySelector('[name="supporting_files"]').files;
    if (!presentation || !savingSheet || !idmSheet) {
      showAlert(
        "Please select Presentation, Saving Sheet, and IDM Sheet before submitting.",
        "error"
      );
      return;
    }

    await uploadOne("presentation", presentation);
    await uploadOne("saving_sheet", savingSheet);
    await uploadOne("idm_sheet", idmSheet);
    await uploadSupporting(supportingFiles);

    const result = await api("api/actions.php", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        action: "opex_submit_package",
        idea_id: ideaId,
      }),
    });

    showAlert(result.message || "Package submitted to Controlling.", "success");

    await loadIdeas();
    renderTasks();
  } catch (error) {
    console.error("Package submit error:", error);
    showAlert(error.message || "Could not submit package.", "error");
  } finally {
    form.dataset.submitting = "0";
    if (submitBtn) submitBtn.disabled = false;
  }
}

function renderCiTasks() {
  
  const plants = getPlantCodes();
  const now = new Date();

  function matchesTimeFilter(idea) {
    if (ciTimeFilter === "all") return true;

    const createdAt = idea.created_at ? new Date(idea.created_at) : null;
    if (!createdAt || Number.isNaN(createdAt.getTime())) return true;

    const diffDays = (now - createdAt) / (1000 * 60 * 60 * 24);

    if (ciTimeFilter === "today") return diffDays <= 1;
    if (ciTimeFilter === "week") return diffDays <= 7;
    if (ciTimeFilter === "month") return diffDays <= 30;

    return true;
  }

  let rows = ideasCache
    .filter((idea) => idea.status === "Pending")
    .filter((idea) => ciPlantFilter === "all" || idea.plant === ciPlantFilter)
    .filter(matchesTimeFilter)
    .sort((a, b) => {
      const dateA = a.created_at ? new Date(a.created_at).getTime() : Number(a.id || 0);
      const dateB = b.created_at ? new Date(b.created_at).getTime() : Number(b.id || 0);
      return dateA - dateB;
    });

  const filterHtml = `
    <div class="content-card">
      <div class="table-toolbar">
        <div>
          <h3>CI Coordinator Filters</h3>
          <p class="muted">Oldest submitted ideas appear first.</p>
        </div>

        <div>
          <select id="ciPlantFilter">
            <option value="all">All Plants</option>
            ${plants
      .map(
        (plant) => `
                  <option value="${plant}" ${ciPlantFilter === plant ? "selected" : ""}>
                    ${plant}
                  </option>
                `
      )
      .join("")}
          </select>

          <select id="ciTimeFilter">
            <option value="all" ${ciTimeFilter === "all" ? "selected" : ""}>All Time</option>
            <option value="today" ${ciTimeFilter === "today" ? "selected" : ""}>Today</option>
            <option value="week" ${ciTimeFilter === "week" ? "selected" : ""}>Last 7 Days</option>
            <option value="month" ${ciTimeFilter === "month" ? "selected" : ""}>Last 30 Days</option>
          </select>
        </div>
      </div>
    </div>
  `;

  const cardsHtml =
    rows
      .map(
        (idea) => `
          <article class="task-card">
            <h3>${escapeHtml(idea.title || "-")}</h3>

            <p>
              ${badge(idea.status)}
              <strong>Owner:</strong> ${escapeHtml(idea.cip_leader_name || "-")}
            </p>
            ${idea.ci_pending_comment
            ? `
              <div class="pending-comment-box">
              <strong>Pending Comment:</strong>
             <p>${escapeHtml(idea.ci_pending_comment)}</p>
             </div>
             `
            : ""
          }

            <div class="task-info">
              <p><strong>Plant:</strong> ${escapeHtml(idea.plant || "-")}</p>
              ${idea.kaizen_card_path
            ? `
             <p>
             <strong>Kaizen Card:</strong>
             <a href="${escapeHtml(idea.kaizen_card_path)}" target="_blank">
             Open Kaizen Card / Idea Document
             </a>
            </p>
            `
            : `
            <p><strong>Kaizen Card:</strong> Not uploaded</p>
           `
          }
              <p><strong>Submitted:</strong> ${escapeHtml(idea.created_at || "-")}</p>
            </div>

            <details>
              <summary>More details</summary>
              <div class="task-info">
                <p><strong>Email:</strong> ${escapeHtml(idea.cip_leader_email || "-")}</p>
                <p><strong>Department:</strong> ${escapeHtml(idea.department || "-")}</p>
                <p><strong>Segment:</strong> ${escapeHtml(idea.segment || "-")}</p>
                <p><strong>Month:</strong> ${escapeHtml(idea.month || "-")}</p>
                <p><strong>Year:</strong> ${escapeHtml(idea.idea_year || "-")}</p>
                <p><strong>IDM N°:</strong> ${escapeHtml(idea.cip_idm_number || "-")}</p>
              </div>
            </details>

            <div class="task-actions">
              <button
                class="btn small success"
                data-ci-decision="validated"
                data-idea="${idea.id}"
              >
                Validate
              </button>

              <button
                class="btn small warning"
                type="button"
                data-show-ci-pending="${idea.id}"
              >
                Set Pending
              </button>

              <button
                class="btn small danger"
                data-ci-decision="rejected"
                data-idea="${idea.id}"
              >
                Reject
              </button>
            </div>

            ${ciPendingIdeaId === String(idea.id)
            ? `
                  <form class="ci-pending-form" data-idea="${idea.id}">
                    <label>
                      Pending Comment
                      <textarea
                        name="pending_comment"
                        required
                        placeholder="Explain why this idea is pending..."
                      ></textarea>
                    </label>

                    <button class="btn small warning" type="submit">
                      Submit Pending Comment
                    </button>
                  </form>
                `
            : ""
          }
          </article>
        `
      )
      .join("") ||
    '<div class="content-card">No ideas waiting for CI Coordinator action.</div>';

  return filterHtml + cardsHtml;
}

function renderControllingTasks() {
  const rows = ideasCache.filter(
    (idea) =>
      isTaskForUserPlant(idea) &&
      (idea.status || "").trim() === "Saving Calculation"
  );

  return (
    rows
      .map(
        (idea) => `
          <article class="task-card">
            <h3>${escapeHtml(idea.cip_idm_number || "-")} · ${escapeHtml(
          idea.title || "-"
        )}</h3>

            <p>
              ${badge(idea.status)}
              Review submitted documents, upload final saving sheet, choose Q2, and give Controlling opinion for Q1, Q3, and Q4.
            </p>

            <div class="file-status">
              ${filePills(idea)}
            </div>

            <form class="inline-form upload-form" data-upload-type="final_saving_sheet" data-idea="${idea.id}">
              <label>
                Final saving sheet
                <input type="file" name="file" required>
              </label>

              <label>
                Saving amount (€)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  name="final_saving_amount"
                  value="${escapeHtml(idea.final_saving_amount || "")}"
                  required
                >
              </label>

              <label>
                Saving amount (TND)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  name="final_saving_amount_tnd"
                  value="${escapeHtml(idea.final_saving_amount_tnd || "")}"
                  required
                >
              </label>

              <label>
                1/ La CIP fait partie de son domaine travail ?
                <select name="controlling_q1_domain" required>
                  <option value="">Select</option>
                  <option value="yes" ${
                    idea.controlling_q1_domain_choice === "yes" ? "selected" : ""
                  }>Yes</option>
                  <option value="no" ${
                    idea.controlling_q1_domain_choice === "no" ? "selected" : ""
                  }>No</option>
                </select>
              </label>

              <label>
                2/ Gain réel ou Saving ?
                <select name="saving_type" required>
                  <option value="">Select</option>
                  <option value="gain" ${
                    idea.saving_type === "gain" ? "selected" : ""
                  }>Gain 3%</option>
                  <option value="saving" ${
                    idea.saving_type === "saving" ? "selected" : ""
                  }>Saving 1.5%</option>
                </select>
              </label>

              <label>
                3/ Généralisation CIP ?
                <select name="controlling_q3_generalization" required>
                  <option value="">Select</option>
                  <option value="yes" ${
                    idea.controlling_q3_generalization_choice === "yes"
                      ? "selected"
                      : ""
                  }>Yes</option>
                  <option value="no" ${
                    idea.controlling_q3_generalization_choice === "no"
                      ? "selected"
                      : ""
                  }>No</option>
                </select>
              </label>

              <label>
                4/ Nouvelle Idée ?
                <select name="controlling_q4_new_idea" required>
                  <option value="">Select</option>
                  <option value="yes" ${
                    idea.controlling_q4_new_idea_choice === "yes"
                      ? "selected"
                      : ""
                  }>Yes</option>
                  <option value="no" ${
                    idea.controlling_q4_new_idea_choice === "no"
                      ? "selected"
                      : ""
                  }>No</option>
                </select>
              </label>

              <div class="task-actions">
                <button class="btn small primary" type="submit">
                  Submit to Plant Manager
                </button>

                <button
                  class="btn small danger"
                  type="button"
                  data-controlling-reject="${idea.id}"
                >
                  Reject / Return to OpEx
                </button>
              </div>
            </form>
          </article>
        `
      )
      .join("") || '<div class="content-card">No ideas waiting for Controlling validation.</div>'
  );
}
async function handleControllingSubmit(event) {
  event.preventDefault();

  const form = event.target;
  const ideaId = form.dataset.idea;
  const formData = new FormData(form);

  try {
    const result = await api("api/actions.php", {
      method: "POST",
      body: formData,
    });

    showAlert(result.message || "Saving calculation submitted.", "success");

    await loadIdeas();
    await renderTasks();
    await loadDashboard();
  } catch (error) {
    showAlert(error.message || "Could not submit saving calculation.", "error");
  }
}
function renderPlantTasks() {
  const rows = ideasCache.filter(
    (idea) =>
      isTaskForUserPlant(idea) &&
      (idea.status || "").trim() === "CIP Validation"
  );

  return (
    rows
      .map((idea) => {
        const controllingQ1 = idea.controlling_q1_domain_choice || "";
        const controllingQ3 = idea.controlling_q3_generalization_choice || "";
        const controllingQ4 = idea.controlling_q4_new_idea_choice || "";

        const yesNoLabel = (value) => {
          if (value === "yes") return "Yes";
          if (value === "no") return "No";
          return "-";
        };

        const controllingQ2 =
          idea.saving_type === "gain"
            ? "Gain 3%"
            : idea.saving_type === "saving"
            ? "Saving 1.5%"
            : "-";

        return `
          <article class="task-card">
            <h3>${escapeHtml(idea.cip_idm_number || "-")} · ${escapeHtml(
          idea.title || "-"
        )}</h3>

            <p>
              ${badge("CIP Validation")}
              Validate the CIP after final saving validation.
            </p>

            <div class="file-status">
              ${filePills(idea)}
            </div>

            <div class="task-info">
              <p>
                <strong>Final amount:</strong>
                ${number(idea.final_saving_amount || 0)} €
              </p>

              <p>
                <strong>Final amount in TND:</strong>
                ${number(idea.final_saving_amount_tnd || 0)} TND
              </p>

              <p>
                <strong>Q2 selected by Controlling:</strong>
                ${escapeHtml(controllingQ2)}
              </p>

            
            </div>

            <form class="plant-criteria-form" data-idea="${idea.id}">
              <label>
                1/ La CIP fait partie de son domaine travail ?
                <small>
                  Controlling opinion:
                  <strong>${escapeHtml(yesNoLabel(controllingQ1))}</strong>
                </small>

                <select name="q1_domain" required>
                  <option value="">Select</option>
                  <option value="yes" ${
                    controllingQ1 === "yes" ? "selected" : ""
                  }>Yes</option>
                  <option value="no" ${
                    controllingQ1 === "no" ? "selected" : ""
                  }>No</option>
                </select>
              </label>

              <label>
                3/ Généralisation CIP ?
                <small>
                  Controlling opinion:
                  <strong>${escapeHtml(yesNoLabel(controllingQ3))}</strong>
                </small>

                <select name="q3_generalization" required>
                  <option value="">Select</option>
                  <option value="yes" ${
                    controllingQ3 === "yes" ? "selected" : ""
                  }>Yes</option>
                  <option value="no" ${
                    controllingQ3 === "no" ? "selected" : ""
                  }>No</option>
                </select>
              </label>

              <label>
                4/ Nouvelle Idée ?
                <small>
                  Controlling opinion:
                  <strong>${escapeHtml(yesNoLabel(controllingQ4))}</strong>
                </small>

                <select name="q4_new_idea" required>
                  <option value="">Select</option>
                  <option value="yes" ${
                    controllingQ4 === "yes" ? "selected" : ""
                  }>Yes</option>
                  <option value="no" ${
                    controllingQ4 === "no" ? "selected" : ""
                  }>No</option>
                </select>
              </label>

              <div class="task-actions">
                <button class="btn small success" type="submit">
                  Calculate Note & Send to OpEx for Split
                </button>
              </div>
            </form>
          </article>
        `;
      })
      .join("") ||
    '<div class="content-card">No ideas waiting for Plant Manager validation.</div>'
  );
}
async function handleControllingReject(ideaId) {
  const reason = prompt("Why are you returning this package to OpEx?");

  if (!reason || reason.trim() === "") {
    showAlert("Rejection reason is required.", "error");
    return;
  }

  try {
    const result = await api("api/actions.php", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        action: "controlling_reject_package",
        idea_id: ideaId,
        reason: reason.trim(),
      }),
    });

    showAlert(result.message || "Package returned to OpEx.", "success");

    await loadIdeas();
    await renderTasks();
    await loadDashboard();
  } catch (error) {
    showAlert(error.message || "Could not reject package.", "error");
  }
}
async function loadCipBankAccounts() {
  try {
    const result = await api("api/cip_bank.php?v=" + Date.now());

    console.log("CIP Bank API result:", result);

    cipBankAccountsCache = result.accounts || [];

    console.log("CIP Bank accounts cache:", cipBankAccountsCache);
  } catch (error) {
    console.error("Could not load CIP Bank accounts:", error);
    cipBankAccountsCache = [];
  }

}

function renderCipBankHistory(transactions = []) {
  if (!transactions.length) {
    return `<p class="muted">No history yet.</p>`;
  }

  return `
    <div class="cip-bank-history-list">
      ${transactions
      .map((tx) => {
        if (tx.transaction_type === "earned") {
          if (tx.innovation_number) {
          return `
          <div class="history-item cip-bank-history-earned">
            <strong>Innovation N° ${escapeHtml(tx.innovation_number || "-")}</strong>
            <div>Gain: ${number(tx.innovation_gain_tnd || 0)} TND</div>
           Part de Prime (${number(tx.share_percent || 0)}%) : ${number(tx.prime_amount_tnd || 0)} TND
           <div>Points: +${number(tx.points_amount || 0)}</div>
          </div>
        `;
        }

          return `
          <div class="history-item cip-bank-history-earned">
            <strong>CIP N° ${escapeHtml(tx.cip_idm_number || "-")}</strong>
            <div>Gain: ${number(tx.final_saving_amount_tnd || 0)} TND</div>
            <div>Prime: ${number(tx.prime_amount_tnd || 0)} TND</div>
            <div>Points: +${number(tx.points_amount || 0)}</div>
          </div>
        `;
        }

        if (tx.transaction_type === "purchase") {
          return `
              <div class="cip-bank-history-item purchase">
                <strong>BCN° ${escapeHtml(tx.purchase_bc_number || "-")}</strong><br>
                ${escapeHtml(tx.purchase_details || "-")}<br>
                Prix: ${number(tx.purchase_price_tnd || 0)} TND<br>
                Points: ${number(tx.points_amount || 0)}
              </div>
            `;
        }

        return "";
      })
      .join("")}
    </div>
  `;
}

function showCipBankHistory(accountId) {
  const account = cipBankAccountsCache.find(
    (item) => String(item.id) === String(accountId)
  );

  if (!account) return;

  const dialog = document.getElementById("historyDialog");
  const body = document.getElementById("historyBody");
  const title = dialog?.querySelector(".modal-head h3");

  if (!dialog || !body) return;

  if (title) {
    title.textContent = `CIP Bank History - ${account.employee_name || "-"}`;
  }

  const transactions = account.transactions || [];

  if (!transactions.length) {
    body.innerHTML = `
      <div class="history-item">
        No CIP Bank history available.
      </div>
    `;
  } else {
    body.innerHTML = transactions
      .map((tx) => {
        if (tx.transaction_type === "earned") {
           if (tx.innovation_number) {
            return `
             <div class="history-item cip-bank-history-earned">
               <strong>Innovation N° ${escapeHtml(tx.innovation_number || "-")}</strong>
               <div>Gain: ${number(tx.innovation_gain_tnd || 0)} TND</div>
               <div>Prime: ${number(tx.prime_amount_tnd || 0)} TND</div>
               <div>Points: +${number(tx.points_amount || 0)}</div>
             </div>
            `;
          }

          return `
            <div class="history-item cip-bank-history-earned">
              <strong>CIP. N° ${escapeHtml(tx.cip_idm_number || "-")}</strong>
              <div>Gain: ${number(tx.final_saving_amount_tnd || 0)} TND</div>
              <div>Part de Prime ${number(tx.share_percent || 0)}% : ${number(tx.prime_amount_tnd || 0)} TND</div>
              <div>Points: +${number(tx.points_amount || 0)}</div>
            </div>
          `;
        }

        if (tx.transaction_type === "purchase") {
          return `
            <div class="history-item cip-bank-history-purchase">
              <strong>BCN° ${escapeHtml(tx.purchase_bc_number || "-")}</strong>
              <div>${escapeHtml(tx.purchase_details || "-")}</div>
              <div>Prix: ${number(tx.purchase_price_tnd || 0)} TND</div>
              <div>Points: ${number(tx.points_amount || 0)}</div>
            </div>
          `;
        }

        return "";
      })
      .join("");
  }

  dialog.showModal();
}
document.addEventListener("input", (event) => {
  if (event.target.id !== "cipBankMatriculeFilter") return;

  cipBankMatriculeFilter = event.target.value.trim();

  const tasksContainer =
    document.getElementById("tasksList") ||
    document.getElementById("taskContent") ||
    document.getElementById("tasksContainer");

  if (tasksContainer && currentUser?.role === "pai") {
    tasksContainer.innerHTML = renderPaiTasks();
  }
});
document.addEventListener("submit", (event) => {
  if (event.target.classList.contains("cip-bank-purchase-form")) {
    event.preventDefault();
  }
});

function renderPaiTasks() {
  if (!cipBankAccountsCache.length) {
    return `
      <div class="content-card">
        <h3>CIP Bank</h3>
        <p>No CIP Bank accounts available yet.</p>
      </div>
    `;
  }

  return `
    <div class="content-card">
      <h3>CIP Bank</h3>

      <div class="cip-bank-filter-row">
        <label>
          Filter by Matricule
          <input
            type="text"
            id="cipBankMatriculeFilter"
            placeholder="Enter employee matricule"
            value="${escapeHtml(cipBankMatriculeFilter || "")}"
          />
        </label>
      </div>

      <p id="cipBankNoMatchMessage" style="display:none;">
        No employee found for this matricule.
      </p>

      <div class="table-wrap">
        <table class="data-table cip-bank-table">
          <thead>
            <tr>
              <th>Matricule</th>
              <th>Employee</th>
              <th>Plant</th>
              <th>Available Prime</th>
              <th>Available Points</th>
              <th>History</th>
              
              <th>Purchase / Subtract</th>
            </tr>
          </thead>

          <tbody>
            ${cipBankAccountsCache
      .map(
        (account) => `
                  <tr
                    data-cip-bank-row
                    data-matricule="${escapeHtml(account.employee_matricule || "")}"
                  >
                    <td><strong>${escapeHtml(account.employee_matricule || "-")}</strong></td>
                    <td><strong>${escapeHtml(account.employee_name || "-")}</strong></td>
                    <td>${escapeHtml(account.plant || "-")}</td>
                    <td>${number(account.available_prime_tnd || 0)} TND</td>
                    <td>${number(account.points_balance || 0)}</td>

                    <td>
                      <button
                        class="btn small"
                        type="button"
                        data-cip-bank-history="${account.id}"
                      >
                        History
                      </button>
                    </td>
                    

                    <td>
                      <form class="cip-bank-purchase-form cip-bank-inline-form" data-account="${account.id}">
                        <input
                          type="text"
                          name="purchase_bc_number"
                          placeholder="BC N°"
                          required
                        />

                        <input
                          type="text"
                          name="purchase_details"
                          placeholder="Purchase details"
                          required
                        />

                        <input
                          class="cip-bank-price-input"
                          type="number"
                          name="purchase_price_tnd"
                          min="0.01"
                          step="0.01"
                          placeholder="Price TND"
                          required
                        />

                        <span class="cip-bank-points-preview">Auto</span>

                        <button
                          class="btn small primary cip-bank-subtract-btn"
                          type="button"
                          data-cip-bank-subtract
                        >
                          Subtract
                        </button>
                      </form>
                    </td>
                  </tr>
                `
      )
      .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}
async function handleAddInnovationPrime(form) {
  const accountId = form.dataset.account;
  const formData = new FormData(form);

  const innovationNumber = String(formData.get("innovation_number") || "").trim();
  const innovationGainTnd = Number(formData.get("innovation_gain_tnd") || 0);
  const primeAmountTnd = Number(formData.get("prime_amount_tnd") || 0);

  if (
    !accountId ||
    innovationNumber === "" ||
    innovationGainTnd <= 0 ||
    primeAmountTnd <= 0
  ) {
    showAlert("Innovation number, gain amount, and prime amount are required.", "error");
    return;
  }

  try {
    const result = await api("api/cip_bank.php", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        action: "add_innovation_prime",
        account_id: accountId,
        innovation_number: innovationNumber,
        innovation_gain_tnd: innovationGainTnd,
        prime_amount_tnd: primeAmountTnd,
      }),
    });

    showAlert(result.message || "Innovation prime added.", "success");

    await loadCipBankAccounts();
    await renderTasks();
  } catch (error) {
    showAlert(error.message || "Could not add innovation prime.", "error");
  }
}
async function loadBulkTargetsForPlant() {
  const year = Number(document.getElementById("bulkTargetYear")?.value || 0);
  const plant = document.getElementById("bulkTargetPlant")?.value || "";

  if (!year || !plant) return;

  try {
    const data = await api(`api/targets.php?year=${encodeURIComponent(year)}`);
    const targets = (data.targets || []).filter((t) => t.plant === plant);

    const targetMap = new Map();

    targets.forEach((target) => {
      const key = `${target.target_type}|${target.target_name}`;
      targetMap.set(key, target);
    });

    document.querySelectorAll("[data-target-row]").forEach((row) => {
      const key = `${row.dataset.type}|${row.dataset.name}`;
      const saved = targetMap.get(key);

      if (!saved) return;

      const targetInput = row.querySelector("[data-target-value]");
      const stretchInput = row.querySelector("[data-stretch-value]");

      if (targetInput) targetInput.value = Number(saved.target_year_value || 0);
      if (stretchInput) stretchInput.value = Number(saved.stretch_year_value || 0);
    });
  } catch (error) {
    showAlert(error.message || "Could not load saved targets.", "error");
  }
}
function renderBulkTargetRows() {
  const year = document.getElementById("bulkTargetYear")?.value || new Date().getFullYear();
  const plant = document.getElementById("bulkTargetPlant")?.value || "";

  const segmentBody = document.getElementById("segmentTargetsBody");
  const departmentBody = document.getElementById("departmentTargetsBody");

  if (!segmentBody || !departmentBody) return;

  if (!plant) {
    segmentBody.innerHTML = `<tr><td colspan="3">Select a plant first.</td></tr>`;
    departmentBody.innerHTML = `<tr><td colspan="3">Select a plant first.</td></tr>`;
    return;
  }

  const segments = getSegmentsForPlant(plant);

  segmentBody.innerHTML =
    segments.map((segment) => `
      <tr data-target-row data-type="segment" data-name="${escapeHtml(segment)}">
        <td>${escapeHtml(segment)}</td>
        <td>
          <input type="number" min="0" step="0.01" data-target-value placeholder="0" />
        </td>
        <td>
          <input type="number" min="0" step="0.01" data-stretch-value placeholder="0" />
        </td>
      </tr>
    `).join("") || `<tr><td colspan="3">No segments configured for this plant.</td></tr>`;

  departmentBody.innerHTML = TARGET_DEPARTMENTS.map((department) => `
    <tr data-target-row data-type="department" data-name="${escapeHtml(department)}">
      <td>${escapeHtml(department)}</td>
      <td>
        <input type="number" min="0" step="0.01" data-target-value placeholder="0" />
      </td>
      <td>
        <input type="number" min="0" step="0.01" data-stretch-value placeholder="0" />
      </td>
    </tr>
  `).join("");
  loadBulkTargetsForPlant();
}

const TARGET_DEPARTMENTS = ["Financial Management & IT", "SCM", "QM", "HSEE", "P&I", "Communication", "HR"];

function renderMasterDataAdmin() {
  return `
    <div class="section-head">
      <h2>Master Data</h2>
      <p>Add plants and their segments. Departments remain fixed.</p>
    </div>

    <div class="content-card">
      <h3>Add Plant and Segments</h3>

      <div class="form-grid">
        <label>
          Plant
          <input id="masterPlantCode" placeholder="Example: MH" />
        </label>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Segment Name</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody id="masterSegmentRows">
            <tr>
              <td>
                <input class="master-segment-input" placeholder="Example: MRA" />
              </td>
              <td>
                <button class="btn small danger" type="button" data-remove-master-segment>
                  Remove
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="form-actions">
        <button class="btn secondary" type="button" id="addMasterSegmentRowBtn">
          Add Segment
        </button>

        <button class="btn primary" type="button" id="saveMasterDataBtn">
          Save Plant and Segments
        </button>
      </div>
    </div>
  `;
}

function addMasterSegmentRow() {
  const tbody = document.getElementById("masterSegmentRows");
  if (!tbody) return;

  tbody.insertAdjacentHTML(
    "beforeend",
    `
      <tr>
        <td>
          <input class="master-segment-input" placeholder="Example: MRA" />
        </td>
        <td>
          <button class="btn small danger" type="button" data-remove-master-segment>
            Remove
          </button>
        </td>
      </tr>
    `
  );
}

async function saveMasterData() {
  const plantCode = document.getElementById("masterPlantCode")?.value.trim();

  const segments = Array.from(document.querySelectorAll(".master-segment-input"))
    .map((input) => input.value.trim())
    .filter(Boolean);

  if (!plantCode) {
    showAlert("Plant is required.", "error");
    return;
  }

  if (!segments.length) {
    showAlert("Please add at least one segment.", "error");
    return;
  }

  await api("api/master_data.php", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      action: "add_plant",
      plant_code: plantCode,
      plant_name: plantCode,
    }),
  });

  for (const segmentName of segments) {
    await api("api/master_data.php", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        action: "add_segment",
        plant_code: plantCode,
        segment_name: segmentName,
      }),
    });
  }

  showAlert("Plant and segments saved successfully.", "success");
  await loadMasterPlants();
  document.getElementById("masterPlantCode").value = "";
  document.getElementById("masterSegmentRows").innerHTML = `
    <tr>
      <td>
        <input class="master-segment-input" placeholder="Example: MRA" />
      </td>
      <td>
        <button class="btn small danger" type="button" data-remove-master-segment>
          Remove
        </button>
      </td>
    </tr>
  `;
}
function renderAdminTasks() {
  const currentYear = new Date().getFullYear();
  const plants = getPlantCodes();

  return `
    <div class="content-card">
      <h3>Dashboard Targets</h3>
      <p class="muted">
        Select a year and plant, then enter yearly targets. Monthly values are calculated automatically by dividing by 12.
      </p>

      <div class="form-grid">
        <label>
          Year
          <input id="bulkTargetYear" type="number" value="${currentYear}" required />
        </label>

        <label>
          Plant
          <select id="bulkTargetPlant" required>
            <option value="">Select Plant</option>
            ${plants.map((plant) => `<option value="${plant}">${plant}</option>`).join("")}
          </select>
        </label>
      </div>
    </div>

    <div class="content-card">
      <h3>Segment Targets</h3>
      
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Segment</th>
              <th>Yearly Target K€</th>
              <th>Yearly Stretch K€</th>
            </tr>
          </thead>
          <tbody id="segmentTargetsBody">
            <tr><td colspan="3">Select a plant first.</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="content-card">
      <h3>Department Targets</h3>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Department</th>
              <th>Yearly Target K€</th>
              <th>Yearly Stretch K€</th>
            </tr>
          </thead>
          <tbody id="departmentTargetsBody">
            <tr><td colspan="3">Select a plant first.</td></tr>
          </tbody>
        </table>
      </div>

      <div class="form-actions">
        <button class="btn primary" type="button" id="saveBulkTargetsBtn">
          Save All Targets
        </button>
      </div>
    </div>
  `;
}

async function handlePlantCriteriaSubmit(event) {
  event.preventDefault();

  const form = event.target;
  if (form.dataset.submitting === "1") {
    return;
  }

  form.dataset.submitting = "1";

  const ideaId = form.dataset.idea;
  const formData = new FormData(form);

  const q1 = formData.get("q1_domain");
  const q3 = formData.get("q3_generalization");
  const q4 = formData.get("q4_new_idea");

  if (!q1 || !q3 || !q4) {
    showAlert("Please answer all Plant Manager criteria.", "error");
    return;
  }

  try {
    const result = await api("api/actions.php", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        action: "plant_criteria_validate",
        idea_id: ideaId,
        q1_domain: q1,
        q3_generalization: q3,
        q4_new_idea: q4,
      }),
    });

    showAlert(
      result.message || "CIP validated and sent to OpEx for participant split.",
      "success"
    );

    await api(`api/generate_validation_fiche.php?idea_id=${ideaId}`);

    await loadIdeas();
    await renderTasks();
    await loadDashboard();
  } catch (error) {
    form.dataset.submitting = "0";
    showAlert(error.message || "Could not validate CIP.", "error");
  }
}

async function handleCipBankPurchaseSubmit(form) {
  const accountId = form.dataset.account;
  const formData = new FormData(form);

  const purchaseBcNumber = String(formData.get("purchase_bc_number") || "").trim();
  const purchaseDetails = String(formData.get("purchase_details") || "").trim();
  const purchasePriceTnd = Number(formData.get("purchase_price_tnd") || 0);

  if (
    !accountId ||
    purchaseBcNumber === "" ||
    purchaseDetails === "" ||
    purchasePriceTnd <= 0
  ) {
    showAlert("BC number, purchase details, and price in TND are required.", "error");
    return;
  }

  try {
    const result = await api("api/cip_bank.php", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        action: "subtract_points",
        account_id: accountId,
        purchase_bc_number: purchaseBcNumber,
        purchase_details: purchaseDetails,
        purchase_price_tnd: purchasePriceTnd
      }),
    });

    showAlert(result.message || "Purchase saved and points subtracted.", "success");

    await loadCipBankAccounts();
    await renderTasks();
  } catch (error) {
    showAlert(error.message || "Could not subtract points.", "error");
  }
}

async function handleUpload(event) {
  event.preventDefault();

  const form = event.target.closest(".upload-form") || event.target;
  const ideaId = form.dataset.idea;
  const fileType = form.dataset.uploadType;

  const fileInput = form.querySelector('input[type="file"]');

  if (!fileInput || fileInput.files.length === 0) {
    showAlert("Please choose a valid file.", "error");
    return;
  }

  const data = new FormData(form);

  data.append("idea_id", ideaId);
  data.append("file_type", fileType);

  try {
    const result = await api("api/upload.php", {
      method: "POST",
      body: data,
    });

    showAlert(result.message || "File uploaded successfully.", "success");

    await loadIdeas();
    renderTasks();
  } catch (error) {
    showAlert(error.message || "Upload failed.", "error");
  }
}

async function handleCiDecision(ideaId, decision, comment = "") {
  const reason = decision === 'rejected' ? prompt('Reason for rejection:', 'Rejected by CI Coordinator.') : '';
  try {
    const data = await api('api/actions.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: "ci_decision", idea_id: ideaId, decision: decision, comment: comment, }),
    });
    showAlert(data.message, 'success');
    await loadIdeas();
  } catch (error) {
    showAlert(error.message, 'error');
  }
}

async function handlePlantDecision(ideaId, decision) {
  const reason = decision === 'rejected' ? prompt('Reason for returning to Controlling:', 'Returned to Controlling.') : '';
  try {
    const data = await api('api/actions.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'plant_validate', idea_id: ideaId, decision, reason }),
    });
    showAlert(data.message, 'success');
    await Promise.all([loadIdeas(), loadDashboard()]);
  } catch (error) {
    showAlert(error.message, 'error');
  }
}


async function openHistory(ideaId) {
  try {
    const data = await api(`api/history.php?idea_id=${encodeURIComponent(ideaId)}`);

    const body = document.getElementById("historyBody");
    const allHistory = data.history || [];

    const importantHistory = allHistory.filter((item) => {
      const oldStatus = String(item.old_status || "New").trim();
      const newStatus = String(item.new_status || "").trim();
      const note = String(item.note || "").toLowerCase();

      const isIdeaSubmitted =
        oldStatus === "New" && newStatus === "Pending";

      const isCiPendingComment =
        oldStatus === "Pending" &&
        newStatus === "Pending" &&
        note.includes("pending");

      const isIdeaClosed =
        newStatus === "Closed";

      return isIdeaSubmitted || isCiPendingComment || isIdeaClosed;
    });

    body.innerHTML =
      importantHistory
        .map((item) => {
          const oldStatus = String(item.old_status || "New").trim();
          const newStatus = String(item.new_status || "").trim();

          let title = `${oldStatus} → ${newStatus}`;

          if (oldStatus === "New" && newStatus === "Pending") {
            title = "Idea submitted";
          }

          if (
            oldStatus === "Pending" &&
            newStatus === "Pending" &&
            String(item.note || "").toLowerCase().includes("pending")
          ) {
            title = "CI Coordinator pending comment";
          }

          if (newStatus === "Closed") {
            title = "Idea closed";
          }

          return `
            <div class="history-item">
              <strong>${escapeHtml(title)}</strong><br>
              <span>${escapeHtml(item.note || "")}</span><br>
              <small>
                ${escapeHtml(item.action_by_name || "System")}
                ·
                ${escapeHtml(item.created_at || "-")}
              </small>
            </div>
          `;
        })
        .join("") || '<p>No important history found.</p>';

    document.getElementById("historyDialog").showModal();
  } catch (error) {
    showAlert(error.message, "error");
  }
}


document.addEventListener("input", (event) => {
  if (event.target.id !== "cipBankMatriculeFilter") return;

  const search = event.target.value.trim().toLowerCase();
  cipBankMatriculeFilter = event.target.value.trim();

  const rows = document.querySelectorAll("[data-cip-bank-row]");
  let visibleCount = 0;

  rows.forEach((row) => {
    const matricule = String(row.dataset.matricule || "")
      .trim()
      .toLowerCase();

    const shouldShow = search === "" || matricule.includes(search);

    row.style.display = shouldShow ? "" : "none";

    if (shouldShow) {
      visibleCount += 1;
    }
  });

  const noMatchMessage = document.getElementById("cipBankNoMatchMessage");

  if (noMatchMessage) {
    noMatchMessage.style.display = visibleCount === 0 ? "block" : "none";
  }
});

init();

