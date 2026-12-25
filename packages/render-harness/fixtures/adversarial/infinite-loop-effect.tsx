import { useEffect } from "react";

// Mounts, then hangs the main thread from an effect.
export default function SpinLater() {
  useEffect(() => {
    for (;;) {
      // spin
    }
  }, []);
  return <p className="p-8">Mounted, about to hang</p>;
}
