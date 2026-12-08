import { useEffect, useState } from "react";

export default function Status() {
  const [status, setStatus] = useState("Checking status");
  useEffect(() => {
    fetch("https://api.example.com/status")
      .then(() => setStatus("Online"))
      .catch(() => setStatus("Status unavailable"));
  }, []);
  return (
    <main className="p-8">
      <h1 className="text-2xl font-semibold">{status}</h1>
    </main>
  );
}
