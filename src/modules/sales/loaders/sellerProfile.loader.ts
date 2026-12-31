/** Lecture du profil vendeur d'un tenant (`null` = plateforme), avec repli sur `org_legal_profiles`. */
import { Effect } from "effect";
import { eq, isNull } from "drizzle-orm";
import { getDrizzle } from "@database/drizzle";
import { dbTry, runOrThrow } from "@/lib/effect/run";
import { orgLegalProfiles, type VatRegime } from "@/core/tenancy/legal.schema";
import { salesSellerProfiles } from "../schema";
import type { SellerProfile } from "../domain/seller-profile";

export type SellerProfileRow = typeof salesSellerProfiles.$inferSelect & { readonly vatRegime?: VatRegime | null };

export const toSellerProfile = (row: SellerProfileRow): SellerProfile => ({
  legalName: row.legalName, vatNumber: row.vatNumber, legalId: row.legalId, legalIdScheme: row.legalIdScheme,
  addressLine1: row.addressLine1, addressLine2: row.addressLine2, postcode: row.postcode, city: row.city,
  country: row.country, email: row.email, iban: row.iban, bic: row.bic,
  ...(row.vatRegime !== undefined ? { vatRegime: row.vatRegime } : {}),
});

export const sellerProfileOf = (organizationId: string | null) =>
  Effect.gen(function* () {
    const [row] = yield* dbTry("sales.sellerProfile", () =>
      getDrizzle()
        .select()
        .from(salesSellerProfiles)
        .where(organizationId === null ? isNull(salesSellerProfiles.organizationId) : eq(salesSellerProfiles.organizationId, organizationId))
        .limit(1),
    );
    const legal = organizationId
      ? (yield* dbTry("sales.sellerProfile.legalFallback", () =>
          getDrizzle().select().from(orgLegalProfiles).where(eq(orgLegalProfiles.organizationId, organizationId)).limit(1),
        ))[0] ?? null
      : null;
    if (row) return { ...row, vatRegime: legal?.vatRegime ?? null } satisfies SellerProfileRow;
    if (!legal) return null;
    return {
      id: legal.organizationId,
      organizationId: legal.organizationId,
      legalName: legal.legalName,
      vatNumber: legal.vatNumber,
      legalId: legal.siren ?? legal.siret,
      legalIdScheme: legal.siren ? "0002" : "0009",
      addressLine1: legal.headquartersAddress,
      addressLine2: null,
      postcode: legal.headquartersPostcode,
      city: legal.headquartersCity,
      country: legal.country,
      email: legal.email,
      iban: legal.bankIban,
      bic: legal.bankBic,
      vatRegime: legal.vatRegime,
      updatedBy: null,
      createdAt: legal.createdAt,
      updatedAt: legal.updatedAt,
    } satisfies SellerProfileRow;
  });

/** Adaptateur Promise (pages Astro). */
export const loadSellerProfile = (organizationId: string | null): Promise<SellerProfileRow | null> => runOrThrow(sellerProfileOf(organizationId));
