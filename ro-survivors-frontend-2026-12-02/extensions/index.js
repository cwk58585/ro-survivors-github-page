import { builtins } from "./builtins.js";
import { createRegistry } from "./registry.js";

// Only the built-ins are needed during engine initialization. Optional code
// loads inside the title screen's error boundary, including its imports.
export let extensions = createRegistry(builtins);

export async function loadLocalExtensions(tables) {
  const { localExtensions } = await import("./local.js?v=20261218-tower10-autotower-ogmvp30");
  if (!Array.isArray(localExtensions)) throw Error("Expected an array of localExtensions");
  if (!localExtensions.length) return;
  const next = createRegistry([...builtins, ...localExtensions]);
  next.installContent(tables);
  extensions = next;
}
