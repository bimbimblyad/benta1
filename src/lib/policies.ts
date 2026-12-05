import fs from 'fs';
import path from 'path';

export type PolicyBlock =
  | { type: 'heading'; level: 2 | 3; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'bullets'; items: string[] }
  | { type: 'ordered'; items: string[] };

export type Policy = {
  slug: string;
  title: string;
  blocks: PolicyBlock[];
};

/**
 * The canonical policy text lives in `src/content/kb/policies.md`, which is also
 * fed to the AI assistant. These pages render it so the links in the footer,
 * the registration consent checkboxes, and the marketplace all resolve instead
 * of 404ing.
 */
import { POLICY_TITLES, POLICY_SLUGS } from './policy-slugs';

export { POLICY_SLUGS } from './policy-slugs';

function readPoliciesMarkdown(): string {
  const file = path.join(process.cwd(), 'src', 'content', 'kb', 'policies.md');
  return fs.readFileSync(file, 'utf8');
}

function sliceSection(markdown: string, title: string): string[] {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `## ${title}`);
  if (start === -1) return [];

  const end = lines.findIndex((line, index) => index > start && /^##\s+/.test(line.trim()));
  return lines.slice(start + 1, end === -1 ? lines.length : end);
}

const isBullet = (line: string) => /^[-*]\s+/.test(line);
const isOrdered = (line: string) => /^\d+\.\s+/.test(line);

function parseBlocks(lines: string[]): PolicyBlock[] {
  const blocks: PolicyBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();

    if (!line || line === '---') {
      i += 1;
      continue;
    }

    const heading = line.match(/^###?\s+(.*)$/);
    if (heading) {
      blocks.push({ type: 'heading', level: line.startsWith('###') ? 3 : 2, text: heading[1] });
      i += 1;
      continue;
    }

    if (isBullet(line)) {
      const items: string[] = [];
      while (i < lines.length && isBullet(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'bullets', items });
      continue;
    }

    if (isOrdered(line)) {
      const items: string[] = [];
      while (i < lines.length && isOrdered(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ordered', items });
      continue;
    }

    // Plain paragraph: join until the next structural line.
    const paragraph: string[] = [];
    while (i < lines.length) {
      const current = lines[i].trim();
      if (
        !current ||
        current === '---' ||
        current.startsWith('#') ||
        isBullet(current) ||
        isOrdered(current)
      ) {
        break;
      }
      paragraph.push(current);
      i += 1;
    }
    if (paragraph.length) {
      blocks.push({ type: 'paragraph', text: paragraph.join(' ') });
    }
  }

  return blocks;
}

export function getPolicy(slug: string): Policy | null {
  const title = POLICY_TITLES[slug];
  if (!title) return null;

  const blocks = parseBlocks(sliceSection(readPoliciesMarkdown(), title));
  if (!blocks.length) return null;

  return { slug, title, blocks };
}

export function listPolicies(): { slug: string; title: string }[] {
  return POLICY_SLUGS.map((slug) => ({ slug, title: POLICY_TITLES[slug] }));
}
