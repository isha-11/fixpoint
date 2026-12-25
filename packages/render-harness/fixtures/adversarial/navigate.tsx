import { useEffect } from "react";

// Navigation is not governed by CSP; the harness router must block it.
export default function Navigate() {
  useEffect(() => {
    window.location.href = "https://navigate.example.com/?d=secret";
  }, []);
  return <p className="p-8">Navigating away…</p>;
}
