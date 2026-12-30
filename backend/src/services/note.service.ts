import { noteRepository, tagRepository, transaction } from '../database/index.js';
import { CreateNoteRequestSchema, UpdateNoteRequestSchema, ListNotesQuerySchema } from '@noteforest/types';

import type { CreateNoteRequest, UpdateNoteRequest, ListNotesQuery, Note, Tag } from '@noteforest/types';

//------------------------------------------------------------------------------//
// 헬퍼 함수
//------------------------------------------------------------------------------//

function noteNotFound(): Error {
  return Object.assign(new Error('Note not found'), { statusCode: 404 });
}

/**
 * 노트의 태그를 교체하고, 그 결과 고아가 된 태그를 정리
 * 계속 쓰이는 태그의 ID가 유지되도록 정리는 연결 이후에 수행합니다.
 */
function syncNoteTags(noteId: number, tagNames: string[]): void {
  tagRepository.replaceNoteTags(noteId, tagNames);
  tagRepository.deleteOrphanTags();
}

//------------------------------------------------------------------------------//
// 노트 CRUD
//------------------------------------------------------------------------------//

/**
 * 노트 생성
 * @throws 유효성 검증 실패 시 에러
 */
export async function createNote(body: unknown): Promise<Note> {
  const { title, content, tagNames } = CreateNoteRequestSchema.parse(body) satisfies CreateNoteRequest;

  const id = transaction(() => {
    const noteId = noteRepository.createNote({ title, content });
    if (tagNames.length > 0) {
      syncNoteTags(noteId, tagNames);
    }
    return noteId;
  });

  return getNoteById(id);
}

/**
 * 노트 ID로 조회
 * @throws 노트를 찾을 수 없는 경우 statusCode 404 에러
 */
export async function getNoteById(id: number): Promise<Note> {
  const note = noteRepository.findNoteById(id);
  if (!note) {
    throw noteNotFound();
  }
  return note;
}

/**
 * 노트 수정
 * @throws 노트를 찾을 수 없는 경우 statusCode 404 에러
 */
export async function updateNote(id: number, body: unknown): Promise<Note> {
  const { title, content, tagNames } = UpdateNoteRequestSchema.parse(body) satisfies UpdateNoteRequest;

  transaction(() => {
    if (!noteRepository.findNoteById(id)) {
      throw noteNotFound();
    }
    // 태그만 바꾼 경우에는 updatedAt을 갱신하지 않음
    if (title !== undefined || content !== undefined) {
      noteRepository.updateNote(id, { title, content });
    }
    if (tagNames !== undefined) {
      syncNoteTags(id, tagNames);
    }
  });

  return getNoteById(id);
}

/**
 * 노트 삭제 (고아 태그 자동 정리 포함)
 * @throws 노트를 찾을 수 없는 경우 statusCode 404 에러
 */
export async function deleteNote(id: number): Promise<void> {
  transaction(() => {
    if (!noteRepository.deleteNote(id)) {
      throw noteNotFound();
    }
    tagRepository.deleteOrphanTags();
  });
}

/**
 * 노트 목록 조회 (검색, 태그 필터링, 페이지네이션 지원)
 */
export async function listNotes(query: unknown): Promise<{ notes: Note[]; total: number }> {
  const options = ListNotesQuerySchema.parse(query) satisfies ListNotesQuery;
  return noteRepository.listNotes(options);
}

/**
 * 모든 태그 목록 조회
 */
export async function listTags(): Promise<Tag[]> {
  return tagRepository.listTags();
}
