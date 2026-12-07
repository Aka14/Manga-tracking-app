const statusEl = document.getElementById("status");
const bookmarkButton = document.getElementById("addBookmark");
const bookmarkItem = bookmarkButton.closest(".item");
const confirmationEl = document.getElementById("rereadConfirmation");
const confirmationMessageEl = document.getElementById("rereadMessage");
const confirmRereadButton = document.getElementById("confirmReread");
const cancelRereadButton = document.getElementById("cancelReread");

function showRereadConfirmation(message) {
  statusEl.textContent = "";
  confirmationMessageEl.textContent = message;
  bookmarkItem.hidden = true;
  confirmationEl.hidden = false;
}

function hideRereadConfirmation() {
  confirmationEl.hidden = true;
  bookmarkItem.hidden = false;
}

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

async function bookmarkChapter(confirmReread = false) {
  statusEl.textContent = "Saving…";
  bookmarkButton.disabled = true;
  try {
    const session = await validSession();
    if (!session) { window.location.href = "login.html"; return; }
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url) throw new Error("No supported chapter tab is active.");
    const response = await fetch(`${CONFIG.API_URL}/library/bookmark`, {
      method: "POST",
      headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ chapter_url: tab.url, confirm_reread: confirmReread }),
    });
    const payload = await response.json();
    if (response.status === 404) {
      throw new Error("Bookmark API is not deployed yet. Deploy the latest backend and try again.");
    }
    if (!response.ok) throw new Error(payload.detail || "Bookmark failed");
    if (payload.requires_confirmation) {
      showRereadConfirmation(payload.message);
      return;
    }
    statusEl.textContent = payload.message;
  } catch (error) {
    statusEl.textContent = error.message;
  } finally {
    bookmarkButton.disabled = false;
  }
}

validSession().then((session) => { if (!session) window.location.href = "login.html"; });
bookmarkButton.addEventListener("click", () => bookmarkChapter());
confirmRereadButton.addEventListener("click", async () => {
  hideRereadConfirmation();
  await bookmarkChapter(true);
});
cancelRereadButton.addEventListener("click", () => {
  hideRereadConfirmation();
  statusEl.textContent = "Bookmark unchanged.";
});
