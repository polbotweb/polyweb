/** Données personnelles du module « forums » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { forumLocks, forumPollBallots, forumPollVotes, forumPosts, forumReactions, forumRevisions, forumSanctionPolicies, forumSanctions, forumTopicFollows, forumTopicParticipants, forumTopics, forumUserStats, forumVotes, forums } from "@/modules/forums/schema";

export const forumsPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "forums", table: forumLocks, erase: "delete", export: false },
  { module: "forums", table: forumPollBallots, erase: "delete" },
  { module: "forums", table: forumPollVotes, erase: "delete" },
  { module: "forums", table: forumPosts, erase: "anonymize" },
  { module: "forums", table: forumReactions, erase: "delete" },
  { module: "forums", table: forumRevisions, erase: "anonymize" },
  { module: "forums", table: forumSanctionPolicies, erase: "anonymize" },
  { module: "forums", table: forumSanctions, erase: "delete" },
  { module: "forums", table: forumTopicFollows, erase: "delete" },
  { module: "forums", table: forumTopicParticipants, erase: "delete" },
  { module: "forums", table: forumTopics, erase: "anonymize" },
  { module: "forums", table: forumUserStats, erase: "delete" },
  { module: "forums", table: forumVotes, erase: "delete" },
  { module: "forums", table: forums, erase: "anonymize" },
];
