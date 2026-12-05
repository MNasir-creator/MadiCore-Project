"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "4rem 1.5rem", color: "#17302F" }}>
        <h1>MediCore couldn&apos;t load</h1>
        <p>Something went wrong while starting the app. Try again in a moment.</p>
        <button
          onClick={reset}
          style={{
            marginTop: 16,
            padding: "10px 18px",
            borderRadius: 12,
            background: "#0B6E69",
            color: "#fff",
            border: 0,
          }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
