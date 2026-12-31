/** Pagination commune des catalogues publics, sans effet de bord. */
export function parsePageSize(url: URL, maximum = 48): number | undefined {
  const raw = url.searchParams.get("perPage");
  if (raw === null || !/^[0-9]+$/.test(raw)) return undefined;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1) return undefined;
  return Math.min(maximum, value);
}

export function parsePage(url: URL): number {
  const raw = url.searchParams.get("page");
  if (raw === null || !/^[0-9]+$/.test(raw)) return 1;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= 1 ? value : 1;
}

export interface PublicPagination {
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
}

export function paginatePublic<T>(items: readonly T[], url: URL, defaultSize = 12): PublicPagination & { items: T[] } {
  const perPage = parsePageSize(url) ?? defaultSize;
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const page = Math.min(parsePage(url), totalPages);
  return { items: items.slice((page - 1) * perPage, page * perPage), page, perPage, total: items.length, totalPages };
}
