export default function Hero() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-10 text-center text-foreground">
      <h1 className="text-5xl font-bold tracking-tight">Build interfaces that pass review</h1>
      <p className="max-w-2xl text-lg text-muted-foreground">
        Fixpoint generates UI with your design system and checks it until every grader passes.
      </p>
    </main>
  );
}
