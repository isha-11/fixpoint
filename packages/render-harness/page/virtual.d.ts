declare module "virtual:fixpoint/entry.css";
declare module "virtual:fixpoint/candidate" {
  const component: unknown;
  export default component;
}
declare module "virtual:fixpoint/provider" {
  import type { ComponentType, ReactNode } from "react";

  const Provider: ComponentType<{ children?: ReactNode }>;
  export default Provider;
}
