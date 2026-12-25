import leftPad from "left-pad";

export default function Code() {
  return <pre className="p-8">{leftPad("42", 6, "0")}</pre>;
}
