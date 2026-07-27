/**
 * Base class providing generic localStorage CRUD operations.
 * Concrete repositories extend this with their storage key.
 */

export class LocalStorageBase<T extends { id: string }> {
  constructor(protected readonly storageKey: string) {}

  protected readAll(): T[] {
    try {
      const raw = localStorage.getItem(this.storageKey);
      return raw ? (JSON.parse(raw) as T[]) : [];
    } catch {
      return [];
    }
  }

  protected writeAll(items: T[]): void {
    localStorage.setItem(this.storageKey, JSON.stringify(items));
  }

  getAll(): T[] {
    return this.readAll();
  }

  getById(id: string): T | null {
    return this.readAll().find((item) => item.id === id) ?? null;
  }

  create(item: T): T {
    const items = this.readAll();
    items.unshift(item);
    this.writeAll(items);
    return item;
  }

  update(id: string, data: Partial<T>): T | null {
    const items = this.readAll();
    const index = items.findIndex((item) => item.id === id);
    if (index === -1) return null;
    items[index] = { ...items[index], ...data };
    this.writeAll(items);
    return items[index];
  }

  delete(id: string): boolean {
    const items = this.readAll();
    const filtered = items.filter((item) => item.id !== id);
    if (filtered.length === items.length) return false;
    this.writeAll(filtered);
    return true;
  }

  /**
   * Seeds the storage with initial data if it is currently empty.
   */
  seedIfEmpty(seedData: T[]): void {
    if (this.readAll().length === 0) {
      this.writeAll(seedData);
    }
  }
}
