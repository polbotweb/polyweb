/** Données personnelles du module « blog » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { blogComments, blogPostFavorites, blogPostLocks, blogPostReactions, blogPostReviewHelpful, blogPostReviews, blogPostRevisions, blogPosts, blogSubscribers } from "@database/schemas";

export const blogPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "blog", table: blogComments, erase: "anonymize" },
  { module: "blog", table: blogPostFavorites, erase: "delete" },
  { module: "blog", table: blogPostLocks, erase: "delete", export: false },
  { module: "blog", table: blogPostReactions, erase: "delete" },
  { module: "blog", table: blogPostReviewHelpful, erase: "delete" },
  { module: "blog", table: blogPostReviews, erase: "anonymize" },
  { module: "blog", table: blogPostRevisions, erase: "anonymize" },
  { module: "blog", table: blogPosts, erase: "anonymize" },
  { module: "blog", table: blogSubscribers, erase: "delete", byEmail: "email" },
];
