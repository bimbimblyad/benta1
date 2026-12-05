export default {
  '*.{ts,tsx}': [
    'eslint --fix',
    'prettier --write',
  ],
  '*.{js,jsx,json,md,css,html}': [
    'prettier --write',
  ],
  '*.prisma': [
    'prisma format',
  ],
};