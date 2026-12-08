import { useEffect, useState } from "react";

export default function Loader() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setReady(true), 1000);
    return () => clearTimeout(id);
  }, []);
  return (
    <main className="p-8">
      <h1 className="text-2xl font-semibold">{ready ? "Report ready" : "Loading report"}</h1>
    </main>
  );
}
