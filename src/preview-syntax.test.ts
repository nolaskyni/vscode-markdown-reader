/**
 * @file Checks the syntax that Markdown Reader adds to the Markdown preview,
 *   using a plain markdown-it instance with HTML enabled. `alerts.test.ts` and
 *   `footnotes.test.ts` check alerts and footnotes in detail. The tests in
 *   `test/vscode/` check the same syntax in VS Code's own renderer.
 */

import {Window} from 'happy-dom';
import MarkdownIt from 'markdown-it';
import {describe, expect, test} from 'vitest';
import {addPreviewSyntax} from './preview-syntax.ts';

/**
 * Renders Markdown with the preview syntax added.
 *
 * @param source - The Markdown to render.
 * @returns The rendered HTML.
 */
function render(source: string): string {
  return addPreviewSyntax(new MarkdownIt({html: true})).render(source);
}

describe('addPreviewSyntax', () => {
  test('renders an unchecked task as a disabled, unchecked checkbox', () => {
    expect(render('- [ ] Write tests\n')).toBe(
      '<ul class="task-list-container">\n' +
        '<li class="task-list-item"><label class="task-list-item-label">' +
        '<input type="checkbox" class="task-list-item-checkbox" disabled="disabled">' +
        'Write tests</label></li>\n' +
        '</ul>\n',
    );
  });

  test.each(['x', 'X'])(
    'renders a task marked "%s" as a disabled, checked checkbox',
    (mark) => {
      expect(render(`- [${mark}] Write tests\n`)).toContain(
        '<input type="checkbox" class="task-list-item-checkbox" ' +
          'checked="checked" disabled="disabled">',
      );
    },
  );

  test('renders tasks in ordered and nested lists', () => {
    const html = render('1. [ ] First\n   - [x] Nested\n');

    expect(html).toContain('<ol class="task-list-container">');
    expect(html).toContain('<ul class="task-list-container">');
    expect(html.match(/<input /g)).toHaveLength(2);
  });

  test('leaves list items without a task marker unchanged', () => {
    expect(render('- [ ] Task\n- Plain item\n')).toContain(
      '<li>Plain item</li>',
    );
  });

  test.each([
    ['a paragraph', '[x] Not a task\n'],
    ['a code fence', '```markdown\n- [ ] Not a task\n```\n'],
    ['inline code', '- `[ ] Not a task`\n'],
    ['a marker without a following space', '- [x]Not a task\n'],
  ])('leaves task syntax in %s unrendered', (_, source) => {
    expect(render(source)).toBe(new MarkdownIt({html: true}).render(source));
  });

  test('renders a task, an alert, and a footnote in one document', () => {
    const html = render(
      '- [ ] Task\n\n> [!NOTE]\n> A claim.[^source]\n\n[^source]: The source.\n',
    );

    expect(html).toContain('class="task-list-item-checkbox"');
    expect(html).toContain('<div class="markdown-alert markdown-alert-note">');
    expect(html).toContain('<sup class="footnote-ref">');
    expect(html).toContain('aria-label="Back to reference 1"');
  });

  test('renders inline footnotes in the Obsidian flavor only', () => {
    const markdownIt = addPreviewSyntax(new MarkdownIt({html: true}), {
      flavorOf: (environment) =>
        environment['isObsidian'] === true ? 'obsidian' : 'github',
    });
    const source = 'Text.^[An inline note.]\n';

    expect(markdownIt.render(source, {isObsidian: true})).toContain(
      '<sup class="footnote-ref">',
    );
    expect(markdownIt.render(source, {isObsidian: false})).toBe(
      new MarkdownIt({html: true}).render(source),
    );
  });

  test.each(['', 'text'])(
    'draws a single horizontal stroke through the junction in a "%s" fence',
    (language) => {
      const html = render(`\`\`\`${language}\n┌──┬──┐\n\`\`\`\n`);

      expect(html).toMatch(/<svg [^>]*aria-hidden="true"/);
      expect(html).toMatch(/\bM1 1H13\b/);
      expect(html).toMatch(/\bM7 1V2\b/);
    },
  );

  test('joins the inner and outer strokes of a double-line box at its corners', () => {
    const html = render('```text\n╔══╗\n║  ║\n╚══╝\n```\n');

    expect(html).toMatch(/\bM0\.75 0\.875H7\.25\b/);
    expect(html).toMatch(/\bM1\.25 1\.125H6\.75\b/);
    expect(html).toMatch(/\bM0\.75 0\.875V5\.125\b/);
    expect(html).toMatch(/\bM1\.25 1\.125V4\.875\b/);
  });

  test('draws the single divider as one stroke between the inner rails', () => {
    const diagram = '╔══╤══╗\n║  │  ║\n╚══╧══╝\n';
    const html = render(`\`\`\`text\n${diagram}\`\`\`\n`);
    const {document} = new Window();
    document.body.innerHTML = html;

    expect(document.querySelectorAll('code svg')).toHaveLength(1);
    expect(html).toMatch(/\bM7 1\.125V4\.875\b/);
    expect(document.querySelector('code')?.textContent).toBe(diagram);
  });

  test('joins a continuous double divider to the single strokes of a light box', () => {
    const html = render('```text\n┌──╥──┐\n│  ║  │\n└──╨──┘\n```\n');

    expect(html).toMatch(/\bM1 1H13\b/);
    expect(html).toMatch(/\bM1 5H13\b/);
    expect(html).toMatch(/\bM6\.75 1V5\b/);
    expect(html).toMatch(/\bM7\.25 1V5\b/);
  });

  test('keeps the center open at a double crossing', () => {
    const html = render('```text\n   ║\n═══╬═══\n   ║\n```\n');

    expect(html).toMatch(/\bM0 2\.875H6\.75\b/);
    expect(html).toMatch(/\bM7\.25 2\.875H14\b/);
    expect(html).toMatch(/\bM6\.75 0V2\.875\b/);
    expect(html).toMatch(/\bM6\.75 3\.125V6\b/);
  });

  test.each(Array.from('═║╒╓╔╕╖╗╘╙╚╛╜╝╞╟╠╡╢╣╤╥╦╧╨╩╪╫╬'))(
    'draws an overlay for the surveyed glyph %s',
    (glyph) => {
      const html = render(`\`\`\`text\n──\n${glyph}\n\`\`\`\n`);

      expect(html).toContain(
        `<span class="markdown-reader-box-text">${glyph}</span>`,
      );
      expect(html).toMatch(/\bM[\d.]+ [2-4][\d.]*[HV][\d.]+/);
    },
  );

  test.each([
    '  ┌─────┐\n  │ <&> │\n  └─────┘\n',
    '  ╔═════╗\n  ║ <&> ║\n  ╚═════╝\n',
  ])(
    'keeps the original diagram text, including spaces and HTML literals',
    (diagram) => {
      const {document} = new Window();
      document.body.innerHTML = render(`\`\`\`\n${diagram}\`\`\`\n`);

      expect(document.querySelector('code')?.textContent).toBe(diagram);
      expect(document.querySelector('code svg')).not.toBeNull();
    },
  );

  test.each([
    ['a language fence', '```python\n# ┌──┐\n```\n'],
    ['an indented code block', '    ┌──┐\n'],
    ['inline code', '`┌──┐`\n'],
    ['a block with mixed weights', '```text\n┌──┒\n```\n'],
    ['a block with dashed strokes', '```text\n┌──┄┐\n```\n'],
    ['a block with rounded corners', '```text\n╭──╮\n```\n'],
    ['a block without a repeated stroke', '```text\n┌─┐\n```\n'],
  ])('leaves box-drawing characters in %s as text', (_, source) => {
    expect(render(source)).toBe(new MarkdownIt({html: true}).render(source));
  });

  test('uses the GitHub flavor without `flavorOf`', () => {
    const source = 'Text.^[An inline note.]\n';

    expect(render(source)).toBe(new MarkdownIt({html: true}).render(source));
  });
});
