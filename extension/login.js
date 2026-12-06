document.addEventListener("DOMContentLoaded", () => {
  const errorEl = document.getElementById("error");
  document.getElementById("login").addEventListener("click", async () => {
    errorEl.textContent = "";
    try {
      const response = await fetch(`${CONFIG.SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: { apikey: CONFIG.SUPABASE_ANON_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ email: document.getElementById("email").value, password: document.getElementById("password").value }),
      });
      const session = await response.json();
      if (!response.ok || !session.access_token) throw new Error(session.error_description || session.msg || "Login failed");
      await chrome.storage.local.set({ session });
      window.location.href = "index.html";
    } catch (error) { errorEl.textContent = error.message; }
  });
});
