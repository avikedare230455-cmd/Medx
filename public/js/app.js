const app = {
  activeTab: "dashboard",

  init() {
    api.checkHealth();
    auth.init();
    this.switchTab("dashboard");
    this.loadStats();
    this.loadRecentBookings();
  },

  switchTab(tab) {
    this.activeTab = tab;

    // Update active nav-link
    document.querySelectorAll(".sidebar .nav-link").forEach((link) => {
      if (link.dataset.tab === tab) {
        link.classList.add("active");
      } else {
        link.classList.remove("active");
      }
    });

    // Hide all views and show target view
    document.querySelectorAll(".tab-view").forEach((view) => {
      view.style.display = "none";
    });

    const targetView = document.getElementById(`view-${tab}`);
    if (targetView) {
      targetView.style.display = "block";
    }

    this.loadCurrentTab();
  },

  loadCurrentTab() {
    switch (this.activeTab) {
      case "dashboard":
        this.loadStats();
        this.loadRecentBookings();
        break;
      case "doctors":
        doctors.loadDoctors();
        break;
      case "bookings":
        bookings.loadBookings();
        break;
      case "visits":
        visits.loadVisits();
        break;
      case "tests":
        tests.loadTests();
        break;
      case "users":
        users.loadUsers();
        break;
    }
  },

  async loadStats() {
    // 1. Doctors count
    const dRes = await api.request("/doctors?limit=1");
    if (dRes.success && dRes.meta) {
      document.getElementById("stat-doctors").innerText = dRes.meta.total;
    }

    // 2. Bookings count (Pending/Confirmed)
    const bRes = await api.request("/bookings?limit=1");
    if (bRes.success && bRes.meta) {
      document.getElementById("stat-bookings").innerText = bRes.meta.total;
    }

    // 3. Completed Visits count
    const vRes = await api.request("/visits?limit=1");
    if (vRes.success && vRes.meta) {
      document.getElementById("stat-visits").innerText = vRes.meta.total;
    }

    // 4. Lab Tests count
    const tRes = await api.request("/tests?limit=1");
    if (tRes.success && tRes.meta) {
      document.getElementById("stat-tests").innerText = tRes.meta.total;
    }
  },

  async loadRecentBookings() {
    const res = await api.request("/bookings?limit=5");
    const tbody = document.getElementById("dashboard-recent-bookings");
    if (!tbody) return;

    if (!res.success || !res.data || res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">No appointments scheduled yet. Click "+ Book Appointment" to get started!</td></tr>`;
      return;
    }

    const isStaff = auth.currentUser?.role === "Admin" || auth.currentUser?.role === "Receptionist";

    tbody.innerHTML = res.data
      .map((b) => {
        const pName = b.patient?.name || "Patient";
        const dName = b.doctor?.name || "Doctor";
        const bDate = new Date(b.date).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        });
        const statusClass = `badge badge-${b.status.toLowerCase()}`;

        return `
          <tr>
            <td><strong>${pName}</strong></td>
            <td>Dr. ${dName}</td>
            <td>${bDate} at <strong style="color:var(--primary);">${b.time}</strong></td>
            <td><span class="${statusClass}">${b.status}</span></td>
            <td>
              <div style="display: flex; gap: 0.35rem;">
                ${
                  isStaff && b.status === "Pending"
                    ? `<button class="btn btn-primary btn-sm" onclick="bookings.updateStatus('${b._id}', 'Confirmed')">Confirm</button>`
                    : ""
                }
                ${
                  isStaff && (b.status === "Pending" || b.status === "Confirmed")
                    ? `<button class="btn btn-secondary btn-sm" onclick="visits.openVisitModal('${b._id}')">Check-in</button>`
                    : ""
                }
                ${
                  b.status !== "Cancelled" && b.status !== "Visited"
                    ? `<button class="btn btn-danger btn-sm" onclick="bookings.updateStatus('${b._id}', 'Cancelled')">Cancel</button>`
                    : '<span style="color:var(--text-muted);font-size:0.8rem;">Completed</span>'
                }
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  },
};

// Initialize on page load
document.addEventListener("DOMContentLoaded", () => {
  app.init();
});
