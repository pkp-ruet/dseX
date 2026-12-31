"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "@/components/ui/Link";
import Button from "@/components/ui/Button";
import HydratedInput from "@/components/ui/HydratedInput";
import PageHeader from "@/components/ui/PageHeader";
import { T } from "@/components/i18n/T";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LangContext";
import { apiForgotPassword, apiResetPassword } from "@/lib/api";
import { SUPPORT_EMAIL } from "@/lib/support";
import { toast } from "@/lib/toast";
import { loadWatchlist } from "@/lib/watchlist";

const MIN = 8;
const MAX = 128;

/**
 * Forgotten password (2027-01-01; until then the reader had to email us). One
 * page, two states: ask for the link, and, opened from the email
 * (`#token=…`), choose the new password, which signs the reader in.
 */
export default function ResetPassword() {
  const router = useRouter();
  const { login } = useAuth();
  const { lang } = useLang();
  const L = (en: string, bn: string) => (lang === "bn" ? bn : en);

  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Read the token once, then take it out of the address bar and the history.
  useEffect(() => {
    const read = () => {
      const m = /^#token=([\w.-]+)$/.exec(window.location.hash);
      if (!m) return;
      setToken(m[1]);
      setError("");
      window.history.replaceState(null, "", window.location.pathname);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  function say(err: unknown) {
    const status = (err as { status?: number } | null)?.status;
    setError(
      status === 429
        ? L("Too many tries. Please wait a while and try again.", "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।")
        : L("Something went wrong on our side. Please try again.", "আমাদের দিকে একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।"),
    );
  }

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await apiForgotPassword(email.trim(), lang === "en" ? "en" : "bn");
      setSentTo(email.trim());
    } catch (err) {
      say(err);
    } finally {
      setBusy(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError("");
    setBusy(true);
    try {
      const data = await apiResetPassword(token, password);
      login(data.access_token, data.user);
      await loadWatchlist();
      toast({
        tone: "success",
        message: <T en="Your new password is saved and you are signed in." bn="নতুন পাসওয়ার্ড সেভ হয়েছে, আপনি সাইন ইন করেছেন।" />,
      });
      router.push("/");
    } catch (err) {
      if ((err as { status?: number } | null)?.status === 400) {
        setToken(null);
        setPassword("");
        setSentTo(null);
        setError(
          L("This link is too old or has already been used. Ask for a new one below.", "লিংকটির মেয়াদ শেষ, বা এটি আগেই ব্যবহার হয়েছে। নিচে থেকে নতুন লিংক নিন।"),
        );
      } else say(err);
      setBusy(false);
    }
  }

  return (
    <div className="page-form pb-8">
      <PageHeader
        size="article"
        title={token ? <T en="Choose a new password" bn="নতুন পাসওয়ার্ড দিন" /> : <T en="Reset your password" bn="পাসওয়ার্ড রিসেট করুন" />}
        lead={
          token ? (
            <T
              en="Your other phones and computers will be signed out."
              bn="অন্য সব ফোন ও কম্পিউটার থেকে আপনাকে সাইন আউট করা হবে।"
            />
          ) : (
            <T
              en="Type your account's email. We will send you a link to choose a new password."
              bn="আপনার অ্যাকাউন্টের ইমেইল লিখুন। নতুন পাসওয়ার্ড দেওয়ার একটি লিংক পাঠিয়ে দেব।"
            />
          )
        }
      />
      <div className="soft-card p-5 sm:p-6">
        {token ? (
          <form onSubmit={save} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="rp-new" className="text-sm font-medium text-text-main">
                <T en="New password" bn="নতুন পাসওয়ার্ড" />
              </label>
              <HydratedInput
                id="rp-new"
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={MIN}
                maxLength={MAX}
                placeholder={L("At least 8 characters", "অন্তত 8 অক্ষর")}
                autoComplete="new-password"
                className="input-field"
                required
              />
              <button type="button" onClick={() => setShow(!show)} className="btn-link btn-sm self-start">
                {show ? <T en="Hide password" bn="পাসওয়ার্ড লুকান" /> : <T en="Show password" bn="পাসওয়ার্ড দেখুন" />}
              </button>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <Button type="submit" size="lg" block disabled={busy || password.length < MIN}>
              {busy ? <T en="Saving…" bn="সেভ হচ্ছে…" /> : <T en="Save and sign in" bn="সেভ করে সাইন ইন করুন" />}
            </Button>
          </form>
        ) : sentTo ? (
          <div className="flex flex-col gap-4" role="status">
            <p className="text-base text-text-main">
              <T
                en={`If ${sentTo} has an account, a link is on its way. It works for 30 minutes.`}
                bn={`${sentTo} দিয়ে অ্যাকাউন্ট থাকলে লিংকটি কিছুক্ষণের মধ্যেই পৌঁছে যাবে। এটি 30 মিনিট কাজ করবে।`}
              />
            </p>
            <p className="text-sm text-text-main">
              <T en="If you don't see it, look in your spam folder." bn="না পেলে স্প্যাম ফোল্ডারটি দেখুন।" />
            </p>
            <Button type="button" variant="quiet" block onClick={() => setSentTo(null)}>
              <T en="Use another email" bn="অন্য ইমেইল দিন" />
            </Button>
          </div>
        ) : (
          <form onSubmit={ask} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="rp-email" className="text-sm font-medium text-text-main">
                <T en="Email address" bn="ইমেইল ঠিকানা" />
              </label>
              <HydratedInput
                id="rp-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                maxLength={254}
                className="input-field"
                required
              />
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <Button type="submit" size="lg" block disabled={busy}>
              {busy ? <T en="Sending…" bn="পাঠানো হচ্ছে…" /> : <T en="Send me the link" bn="লিংক পাঠান" />}
            </Button>
          </form>
        )}

        {!token && (
          <p className="mt-5 text-sm text-text-main">
            <T
              en="Signed up with a phone number only? Email us and we will help you back in: "
              bn="শুধু ফোন নম্বর দিয়ে অ্যাকাউন্ট খুলেছিলেন? আমাদের ইমেইল করুন, অ্যাকাউন্টে ফেরার ব্যবস্থা করে দেব: "
            />
            <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Forgot my password")}`} className="font-semibold text-primary underline">
              {SUPPORT_EMAIL}
            </a>
          </p>
        )}
        <p className="mt-4 text-center text-sm">
          <Link href="/login" className="font-medium text-primary hover:underline">
            <T en="Back to sign in" bn="সাইন ইন পেজে ফিরুন" />
          </Link>
        </p>
      </div>
    </div>
  );
}
