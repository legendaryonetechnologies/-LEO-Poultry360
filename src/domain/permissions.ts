import type { ModuleKey, RoleDefinition, RoleId } from './types';

export const ROLES: Record<RoleId, RoleDefinition> = {
  farm_owner: {
    id: 'farm_owner',
    label: 'Farm Owner',
    description: 'Full administrative demo access across all modules, approvals, reports, and settings.',
    demoUserName: 'Meenakshi Sundaram',
    demoUserTitle: 'Managing Owner (Demo)',
    permissions: {
      read: ['dashboard', 'sheds_flocks', 'daily_records', 'feed_supplies', 'egg_collection', 'orders_dispatch', 'batch_cost', 'reports', 'settings'],
      create: ['sheds_flocks', 'daily_records', 'feed_supplies', 'egg_collection', 'orders_dispatch', 'batch_cost'],
      update: ['sheds_flocks', 'daily_records', 'feed_supplies', 'egg_collection', 'orders_dispatch', 'batch_cost', 'settings'],
      approve: ['sheds_flocks', 'daily_records', 'feed_supplies', 'egg_collection', 'orders_dispatch', 'batch_cost'],
      archive: ['sheds_flocks', 'daily_records', 'feed_supplies', 'egg_collection', 'orders_dispatch', 'batch_cost'],
      export: true,
      configure: true,
    },
  },
  flock_supervisor: {
    id: 'flock_supervisor',
    label: 'Flock Supervisor',
    description: 'Manages sheds, flock transfers, daily counts, discrepancy review, and approves daily logs.',
    demoUserName: 'Karthikeyan N.',
    demoUserTitle: 'Flock Supervisor (Demo)',
    permissions: {
      read: ['dashboard', 'sheds_flocks', 'daily_records', 'feed_supplies', 'egg_collection', 'reports'],
      create: ['sheds_flocks', 'daily_records'],
      update: ['sheds_flocks', 'daily_records'],
      approve: ['daily_records', 'egg_collection'],
      archive: ['daily_records'],
      export: true,
      configure: false,
    },
  },
  stock_clerk: {
    id: 'stock_clerk',
    label: 'Stock Clerk',
    description: 'Handles feed receipts, issues, expiry quarantine, and reorder tracking.',
    demoUserName: 'Senthil Murugan',
    demoUserTitle: 'Feed Store Clerk (Demo)',
    permissions: {
      read: ['dashboard', 'sheds_flocks', 'feed_supplies', 'orders_dispatch', 'reports'],
      create: ['feed_supplies'],
      update: ['feed_supplies'],
      approve: [],
      archive: ['feed_supplies'],
      export: true,
      configure: false,
    },
  },
  collection_recorder: {
    id: 'collection_recorder',
    label: 'Collection Recorder',
    description: 'Enters daily flock observations and egg/output collection counts with grading labels.',
    demoUserName: 'Kavitha Selvam',
    demoUserTitle: 'Collection Recorder (Demo)',
    permissions: {
      read: ['dashboard', 'sheds_flocks', 'daily_records', 'egg_collection'],
      create: ['daily_records', 'egg_collection'],
      update: ['daily_records', 'egg_collection'],
      approve: [],
      archive: [],
      export: false,
      configure: false,
    },
  },
  accounts_user: {
    id: 'accounts_user',
    label: 'Accounts User',
    description: 'Manages buyer orders, dispatch invoices, return credits, batch costs, and settlements.',
    demoUserName: 'Anitha Krishnan',
    demoUserTitle: 'Accounts Officer (Demo)',
    permissions: {
      read: ['dashboard', 'sheds_flocks', 'feed_supplies', 'egg_collection', 'orders_dispatch', 'batch_cost', 'reports'],
      create: ['orders_dispatch', 'batch_cost'],
      update: ['orders_dispatch', 'batch_cost'],
      approve: ['orders_dispatch', 'batch_cost'],
      archive: ['orders_dispatch', 'batch_cost'],
      export: true,
      configure: false,
    },
  },
};

export const ROLE_LIST: RoleDefinition[] = Object.values(ROLES);

export function canPerform(
  roleId: RoleId,
  action: 'read' | 'create' | 'update' | 'approve' | 'archive',
  module: ModuleKey
): boolean {
  return ROLES[roleId].permissions[action].includes(module);
}

export function canExport(roleId: RoleId): boolean {
  return ROLES[roleId].permissions.export;
}

export function canConfigure(roleId: RoleId): boolean {
  return ROLES[roleId].permissions.configure;
}
