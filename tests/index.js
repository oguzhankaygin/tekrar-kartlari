import { readdir } from 'node:fs/promises';

for (const dosya of (await readdir(new URL('.', import.meta.url))).sort()) {
  if (dosya.endsWith('.test.js')) await import(`./${dosya}`);
}
