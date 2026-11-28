import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// На GitHub Actions GITHUB_REPOSITORY имеет вид "owner/repo".
// Локально base остаётся "/" — npm run dev и npm run preview работают как обычно.
const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1];
const base = repoName ? `/${repoName}/` : '/';

export default defineConfig({
  base,
  plugins: [react()],
});
