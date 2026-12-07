import { useCallback, useEffect, useState } from "react";
import "./App.css";
import Navbar from "./components/navbar.jsx";
import { Route, Routes, useLocation } from "react-router-dom";
import NewChapters from "./pages/NewChapters.jsx";
import SavedManga from "./pages/SavedManga.jsx";
import ReReads from "./pages/ReReads.jsx";
import Login from "./pages/Login.jsx";
import SignUp from "./pages/SignUp.jsx";
import { API_URL } from "./config/index.js";
import { supabase } from "./lib/supabase.js";

function App() {
  const [library, setLibrary] = useState({ saved_manga: [], re_reads: [], new_chapters: [] });
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState("");
  const [dataFetched, setDataFetched] = useState(false);
  const location = useLocation();

  const requestLibrary = useCallback(async (refresh = false) => {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error || !session) throw new Error("Please sign in again.");
    const response = await fetch(`${API_URL}library${refresh ? "/refresh" : ""}`, {
      method: refresh ? "POST" : "GET",
      headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.detail || "Could not load your library.");
    setLibrary(payload);
    setDataFetched(true);
    return payload;
  }, []);

  useEffect(() => {
    const protectedRoute = location.pathname !== "/" && location.pathname !== "/sign-up";
    if (!protectedRoute || dataFetched) return;
    setLoading(true);
    requestLibrary().catch((error) => setMessage(error.message)).finally(() => setLoading(false));
  }, [location.pathname, dataFetched, requestLibrary]);

  const refresh = async () => {
    setRefreshing(true); setMessage("");
    try {
      const payload = await requestLibrary(true);
      const result = payload.refresh;
      setMessage(result?.processed ? `Updated ${result.succeeded} series${result.failed ? `; ${result.failed} failed and kept cached data` : ""}.` : "Your cache is already current.");
    } catch (error) { setMessage(error.message); }
    finally { setRefreshing(false); }
  };

  const isProtected = location.pathname !== "/" && location.pathname !== "/sign-up";
  return <div className="min-h-screen pt-15 px-10">
    {isProtected && <div><Navbar /><button className="fixed right-200 top-5 z-20 h-10 rounded-full bg-[#2c2c2c] px-4 font-medium text-white transition-colors hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-gray-300" onClick={refresh} disabled={refreshing}>{refreshing ? "Refreshing…" : "Refresh chapters"}</button></div>}
    {message && <p className="my-4 rounded bg-slate-800 p-3 text-white" role="status">{message}</p>}
    <div className="container">{loading ? <div className="flex items-center justify-center h-screen"><p className="text-xl">Loading cached library…</p></div> :
      <Routes>
        <Route path="" element={<Login />} /><Route path="/sign-up" element={<SignUp />} />
        <Route path="/new-chapters" element={<NewChapters data={library.new_chapters} />} />
        <Route path="/saved-manga" element={<SavedManga data={library.saved_manga} onChanged={requestLibrary} />} />
        <Route path="/re-reads" element={<ReReads data={library.re_reads} onChanged={requestLibrary} />} />
      </Routes>}
    </div>
  </div>;
}
export default App;
