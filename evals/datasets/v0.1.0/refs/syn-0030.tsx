import { Download, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const orders = [
  ["#10489", "Hannah Fischer", "15 Jan 2026", "Paid", "€129.00"],
  ["#10488", "Omar Haddad", "15 Jan 2026", "Pending", "€54.50"],
  ["#10487", "Chloé Martin", "14 Jan 2026", "Paid", "€212.90"],
  ["#10486", "Rafael Costa", "14 Jan 2026", "Refunded", "€38.00"],
  ["#10485", "Mei Lin", "14 Jan 2026", "Paid", "€76.40"],
  ["#10484", "Noah Schmidt", "13 Jan 2026", "Failed", "€19.99"],
  ["#10483", "Ines Duarte", "13 Jan 2026", "Paid", "€145.00"],
  ["#10482", "Ana Silva", "12 Jan 2026", "Paid", "€92.40"],
] as const;
const variant = {
  Paid: "secondary",
  Pending: "outline",
  Refunded: "outline",
  Failed: "destructive",
} as const;

export default function Orders() {
  return (
    <main className="min-h-screen bg-background px-10 py-8 text-foreground">
      <div className="mx-auto grid max-w-5xl gap-5">
        <h1 className="text-2xl font-semibold">Orders</h1>
        <div className="flex items-center justify-between">
          <InputGroup className="max-w-xs">
            <InputGroupAddon>
              <Search aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput aria-label="Search orders" placeholder="Search orders" />
          </InputGroup>
          <Button variant="outline">
            <Download aria-hidden="true" />
            Export CSV
          </Button>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map(([id, customer, date, status, amount]) => (
              <TableRow key={id}>
                <TableCell className="font-medium">{id}</TableCell>
                <TableCell>{customer}</TableCell>
                <TableCell>{date}</TableCell>
                <TableCell>
                  <Badge variant={variant[status]}>{status}</Badge>
                </TableCell>
                <TableCell className="text-right">{amount}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious href="?page=1" />
            </PaginationItem>
            <PaginationItem>
              <PaginationLink href="?page=1">1</PaginationLink>
            </PaginationItem>
            <PaginationItem>
              <PaginationLink href="?page=2" isActive>
                2
              </PaginationLink>
            </PaginationItem>
            <PaginationItem>
              <PaginationLink href="?page=3">3</PaginationLink>
            </PaginationItem>
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
            <PaginationItem>
              <PaginationNext href="?page=3" />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
    </main>
  );
}
