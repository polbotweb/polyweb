/** Données personnelles du module « messaging » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { messagingBlocks, messagingConversationStates, messagingConversations, messagingMessages, messagingPreferences } from "@database/schemas";

export const messagingPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "messaging", table: messagingBlocks, erase: "delete" },
  { module: "messaging", table: messagingConversationStates, erase: "delete" },
  { module: "messaging", table: messagingConversations, erase: "delete" },
  { module: "messaging", table: messagingMessages, erase: "delete" },
  { module: "messaging", table: messagingPreferences, erase: "delete" },
];
