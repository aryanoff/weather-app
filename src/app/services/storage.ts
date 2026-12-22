import { DOCUMENT, Injectable, inject } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Storage {
  private readonly document = inject(DOCUMENT);

  read<T>(key: string): T | null {
    try {
      const value = this.document.defaultView?.localStorage.getItem(key);
      return value == null ? null : (JSON.parse(value) as T);
    } catch {
      return null;
    }
  }

  write<T>(key: string, value: T): void {
    try {
      this.document.defaultView?.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Preferences still work in memory if browser storage is disabled or full.
    }
  }

  remove(key: string): void {
    try {
      this.document.defaultView?.localStorage.removeItem(key);
    } catch {
      // Storage may be unavailable in private browsing or restricted contexts.
    }
  }
}
