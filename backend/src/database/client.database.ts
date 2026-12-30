import path from 'node:path';
import { access, mkdir } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { env } from '../config/index.js';
import { backendRoot, logger } from '../utils/index.js';
//------------------------------------------------------------------------------//
// 환경변수에서 DB 경로 추출 (file: 접두어 제거 후 절대 경로로 변환)
const dbPath = path.resolve(backendRoot, env.DATABASE_URL_SQLITE.replace(/^file:/, ''));

// 실제 연결은 connectDatabase()에서 엽니다.
export const database = new DatabaseSync(dbPath, { open: false, timeout: 5000 });

/**
 * 데이터베이스 연결. 파일이 없으면 새로 생성합니다.
 */
export async function connectDatabase(): Promise<void> {
  const exists = await access(dbPath).then(
    () => true,
    () => false
  );
  if (!exists) {
    // 경로 오타로 빈 DB가 만들어진 경우를 알아챌 수 있도록 경고
    logger.warn('database', `Database file not found, creating a new one: ${dbPath}`);
    await mkdir(path.dirname(dbPath), { recursive: true });
  }

  database.open();
  logger.info('database', 'Database connection established successfully');
}

/**
 * 데이터베이스 연결 해제
 */
export function disconnectDatabase(): void {
  if (database.isOpen) {
    database.close();
    logger.info('database', 'Database connection closed successfully');
  }
}

/**
 * 콜백을 하나의 트랜잭션으로 실행하고, 예외 발생 시 롤백합니다.
 * 연결을 공유하므로 콜백은 반드시 동기 함수여야 하며, 중첩 호출할 수 없습니다.
 */
export function transaction<T>(fn: () => T extends PromiseLike<unknown> ? never : T): T {
  database.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    database.exec('COMMIT');
    return result;
  } catch (error) {
    // 일부 SQLite 오류는 트랜잭션을 자동으로 롤백함
    if (database.isTransaction) {
      database.exec('ROLLBACK');
    }
    throw error;
  }
}
