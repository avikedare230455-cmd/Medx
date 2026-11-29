const api = {
  baseUrl: "/api",
  tokenKey: "medx_token",
  userKey: "medx_user",

  getToken() {
    return localStorage.getItem(this.tokenKey);
  },

  setToken(token) {
    if (token) {
      localStorage.setItem(this.tokenKey, token);
    } else {
      localStorage.removeItem(this.tokenKey);
    }
  },

  getUser() {
    try {
      const userStr = localStorage.getItem(this.userKey);
      return userStr ? JSON.parse(userStr) : null;
    } catch {
      return null;
    }
  },

  setUser(user) {
    if (user) {
      localStorage.setItem(this.userKey, JSON.stringify(user));
    } else {
      localStorage.removeItem(this.userKey);
    }
  },

  async request(endpoint, options = {}) {
    const headers = { ...(options.headers || {}) };
    const token = this.getToken();

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    let body = options.body;
    // If body is object and not FormData, stringify to JSON
    if (body && !(body instanceof FormData) && typeof body === "object") {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(body);
    }

    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        ...options,
        headers,
        body,
      });

      const json = await response.json().catch(() => ({
        success: false,
        message: "Failed to parse server response",
      }));

      if (!response.ok) {
        const errorMsg = json.message || (json.errors && json.errors.join(", ")) || "Request failed";
        this.toast(errorMsg, "error");
        return { success: false, ...json, status: response.status };
      }

      return { success: true, ...json, status: response.status };
    } catch (err) {
      console.error("API Request error:", err);
      this.toast("Network error. Check server connection.", "error");
      return { success: false, message: err.message };
    }
  },

  toast(message, type = "info") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <span>${message}</span>
      <button style="background:none;border:none;cursor:pointer;color:inherit;margin-left:0.75rem;" onclick="this.parentElement.remove()">✕</button>
    `;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(100%)";
      toast.style.transition = "all 0.3s ease";
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  },

  async checkHealth() {
    const dot = document.getElementById("server-status-dot");
    const text = document.getElementById("server-status-text");
    try {
      const res = await fetch("/health");
      if (res.ok) {
        dot.classList.remove("offline");
        text.innerText = "API Online";
      } else {
        dot.classList.add("offline");
        text.innerText = "API Error";
      }
    } catch {
      dot.classList.add("offline");
      text.innerText = "API Offline";
    }
  },
};

// Check health every 30 seconds
setInterval(() => api.checkHealth(), 30000);
