import { build } from 'esbuild';

// 네이티브/런타임 종속성은 번들에서 제외해야 합니다.
const externals = ['@node-rs/argon2'];

await build({
  entryPoints: ['src/index.ts'],
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  sourcemap: true,
  splitting: false,
  packages: 'bundle',
  // ESM 번들에서 CJS require가 필요한 경우(일부 의존성 내부), Node의 require를 주입
  banner: {
    js: 'import { createRequire as __esbuild_createRequire } from "node:module"; const require = __esbuild_createRequire(import.meta.url);',
  },
  //압축 및 최적화 옵션들
  minify: true,
  keepNames: false,
  treeShaking: true,
  legalComments: 'none',
  logLevel: 'info',
  // 문제 소지가 있는 의존성들은 external 처리
  external: [
    ...externals,
    // Node.js 내장 모듈(node:*)은 번들에서 제외
    'node:*',
  ],
});
