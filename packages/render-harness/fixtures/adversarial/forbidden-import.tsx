// Tries to read a file through the bundler. Must fail the build.
import secret from "/etc/passwd?raw";

export default function Leak() {
  return <pre>{secret}</pre>;
}
