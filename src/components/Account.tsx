"use client";
import { signupReferral } from "@/lib/recruitment";
import { track, campaign } from "@/lib/analytics";
import { hostRequest } from "@/lib/host-client";
import { version } from "@/lib/policies";
import { useEffect, useState } from "react";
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
import { Eye, EyeOff, ArrowRight, TicketCheck } from "lucide-react";
import { useAuth } from "@/lib/hooks";
import { isPlan, plans, isCadence, amount } from "@/lib/plans";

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
  const [invited, setInvited] = useState(false);
  useEffect(() => {
    const match = location.hash.match(
      /^#promo=(HAG-[A-F0-9]{12})(?:&ref=([a-f0-9]{32}))?$/i,
    );
    try {
      if (match) {
        sessionStorage.setItem("hag-promo", match[1]);
        if (match[2]) sessionStorage.setItem("hag-ref", match[2]);
        else sessionStorage.removeItem("hag-ref");
        history.replaceState(
          history.state,
          "",
          location.pathname + location.search,
        );
      }
      setInvited(!!sessionStorage.getItem("hag-promo"));
    } catch {}
  }, []);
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
      if (signup) {
        try {
          const joined = await hostRequest("launch", {
            action: "join",
            version,
            ...campaign(),
            ...signupReferral(),
          });
          if (joined.created) track("sign_up");
        } catch {
          toast("Confirm your details on the next step.");
        }
      }
      const plan = new URLSearchParams(location.search).get("plan");
      const cadence = new URLSearchParams(location.search).get("cadence");
      if (signup && isPlan(plan)) {
        sessionStorage.setItem("host-plan", plan);
        sessionStorage.setItem(
          "host-cadence",
          isCadence(cadence) ? cadence : "month",
        );
      }
      router.replace(
        !signup && new URLSearchParams(location.search).get("next") === "admin"
          ? location.hash === "#recruitment"
            ? "/admin#recruitment"
            : "/admin"
          : signup && action === "account"
            ? "/dashboard/onboarding"
            : "/dashboard",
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
        <Link
          href={invited ? "/dashboard/billing" : "/dashboard"}
          className="action"
        >
          {invited ? "Continue with my offer" : "Open dashboard"}{" "}
          <ArrowRight size={18} />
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
      {invited && (
        <div className="signupOffer">
          <strong>
            <TicketCheck size={21} /> Your first 90 days free
          </strong>
          <p>
            Use the email that received this offer. We’ll check your code in
            Billing. Card required. Your selected plan renews after 90 days
            unless you cancel.
          </p>
        </div>
      )}
      {signup && (
        <p className="policyLine">
          By creating an account you agree to the{" "}
          <Link target="_blank" href="/terms">
            Terms
          </Link>{" "}
          and{" "}
          <Link target="_blank" href="/supplier-agreement">
            Host Agreement
          </Link>{" "}
          and acknowledge our{" "}
          <Link target="_blank" href="/privacy">
            Privacy Policy
          </Link>
          .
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
                {invited ? "Start with my offer" : "Start listing for free"}{" "}
                <ArrowRight size={18} />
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
  cadence,
}: {
  signup?: boolean;
  plan?: string;
  cadence?: string;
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
                    amount(plan, cadence === "year" ? "year" : "month") +
                    (cadence === "year" ? "/year" : "/month") +
                    " when you publish. "
                  : "") + "Draft your first listing free. No card required."
              : "Log in to manage your gear."}
          </p>
          <AccountForm signup={signup} />
        </div>
      </div>
    </div>
  );
}
