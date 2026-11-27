import parser from '@typescript-eslint/parser';
export default [{ files: ['**/*.{ts,tsx}'], ignores: ['.wxt/**', 'dist/**'], languageOptions: { parser } }];
