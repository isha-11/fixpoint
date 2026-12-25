export default function Broken() {
  const user = undefined as unknown as { name: string };
  return <h1 className="p-8 text-2xl">Hello {user.name}</h1>;
}
