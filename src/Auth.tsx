import { useState, type FormEvent } from "react";
import { ArrowRight, KeyRound, Store, UserRound } from "lucide-react";
import { supabase } from "./supabase";
import { BrandMark, BrandWord } from "./Brand";
import type { BusinessType } from "./domain";

export function AuthScreen({ localOnly = false, onLocalContinue }: { localOnly?: boolean; onLocalContinue?: () => void }) {
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (!supabase) throw new Error("Cloud login is not connected yet. Continue on this device, or connect Supabase to enable email sign-in.");
      if (mode === "forgot") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (resetError) throw resetError;
        setMessage("If that email has a Khaata account, a password reset link is on its way.");
      } else if (mode === "signup") {
        if (password.length < 8) throw new Error("Use a password with at least 8 characters.");
        const { data, error: signUpError } = await supabase.auth.signUp({ email, password });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setMessage("Check your email for the verification link, then sign in to continue.");
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete that request.");
    } finally {
      setBusy(false);
    }
  }

  const title = mode === "signup" ? "Create your account" : mode === "forgot" ? "Reset your password" : "Welcome back";
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="auth-brand">
          <BrandMark />
          <div><strong><BrandWord /></strong><small>YOUR SHOP, IN GOOD HANDS</small></div>
        </div>
        <p className="auth-eyebrow">A WARMER WAY TO RUN YOUR SHOP</p>
        <h1>{title}</h1>
        <p className="auth-intro">Your products, purchases and sales, together in one private workspace.</p>
        <form className="auth-form" onSubmit={submit}>
          <label>Email address<input autoComplete="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required /></label>
          {mode !== "forgot" && <label>Password<input autoComplete={mode === "signin" ? "current-password" : "new-password"} type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} required /></label>}
          {error && <p className="auth-message error" role="alert">{error}</p>}
          {message && <p className="auth-message success" role="status">{message}</p>}
          <button className="auth-submit" disabled={busy} type="submit">
            {busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "forgot" ? "Send reset link" : "Sign in"}<ArrowRight size={17} />
          </button>
        </form>
        <div className="auth-links">
          {mode === "signin" && <button onClick={() => { setMode("forgot"); setMessage(""); setError(""); }}>Forgot password?</button>}
          {mode === "forgot" ? <button onClick={() => { setMode("signin"); setMessage(""); setError(""); }}>Back to sign in</button> : <button onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setMessage(""); setError(""); }}>{mode === "signin" ? "New to Khaata? Create an account" : "Already have an account? Sign in"}</button>}
        </div>
        {localOnly && <div className="auth-local-access">
          <div><strong>Cloud login isn’t connected yet</strong><span>Your entries can still be saved in this browser on this device.</span></div>
          <button type="button" onClick={onLocalContinue}>Continue on this device <ArrowRight size={16} /></button>
        </div>}
        <div className="auth-footnote"><KeyRound size={14} /> {localOnly ? "Local entries stay in this browser. Connect Supabase to enable private account sign-in and cloud sync." : "Your shop data is available only to signed-in store members."}</div>
      </section>
      <aside className="auth-art" aria-label="Khaata shop management">
        <span className="art-sun" />
        <div className="art-copy"><p>HISĀB, WITH HEART</p><h2>A little more clarity for every day at your shop.</h2><span>Inventory · Purchases · Sales</span></div>
        <Store className="art-store" size={86} strokeWidth={1.1} />
        <span className="art-pattern" aria-hidden="true">✳　✦　✳</span>
      </aside>
    </main>
  );
}

export function ResetPasswordScreen() {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (!supabase) throw new Error("Supabase is not configured.");
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setMessage("Password updated. You can continue to your shop.");
      window.history.replaceState({}, "", "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update your password.");
    } finally {
      setBusy(false);
    }
  }
  return <main className="auth-shell auth-reset-shell"><section className="auth-card">
    <div className="auth-brand"><BrandMark /><div><strong><BrandWord /></strong><small>YOUR SHOP, IN GOOD HANDS</small></div></div>
    <p className="auth-eyebrow">ACCOUNT SECURITY</p><h1>Choose a new password</h1>
    <form className="auth-form" onSubmit={submit}><label>New password<input autoComplete="new-password" type="password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required /></label>
      {error && <p className="auth-message error" role="alert">{error}</p>}{message && <p className="auth-message success" role="status">{message}</p>}
      <button className="auth-submit" disabled={busy} type="submit">{busy ? "Saving…" : "Update password"}<ArrowRight size={17} /></button>
    </form>
  </section></main>;
}

export function StoreSetupScreen({ busy, error, onCreate }: { busy: boolean; error: string; onCreate: (name: string, type: BusinessType) => Promise<void> }) {
  const [name, setName] = useState("");
  const [type, setType] = useState<BusinessType>("kirana");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onCreate(name.trim(), type);
  }
  return <main className="auth-shell auth-reset-shell"><section className="auth-card">
    <div className="auth-brand"><BrandMark /><div><strong><BrandWord /></strong><small>YOUR SHOP, IN GOOD HANDS</small></div></div>
    <p className="auth-eyebrow">ONE LAST STEP</p><h1>Set up your shop</h1>
    <p className="auth-intro">This creates a private workspace for you. You can invite staff later from your store settings.</p>
    <form className="auth-form" onSubmit={submit}><label>What kind of shop do you run?<select value={type} onChange={e => setType(e.target.value as BusinessType)}><option value="kirana">Kirana / grocery</option><option value="clothing">Clothing & textiles</option><option value="footwear">Footwear</option><option value="general">Other retail shop</option></select></label>
      <label>Shop name<input autoComplete="organization" value={name} onChange={e => setName(e.target.value)} maxLength={120} placeholder="e.g. Rani's Clothing Store" required /></label>
      {error && <p className="auth-message error" role="alert">{error}</p>}
      <button className="auth-submit" disabled={busy} type="submit">{busy ? "Setting up…" : "Create my shop"}<UserRound size={17} /></button>
    </form>
    <p className="auth-footnote"><KeyRound size={14} /> Only you can access this shop until members are invited.</p>
  </section></main>;
}

export function BusinessSetupScreen({ initialType = "kirana", onContinue }: { initialType?: BusinessType; onContinue: (type: BusinessType) => void }) {
  const [type, setType] = useState<BusinessType>(initialType || "kirana");
  const descriptions: Record<string, string> = {
    kirana: "Group staples, fresh produce, dairy, snacks and household goods.",
    clothing: "Group sarees, ethnic wear, tops, shirts, bottoms and fabrics. Track size and colour.",
    footwear: "Group shoes, sandals, slippers, boots and heels. Track size and colour.",
    general: "Use flexible retail categories, with size, colour and item details.",
  };
  return <main className="auth-shell auth-reset-shell"><section className="auth-card">
    <div className="auth-brand"><BrandMark /><div><strong><BrandWord /></strong><small>YOUR SHOP, IN GOOD HANDS</small></div></div>
    <p className="auth-eyebrow">PERSONALISE YOUR BAHI</p><h1>What do you sell?</h1>
    <p className="auth-intro">Khaata will use your shop type to suggest useful categories when you add items. You can change it later.</p>
    <form className="auth-form" onSubmit={e => { e.preventDefault(); onContinue(type); }}>
      <label>Shop type<select value={type} onChange={e => setType(e.target.value as BusinessType)}><option value="kirana">Kirana / grocery</option><option value="clothing">Clothing & textiles</option><option value="footwear">Footwear</option><option value="general">Other retail shop</option></select></label>
      <p className="auth-message success">{descriptions[type]}</p>
      <button className="auth-submit" type="submit">Set up my shop <ArrowRight size={17} /></button>
    </form>
    <p className="auth-footnote"><KeyRound size={14} /> Categories are suggestions; review them before saving a voice entry.</p>
  </section></main>;
}
