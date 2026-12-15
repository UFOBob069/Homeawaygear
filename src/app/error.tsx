"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="empty">
      <h1>We couldn’t load the directory.</h1>
      <p>Please check your connection and try again.</p>
      <button className="action" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
