"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { auth, configured, emulated } from "@/lib/firebase";
import {
  GoogleAuthProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
} from "firebase/auth";
import { Navbar } from "./layout/Navbar";
import toast from "react-hot-toast";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { useAuth } from "@/lib/hooks";
import { isPlan, plans } from "@/lib/plans";

export function AccountForm({
  signup = false,
  embedded = false,
}: {
  signup?: boolean;
  embedded?: boolean;
}) {
  const { user, loading } = useAuth();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  const router = useRouter();
  async function submit(action: "account" | "google" | "reset") {
    setBusy(true);
    try {
      if (action === "reset") {
        if (!email) return toast.error("Enter your email first.");
        await sendPasswordResetEmail(auth, email);
        toast.success(
          "If you have an account, check your inbox for a reset link.",
        );
        return;
      }
      if (action === "google")
        await signInWithPopup(auth, new GoogleAuthProvider());
      else if (signup)
        await createUserWithEmailAndPassword(auth, email, password);
      else await signInWithEmailAndPassword(auth, email, password);
      const plan = new URLSearchParams(location.search).get("plan");
      if (signup && isPlan(plan)) sessionStorage.setItem("host-plan", plan);
      router.replace(
        signup && action === "account" ? "/dashboard/onboarding" : "/dashboard",
      );
    } catch (e) {
      const code = (e as { code?: string }).code;
      toast.error(
        code === "auth/email-already-in-use"
          ? "Email already registered. Try logging in."
          : code === "auth/invalid-credential"
            ? "Check your email and password."
            : code === "auth/too-many-requests"
              ? "Please wait a moment before trying again."
              : code === "auth/weak-password"
                ? "Choose a stronger password."
                : code === "auth/invalid-email"
                  ? "Enter a valid email address."
                  : signup
                    ? "Couldn’t create your account. Please try again."
                    : "Couldn’t sign in. Please try again later.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (user && !busy)
    return (
      <div className="formFields">
        <Link href="/dashboard" className="action">
          Open dashboard <ArrowRight size={18} />
        </Link>
      </div>
    );
  return (
    <>
      {!configured && (
        <p className="notice">
          Host accounts aren’t available on this preview.
        </p>
      )}
      {emulated && (
        <p className="notice">
          Local demo only. Use a test email and password.
        </p>
      )}
      <form
        className="formFields accountForm"
        onSubmit={(e) => {
          e.preventDefault();
          submit("account");
        }}
      >
        <label>
          Email
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
        </label>
        <div>
          <label htmlFor="host-pass">Password</label>
          <div className="passwordEntry">
            <input
              id="host-pass"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type={visible ? "text" : "password"}
              minLength={signup ? 8 : 6}
              placeholder={signup ? "8 or more characters" : ""}
              autoComplete={signup ? "new-password" : "current-password"}
              required
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
        </div>
        <button className="action" disabled={loading || busy || !configured}>
          {busy ? (
            "Please wait…"
          ) : signup ? (
            embedded ? (
              <>
                Start listing for free <ArrowRight size={18} />
              </>
            ) : (
              "Create account"
            )
          ) : (
            "Log in"
          )}
        </button>
      </form>
      {!signup && configured && (
        <button
          className="mt-4 text-sm underline"
          disabled={busy}
          onClick={() => submit("reset")}
        >
          Forgot password?
        </button>
      )}
      {configured &&
        !emulated &&
        process.env.NEXT_PUBLIC_GOOGLE_LOGIN === "true" && (
          <button
            className="pill w-full mt-4"
            disabled={busy}
            onClick={() => submit("google")}
          >
            Continue with Google
          </button>
        )}
      <p className="mt-5 text-sm text-center">
        {signup ? "Already a host? " : "New here? "}
        <Link
          className="underline font-bold"
          href={signup ? "/login" : "/signup"}
        >
          {signup ? "Log in" : "Create a host account"}
        </Link>
      </p>
    </>
  );
}

export default function Account({
  signup = false,
  plan,
}: {
  signup?: boolean;
  plan?: string;
}) {
  return (
    <div className="authPage min-h-screen">
      <Navbar />
      <div className="mx-auto max-w-md px-4 mt-12">
        <div className="bg-white rounded-xl p-7">
          <h1 className="text-2xl">
            {signup ? "Create your host account" : "Welcome back"}
          </h1>
          <p className="mt-2 text-slate-600">
            {signup
              ? (isPlan(plan)
                  ? plans[plan].title +
                    " · $" +
                    plans[plan].price +
                    "/month when you publish. "
                  : "") + "Draft your first listing free. No card required."
              : "Log in to manage your gear."}
          </p>
          <AccountForm signup={signup} />
        </div>
      </div>
    </div>
  );
}
