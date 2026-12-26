import type { BatchCostEntry, DailyFlockRecord, EggCollection, FeedItem, OrderDispatch } from './types';

/** Round monetary amount reproducibly to 2 decimal places */
export function roundCurrency(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

/** Module 02: Arithmetic roll-forward calculation */
export function computeDailyRollForward(input: {
  openingCount: number;
  addedTransferred: number;
  mortalityLossCount: number;
  closingCount: number;
}): Pick<DailyFlockRecord, 'expectedClosingCount' | 'discrepancy' | 'hasDiscrepancy'> {
  const expectedClosingCount = input.openingCount + input.addedTransferred - input.mortalityLossCount;
  const discrepancy = input.closingCount - expectedClosingCount;
  return {
    expectedClosingCount,
    discrepancy,
    hasDiscrepancy: discrepancy !== 0,
  };
}

/** Module 03: Check if feed item is expired relative to a reference ISO date */
export function isFeedExpired(expiryDate: string, todayIso: string): boolean {
  if (!expiryDate) return false;
  return expiryDate < todayIso;
}

/** Days until expiry (negative if already expired) */
export function daysUntilExpiry(expiryDate: string, todayIso: string): number {
  const exp = new Date(`${expiryDate}T00:00:00Z`).getTime();
  const today = new Date(`${todayIso}T00:00:00Z`).getTime();
  return Math.round((exp - today) / (1000 * 60 * 60 * 24));
}

export function computeFeedMetrics(item: Pick<FeedItem, 'receivedQuantity' | 'issuedQuantity' | 'unitCost'>) {
  const balanceQuantity = roundCurrency(Math.max(0, item.receivedQuantity - item.issuedQuantity));
  const totalCost = roundCurrency(item.receivedQuantity * item.unitCost);
  return { balanceQuantity, totalCost };
}

/** Module 04: Egg collection tray conversion & accepted stock */
export function computeEggMetrics(input: {
  recordedQuantity: number;
  crackedRejected: number;
  traySize: number;
  allocatedQuantity?: number;
}): Pick<EggCollection, 'acceptedQuantity' | 'acceptedTrays' | 'looseEggs' | 'allocatedQuantity' | 'availableQuantity'> {
  const safeTraySize = Math.max(1, Math.floor(input.traySize || 30));
  const acceptedQuantity = Math.max(0, input.recordedQuantity - input.crackedRejected);
  const acceptedTrays = Math.floor(acceptedQuantity / safeTraySize);
  const looseEggs = acceptedQuantity % safeTraySize;
  const allocatedQuantity = Math.max(0, input.allocatedQuantity ?? 0);
  const availableQuantity = Math.max(0, acceptedQuantity - allocatedQuantity);
  return {
    acceptedQuantity,
    acceptedTrays,
    looseEggs,
    allocatedQuantity,
    availableQuantity,
  };
}

/** Module 05: Order & dispatch arithmetic */
export function computeOrderMetrics(input: {
  quantityTrays: number;
  traySizeSnapshot: number;
  ratePerTray: number;
  returnTrays: number;
  paidAmount: number;
}): Pick<OrderDispatch, 'eggsEquivalent' | 'subtotal' | 'returnCredit' | 'netAmount' | 'balanceAmount'> {
  const eggsEquivalent = Math.max(0, input.quantityTrays * input.traySizeSnapshot);
  const subtotal = roundCurrency(Math.max(0, input.quantityTrays) * Math.max(0, input.ratePerTray));
  const safeReturnTrays = Math.min(Math.max(0, input.returnTrays), Math.max(0, input.quantityTrays));
  const returnCredit = roundCurrency(safeReturnTrays * Math.max(0, input.ratePerTray));
  const netAmount = roundCurrency(Math.max(0, subtotal - returnCredit));
  const balanceAmount = roundCurrency(Math.max(0, netAmount - Math.max(0, input.paidAmount)));
  return {
    eggsEquivalent,
    subtotal,
    returnCredit,
    netAmount,
    balanceAmount,
  };
}

/** Module 06: Batch cost & margin calculations */
export function computeBatchMetrics(input: {
  feedCost: number;
  labourCost: number;
  otherCost: number;
  saleIncome: number;
  paidAmount: number;
}): Pick<BatchCostEntry, 'totalCost' | 'marginAmount' | 'marginPercent' | 'balanceAmount'> {
  const totalCost = roundCurrency(Math.max(0, input.feedCost) + Math.max(0, input.labourCost) + Math.max(0, input.otherCost));
  const marginAmount = roundCurrency(input.saleIncome - totalCost);
  const marginPercent = input.saleIncome > 0 ? roundCurrency((marginAmount / input.saleIncome) * 100) : 0;
  const balanceAmount = roundCurrency(Math.max(0, input.saleIncome - Math.max(0, input.paidAmount)));
  return {
    totalCost,
    marginAmount,
    marginPercent,
    balanceAmount,
  };
}

/** Generate human-readable reference ID */
export function generateRefId(prefix: string, existingRefs: string[], year = new Date().getFullYear()): string {
  const yearPart = String(year).slice(-2);
  const regex = new RegExp(`^${prefix}-${yearPart}-(\\d+)$`);
  let maxNum = 0;
  for (const ref of existingRefs) {
    const match = regex.exec(ref);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${yearPart}-${String(maxNum + 1).padStart(4, '0')}`;
}
