import { database } from '../client.database.js';

import type { Note, Tag } from '@noteforest/types';
//------------------------------------------------------------------------------//
type NoteTag = Note['tags'][number];

export function listTags(): Tag[] {
  return database.prepare('SELECT id, name, createdAt FROM tags ORDER BY name').all() as unknown as Tag[];
}

/**
 * 여러 노트의 태그를 한 번에 조회
 */
export function findTagsByNoteIds(noteIds: number[]): Map<number, NoteTag[]> {
  const rows = database
    .prepare(
      `SELECT nt.noteId, t.id, t.name
       FROM note_tags nt
       JOIN tags t ON t.id = nt.tagId
       WHERE nt.noteId IN (SELECT value FROM json_each(?))
       ORDER BY nt.noteId, t.id`
    )
    .all(JSON.stringify(noteIds)) as unknown as Array<NoteTag & { noteId: number }>;

  const tagsByNoteId = new Map<number, NoteTag[]>();
  for (const { noteId, id, name } of rows) {
    const tags = tagsByNoteId.get(noteId) ?? [];
    tags.push({ id, name });
    tagsByNoteId.set(noteId, tags);
  }
  return tagsByNoteId;
}

/**
 * 노트의 태그를 주어진 이름들로 교체. 없는 태그는 생성합니다.
 */
export function replaceNoteTags(noteId: number, tagNames: string[]): void {
  const names = JSON.stringify([...new Set(tagNames)]);

  database.prepare('DELETE FROM note_tags WHERE noteId = ?').run(noteId);
  // WHERE true: INSERT ... SELECT 뒤의 ON CONFLICT를 JOIN의 ON으로 해석하지 않게 하는 SQLite 문법
  database
    .prepare('INSERT INTO tags (name, createdAt) SELECT value, ? FROM json_each(?) WHERE true ON CONFLICT (name) DO NOTHING')
    .run(new Date().toISOString(), names);
  database
    .prepare('INSERT INTO note_tags (noteId, tagId) SELECT ?, id FROM tags WHERE name IN (SELECT value FROM json_each(?))')
    .run(noteId, names);
}

/**
 * 어떤 노트에도 연결되지 않은 태그 삭제
 */
export function deleteOrphanTags(): void {
  database.exec('DELETE FROM tags WHERE id NOT IN (SELECT tagId FROM note_tags)');
}
