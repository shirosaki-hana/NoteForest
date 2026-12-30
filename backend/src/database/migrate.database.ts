import path from 'node:path';
import { readdir, readFile } from 'node:fs/promises';
import { database, transaction } from './client.database.js';
import { backendRoot, logger } from '../utils/index.js';
//------------------------------------------------------------------------------//
const migrationsDir = path.join(backendRoot, 'migrations');

/**
 * 단일 마이그레이션 적용. SQL 실행과 적용 기록을 하나의 트랜잭션으로 묶습니다.
 */
function applyMigration(name: string, sql: string): void {
  transaction(() => {
    database.exec(sql);

    const violations = database.prepare('PRAGMA foreign_key_check').all();
    if (violations.length > 0) {
      throw new Error(`${violations.length} foreign key violation(s) found`);
    }

    database.prepare('INSERT INTO _migrations (name, appliedAt) VALUES (?, ?)').run(name, new Date().toISOString());
  });
}

/**
 * backend/migrations의 .sql 파일 중 아직 적용되지 않은 것을 이름순으로 적용
 * @throws 마이그레이션 실패 시 해당 파일을 롤백하고 에러
 */
export async function runMigrations(): Promise<void> {
  database.exec('CREATE TABLE IF NOT EXISTS _migrations (name TEXT NOT NULL PRIMARY KEY, appliedAt TEXT NOT NULL)');

  const applied = new Set(
    database
      .prepare('SELECT name FROM _migrations')
      .all()
      .map(row => row.name)
  );
  const pending = (await readdir(migrationsDir)).filter(file => file.endsWith('.sql') && !applied.has(file)).sort();

  // 테이블을 재생성(DROP)할 때 ON DELETE CASCADE로 데이터가 지워지지 않도록 외래 키를 끕니다.
  // 이 PRAGMA는 트랜잭션 안에서는 무시되므로 밖에서 실행해야 합니다.
  database.exec('PRAGMA foreign_keys = OFF');
  try {
    for (const name of pending) {
      const sql = await readFile(path.join(migrationsDir, name), 'utf8');
      try {
        applyMigration(name, sql);
      } catch (error) {
        throw new Error(`Migration ${name} failed: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
      }
      logger.info('database', `Applied migration: ${name}`);
    }
  } finally {
    database.exec('PRAGMA foreign_keys = ON');
  }
}
