module.exports = {
  root: true,
  env: { browser: true, es2020: true },
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:react-hooks/recommended',
  ],
  ignorePatterns: ['dist', 'dist-desktop', '.eslintrc.cjs'],
  parser: '@typescript-eslint/parser',
  plugins: ['react-refresh'],
  rules: {
    'react-refresh/only-export-components': [
      'warn',
      { allowConstantExport: true },
    ],
    '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    'no-mixed-spaces-and-tabs': 0,
    // 桌面运行时隔离：应用代码只能经接缝 @dev/desktop 认识桌面版。桌面包与桌面目录深处的模块
    // 只允许出现在 src/dev/desktop/ 内（构建期另有 vite.config.ts 的 webPurityGate 把关产物）。
    // paths 只匹配条目的本名（不匹配子路径），负责给出可读的提示；子路径形式靠 patterns 兜住
    'no-restricted-imports': ['error', {
      paths: [
        {
          name: '@tauri-apps/api',
          message: '桌面运行时只能在 src/dev/desktop/ 内引入；应用代码请 import 接缝 @dev/desktop（见该目录 index.ts 头注释）。',
        },
        {
          name: '@tauri-apps/plugin-opener',
          message: '桌面运行时只能在 src/dev/desktop/ 内引入；应用代码请 import 接缝 @dev/desktop（见该目录 index.ts 头注释）。',
        },
        {
          name: '@dev/desktop/runtime',
          message: '只能 import 接缝 @dev/desktop，不要深入桌面目录的其他文件。',
        },
      ],
      patterns: ['@tauri-apps/*', '@tauri-apps/*/*', '@tauri-apps/*/**', '@dev/desktop/*', '@dev/desktop/*/*'],
    }],
  },
  overrides: [
    {
      // 桌面目录内的实现文件可以触碰桌面包；接缝 index.ts 除外——它只做守卫后的动态引入
      files: ['src/dev/desktop/**/*.ts', 'src/dev/desktop/**/*.tsx'],
      excludedFiles: ['src/dev/desktop/index.ts'],
      rules: { 'no-restricted-imports': 'off' },
    },
  ],
  parserOptions: {
    ecmaVersion: 2020,
    sourceType: 'module',
    ecmaFeatures: {
      jsx: true,
    },
  },
  settings: {
    react: {
      version: 'detect',
    },
  },
}
