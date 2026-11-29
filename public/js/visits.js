const visits = {
  visitList: [],

  async loadVisits() {
    const search = document.getElementById("visit-search-input")?.value || "";
    const params = new URLSearchParams();
    if (search) params.append("search", search);

    const res = await api.request(`/visits?${params.toString()}`);
    const tbody = document.getElementById("visits-table-body");
    if (!tbody) return;

    if (!res.success || !res.data || res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 2rem;">No patient visits recorded.</td></tr>`;
      return;
    }

    this.visitList = res.data;
    const isStaff = auth.currentUser?.role === "Admin" || auth.currentUser?.role === "Receptionist";
    const isAdmin = auth.currentUser?.role === "Admin";

    tbody.innerHTML = res.data
      .map((v) => {
        const vDate = new Date(v.date).toLocaleDateString(undefined, {
          weekday: "short",
          year: "numeric",
          month: "short",
          day: "numeric",
        });

        const docName = v.doctor?.name || "Doctor";
        const docSpec = v.doctor?.specialization || v.doctor?.sepecialization || "";

        return `
          <tr>
            <td>
              <strong>${v.name}</strong>
            </td>
            <td>${v.mobile}</td>
            <td>
              <strong>Dr. ${docName}</strong><br>
              <small style="color:var(--text-muted);">${docSpec}</small>
            </td>
            <td>
              ${vDate}<br>
              <strong style="color:var(--primary);">${v.time}</strong>
            </td>
            <td>
              <button class="btn btn-secondary btn-sm" onclick="visits.viewVisitDetail('${v._id}')">
                📋 View Medical Record
              </button>
            </td>
            <td>
              <div style="display: flex; gap: 0.35rem;">
                ${
                  isStaff
                    ? `<button class="btn btn-primary btn-sm" onclick="visits.openDiseaseModal('${v._id}')">+ Add Rx</button>`
                    : ""
                }
                ${
                  isAdmin
                    ? `<button class="btn btn-danger btn-sm" onclick="visits.deleteVisit('${v._id}')">🗑</button>`
                    : ""
                }
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  },

  async openVisitModal(preselectedBookingId = null) {
    const modal = document.getElementById("modal-visit");
    const bookingSelect = document.getElementById("visit-booking-select");
    const nameInput = document.getElementById("visit-name");
    const mobileInput = document.getElementById("visit-mobile");

    nameInput.value = "";
    mobileInput.value = "";

    // Load active appointments (Pending or Confirmed)
    const res = await api.request("/bookings?limit=50");
    if (res.success && res.data) {
      const activeBookings = res.data.filter((b) => b.status === "Pending" || b.status === "Confirmed");
      this.activeBookings = activeBookings;

      bookingSelect.innerHTML =
        '<option value="">-- Choose Appointment --</option>' +
        activeBookings
          .map((b) => {
            const pName = b.patient?.name || "Unknown Patient";
            const dName = b.doctor?.name || "Doctor";
            const bDate = new Date(b.date).toLocaleDateString();
            return `<option value="${b._id}" ${b._id === preselectedBookingId ? "selected" : ""}>
              ${pName} with Dr. ${dName} on ${bDate} at ${b.time} (${b.status})
            </option>`;
          })
          .join("");

      if (preselectedBookingId) {
        this.onBookingSelected(preselectedBookingId);
      }
    }

    modal.classList.add("open");
  },

  closeVisitModal() {
    document.getElementById("modal-visit")?.classList.remove("open");
  },

  onBookingSelected(passedId = null) {
    const bookingId = passedId || document.getElementById("visit-booking-select")?.value;
    if (!bookingId || !this.activeBookings) return;

    const b = this.activeBookings.find((x) => x._id === bookingId);
    if (b) {
      document.getElementById("visit-name").value = b.patient?.name || "";
      document.getElementById("visit-mobile").value = b.patient?.mobile || "";
    }
  },

  async saveVisit(e) {
    e.preventDefault();
    const booking = document.getElementById("visit-booking-select").value;
    const name = document.getElementById("visit-name").value.trim();
    const mobile = document.getElementById("visit-mobile").value.trim();

    const res = await api.request("/visits", {
      method: "POST",
      body: { booking, name, mobile },
    });

    if (res.success) {
      api.toast("Patient visit checked in! Appointment updated to Visited.", "success");
      this.closeVisitModal();
      this.loadVisits();
      app.loadStats();
    }
  },

  openDiseaseModal(visitId) {
    document.getElementById("disease-visit-id").value = visitId;
    document.getElementById("disease-name").value = "";
    document.getElementById("disease-prescription").value = "";
    document.getElementById("modal-disease").classList.add("open");
  },

  closeDiseaseModal() {
    document.getElementById("modal-disease")?.classList.remove("open");
  },

  async saveDisease(e) {
    e.preventDefault();
    const visitId = document.getElementById("disease-visit-id").value;
    const disease = document.getElementById("disease-name").value.trim();
    const prescription = document.getElementById("disease-prescription").value.trim();

    const res = await api.request(`/visits/${visitId}/diseases`, {
      method: "POST",
      body: { disease, prescription },
    });

    if (res.success) {
      api.toast("Diagnosis and prescription recorded successfully!", "success");
      this.closeDiseaseModal();
      this.loadVisits();
    }
  },

  async viewVisitDetail(visitId) {
    const res = await api.request(`/visits/${visitId}`);
    if (!res.success || !res.data) return;

    const { visit, diseases, tests } = res.data;
    const container = document.getElementById("visit-detail-body");
    const vDate = new Date(visit.date).toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    container.innerHTML = `
      <div style="margin-bottom: 1.5rem; background: #f8fafc; padding: 1rem; border-radius: var(--radius-md); border: 1px solid var(--border);">
        <h4 style="margin-bottom: 0.25rem;">Patient: ${visit.name}</h4>
        <p style="color: var(--text-muted); font-size: 0.85rem;">Mobile: ${visit.mobile} | Visit Date: ${vDate} at ${visit.time}</p>
        <p style="margin-top: 0.5rem; font-size: 0.9rem;"><strong>Attending Doctor:</strong> Dr. ${visit.doctor?.name || "Doctor"} (${visit.doctor?.specialization || visit.doctor?.sepecialization || ""})</p>
      </div>

      <h4 style="margin-bottom: 0.75rem; color: var(--text-main);">Clinical Diagnoses & Prescriptions</h4>
      ${
        diseases && diseases.length > 0
          ? diseases
              .map(
                (d) => `
            <div style="border-left: 3px solid var(--primary); padding: 0.75rem 1rem; background: #f0f9ff; border-radius: 4px; margin-bottom: 0.75rem;">
              <strong style="color: var(--primary); font-size: 0.95rem;">Condition: ${d.disease}</strong>
              <p style="margin-top: 0.35rem; font-size: 0.9rem;"><strong>Rx:</strong> ${d.prescription}</p>
            </div>
          `
              )
              .join("")
          : `<p style="color: var(--text-muted); font-size: 0.85rem; margin-bottom: 1.5rem;">No diagnoses recorded yet.</p>`
      }

      <h4 style="margin: 1.25rem 0 0.75rem; color: var(--text-main);">Laboratory Investigations & Reports</h4>
      ${
        tests && tests.length > 0
          ? tests
              .map((t) => {
                const tDate = new Date(t.testDate).toLocaleDateString();
                const isFile = t.report && t.report.startsWith("/uploads/");
                return `
              <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.65rem 0.85rem; border: 1px solid var(--border); border-radius: 6px; margin-bottom: 0.5rem;">
                <div>
                  <strong>${t.testName}</strong> (${tDate})<br>
                  <small style="color: var(--text-muted);">Finding: ${isFile ? "Attached PDF/Image Document" : t.report}</small>
                </div>
                ${
                  isFile
                    ? `<a href="${t.report}" target="_blank" class="btn btn-secondary btn-sm">📄 View Report</a>`
                    : `<span class="badge badge-visited">Recorded</span>`
                }
              </div>
            `;
              })
              .join("")
          : `<p style="color: var(--text-muted); font-size: 0.85rem;">No lab tests ordered for this consultation.</p>`
      }
    `;

    document.getElementById("modal-visit-detail").classList.add("open");
  },

  closeDetailModal() {
    document.getElementById("modal-visit-detail")?.classList.remove("open");
  },

  async deleteVisit(id) {
    if (!confirm("Delete this patient visit and all associated diagnoses & tests?")) return;

    const res = await api.request(`/visits/${id}`, {
      method: "DELETE",
    });

    if (res.success) {
      api.toast("Visit record deleted.", "info");
      this.loadVisits();
      app.loadStats();
    }
  },
};
