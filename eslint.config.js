import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
    { ignores: ['dist/**', 'storage/**', 'node_modules/**', '.specify/**', '.claude/**', 'spike/**'] },
    js.configs.recommended,
    ...tseslint.configs.recommended,
);
