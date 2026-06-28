// Minimal type declarations for the built-in node:sqlite module (Node.js v22.5+).
// Remove this file once @types/node ships complete types for node:sqlite.

declare module "node:sqlite" {
  interface DatabaseSyncOptions {
    open?: boolean;
    readOnly?: boolean;
  }

  type SqliteValue = string | number | bigint | boolean | null | Uint8Array;

  interface StatementSync {
    run(...params: SqliteValue[]): { lastInsertRowid: number | bigint; changes: number };
    get(...params: SqliteValue[]): Record<string, SqliteValue> | undefined;
    all(...params: SqliteValue[]): Record<string, SqliteValue>[];
    iterate(...params: SqliteValue[]): IterableIterator<Record<string, SqliteValue>>;
    expandedSQL: string;
    sourceSQL: string;
    setReadBigInts(enabled: boolean): void;
    setAllowBareNamedParameters(enabled: boolean): void;
  }

  class DatabaseSync {
    constructor(location: string, options?: DatabaseSyncOptions);
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
    open(): void;
    isOpen: boolean;
  }
}
