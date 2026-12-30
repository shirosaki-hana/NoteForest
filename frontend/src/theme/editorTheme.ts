import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { alpha, type Theme } from '@mui/material';

/**
 * CodeMirror 테마 생성 (Material-UI 테마와 연동)
 */
export function createEditorTheme({ palette }: Theme): Extension {
  const { background, text, primary, warning, divider, syntax } = palette;

  const editorTheme = EditorView.theme(
    {
      '&': {
        height: '100%',
        color: text.primary,
        backgroundColor: background.default,
      },
      '.cm-content': {
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif',
        fontSize: '15px',
        lineHeight: '1.6',
        caretColor: primary.main,
      },
      '.cm-cursor, .cm-dropCursor': { borderLeftColor: primary.main, borderLeftWidth: '2px' },
      // CodeMirror 기본 테마보다 우선하려면 같은 선택자를 써야 함
      '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': {
        backgroundColor: alpha(primary.main, 0.3),
      },
      '.cm-activeLine': { backgroundColor: alpha(text.primary, 0.05) },
      '.cm-selectionMatch': { backgroundColor: alpha(primary.main, 0.2) },
      '&.cm-focused .cm-matchingBracket': { backgroundColor: alpha(primary.main, 0.3) },
      '.cm-searchMatch': { backgroundColor: alpha(warning.main, 0.25) },
      '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: alpha(warning.main, 0.25), outline: `2px solid ${warning.main}` },
      '.cm-searchMatch, .cm-searchMatch span': { color: text.primary },

      // 줄 번호
      '.cm-gutters': { backgroundColor: background.default, color: text.disabled, border: 'none' },
      '.cm-activeLineGutter': { backgroundColor: alpha(text.primary, 0.05), color: text.primary },
      '.cm-foldPlaceholder': { backgroundColor: background.raised, borderColor: divider, color: text.secondary },

      // 검색 패널 및 툴팁
      '.cm-panels': { backgroundColor: background.paper, color: text.primary },
      '.cm-panels.cm-panels-bottom': { borderTop: `1px solid ${divider}` },
      '.cm-textfield': { backgroundColor: background.default, border: `1px solid ${divider}`, borderRadius: '4px' },
      '.cm-button': {
        backgroundImage: 'none',
        backgroundColor: background.raised,
        border: `1px solid ${divider}`,
        borderRadius: '4px',
        '&:active': { backgroundImage: 'none', backgroundColor: divider },
      },
      '.cm-panel.cm-search [name=close]': { color: text.primary },
      '.cm-tooltip': { backgroundColor: background.raised, color: text.primary, border: `1px solid ${divider}` },
      '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
        backgroundColor: primary.main,
        color: primary.contrastText,
      },
    },
    { dark: palette.mode === 'dark' }
  );

  const highlightStyle = HighlightStyle.define([
    // 마크다운
    { tag: tags.heading, color: primary.main, fontWeight: '700' },
    { tag: tags.strong, fontWeight: '700' },
    { tag: tags.emphasis, fontStyle: 'italic' },
    { tag: tags.strikethrough, textDecoration: 'line-through' },
    { tag: tags.quote, color: text.secondary },
    { tag: tags.monospace, fontFamily: '"JetBrains Mono", Menlo, Monaco, Consolas, monospace', fontSize: '0.93em' },
    { tag: tags.link, color: syntax.function },
    { tag: tags.url, color: syntax.function, textDecoration: 'underline' },
    { tag: [tags.processingInstruction, tags.contentSeparator, tags.labelName], color: syntax.comment },
    // 마크다운에 포함된 HTML 등
    { tag: [tags.comment, tags.meta], color: syntax.comment },
    { tag: [tags.keyword, tags.tagName], color: syntax.keyword },
    { tag: [tags.string, tags.attributeValue], color: syntax.string },
    { tag: [tags.number, tags.bool, tags.atom, tags.escape, tags.character], color: syntax.number },
    { tag: [tags.typeName, tags.className, tags.propertyName, tags.attributeName], color: syntax.type },
    { tag: tags.function(tags.variableName), color: syntax.function },
  ]);

  return [editorTheme, syntaxHighlighting(highlightStyle)];
}
