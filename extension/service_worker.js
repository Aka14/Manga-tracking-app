function isSupported(url = "") {
  try {
    const parsed = new URL(url);
    if (/^(www\.)?mangapill\.com$/.test(parsed.hostname)) return parsed.pathname.includes("/chapters/");
    if (/^(www\.)?asurascans\.com$/.test(parsed.hostname)) return parsed.pathname.toLowerCase().includes("chapter");
    if (/(^|\.)webtoons\.com$/.test(parsed.hostname)) return parsed.searchParams.has("title_no") && parsed.searchParams.has("episode_no");
  } catch { return false; }
  return false;
}

function setPopup(tabId, url) {
  chrome.action.setPopup({ tabId, popup: isSupported(url) ? "index.html" : "" });
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete" && tab.url) setPopup(tabId, tab.url);
});
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  const tab = await chrome.tabs.get(tabId);
  setPopup(tabId, tab.url);
});
