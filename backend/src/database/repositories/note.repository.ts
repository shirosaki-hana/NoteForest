import { database } from '../client.database.js';
import { findTagsByNoteIds } from './tag.repository.js';

import type { Note } from '@noteforest/types';
//------------------------------------------------------------------------------//
type NoteRow = Omit<Note, 'tags'>;

const NOTE_COLUMNS = 'id, title, content, createdAt, updatedAt';

function withTags(rows: NoteRow[]): Note[] {
  const tagsByNoteId = findTagsByNoteIds(rows.map(row => row.id));
  return rows.map(row => ({ ...row, tags: tagsByNoteId.get(row.id) ?? [] }));
}

export function findNoteById(id: number): Note | undefined {
  const rows = database.prepare(`SELECT ${NOTE_COLUMNS} FROM notes WHERE id = ?`).all(id) as unknown as NoteRow[];
  return withTags(rows)[0];
}

/**
 * @returns 생성된 노트 ID
 */
export function createNote(data: { title: string; content: string }): number {
  const now = new Date().toISOString();
  const { lastInsertRowid } = database
    .prepare('INSERT INTO notes (title, content, createdAt, updatedAt) VALUES (?, ?, ?, ?)')
    .run(data.title, data.content, now, now);
  return Number(lastInsertRowid);
}

/**
 * 전달된 필드만 수정하고 updatedAt을 갱신
 */
export function updateNote(id: number, data: { title?: string; content?: string }): void {
  database
    .prepare('UPDATE notes SET title = COALESCE(?, title), content = COALESCE(?, content), updatedAt = ? WHERE id = ?')
    .run(data.title ?? null, data.content ?? null, new Date().toISOString(), id);
}

/**
 * 노트 삭제 (태그 연결은 ON DELETE CASCADE로 함께 삭제됨)
 * @returns 삭제된 노트가 있는지 여부
 */
export function deleteNote(id: number): boolean {
  return database.prepare('DELETE FROM notes WHERE id = ?').run(id).changes > 0;
}

/**
 * 노트 목록 조회. 검색어는 제목 또는 내용에, 태그는 하나라도 연결되어 있으면 일치합니다.
 */
export function listNotes(options: { search?: string; tagIds?: number[]; limit: number; offset: number }): {
  notes: Note[];
  total: number;
} {
  const conditions: string[] = [];
  const params: Record<string, string> = {};

  if (options.search) {
    conditions.push(`(title LIKE :pattern ESCAPE '\\' OR content LIKE :pattern ESCAPE '\\')`);
    // LIKE 와일드카드(%, _)를 일반 문자로 취급
    params.pattern = `%${options.search.replace(/[\\%_]/g, '\\$&')}%`;
  }
  if (options.tagIds && options.tagIds.length > 0) {
    conditions.push('id IN (SELECT noteId FROM note_tags WHERE tagId IN (SELECT value FROM json_each(:tagIds)))');
    params.tagIds = JSON.stringify(options.tagIds);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = database
    .prepare(`SELECT ${NOTE_COLUMNS} FROM notes ${where} ORDER BY updatedAt DESC, id DESC LIMIT :limit OFFSET :offset`)
    .all({ ...params, limit: options.limit, offset: options.offset }) as unknown as NoteRow[];
  const { total } = database.prepare(`SELECT COUNT(*) AS total FROM notes ${where}`).get(params) as { total: number };

  return { notes: withTags(rows), total };
}
