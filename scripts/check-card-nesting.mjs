import { readdir, readFile } from 'node:fs/promises';

const sourceDirectory = new URL('../workspaces/app-frontend/src/', import.meta.url);
const ignoredDirectories = new Set(['node_modules', 'build', 'dist', 'output']);

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isDirectory() && !ignoredDirectories.has(entry.name)) {
      files.push(...(await sourceFiles(new URL(`${entry.name}/`, directory))));
    } else if (entry.isFile() && /\.tsx$/.test(entry.name)) {
      files.push(new URL(entry.name, directory));
    }
  }
  return files;
}

function findOpeningTagEnd(content, start) {
  let index = start + '<Card'.length;
  let braceDepth = 0;
  let quote = null;
  for (; index < content.length; index++) {
    const char = content[index];
    if (quote) {
      if (char === '\\') {
        index++;
      } else if (char === quote) {
        quote = null;
      }
      continue;
    }
    if (char === '"' || char === "'" || char === '`') {
      quote = char;
      continue;
    }
    if (char === '{') {
      braceDepth++;
      continue;
    }
    if (char === '}') {
      braceDepth = Math.max(0, braceDepth - 1);
      continue;
    }
    if (char === '>' && braceDepth === 0) {
      return { end: index, selfClosing: content.slice(start, index).trimEnd().endsWith('/') };
    }
  }
  return null;
}

function lineOf(content, index) {
  return content.slice(0, index).split('\n').length;
}

const violations = [];
for (const file of await sourceFiles(sourceDirectory)) {
  const content = await readFile(file, 'utf8');
  if (!/<Card(?=[\s>/])/.test(content)) continue;
  const relative = file.pathname.replace(sourceDirectory.pathname, 'workspaces/app-frontend/src/');
  const tagPattern = /<Card(?=[\s>/])|<\/Card\s*>/g;
  const stack = [];
  for (;;) {
    const match = tagPattern.exec(content);
    if (!match) break;
    const text = match[0];
    if (text.startsWith('</')) {
      stack.pop();
      continue;
    }
    const opening = findOpeningTagEnd(content, match.index);
    if (!opening) continue;
    if (opening.selfClosing) continue;
    if (stack.length > 0) {
      violations.push(
        `${relative}:${lineOf(content, match.index)} (nested inside Card at line ${stack[stack.length - 1]})`,
      );
    }
    stack.push(lineOf(content, match.index));
    tagPattern.lastIndex = opening.end + 1;
  }
}

if (violations.length > 0) {
  console.error('Cards must not be nested inside other Cards. Use plain rows/divs inside a Card:');
  for (const violation of violations) console.error(` - ${violation}`);
  process.exit(1);
}

console.log('card nesting check passed: no Card inside Card.');
