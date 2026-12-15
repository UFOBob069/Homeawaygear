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

export default function Account({ signup = false }: { signup?: boolean }) {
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
      router.replace("/dashboard");
    } catch (e) {
      const code = (e as { code?: string }).code;
      toast.error(
        code === "auth/email-already-in-use"
          ? "Email already registered. Try logging in."
          : code === "auth/invalid-credential"
            ? "Check your email and password."
            : code === "auth/too-many-requests"
              ? "Please wait a moment before trying again."
              : "Couldn’t sign in. Please try again later.",
      );
    } finally {
      setBusy(false);
    }
  }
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
              ? "Build a storefront for free. Publish from $5 a month."
              : "Log in to manage your gear."}
          </p>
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
            className="formFields mt-6"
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
                autoComplete="email"
                required
              />
            </label>
            <label>
              Password
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type="password"
                minLength={signup ? 8 : 6}
                placeholder={signup ? "8 or more characters" : ""}
                autoComplete={signup ? "new-password" : "current-password"}
                required
              />
            </label>
            <button className="action" disabled={busy || !configured}>
              {busy ? "Please wait…" : signup ? "Create account" : "Log in"}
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
        </div>
      </div>
    </div>
  );
}
