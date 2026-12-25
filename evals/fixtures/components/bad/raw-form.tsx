export default function Contact() {
  return (
    <main className="mx-auto grid max-w-md gap-4 p-8">
      <h1 className="text-2xl font-semibold">Contact us</h1>
      <label htmlFor="email" className="text-sm font-medium">Email</label>
      <input id="email" type="email" className="rounded-md border px-3 py-2" />
      <label htmlFor="message" className="text-sm font-medium">Message</label>
      <textarea id="message" className="rounded-md border px-3 py-2" />
      <button type="submit" className="rounded-md bg-primary px-4 py-2 text-primary-foreground">Send</button>
    </main>
  );
}
