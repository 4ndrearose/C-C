import { AppraisalResult, CatalogItem } from './types';

export async function requestItemAppraisal(item: CatalogItem): Promise<AppraisalResult> {
  const res = await fetch('/api/appraise', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      itemName: item.name,
      category: item.category,
      rarity: item.rarity,
      prefix: item.prefixName,
      pattern: item.pattern,
      paletteName: item.palette.name,
      baseValue: item.baseValue,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Appraisal request failed.');
  }
  return data as AppraisalResult;
}

export interface AuctionBanterResponse {
  rumor: string;
  barnaby: string;
  margo: string;
  sid: string;
}

export async function requestAuctionBanter(
  unitName: string,
  crateCount: number,
  hintedCategories: string[]
): Promise<AuctionBanterResponse | null> {
  try {
    const res = await fetch('/api/auction-banter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ unitName, crateCount, hintedCategories }),
    });
    if (!res.ok) return null;
    return (await res.json()) as AuctionBanterResponse;
  } catch {
    return null;
  }
}
