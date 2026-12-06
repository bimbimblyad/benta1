module.exports = {
  extends: ['next/core-web-vitals'],
  rules: {
    '@next/next/no-html-link-for-pages': 'off',
    'react/no-unescaped-entities': 'off',
    // This app serves user-uploaded images from Vercel Blob/local uploads,
    // so plain <img> is intentional here.
    '@next/next/no-img-element': 'off',
    // Kept as informational only; these effects intentionally use refs/stable
    // fetchers rather than re-running on every render.
    'react-hooks/exhaustive-deps': 'off',
  },
};