import type { Role } from '../shared/types';
import type { RepoConfig } from './db/repository';

export interface EntityDef extends RepoConfig {
  /** Roles allowed per action. Anything missing is denied. */
  access: { read: Role[]; write: Role[]; delete: Role[] };
}

const need = (v: unknown, label: string) => {
  if (typeof v !== 'string' || !v.trim()) throw new Error(`${label} is required`);
};

/**
 * Entity registry. Every table the renderer may touch through the generic db:* IPC channels
 * must be registered here. Add your own entities in your fork. Auth tables (users) are NOT
 * exposed this way; they have dedicated, admin-only channels.
 */
export const entities: Record<string, EntityDef> = {
  // Simple lookup table that works with the generic CRUD channels. Everything else in MallPOS
  // (products, sales, customers...) goes through the business actions in electron/pos.ts.
  categories: {
    table: 'categories',
    columns: ['name', 'icon', 'sort'],
    searchable: ['name'],
    sortable: ['name', 'sort'],
    timestamps: false,
    access: { read: ['admin', 'manager', 'user'], write: ['admin', 'manager'], delete: ['admin', 'manager'] },
    validate(d, mode) {
      if (mode === 'create' || 'name' in d) need(d.name, 'name');
    }
  }
};
