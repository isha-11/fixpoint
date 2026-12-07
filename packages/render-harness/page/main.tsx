// Render-harness page entry. Copied into each render's work dir and bundled by Vite.
// The `virtual:fixpoint/*` modules are supplied by the harness Vite plugin (src/build.ts).
import "virtual:fixpoint/entry.css";
import * as candidate from "virtual:fixpoint/candidate";
import Provider from "virtual:fixpoint/provider";
import { type ComponentType, type ReactNode, useLayoutEffect } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

const Component = (candidate as { default?: unknown }).default;
if (typeof Component !== "function" && (typeof Component !== "object" || Component === null)) {
  throw new Error("candidate module must default-export a React component");
}
const Candidate = Component as ComponentType;

/** Placed after the candidate: its layout effect runs only if the candidate's tree committed. */
function Mounted(): ReactNode {
  useLayoutEffect(() => {
    document.documentElement.dataset.fixpointMounted = "true";
  }, []);
  return null;
}

const container = document.getElementById("root");
if (!container) throw new Error("render harness: #root missing");
const root = createRoot(container);
// Synchronous first render: the tree is committed (or has failed) before the load event.
flushSync(() => {
  root.render(
    <Provider>
      <Candidate />
      <Mounted />
    </Provider>,
  );
});
