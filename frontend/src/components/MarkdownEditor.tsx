import { useLayoutEffect, useMemo, useRef } from 'react';
import { Box, useTheme } from '@mui/material';
import { basicSetup } from 'codemirror';
import { indentWithTab } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { Compartment, EditorState, type StateEffect } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { useNoteStore } from '../stores/noteStore';
import { createEditorTheme } from '../theme/editorTheme';

//------------------------------------------------------------------------------//
// 탭별 에디터 상태
//------------------------------------------------------------------------------//
export interface EditorSession {
  state: EditorState; // 문서, 실행 취소 기록, 커서
  scroll: StateEffect<unknown>;
}

// 저장해 둔 상태를 복원할 때도 현재 테마를 적용할 수 있도록 분리
const themeCompartment = new Compartment();

function createEditorState(noteId: number, content: string): EditorState {
  return EditorState.create({
    doc: content,
    extensions: [
      basicSetup,
      keymap.of([indentWithTab]),
      markdown({ base: markdownLanguage }), // 렌더러와 같은 GFM 문법 (취소선, 표 등)
      EditorView.lineWrapping,
      themeCompartment.of([]),
      EditorView.updateListener.of(update => {
        if (update.docChanged) {
          useNoteStore.getState().setTabContent(noteId, update.state.doc.toString());
        }
      }),
    ],
  });
}

//------------------------------------------------------------------------------//
// 마크다운 에디터 컴포넌트
//------------------------------------------------------------------------------//
interface MarkdownEditorProps {
  noteId: number;
  sessions: Map<number, EditorSession>;
}

/**
 * 노트마다 독립된 EditorState를 사용하는 에디터.
 * 탭을 떠날 때 상태를 sessions에 보관하고 돌아오면 복원하므로, 실행 취소 기록이 노트끼리 섞이지 않습니다.
 */
export default function MarkdownEditor({ noteId, sessions }: MarkdownEditorProps) {
  const theme = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);

  //----------------------------------------------------------------------------//
  // CodeMirror 테마
  //----------------------------------------------------------------------------//
  const editorTheme = useMemo(() => createEditorTheme(theme), [theme]);

  //----------------------------------------------------------------------------//
  // 에디터 생성 및 상태 보관/복원
  //----------------------------------------------------------------------------//
  useLayoutEffect(() => {
    const content = useNoteStore.getState().tabs.find(tab => tab.id === noteId)?.content ?? '';

    // 보관된 상태는 탭의 내용과 일치할 때만 사용
    const saved = sessions.get(noteId);
    const session = saved?.state.doc.eq(saved.state.toText(content)) ? saved : undefined;
    const state = session?.state ?? createEditorState(noteId, content);

    const view = new EditorView({
      state: state.update({ effects: themeCompartment.reconfigure(editorTheme) }).state,
      parent: containerRef.current!,
      scrollTo: session?.scroll,
    });

    return () => {
      sessions.set(noteId, { state: view.state, scroll: view.scrollSnapshot() });
      view.destroy();
    };
  }, [noteId, sessions, editorTheme]);

  return <Box ref={containerRef} sx={{ height: '100%' }} />;
}
