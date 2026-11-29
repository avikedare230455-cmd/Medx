const doctors = {
  doctorList: [],

  async loadDoctors() {
    const search = document.getElementById("doctor-search-input")?.value || "";
    const specialization = document.getElementById("doctor-spec-filter")?.value || "";

    const params = new URLSearchParams();
    if (search) params.append("search", search);
    if (specialization) params.append("specialization", specialization);

    const res = await api.request(`/doctors?${params.toString()}`);
    const tbody = document.getElementById("doctors-table-body");
    if (!tbody) return;

    if (!res.success || !res.data || res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 2rem;">No doctors found matching criteria.</td></tr>`;
      return;
    }

    this.doctorList = res.data;
    this.populateSpecializations();

    const isAdmin = auth.currentUser?.role === "Admin";

    tbody.innerHTML = res.data
      .map(
        (doc) => `
        <tr>
          <td>
            <strong>${doc.name}</strong>
          </td>
          <td>
            <span class="badge" style="background:#e0f2fe;color:#0369a1;">${doc.specialization || doc.sepecialization || "General"}</span>
          </td>
          <td>${doc.timings}</td>
          <td><a href="mailto:${doc.email}" style="color:var(--primary);text-decoration:none;">${doc.email}</a></td>
          <td>${doc.mobile}</td>
          <td>
            <div style="display: flex; gap: 0.4rem;">
              <button class="btn btn-primary btn-sm" onclick="bookings.openBookingModal('${doc._id}')">Book</button>
              ${
                isAdmin
                  ? `
                <button class="btn btn-secondary btn-sm" onclick="doctors.openDoctorModal('${doc._id}')">Edit</button>
                <button class="btn btn-danger btn-sm" onclick="doctors.deleteDoctor('${doc._id}', '${doc.name}')">Delete</button>
              `
                  : ""
              }
            </div>
          </td>
        </tr>
      `
      )
      .join("");
  },

  populateSpecializations() {
    const select = document.getElementById("doctor-spec-filter");
    if (!select) return;

    const currentVal = select.value;
    const specs = Array.from(
      new Set(this.doctorList.map((d) => d.specialization || d.sepecialization).filter(Boolean))
    );

    select.innerHTML = '<option value="">All Specializations</option>' +
      specs.map((s) => `<option value="${s}" ${s === currentVal ? "selected" : ""}>${s}</option>`).join("");
  },

  openDoctorModal(doctorId = null) {
    if (!auth.currentUser || auth.currentUser.role !== "Admin") {
      api.toast("Only Administrators can manage doctor profiles.", "warning");
      return;
    }

    const modal = document.getElementById("modal-doctor");
    const title = document.getElementById("doctor-modal-title");
    const form = document.getElementById("form-doctor");
    form.reset();

    if (doctorId) {
      const doc = this.doctorList.find((d) => d._id === doctorId);
      if (doc) {
        title.innerText = "Edit Doctor Details";
        document.getElementById("doc-id").value = doc._id;
        document.getElementById("doc-name").value = doc.name;
        document.getElementById("doc-spec").value = doc.specialization || doc.sepecialization;
        document.getElementById("doc-timings").value = doc.timings;
        document.getElementById("doc-mobile").value = doc.mobile;
        document.getElementById("doc-email").value = doc.email;
      }
    } else {
      title.innerText = "Add New Doctor";
      document.getElementById("doc-id").value = "";
    }

    modal.classList.add("open");
  },

  closeDoctorModal() {
    document.getElementById("modal-doctor")?.classList.remove("open");
  },

  async saveDoctor(e) {
    e.preventDefault();
    const docId = document.getElementById("doc-id").value;
    const name = document.getElementById("doc-name").value.trim();
    const specialization = document.getElementById("doc-spec").value.trim();
    const timings = document.getElementById("doc-timings").value.trim();
    const mobile = document.getElementById("doc-mobile").value.trim();
    const email = document.getElementById("doc-email").value.trim();

    const isEdit = Boolean(docId);
    const url = isEdit ? `/doctors/${docId}` : "/doctors";
    const method = isEdit ? "PUT" : "POST";

    const res = await api.request(url, {
      method,
      body: { name, specialization, timings, mobile, email },
    });

    if (res.success) {
      api.toast(`Doctor ${isEdit ? "updated" : "created"} successfully!`, "success");
      this.closeDoctorModal();
      this.loadDoctors();
      app.loadStats();
    }
  },

  async deleteDoctor(id, name) {
    if (!confirm(`Are you sure you want to remove doctor "${name}"?`)) return;

    const res = await api.request(`/doctors/${id}`, {
      method: "DELETE",
    });

    if (res.success) {
      api.toast(`Doctor "${name}" deleted successfully.`, "success");
      this.loadDoctors();
      app.loadStats();
    }
  },
};
