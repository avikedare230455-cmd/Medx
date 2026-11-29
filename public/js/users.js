const users = {
  userList: [],

  async loadUsers() {
    if (auth.currentUser?.role !== "Admin") return;

    const search = document.getElementById("user-search-input")?.value || "";
    const role = document.getElementById("user-role-filter")?.value || "";

    const params = new URLSearchParams();
    if (search) params.append("search", search);
    if (role) params.append("role", role);

    const res = await api.request(`/users?${params.toString()}`);
    const tbody = document.getElementById("users-table-body");
    if (!tbody) return;

    if (!res.success || !res.data || res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 2rem;">No users found.</td></tr>`;
      return;
    }

    this.userList = res.data;

    tbody.innerHTML = res.data
      .map((u) => {
        const isSelf = u._id === auth.currentUser._id;
        const statusBadge =
          u.status === "Active"
            ? '<span class="badge badge-active">Active</span>'
            : u.status === "Blocked"
            ? '<span class="badge badge-blocked">Blocked</span>'
            : '<span class="badge badge-pending">Inactive</span>';

        return `
          <tr>
            <td>
              <strong>${u.name}</strong> ${isSelf ? '<small style="color:var(--primary);">(You)</small>' : ""}
            </td>
            <td><a href="mailto:${u.email}" style="color:var(--primary);text-decoration:none;">${u.email}</a></td>
            <td>${u.mobile}</td>
            <td>
              <select class="form-control" style="width: auto; padding: 0.25rem 0.5rem; font-size: 0.8rem;" ${
                isSelf ? "disabled" : ""
              } onchange="users.changeRole('${u._id}', this.value)">
                <option value="Patient" ${u.role === "Patient" ? "selected" : ""}>Patient</option>
                <option value="Receptionist" ${u.role === "Receptionist" ? "selected" : ""}>Receptionist</option>
                <option value="Admin" ${u.role === "Admin" ? "selected" : ""}>Admin</option>
              </select>
            </td>
            <td>${statusBadge}</td>
            <td>
              <div style="display: flex; gap: 0.35rem;">
                ${
                  !isSelf
                    ? `
                  <button class="btn ${
                    u.status === "Blocked" ? "btn-primary" : "btn-secondary"
                  } btn-sm" onclick="users.toggleStatus('${u._id}', '${u.status === "Blocked" ? "Active" : "Blocked"}')">
                    ${u.status === "Blocked" ? "Unblock" : "Block"}
                  </button>
                  <button class="btn btn-danger btn-sm" onclick="users.deleteUser('${u._id}', '${u.name}')">Delete</button>
                `
                    : '<span style="color:var(--text-muted);font-size:0.8rem;">Current Account</span>'
                }
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  },

  async toggleStatus(id, newStatus) {
    const res = await api.request(`/users/${id}/status`, {
      method: "PATCH",
      body: { status: newStatus },
    });

    if (res.success) {
      api.toast(`User marked as ${newStatus}.`, "success");
      this.loadUsers();
    }
  },

  async changeRole(id, newRole) {
    const res = await api.request(`/users/${id}/role`, {
      method: "PATCH",
      body: { role: newRole },
    });

    if (res.success) {
      api.toast(`User role updated to ${newRole}.`, "success");
      this.loadUsers();
    }
  },

  async deleteUser(id, name) {
    if (!confirm(`Permanently delete user "${name}"?`)) return;

    const res = await api.request(`/users/${id}`, {
      method: "DELETE",
    });

    if (res.success) {
      api.toast(`User "${name}" deleted.`, "info");
      this.loadUsers();
    }
  },
};
