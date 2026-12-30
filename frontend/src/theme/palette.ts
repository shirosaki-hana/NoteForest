import type { PaletteOptions } from '@mui/material';

//------------------------------------------------------------------------------//
// 앱 색상 팔레트
//
// 모든 색은 여기서만 정의합니다. 에디터(CodeMirror)와 마크다운 코드 블록(highlight.js)은
// 같은 syntax 색을 공유합니다. 글자색은 배경 대비 4.5:1(WCAG AA) 이상을 유지해 주세요.
//------------------------------------------------------------------------------//
export interface SyntaxColors {
  comment: string; // 주석, 마크다운 기호
  keyword: string;
  string: string;
  number: string; // 숫자, 상수
  function: string; // 함수, 링크
  type: string; // 타입, 속성
}

declare module '@mui/material/styles' {
  interface Palette {
    syntax: SyntaxColors;
  }
  interface PaletteOptions {
    syntax: SyntaxColors;
  }
  interface TypeBackground {
    raised: string; // 다이얼로그, 팝업, 인라인 코드처럼 떠 있는 면
  }
}

export const darkPalette: PaletteOptions = {
  mode: 'dark',
  primary: { main: '#7cc796', light: '#a0dab4', dark: '#55a573', contrastText: '#0e1f15' },
  success: { main: '#7cc796', light: '#a0dab4', dark: '#2c6e47' },
  error: { main: '#f2938a', light: '#f7b5ae', dark: '#a83a32' },
  warning: { main: '#e8b27a', light: '#f0caa1', dark: '#8a5417' },
  info: { main: '#8fbdf0', light: '#b4d3f6', dark: '#2c5f97' },
  background: { default: '#141816', paper: '#1b201d', raised: '#262d29' },
  text: { primary: '#e3e8e5', secondary: '#a5b0a9', disabled: '#7c8881' },
  divider: '#323b36',
  syntax: {
    comment: '#8f9b94',
    keyword: '#e79fb6',
    string: '#b3d391',
    number: '#e8b27a',
    function: '#8fbdf0',
    type: '#7fd0c4',
  },
};

export const lightPalette: PaletteOptions = {
  mode: 'light',
  primary: { main: '#2a7046', light: '#3f8a5c', dark: '#1d5433', contrastText: '#ffffff' },
  success: { main: '#2a7046', light: '#3f8a5c', dark: '#1d5433' },
  error: { main: '#b9332a', light: '#d0564d', dark: '#8f231c' },
  warning: { main: '#8f4f08', light: '#ad6a20', dark: '#6b3a04' },
  info: { main: '#1f5fa8', light: '#4680c4', dark: '#16477f' },
  background: { default: '#ffffff', paper: '#f3f6f4', raised: '#e9eeeb' },
  text: { primary: '#1b241f', secondary: '#55625b', disabled: '#68756e' },
  divider: '#d5dcd8',
  syntax: {
    comment: '#616e66',
    keyword: '#a42f5a',
    string: '#3a6b1d',
    number: '#8f4f08',
    function: '#1f5fa8',
    type: '#0c6860',
  },
};
