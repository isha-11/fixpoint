export default function Invoices() {
  return (
    <main className="p-8">
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className="text-left">Invoice</th>
            <th className="text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>INV-001</td>
            <td className="text-right">$250.00</td>
          </tr>
        </tbody>
      </table>
    </main>
  );
}
