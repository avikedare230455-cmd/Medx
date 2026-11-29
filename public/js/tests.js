const tests = {
  testList: [],

  async loadTests() {
    const search = document.getElementById("test-search-input")?.value || "";
    const params = new URLSearchParams();
    if (search) params.append("search", search);

    const res = await api.request(`/tests?${params.toString()}`);
    const tbody = document.getElementById("tests-table-body");
    if (!tbody) return;

    if (!res.success || !res.data || res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 2rem;">No laboratory tests on file.</td></tr>`;
      return;
    }

    this.testList = res.data;
    const isStaff = auth.currentUser?.role === "Admin" || auth.currentUser?.role === "Receptionist";

    tbody.innerHTML = res.data
      .map((t) => {
        const tDate = new Date(t.testDate).toLocaleDateString(undefined, {
          year: "numeric",
          month: "short",
          day: "numeric",
        });

        const isFilePath = t.report && t.report.startsWith("/uploads/");
        const reportDisplay = isFilePath
          ? `<a href="${t.report}" target="_blank" class="btn btn-secondary btn-sm" style="display:inline-flex;">📄 Open Document</a>`
          : `<span>${t.report}</span>`;

        const diseaseName = t.visitDisease?.disease || "Clinical Investigation";

        return `
          <tr>
            <td>
              <strong>${t.testName}</strong>
            </td>
            <td>${tDate}</td>
            <td>
              <span class="badge" style="background:#f3e8ff;color:#7e22ce;">${diseaseName}</span>
            </td>
            <td>${reportDisplay}</td>
            <td>
              ${
                isStaff
                  ? `<button class="btn btn-danger btn-sm" onclick="tests.deleteTest('${t._id}')">Delete</button>`
                  : ""
              }
            </td>
          </tr>
        `;
      })
      .join("");
  },

  async openTestModal() {
    const modal = document.getElementById("modal-test");
    const diseaseSelect = document.getElementById("test-disease-select");
    const dateInput = document.getElementById("test-date");
    dateInput.value = new Date().toISOString().split("T")[0];

    // Load recent visits to populate diagnosed conditions
    const res = await api.request("/visits?limit=30");
    if (res.success && res.data) {
      const options = [];
      for (const v of res.data) {
        // Fetch diseases for visit
        const dRes = await api.request(`/visits/${v._id}/diseases`);
        if (dRes.success && dRes.data) {
          dRes.data.forEach((d) => {
            options.push(`<option value="${d._id}">[${v.name}] - Condition: ${d.disease}</option>`);
          });
        }
      }

      if (options.length === 0) {
        diseaseSelect.innerHTML = '<option value="">-- No visit diagnoses found. Check-in a visit and add diagnosis first --</option>';
      } else {
        diseaseSelect.innerHTML = '<option value="">-- Choose Diagnosis --</option>' + options.join("");
      }
    }

    modal.classList.add("open");
  },

  closeTestModal() {
    document.getElementById("modal-test")?.classList.remove("open");
  },

  async saveTest(e) {
    e.preventDefault();
    const visitDisease = document.getElementById("test-disease-select").value;
    const testName = document.getElementById("test-name").value.trim();
    const testDate = document.getElementById("test-date").value;
    const fileInput = document.getElementById("test-file");
    const remarks = document.getElementById("test-remarks").value.trim();

    if (!visitDisease) {
      api.toast("Please select an associated visit diagnosis.", "warning");
      return;
    }

    const formData = new FormData();
    formData.append("visitDisease", visitDisease);
    formData.append("testName", testName);
    formData.append("testDate", testDate);

    if (fileInput.files && fileInput.files[0]) {
      formData.append("report", fileInput.files[0]);
    } else if (remarks) {
      formData.append("report", remarks);
    } else {
      api.toast("Please upload a report document or enter test findings.", "warning");
      return;
    }

    const res = await api.request("/tests", {
      method: "POST",
      body: formData,
    });

    if (res.success) {
      api.toast("Lab test and report uploaded successfully!", "success");
      this.closeTestModal();
      this.loadTests();
      app.loadStats();
    }
  },

  async deleteTest(id) {
    if (!confirm("Delete this lab test record and report file?")) return;

    const res = await api.request(`/tests/${id}`, {
      method: "DELETE",
    });

    if (res.success) {
      api.toast("Lab test deleted.", "info");
      this.loadTests();
      app.loadStats();
    }
  },
};
