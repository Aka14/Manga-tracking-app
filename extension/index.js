const statusEl = document.getElementById("status");

async function validSession() {
  const { session } = await chrome.storage.local.get("session");
  if (!session) return null;
  if (session.expires_at * 1000 > Date.now() + 60000) return session;
  const response = await fetch(`${CONFIG.SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: { apikey: CONFIG.SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: session.refresh_token }),
  });
  if (!response.ok) { await chrome.storage.local.remove("session"); return null; }
  const refreshed = await response.json();
  await chrome.storage.local.set({ session: refreshed });
  return refreshed;
}

async function addToList(listType) {
  statusEl.textContent = "Saving…";
  try {
    const session = await validSession();
    if (!session) { window.location.href = "login.html"; return; }
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url) throw new Error("No supported chapter tab is active.");
    const response = await fetch(`${CONFIG.API_URL}/library/items`, {
      method: "POST",
      headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ chapter_url: tab.url, list_type: listType }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.detail || "Save failed");
    statusEl.textContent = `${payload.name} saved.`;
  } catch (error) { statusEl.textContent = error.message; }
}

validSession().then((session) => { if (!session) window.location.href = "login.html"; });
document.getElementById("addCurrent").addEventListener("click", () => addToList("saved"));
document.getElementById("addReRead").addEventListener("click", () => addToList("reread"));
