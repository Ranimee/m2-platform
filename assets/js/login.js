const form = document.getElementById("loginForm");
const msg = document.getElementById("loginMessage");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

const showRequestAccountBtn = document.getElementById("showRequestAccountBtn");
const requestAccountForm = document.getElementById("requestAccountForm");
const backToLoginBtn = document.getElementById("backToLoginBtn");

async function checkSession() {
  try {
    const response = await fetch("api/public_plants.php", {
      method: "GET",
      credentials: "same-origin",
    });

    const text = await response.text();
    const data = JSON.parse(text);

    if (data.user) {
      window.location.href = "app.html";
    }
  } catch (error) {
    console.log("No active session yet.");
  }
}

checkSession();

/* Demo account buttons */
document.querySelectorAll(".demo-grid button").forEach((btn) => {
  btn.addEventListener("click", () => {
    emailInput.value = btn.dataset.email;
    passwordInput.value = "password123";
  });
});

/* Normal login */
if (form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    msg.textContent = "";
    msg.style.color = "red";

    const payload = {
      email: emailInput.value.trim(),
      password: passwordInput.value,
    };

    try {
      const response = await fetch("api/login.php", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify(payload),
      });

      const text = await response.text();
      console.log("Login raw response:", text);

      const data = JSON.parse(text);

      if (!data.success) {
        msg.textContent = data.message || "Login failed.";
        return;
      }

      msg.style.color = "green";
      msg.textContent = "Login successful. Redirecting...";

      window.location.href = "app.html";
    } catch (error) {
      console.error("Login error:", error);
      msg.textContent = "Login JavaScript error. Open Console to see details.";
    }
  });
}

/* Load plants dynamically for Request Account form */
async function loadRequestAccountPlants() {
  const plantSelect = document.getElementById("requestAccountPlant");
  if (!plantSelect) return;

  plantSelect.innerHTML = `<option value="">Loading plants...</option>`;

  try {
    const response = await fetch("api/public_plants.php?v=" + Date.now(), {
      method: "GET",
      credentials: "same-origin",
    });

    const result = await response.json();

    console.log("Loaded plants:", result);

    const plants = Array.isArray(result.plants) ? result.plants : [];

    plantSelect.innerHTML = `<option value="">Select plant</option>`;

    plants.forEach((plant) => {
      if (!plant) return;

      plantSelect.insertAdjacentHTML(
        "beforeend",
        `<option value="${plant}">${plant}</option>`
      );
    });
  } catch (error) {
    console.error("Could not load plants:", error);
    plantSelect.innerHTML = `<option value="">Select plant</option>`;
  }
}

/* Show Request Account form */
if (showRequestAccountBtn && requestAccountForm && form) {
  showRequestAccountBtn.addEventListener("click", async () => {
    form.style.display = "none";
    showRequestAccountBtn.style.display = "none";
    requestAccountForm.style.display = "grid";

    await loadRequestAccountPlants();
  });
}

/* Back to Login */
if (backToLoginBtn && requestAccountForm && form) {
  backToLoginBtn.addEventListener("click", () => {
    requestAccountForm.style.display = "none";
    form.style.display = "grid";
    showRequestAccountBtn.style.display = "inline-flex";
  });
}

/* Submit Request Account */
if (requestAccountForm) {
  requestAccountForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const formData = new FormData(requestAccountForm);

    const payload = {
      name: formData.get("name"),
      email: formData.get("email"),
      password: formData.get("password"),
      role: formData.get("role"),
      plant: formData.get("plant"),
    };

    try {
      const response = await fetch("api/register.php", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Could not submit account request.");
      }

      alert(
        result.message ||
          "Account request submitted. Please wait for admin approval."
      );

      requestAccountForm.reset();
      requestAccountForm.style.display = "none";
      form.style.display = "grid";
      showRequestAccountBtn.style.display = "inline-flex";
    } catch (error) {
      console.error("Request account error:", error);
      alert(error.message || "Could not submit account request.");
    }
  });
}