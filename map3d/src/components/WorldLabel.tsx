import type { ComponentProps } from "react";
import { Html } from "@react-three/drei";
import { isDevMode } from "@/state/devMode";

/** Floating name tags are a building aid; in play the world speaks for itself. */
export function WorldLabel(props: ComponentProps<typeof Html>) {
  return isDevMode() ? <Html {...props} /> : null;
}
