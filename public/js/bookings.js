const bookings = {
  bookingList: [],

  async loadBookings() {
    const status = document.getElementById("booking-status-filter")?.value || "";
    const date = document.getElementById("booking-date-filter")?.value || "";

    const params = new URLSearchParams();
    if (status) params.append("status", status);
    if (date) params.append("date", date);

    const res = await api.request(`/bookings?${params.toString()}`);
    const tbody = document.getElementById("bookings-table-body");
    if (!tbody) return;

    if (!res.success || !res.data || res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 2rem;">No appointments found.</td></tr>`;
      return;
    }

    this.bookingList = res.data;
    const isStaff = auth.currentUser?.role === "Admin" || auth.currentUser?.role === "Receptionist";
    const isAdmin = auth.currentUser?.role === "Admin";

    tbody.innerHTML = res.data
      .map((b) => {
        const patientName = b.patient?.name || "Patient";
        const patientMobile = b.patient?.mobile || "";
        const doctorName = b.doctor?.name || "Doctor";
        const doctorSpec = b.doctor?.specialization || b.doctor?.sepecialization || "";
        const bDate = new Date(b.date).toLocaleDateString(undefined, {
          weekday: "short",
          year: "numeric",
          month: "short",
          day: "numeric",
        });

        const statusClass = `badge badge-${b.status.toLowerCase()}`;

        return `
          <tr>
            <td><code style="font-size:0.75rem;color:var(--text-muted);">${b._id.slice(-6)}</code></td>
            <td>
              <strong>${patientName}</strong><br>
              <small style="color:var(--text-muted);">${patientMobile}</small>
            </td>
            <td>
              <strong>Dr. ${doctorName}</strong><br>
              <small style="color:var(--text-muted);">${doctorSpec}</small>
            </td>
            <td>
              <span>${bDate}</span><br>
              <strong style="color:var(--primary);">${b.time}</strong>
            </td>
            <td>
              <span class="${statusClass}">${b.status}</span>
            </td>
            <td>
              <div style="display: flex; gap: 0.35rem; flex-wrap: wrap;">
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
                    ? `
                  <button class="btn btn-secondary btn-sm" onclick="bookings.openRescheduleModal('${b._id}', '${b.date}', '${b.time}')">Reschedule</button>
                  <button class="btn btn-danger btn-sm" onclick="bookings.updateStatus('${b._id}', 'Cancelled')">Cancel</button>
                `
                    : ""
                }
                ${
                  isAdmin
                    ? `<button class="btn btn-danger btn-sm" title="Delete record" onclick="bookings.deleteBooking('${b._id}')">🗑</button>`
                    : ""
                }
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  },

  resetFilters() {
    const statusSelect = document.getElementById("booking-status-filter");
    const dateInput = document.getElementById("booking-date-filter");
    if (statusSelect) statusSelect.value = "";
    if (dateInput) dateInput.value = "";
    this.loadBookings();
  },

  async openBookingModal(preselectedDoctorId = null) {
    if (!auth.currentUser) {
      auth.openAuthModal();
      api.toast("Please sign in to book an appointment.", "info");
      return;
    }

    const modal = document.getElementById("modal-booking");
    const docSelect = document.getElementById("book-doctor");
    const patientGroup = document.getElementById("book-patient-group");
    const patientSelect = document.getElementById("book-patient");
    const dateInput = document.getElementById("book-date");

    // Set min date to today
    const today = new Date().toISOString().split("T")[0];
    dateInput.min = today;
    dateInput.value = today;

    // Load doctors for dropdown
    const resDoc = await api.request("/doctors");
    if (resDoc.success && resDoc.data) {
      docSelect.innerHTML =
        '<option value="">-- Choose Doctor --</option>' +
        resDoc.data
          .map(
            (d) =>
              `<option value="${d._id}" ${d._id === preselectedDoctorId ? "selected" : ""}>Dr. ${d.name} (${
                d.specialization || d.sepecialization
              }) - ${d.timings}</option>`
          )
          .join("");
    }

    // If staff, populate patient dropdown
    const isStaff = auth.currentUser.role === "Admin" || auth.currentUser.role === "Receptionist";
    if (isStaff && patientGroup && patientSelect) {
      patientGroup.style.display = "block";
      const resUsers = await api.request("/users?role=Patient&limit=50");
      if (resUsers.success && resUsers.data) {
        patientSelect.innerHTML =
          '<option value="">-- Self / Choose Registered Patient --</option>' +
          resUsers.data
            .map((u) => `<option value="${u._id}">${u.name} (${u.mobile})</option>`)
            .join("");
      }
    } else if (patientGroup) {
      patientGroup.style.display = "none";
    }

    modal.classList.add("open");
  },

  closeBookingModal() {
    document.getElementById("modal-booking")?.classList.remove("open");
  },

  async saveBooking(e) {
    e.preventDefault();
    const doctor = document.getElementById("book-doctor").value;
    const date = document.getElementById("book-date").value;
    const time = document.getElementById("book-time").value;
    const patient = document.getElementById("book-patient")?.value || undefined;

    const res = await api.request("/bookings", {
      method: "POST",
      body: { doctor, date, time, patient },
    });

    if (res.success) {
      api.toast("Appointment scheduled successfully! Email confirmation sent.", "success");
      this.closeBookingModal();
      this.loadBookings();
      app.loadStats();
    }
  },

  async updateStatus(id, status) {
    if (status === "Cancelled" && !confirm("Are you sure you want to cancel this appointment?")) {
      return;
    }

    const res = await api.request(`/bookings/${id}/status`, {
      method: "PATCH",
      body: { status },
    });

    if (res.success) {
      api.toast(`Appointment marked as ${status}.`, "success");
      this.loadBookings();
      app.loadStats();
    }
  },

  openRescheduleModal(id, currentDate, currentTime) {
    const modal = document.getElementById("modal-reschedule");
    document.getElementById("reschedule-id").value = id;

    const dateInput = document.getElementById("reschedule-date");
    dateInput.min = new Date().toISOString().split("T")[0];
    if (currentDate) {
      dateInput.value = new Date(currentDate).toISOString().split("T")[0];
    }

    const timeSelect = document.getElementById("reschedule-time");
    if (timeSelect && currentTime) {
      timeSelect.value = currentTime;
    }

    modal.classList.add("open");
  },

  closeRescheduleModal() {
    document.getElementById("modal-reschedule")?.classList.remove("open");
  },

  async saveReschedule(e) {
    e.preventDefault();
    const id = document.getElementById("reschedule-id").value;
    const date = document.getElementById("reschedule-date").value;
    const time = document.getElementById("reschedule-time").value;

    const res = await api.request(`/bookings/${id}/reschedule`, {
      method: "PATCH",
      body: { date, time },
    });

    if (res.success) {
      api.toast("Appointment rescheduled successfully!", "success");
      this.closeRescheduleModal();
      this.loadBookings();
    }
  },

  async deleteBooking(id) {
    if (!confirm("Permanently delete this appointment record?")) return;

    const res = await api.request(`/bookings/${id}`, {
      method: "DELETE",
    });

    if (res.success) {
      api.toast("Booking deleted.", "info");
      this.loadBookings();
      app.loadStats();
    }
  },
};
