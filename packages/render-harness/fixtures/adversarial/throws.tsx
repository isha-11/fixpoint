// Throws during render: the page loads, nothing mounts, the error is captured.
export default function Broken(): never {
  throw new Error("candidate render failed");
}
