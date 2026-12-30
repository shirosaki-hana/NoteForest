import { database } from '../client.database.js';
//------------------------------------------------------------------------------//
/**
 * 저장된 비밀번호 해시 조회
 */
export function findPasswordHash(): string | undefined {
  const row = database.prepare('SELECT passwordHash FROM auth ORDER BY id LIMIT 1').get() as { passwordHash: string } | undefined;
  return row?.passwordHash;
}

/**
 * 비밀번호 해시 최초 저장
 * @returns 이미 저장된 비밀번호가 있으면 덮어쓰지 않고 false
 */
export function createPasswordHash(passwordHash: string): boolean {
  const now = new Date().toISOString();
  const { changes } = database
    .prepare('INSERT INTO auth (id, passwordHash, createdAt, updatedAt) VALUES (1, ?, ?, ?) ON CONFLICT (id) DO NOTHING')
    .run(passwordHash, now, now);
  return changes > 0;
}
