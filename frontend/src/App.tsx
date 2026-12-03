import { useEffect, useState } from "react";

interface HealthState {
  status: string;
  service: string;
  version: string;
}

export function App() {
  const [health, setHealth] = useState<HealthState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/health")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<HealthState>;
      })
      .then(setHealth)
      .catch((err: Error) => setError(err.message));
  }, []);

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", maxWidth: 800, margin: "2rem auto", padding: "0 1rem" }}>
      <h1>Bid Leveller</h1>
      <p>Turn messy vendor quotes into one trustworthy, queryable comparison.</p>
      <section style={{ padding: "1rem", border: "1px solid #ddd", borderRadius: 8 }}>
        <strong>Backend status:</strong>{" "}
        {health ? `${health.status} (${health.service} v${health.version})` : error ? `Error: ${error}` : "Checking..."}
      </section>
    </main>
  );
}
