import { describe, expect, it } from 'vitest';
import {
  computeBatchMetrics,
  computeDailyRollForward,
  computeEggMetrics,
  computeFeedMetrics,
  computeOrderMetrics,
  isFeedExpired,
} from './rules';
import { validateBackupObject } from '@/store/useAppStore';
import { createSeedDatabase } from '@/data/seed';

describe('LEO Poultry360 domain rules', () => {
  it('computes daily flock roll-forward and detects discrepancy', () => {
    const clean = computeDailyRollForward({
      openingCount: 5000,
      addedTransferred: 0,
      mortalityLossCount: 5,
      closingCount: 4995,
    });
    expect(clean.expectedClosingCount).toBe(4995);
    expect(clean.discrepancy).toBe(0);
    expect(clean.hasDiscrepancy).toBe(false);

    const variance = computeDailyRollForward({
      openingCount: 4773,
      addedTransferred: 0,
      mortalityLossCount: 5,
      closingCount: 4765,
    });
    expect(variance.expectedClosingCount).toBe(4768);
    expect(variance.discrepancy).toBe(-3);
    expect(variance.hasDiscrepancy).toBe(true);
  });

  it('computes feed stock balance, total cost, and expiry check', () => {
    const m = computeFeedMetrics({ receivedQuantity: 4500, issuedQuantity: 2850, unitCost: 31.5 });
    expect(m.balanceQuantity).toBe(1650);
    expect(m.totalCost).toBe(141750);
    expect(isFeedExpired('2026-12-10', '2026-12-26')).toBe(true);
    expect(isFeedExpired('2027-02-01', '2026-12-26')).toBe(false);
  });

  it('computes egg accepted stock and tray conversion', () => {
    const e = computeEggMetrics({ recordedQuantity: 4410, crackedRejected: 62, traySize: 30, allocatedQuantity: 3600 });
    expect(e.acceptedQuantity).toBe(4348);
    expect(e.acceptedTrays).toBe(144);
    expect(e.looseEggs).toBe(28);
    expect(e.availableQuantity).toBe(748);
  });

  it('computes order subtotal, return credit, net, and balance', () => {
    const o = computeOrderMetrics({
      quantityTrays: 100,
      traySizeSnapshot: 30,
      ratePerTray: 182,
      returnTrays: 4,
      paidAmount: 15000,
    });
    expect(o.eggsEquivalent).toBe(3000);
    expect(o.subtotal).toBe(18200);
    expect(o.returnCredit).toBe(728);
    expect(o.netAmount).toBe(17472);
    expect(o.balanceAmount).toBe(2472);
  });

  it('computes batch total cost, margin, and balance', () => {
    const b = computeBatchMetrics({
      feedCost: 89775,
      labourCost: 18500,
      otherCost: 7200,
      saleIncome: 148500,
      paidAmount: 132000,
    });
    expect(b.totalCost).toBe(115475);
    expect(b.marginAmount).toBe(33025);
    expect(b.marginPercent).toBe(22.24);
    expect(b.balanceAmount).toBe(16500);
  });

  it('validates seed backup and rejects invalid backups', () => {
    const seed = createSeedDatabase();
    expect(validateBackupObject(seed).valid).toBe(true);
    expect(validateBackupObject({ schemaVersion: 999 }).valid).toBe(false);
    expect(validateBackupObject({ ...seed, flocks: [{ ...seed.flocks[0], shedId: 'missing' }] }).valid).toBe(false);
  });
});
