import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase.js";

export default function SignUp() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  async function handleSignUp(event) {
    event.preventDefault();
    setMessage("");
    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    const { data, error } = await supabase.auth.signUp({ email, password });
    setSubmitting(false);
    if (error) {
      setMessage(error.message);
      return;
    }
    if (data.session) {
      navigate("/saved-manga", { replace: true });
      return;
    }
    setMessage("Check your email to confirm your account, then log in.");
  }

  const inputClass = "block w-full rounded-lg border border-gray-600 bg-gray-700 p-2.5 text-[#dfd0b8] placeholder-gray-400 focus:border-[#dfd0b8] focus:outline-none";

  return (
    <main className="flex min-h-[80vh] items-center justify-center px-6 py-10">
      <div className="w-full max-w-md rounded-2xl border border-gray-700 bg-[#2c2c2c] p-8 shadow-xl">
        <Link to="/" className="text-2xl font-black text-[#dfd0b8]">Chapterly</Link>
        <h1 className="mt-6 text-3xl font-bold text-[#dfd0b8]">Create your account</h1>
        <p className="mt-2 text-gray-400">Start tracking manga and manhwa chapters.</p>
        <form className="mt-8 space-y-5" onSubmit={handleSignUp}>
          <div>
            <label htmlFor="signup-email" className="mb-2 block text-sm font-medium text-[#dfd0b8]">Email</label>
            <input id="signup-email" type="email" autoComplete="email" required className={inputClass} value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <div>
            <label htmlFor="signup-password" className="mb-2 block text-sm font-medium text-[#dfd0b8]">Password</label>
            <input id="signup-password" type="password" autoComplete="new-password" minLength={6} required className={inputClass} value={password} onChange={(event) => setPassword(event.target.value)} />
          </div>
          <div>
            <label htmlFor="signup-confirm-password" className="mb-2 block text-sm font-medium text-[#dfd0b8]">Confirm password</label>
            <input id="signup-confirm-password" type="password" autoComplete="new-password" minLength={6} required className={inputClass} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
          </div>
          {message && <p className="rounded-lg bg-gray-800 p-3 text-sm text-[#dfd0b8]" role="status">{message}</p>}
          <button type="submit" disabled={submitting} className="w-full rounded-full bg-[#dfd0b8] px-5 py-3 font-bold text-black hover:bg-white disabled:opacity-60">{submitting ? "Creating account…" : "Register"}</button>
        </form>
        <p className="mt-6 text-center text-sm text-gray-400">Already registered? <Link to="/login" className="font-semibold text-[#dfd0b8] hover:underline">Log in</Link></p>
      </div>
    </main>
  );
}
