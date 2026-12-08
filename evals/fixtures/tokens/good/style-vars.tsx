export default function Callout() {
  return (
    <main className="p-8">
      <aside
        style={{
          color: "var(--foreground)",
          backgroundColor: "var(--muted)",
          borderRadius: "var(--radius)",
          padding: "calc(var(--spacing) * 6)",
        }}
      >
        <h1 className="text-lg font-semibold">Tip</h1>
        <p className="mt-2 text-sm">Inline styles that reference theme variables count as tokens.</p>
      </aside>
    </main>
  );
}
