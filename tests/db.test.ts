import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { runMigrations } from '../electron/db/migrations';
import { Repository } from '../electron/db/repository';
import { entities } from '../electron/entities';
import { hashPassword, login, seedAdmin } from '../electron/auth';

const fresh = () => { const db = new Database(':memory:'); runMigrations(db); return db; };

describe('migrations', () => {
  it('apply once and are idempotent', () => {
    const db = new Database(':memory:');
    expect(runMigrations(db)).toEqual([1, 2]);
    expect(runMigrations(db)).toEqual([]);
  });
});

describe('repository', () => {
  const seeded = () => {
    const db = fresh();
    ['Alpha', 'Beta', 'Gamma'].forEach((n, i) => db.prepare('INSERT INTO categories(name,sort) VALUES(?,?)').run(n, i));
    return db;
  };
  it('lists with search, sort and paging; ignores unknown columns', () => {
    const repo = new Repository(seeded(), entities.categories);
    const r = repo.list({ search: 'a', sort: 'name', dir: 'asc', page: 1, pageSize: 2 });
    expect(r.total).toBe(3);
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0].name).toBe('Alpha');
    expect(repo.list({ sort: 'id; DROP TABLE categories' }).total).toBe(3);
    const c = repo.create({ name: 'N', evil: 1 });
    expect(c.name).toBe('N');
    expect(() => repo.create({ name: '' })).toThrow();
    expect(repo.update(c.id as number, { sort: 5 })?.sort).toBe(5);
    expect(repo.remove(c.id as number)).toBe(true);
  });
  it('escapes LIKE wildcards', () => {
    expect(new Repository(seeded(), entities.categories).list({ search: '%' }).total).toBe(0);
  });
});

describe('auth', () => {
  it('seeds admin and verifies passwords', () => {
    const db = fresh();
    seedAdmin(db);
    expect(login(db, 'admin', 'admin123').mustChangePassword).toBe(true);
    expect(() => login(db, 'admin', 'nope')).toThrow();
    expect(hashPassword('a', 's').hash).toBe(hashPassword('a', 's').hash);
  });
});
