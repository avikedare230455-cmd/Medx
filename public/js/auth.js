const auth = {
  currentUser: null,

  init() {
    this.currentUser = api.getUser();
    this.updateUI();
    if (this.currentUser) {
      this.refreshProfile();
    }
  },

  updateUI() {
    const user = this.currentUser;
    const loginBtn = document.getElementById("btn-open-login");
    const userContainer = document.getElementById("user-nav-container");
    const userName = document.getElementById("nav-user-name");
    const userRole = document.getElementById("nav-user-role");

    if (user) {
      if (loginBtn) loginBtn.style.display = "none";
      if (userContainer) userContainer.style.display = "flex";
      if (userName) userName.innerText = user.name || "User";
      if (userRole) {
        userRole.innerText = user.role;
        userRole.className = `role-badge ${user.role.toLowerCase()}`;
      }

      // Show/hide role-restricted elements
      const isAdmin = user.role === "Admin";
      const isStaff = user.role === "Admin" || user.role === "Receptionist";

      document.querySelectorAll(".admin-only").forEach((el) => {
        el.style.display = isAdmin ? "" : "none";
      });
      document.querySelectorAll(".staff-only").forEach((el) => {
        el.style.display = isStaff ? "" : "none";
      });
    } else {
      if (loginBtn) loginBtn.style.display = "block";
      if (userContainer) userContainer.style.display = "none";
      document.querySelectorAll(".admin-only, .staff-only").forEach((el) => {
        el.style.display = "none";
      });
    }
  },

  async refreshProfile() {
    const res = await api.request("/auth/me");
    if (res.success && res.data) {
      this.currentUser = res.data;
      api.setUser(res.data);
      this.updateUI();
    } else if (res.status === 401) {
      this.logout();
    }
  },

  openAuthModal(isRegister = false) {
    const modal = document.getElementById("modal-auth");
    if (modal) modal.classList.add("open");
    if (isRegister) this.showRegisterTab();
    else this.showLoginTab();
  },

  closeAuthModal() {
    const modal = document.getElementById("modal-auth");
    if (modal) modal.classList.remove("open");
  },

  showLoginTab() {
    document.getElementById("auth-modal-title").innerText = "Sign In to Medx";
    document.getElementById("form-login").style.display = "block";
    document.getElementById("form-register").style.display = "none";
    document.getElementById("tab-login-btn").className = "btn btn-primary btn-sm";
    document.getElementById("tab-register-btn").className = "btn btn-secondary btn-sm";
  },

  showRegisterTab() {
    document.getElementById("auth-modal-title").innerText = "Create New Account";
    document.getElementById("form-login").style.display = "none";
    document.getElementById("form-register").style.display = "block";
    document.getElementById("tab-login-btn").className = "btn btn-secondary btn-sm";
    document.getElementById("tab-register-btn").className = "btn btn-primary btn-sm";

    // Show role selection only if logged in as Admin
    const roleGroup = document.getElementById("reg-role-group");
    if (roleGroup) {
      roleGroup.style.display = this.currentUser?.role === "Admin" ? "block" : "none";
    }
  },

  async handleLogin(e) {
    e.preventDefault();
    const identifier = document.getElementById("login-identifier").value.trim();
    const password = document.getElementById("login-password").value;

    const res = await api.request("/auth/login", {
      method: "POST",
      body: { identifier, password },
    });

    if (res.success && res.data) {
      api.setToken(res.data.token);
      api.setUser(res.data.user);
      this.currentUser = res.data.user;
      this.updateUI();
      this.closeAuthModal();
      api.toast(`Welcome back, ${res.data.user.name}!`, "success");
      app.loadCurrentTab();
    }
  },

  async handleRegister(e) {
    e.preventDefault();
    const name = document.getElementById("reg-name").value.trim();
    const mobile = document.getElementById("reg-mobile").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const password = document.getElementById("reg-password").value;
    const role = document.getElementById("reg-role")?.value || "Patient";

    const res = await api.request("/auth/register", {
      method: "POST",
      body: { name, mobile, email, password, role },
    });

    if (res.success && res.data) {
      api.setToken(res.data.token);
      api.setUser(res.data.user);
      this.currentUser = res.data.user;
      this.updateUI();
      this.closeAuthModal();
      api.toast("Registration successful! Welcome to Medx.", "success");
      app.loadCurrentTab();
    }
  },

  async quickLogin(email, password) {
    let res = await api.request("/auth/login", {
      method: "POST",
      body: { identifier: email, password },
    });

    // If demo account doesn't exist yet, auto-create demo user
    if (!res.success && (res.status === 401 || res.status === 404)) {
      const demoRoles = {
        "admin@example.com": { name: "Avi Kedare (Admin)", role: "Admin", mobile: "1234567890" },
        "reception@medx.com": { name: "Sarah Connor (Receptionist)", role: "Receptionist", mobile: "9876500001" },
        "patient@medx.com": { name: "John Patient", role: "Patient", mobile: "9876500002" },
      };

      const demoInfo = demoRoles[email];
      if (demoInfo) {
        // Register demo account
        const regRes = await api.request("/auth/register", {
          method: "POST",
          body: {
            name: demoInfo.name,
            email,
            mobile: demoInfo.mobile,
            password,
            role: demoInfo.role,
          },
        });
        if (regRes.success) {
          res = regRes;
        }
      }
    }

    if (res.success && res.data) {
      api.setToken(res.data.token);
      api.setUser(res.data.user);
      this.currentUser = res.data.user;
      this.updateUI();
      api.toast(`Signed in as ${this.currentUser.role} (${this.currentUser.name})`, "success");
      app.loadCurrentTab();
    }
  },

  logout() {
    api.setToken(null);
    api.setUser(null);
    this.currentUser = null;
    this.updateUI();
    api.toast("Logged out successfully.", "info");
    app.switchTab("dashboard");
  },

  openProfileModal() {
    if (!this.currentUser) return;
    document.getElementById("profile-name").value = this.currentUser.name || "";
    document.getElementById("profile-mobile").value = this.currentUser.mobile || "";
    document.getElementById("profile-email").value = this.currentUser.email || "";
    document.getElementById("modal-profile").classList.add("open");
  },

  closeProfileModal() {
    document.getElementById("modal-profile").classList.remove("open");
  },

  async handleUpdateProfile(e) {
    e.preventDefault();
    const name = document.getElementById("profile-name").value.trim();
    const mobile = document.getElementById("profile-mobile").value.trim();
    const email = document.getElementById("profile-email").value.trim();

    const res = await api.request("/auth/profile", {
      method: "PUT",
      body: { name, mobile, email },
    });

    if (res.success && res.data) {
      this.currentUser = res.data;
      api.setUser(res.data);
      this.updateUI();
      api.toast("Profile updated successfully", "success");
      this.closeProfileModal();
    }
  },

  async handleChangePassword(e) {
    e.preventDefault();
    const currentPassword = document.getElementById("current-pass").value;
    const newPassword = document.getElementById("new-pass").value;

    const res = await api.request("/auth/change-password", {
      method: "PUT",
      body: { currentPassword, newPassword },
    });

    if (res.success) {
      api.toast("Password changed successfully", "success");
      document.getElementById("current-pass").value = "";
      document.getElementById("new-pass").value = "";
      this.closeProfileModal();
    }
  },
};
