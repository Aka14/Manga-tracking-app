import { useCallback, useEffect, useState } from "react";
import "./App.css";
import Navbar from "./components/navbar.jsx";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import NewChapters from "./pages/NewChapters.jsx";
import SavedManga from "./pages/SavedManga.jsx";
import ReReads from "./pages/ReReads.jsx";
import Login from "./pages/Login.jsx";
import SignUp from "./pages/SignUp.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import PrivacyPolicy from "./pages/PrivacyPolicy.jsx";
import { API_URL } from "./config/index.js";
import { supabase } from "./lib/supabase.js";

function App() {
  const [library, setLibrary] = useState({ saved_manga: [], re_reads: [], new_chapters: [] });
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState("");
  const [dataFetched, setDataFetched] = useState(false);
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) setMessage(error.message);
      setSession(data.session ?? null);
      setAuthLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setAuthLoading(false);
      if (!nextSession) {
        setLibrary({ saved_manga: [], re_reads: [], new_chapters: [] });
        setDataFetched(false);
      }
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const requestLibrary = useCallback(async (refresh = false) => {
    const { data: { session: activeSession }, error } = await supabase.auth.getSession();
    if (error || !activeSession) throw new Error("Please sign in again.");
    const response = await fetch(`${API_URL}library${refresh ? "/refresh" : ""}`, {
      method: refresh ? "POST" : "GET",
      headers: { Authorization: `Bearer ${activeSession.access_token}`, "Content-Type": "application/json" },
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.detail || "Could not load your library.");
    setLibrary(payload);
    setDataFetched(true);
    return payload;
  }, []);

  useEffect(() => {
    const protectedRoute = !["/", "/login", "/sign-up", "/privacy"].includes(location.pathname);
    if (authLoading || !session || !protectedRoute || dataFetched) return;
    setLoading(true);
    requestLibrary().catch((error) => setMessage(error.message)).finally(() => setLoading(false));
  }, [location.pathname, dataFetched, requestLibrary, session, authLoading]);

  const refresh = async () => {
    setRefreshing(true);
    setMessage("");
    try {
      const payload = await requestLibrary(true);
      const result = payload.refresh;
      setMessage(result?.processed
        ? `Updated ${result.succeeded} series${result.failed ? `; ${result.failed} failed and kept cached data` : ""}.`
        : "Your cache is already current.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setRefreshing(false);
    }
  };

  const logout = async () => {
    setMessage("");
    const { error } = await supabase.auth.signOut();
    if (error) {
      setMessage(error.message);
      return;
    }
    navigate("/", { replace: true });
  };

  if (authLoading) {
    return <div className="flex min-h-screen items-center justify-center"><p className="text-xl">Restoring session…</p></div>;
  }

  const isProtected = !["/", "/login", "/sign-up", "/privacy"].includes(location.pathname);
  return <div className="min-h-screen pt-15 px-10">
    {isProtected && session && <div>
      <Navbar />
      <div className="fixed right-10 top-5 z-20 flex gap-3">
        <button className="h-10 rounded-full bg-white px-4 font-medium text-black transition-colors hover:bg-gray-300 disabled:cursor-not-allowed disabled:opacity-60" onClick={refresh} disabled={refreshing}>{refreshing ? "Refreshing…" : "Refresh chapters"}</button>
        <button className="h-10 rounded-full bg-white px-4 font-medium text-black transition-colors hover:bg-gray-300" onClick={logout}>Logout</button>
      </div>
    </div>}
    {message && <p className="my-4 rounded bg-slate-800 p-3 text-white" role="status">{message}</p>}
    <div className="container">{loading ? <div className="flex h-screen items-center justify-center"><p className="text-xl">Loading cached library…</p></div> :
      <Routes>
        <Route path="" element={<LandingPage session={session} />} />
        <Route path="/login" element={session ? <Navigate to="/saved-manga" replace /> : <Login />} />
        <Route path="/sign-up" element={session ? <Navigate to="/saved-manga" replace /> : <SignUp />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/new-chapters" element={session ? <NewChapters data={library.new_chapters} /> : <Navigate to="/" replace />} />
        <Route path="/saved-manga" element={session ? <SavedManga data={library.saved_manga} onChanged={requestLibrary} /> : <Navigate to="/" replace />} />
        <Route path="/re-reads" element={session ? <ReReads data={library.re_reads} onChanged={requestLibrary} /> : <Navigate to="/" replace />} />
      </Routes>}
    </div>
  </div>;
}

export default App;
