/**
 * @jest-environment jsdom
 */

import { escapeHtml, parseMarkdown } from '../../src/renderer/markdown-utils';

describe('escapeHtml', () => {
  it('should escape script tags', () => {
    const input = '<script>alert("XSS")</script>';
    const result = escapeHtml(input);
    expect(result).toBe('&lt;script&gt;alert("XSS")&lt;/script&gt;');
  });

  it('should escape HTML tags', () => {
    const input = '<div>Hello</div>';
    const result = escapeHtml(input);
    expect(result).toBe('&lt;div&gt;Hello&lt;/div&gt;');
  });

  it('should escape special characters', () => {
    const input = '<>&"\'';
    const result = escapeHtml(input);
    expect(result).toContain('&lt;');
    expect(result).toContain('&gt;');
  });

  it('should handle empty string', () => {
    const result = escapeHtml('');
    expect(result).toBe('');
  });

  it('should handle plain text without special characters', () => {
    const input = 'Hello World';
    const result = escapeHtml(input);
    expect(result).toBe('Hello World');
  });
});

describe('parseMarkdown', () => {
  describe('Headings', () => {
    it('should parse H1 headings', () => {
      const input = '# Heading 1';
      const result = parseMarkdown(input);
      expect(result).toBe('<h1>Heading 1</h1>');
    });

    it('should parse H2 headings', () => {
      const input = '## Heading 2';
      const result = parseMarkdown(input);
      expect(result).toBe('<h2>Heading 2</h2>');
    });

    it('should parse H3 headings', () => {
      const input = '### Heading 3';
      const result = parseMarkdown(input);
      expect(result).toBe('<h3>Heading 3</h3>');
    });

    it('should parse multiple headings', () => {
      const input = '# H1\n## H2\n### H3';
      const result = parseMarkdown(input);
      expect(result).toContain('<h1>H1</h1>');
      expect(result).toContain('<h2>H2</h2>');
      expect(result).toContain('<h3>H3</h3>');
    });
  });

  describe('Emphasis', () => {
    it('should parse bold text', () => {
      const input = '**bold text**';
      const result = parseMarkdown(input);
      expect(result).toBe('<strong>bold text</strong>');
    });

    it('should parse italic text', () => {
      const input = '*italic text*';
      const result = parseMarkdown(input);
      expect(result).toBe('<em>italic text</em>');
    });

    it('should parse multiple bold blocks on same line', () => {
      const input = '**bold1** normal **bold2**';
      const result = parseMarkdown(input);
      expect(result).toBe('<strong>bold1</strong> normal <strong>bold2</strong>');
    });

    it('should parse multiple italic blocks on same line', () => {
      const input = '*italic1* normal *italic2*';
      const result = parseMarkdown(input);
      expect(result).toBe('<em>italic1</em> normal <em>italic2</em>');
    });

    it('should parse mixed bold and italic', () => {
      const input = '**bold** and *italic*';
      const result = parseMarkdown(input);
      expect(result).toContain('<strong>bold</strong>');
      expect(result).toContain('<em>italic</em>');
    });
  });

  describe('Line breaks', () => {
    it('should convert newlines to br tags', () => {
      const input = 'line 1\nline 2';
      const result = parseMarkdown(input);
      expect(result).toContain('<br>');
    });

    it('should handle multiple line breaks', () => {
      const input = 'line 1\nline 2\nline 3';
      const result = parseMarkdown(input);
      const brCount = (result.match(/<br>/g) || []).length;
      expect(brCount).toBe(2);
    });
  });

  describe('XSS Protection', () => {
    it('should escape HTML in markdown content', () => {
      const input = '<script>alert("XSS")</script>';
      const result = parseMarkdown(input);
      expect(result).not.toContain('<script>');
      expect(result).toContain('&lt;script&gt;');
    });

    it('should escape HTML even with markdown syntax', () => {
      const input = '**<script>alert("XSS")</script>**';
      const result = parseMarkdown(input);
      expect(result).not.toContain('<script>');
      expect(result).toContain('&lt;script&gt;');
      expect(result).toContain('<strong>');
    });

    it('should escape onclick attributes to prevent execution', () => {
      const input = '<div onclick="alert(1)">Click me</div>';
      const result = parseMarkdown(input);
      // The attribute is escaped, making it safe (not executable)
      expect(result).toContain('&lt;div');
      expect(result).toContain('&gt;');
      // Should not contain executable HTML
      expect(result).not.toContain('<div onclick');
    });
  });

  describe('Complex scenarios', () => {
    it('should handle mixed content', () => {
      const input = '# Title\n**Bold** and *italic*\nNew line';
      const result = parseMarkdown(input);
      expect(result).toContain('<h1>Title</h1>');
      expect(result).toContain('<strong>Bold</strong>');
      expect(result).toContain('<em>italic</em>');
      expect(result).toContain('<br>');
    });

    it('should handle empty string', () => {
      const result = parseMarkdown('');
      expect(result).toBe('');
    });

    it('should handle text without markdown', () => {
      const input = 'Just plain text';
      const result = parseMarkdown(input);
      expect(result).toBe('Just plain text');
    });

    it('should handle incomplete markdown syntax', () => {
      const input = '**not closed';
      const result = parseMarkdown(input);
      // Should not crash, should return the text as-is (escaped)
      expect(result).toBeTruthy();
    });

    it('should handle nested asterisks correctly', () => {
      const input = '**bold with * asterisk**';
      const result = parseMarkdown(input);
      // Should handle the bold properly without breaking
      expect(result).toContain('<strong>');
    });
  });

  describe('Edge cases', () => {
    it('should handle multiple consecutive emphasis markers', () => {
      const input = '****';
      const result = parseMarkdown(input);
      expect(result).toBeTruthy();
    });

    it('should handle headings with special characters', () => {
      const input = '# Heading with <>&"';
      const result = parseMarkdown(input);
      expect(result).toContain('<h1>');
      expect(result).toContain('&lt;');
      expect(result).toContain('&gt;');
    });

    it('should handle very long text', () => {
      const input = 'a'.repeat(10000);
      const result = parseMarkdown(input);
      expect(result.length).toBeGreaterThan(0);
    });
  });
});
