/** Fabrique de connecteurs PA / PDP / Chorus Pro / Peppol / Sandbox. */
import { createChorusProProvider } from "./chorus-pro";
import { createPdpGenericProvider } from "./pdp-generic";
import { createPeppolProvider } from "./peppol";
import { createSandboxProvider } from "./sandbox";
import type { PAConnectionConfig, PAProvider } from "./types";

export const createPAProvider = (config: PAConnectionConfig): PAProvider => {
  switch (config.provider) {
    case "chorus_pro":
      return createChorusProProvider(config);
    case "peppol":
      return createPeppolProvider(config);
    case "pdp_generic":
      return createPdpGenericProvider(config);
    case "sandbox":
    default:
      return createSandboxProvider(config);
  }
};
