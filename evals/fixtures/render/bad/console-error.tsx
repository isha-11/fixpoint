import { useEffect } from "react";

export default function Noisy() {
  useEffect(() => {
    console.error("Failed to load preferences");
  }, []);
  return <h1 className="p-8 text-2xl font-semibold">Preferences</h1>;
}
