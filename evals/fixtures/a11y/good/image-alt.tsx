const chart =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='100'><rect width='200' height='100' fill='%23ddd'/></svg>";

export default function Figure() {
  return (
    <main className="p-8">
      <h1 className="text-xl font-semibold">Quarterly revenue</h1>
      <img src={chart} alt="Bar chart of revenue by quarter" width={200} height={100} />
    </main>
  );
}
