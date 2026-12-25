import { useEffect, useState } from "react";

export default function Delayed() {
  const [items, setItems] = useState<string[] | null>([]);
  useEffect(() => {
    const id = setTimeout(() => setItems(null), 2000);
    return () => clearTimeout(id);
  }, []);
  return (
    <ul className="p-8">
      {(items as string[]).map((i) => (
        <li key={i}>{i}</li>
      ))}
      <li>Inbox</li>
    </ul>
  );
}
