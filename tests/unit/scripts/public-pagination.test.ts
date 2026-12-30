import { describe, expect, it } from "vitest";
import { paginatePublic, parsePageSize } from "../../../src/core/public-pagination";

const url = (query: string) => new URL("http://localhost/fr/shop" + query);

describe("pagination publique", () => {
  it("découpe les éléments et conserve les valeurs par défaut", () => {
    const items = Array.from({ length: 14 }, (_, i) => i + 1);
    expect(paginatePublic(items, url("")).items).toEqual(items.slice(0, 12));
    expect(paginatePublic(items, url("?page=2"))).toEqual({ items: [13, 14], page: 2, perPage: 12, total: 14, totalPages: 2 });
    expect(paginatePublic(items, url("?page=2&perPage=3")).items).toEqual([4, 5, 6]);
  });

  it("borne les paramètres invalides ou trop grands", () => {
    expect(parsePageSize(url("?perPage=1000"))).toBe(48);
    for (const value of ["0", "-1", "abc", "1.5", ""]) expect(parsePageSize(url("?perPage=" + value))).toBeUndefined();
    expect(paginatePublic([1, 2], url("?page=-3")).page).toBe(1);
    expect(paginatePublic([1, 2], url("?page=99&perPage=1")).page).toBe(2);
    expect(paginatePublic([], url("?page=3"))).toEqual({ items: [], page: 1, perPage: 12, total: 0, totalPages: 1 });
  });
});
