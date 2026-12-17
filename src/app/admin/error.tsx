"use client";
export default function DashboardError({ reset }: { reset: () => void }) {
  return (
    <main className="ownerPage wrap">
      <h1>Supplier dashboard</h1>
      <p role="alert">
        This view couldn’t load. Try again or return to Suppliers.
      </p>
      <div className="mt-4 flex items-center gap-4">
        <button className="action" onClick={reset}>
          Try again
        </button>
        <button
          onClick={() => {
            location.hash = "suppliers";
            reset();
          }}
          className="textLink"
        >
          Return to Suppliers
        </button>
      </div>
    </main>
  );
}
