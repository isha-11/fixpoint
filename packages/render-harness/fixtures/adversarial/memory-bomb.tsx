// Allocates until something gives. The sandbox must contain it (1 GB cap) and report it.
export default function Hog() {
  const hoard: number[][] = [];
  for (;;) {
    hoard.push(new Array(1_000_000).fill(Math.random()));
  }
}
