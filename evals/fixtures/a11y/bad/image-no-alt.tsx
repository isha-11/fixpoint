const avatar =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><circle cx='32' cy='32' r='32' fill='%23999'/></svg>";

export default function Profile() {
  return (
    <main className="flex items-center gap-4 p-8">
      <img src={avatar} width={64} height={64} />
      <h1 className="text-xl font-semibold">Grace Hopper</h1>
    </main>
  );
}
