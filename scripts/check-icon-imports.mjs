import { readdir, readFile } from 'node:fs/promises';

const sourceDirectory = new URL('../workspaces/app-frontend/src/', import.meta.url);
const allowedDirectory = new URL('../workspaces/app-frontend/src/components/ui/icon/', import.meta.url);
const ignoredDirectories = new Set(['node_modules', 'build', 'dist', 'output']);

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isDirectory() && !ignoredDirectories.has(entry.name)) {
      files.push(...(await sourceFiles(new URL(`${entry.name}/`, directory))));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      files.push(new URL(entry.name, directory));
    }
  }
  return files;
}

const violations = [];
for (const file of await sourceFiles(sourceDirectory)) {
  if (file.pathname.startsWith(allowedDirectory.pathname)) continue;
  const content = await readFile(file, 'utf8');
  if (/from ['"]lucide-react(?:\/[^'"]*)?['"]/.test(content)) {
    violations.push(file.pathname.replace(sourceDirectory.pathname, 'workspaces/app-frontend/src/'));
  }
}

if (violations.length > 0) {
  console.error('Direct lucide-react imports are only allowed in src/components/ui/icon:');
  for (const violation of violations) console.error(` - ${violation}`);
  process.exit(1);
}

console.log('icon imports check passed: all icons come through components/ui/icon.');
