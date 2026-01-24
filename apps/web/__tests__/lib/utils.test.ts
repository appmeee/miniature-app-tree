import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  cn,
  getBaseUrl,
  htmlToText,
  decodeHtmlEntities,
  isHtmlContent,
  sanitizeHtmlContent,
} from '@/lib/utils';

// ============================================================================
// cn() - CLASS NAME UTILITY TESTS
// ============================================================================

describe('cn()', () => {
  describe('Basic Class Merging', () => {
    it('should merge multiple class names', () => {
      expect(cn('foo', 'bar')).toBe('foo bar');
    });

    it('should handle single class name', () => {
      expect(cn('foo')).toBe('foo');
    });

    it('should handle empty input', () => {
      expect(cn()).toBe('');
    });

    it('should handle empty string input', () => {
      expect(cn('')).toBe('');
    });

    it('should filter out falsy values', () => {
      expect(cn('foo', null, undefined, 'bar')).toBe('foo bar');
    });

    it('should filter out false boolean', () => {
      expect(cn('foo', false, 'bar')).toBe('foo bar');
    });

    it('should handle array of classes', () => {
      expect(cn(['foo', 'bar'])).toBe('foo bar');
    });

    it('should handle nested arrays', () => {
      expect(cn(['foo', ['bar', 'baz']])).toBe('foo bar baz');
    });

    it('should handle object syntax', () => {
      expect(cn({ foo: true, bar: false, baz: true })).toBe('foo baz');
    });

    it('should handle mixed array and object', () => {
      expect(cn('foo', { bar: true, baz: false }, 'qux')).toBe('foo bar qux');
    });
  });

  describe('Tailwind Merge Behavior', () => {
    it('should merge conflicting padding classes', () => {
      expect(cn('p-4', 'p-2')).toBe('p-2');
    });

    it('should merge conflicting margin classes', () => {
      expect(cn('m-4', 'm-2')).toBe('m-2');
    });

    it('should merge conflicting text size classes', () => {
      expect(cn('text-sm', 'text-lg')).toBe('text-lg');
    });

    it('should merge conflicting text color classes', () => {
      expect(cn('text-red-500', 'text-blue-500')).toBe('text-blue-500');
    });

    it('should merge conflicting background classes', () => {
      expect(cn('bg-red-500', 'bg-blue-500')).toBe('bg-blue-500');
    });

    it('should merge conflicting width classes', () => {
      expect(cn('w-4', 'w-8')).toBe('w-8');
    });

    it('should merge conflicting height classes', () => {
      expect(cn('h-4', 'h-8')).toBe('h-8');
    });

    it('should merge conflicting flex classes', () => {
      expect(cn('flex-row', 'flex-col')).toBe('flex-col');
    });

    it('should merge conflicting justify classes', () => {
      expect(cn('justify-start', 'justify-center')).toBe('justify-center');
    });

    it('should merge conflicting items classes', () => {
      expect(cn('items-start', 'items-center')).toBe('items-center');
    });

    it('should merge conflicting rounded classes', () => {
      expect(cn('rounded-sm', 'rounded-lg')).toBe('rounded-lg');
    });

    it('should merge conflicting font weight classes', () => {
      expect(cn('font-normal', 'font-bold')).toBe('font-bold');
    });

    it('should keep non-conflicting classes', () => {
      expect(cn('p-4', 'm-2', 'text-sm')).toBe('p-4 m-2 text-sm');
    });

    it('should merge conflicting border classes', () => {
      expect(cn('border-2', 'border-4')).toBe('border-4');
    });

    it('should merge conflicting border color classes', () => {
      expect(cn('border-red-500', 'border-blue-500')).toBe('border-blue-500');
    });
  });

  describe('Responsive Prefixes', () => {
    it('should keep different responsive prefixes', () => {
      expect(cn('p-4', 'md:p-6', 'lg:p-8')).toBe('p-4 md:p-6 lg:p-8');
    });

    it('should merge same responsive prefix conflicts', () => {
      expect(cn('md:p-4', 'md:p-6')).toBe('md:p-6');
    });

    it('should handle hover prefix', () => {
      expect(cn('hover:bg-red-500', 'hover:bg-blue-500')).toBe('hover:bg-blue-500');
    });

    it('should keep different state prefixes', () => {
      expect(cn('hover:bg-red-500', 'focus:bg-blue-500')).toBe('hover:bg-red-500 focus:bg-blue-500');
    });

    it('should handle dark mode prefix', () => {
      expect(cn('dark:bg-gray-800', 'dark:bg-gray-900')).toBe('dark:bg-gray-900');
    });
  });

  describe('Edge Cases', () => {
    it('should handle whitespace in class names', () => {
      expect(cn('  foo  ', '  bar  ')).toBe('foo bar');
    });

    it('should handle duplicate classes', () => {
      // tailwind-merge preserves duplicate non-conflicting classes
      expect(cn('foo', 'foo')).toBe('foo foo');
    });

    it('should handle many classes', () => {
      const result = cn(
        'flex',
        'items-center',
        'justify-center',
        'p-4',
        'm-2',
        'bg-blue-500',
        'text-white',
        'rounded-lg',
        'shadow-md',
        'hover:bg-blue-600'
      );
      expect(result).toBe('flex items-center justify-center p-4 m-2 bg-blue-500 text-white rounded-lg shadow-md hover:bg-blue-600');
    });

    it('should handle conditional classes with ternary', () => {
      const isActive = true;
      expect(cn('base', isActive ? 'active' : 'inactive')).toBe('base active');
    });

    it('should handle conditional classes with && operator', () => {
      const showBorder = true;
      expect(cn('base', showBorder && 'border')).toBe('base border');
    });

    it('should handle number 0 as falsy', () => {
      expect(cn('foo', 0 as unknown as string, 'bar')).toBe('foo bar');
    });

    it('should handle arbitrary values', () => {
      expect(cn('w-[100px]', 'h-[50px]')).toBe('w-[100px] h-[50px]');
    });

    it('should merge arbitrary width values', () => {
      expect(cn('w-[100px]', 'w-[200px]')).toBe('w-[200px]');
    });
  });
});

// ============================================================================
// getBaseUrl() TESTS
// ============================================================================

describe('getBaseUrl()', () => {
  const originalWindow = global.window;
  const originalEnv = process.env.NEXTAUTH_URL;

  afterEach(() => {
    // Restore window
    if (originalWindow === undefined) {
      // @ts-expect-error - intentionally deleting for testing
      delete global.window;
    } else {
      global.window = originalWindow;
    }
    // Restore env
    if (originalEnv !== undefined) {
      process.env.NEXTAUTH_URL = originalEnv;
    } else {
      delete process.env.NEXTAUTH_URL;
    }
  });

  describe('Server-side Behavior', () => {
    beforeEach(() => {
      // @ts-expect-error - intentionally deleting for testing
      delete global.window;
    });

    it('should return NEXTAUTH_URL when set on server', () => {
      process.env.NEXTAUTH_URL = 'https://production.example.com';
      expect(getBaseUrl()).toBe('https://production.example.com');
    });

    it('should return default local URL when NEXTAUTH_URL not set', () => {
      delete process.env.NEXTAUTH_URL;
      expect(getBaseUrl()).toBe('https://local.appmeee.com:3000');
    });

    it('should handle empty NEXTAUTH_URL as falsy', () => {
      process.env.NEXTAUTH_URL = '';
      expect(getBaseUrl()).toBe('https://local.appmeee.com:3000');
    });
  });

  describe('Client-side Behavior', () => {
    it('should return window.location.origin on client', () => {
      global.window = {
        location: { origin: 'https://app.example.com' },
      } as unknown as Window & typeof globalThis;

      expect(getBaseUrl()).toBe('https://app.example.com');
    });

    it('should return localhost origin on client', () => {
      global.window = {
        location: { origin: 'http://localhost:3000' },
      } as unknown as Window & typeof globalThis;

      expect(getBaseUrl()).toBe('http://localhost:3000');
    });
  });
});

// ============================================================================
// htmlToText() TESTS
// ============================================================================

describe('htmlToText()', () => {
  describe('Basic Conversion', () => {
    it('should return empty string for empty input', () => {
      expect(htmlToText('')).toBe('');
    });

    it('should return empty string for null input', () => {
      expect(htmlToText(null as unknown as string)).toBe('');
    });

    it('should return empty string for undefined input', () => {
      expect(htmlToText(undefined as unknown as string)).toBe('');
    });

    it('should strip simple HTML tags', () => {
      expect(htmlToText('<p>Hello World</p>')).toBe('Hello World');
    });

    it('should strip multiple paragraph tags', () => {
      // DOMPurify strips tags but may not add spaces between them
      const result = htmlToText('<p>First</p><p>Second</p>');
      expect(result).toContain('First');
      expect(result).toContain('Second');
    });

    it('should strip div tags', () => {
      expect(htmlToText('<div>Content</div>')).toBe('Content');
    });

    it('should strip nested tags', () => {
      expect(htmlToText('<div><span><strong>Bold</strong></span></div>')).toBe('Bold');
    });

    it('should strip br tags', () => {
      const result = htmlToText('Line 1<br>Line 2');
      expect(result).toContain('Line 1');
      expect(result).toContain('Line 2');
    });

    it('should strip self-closing br tags', () => {
      const result = htmlToText('Line 1<br/>Line 2');
      expect(result).toContain('Line 1');
      expect(result).toContain('Line 2');
    });

    it('should strip anchor tags', () => {
      expect(htmlToText('<a href="https://example.com">Link</a>')).toBe('Link');
    });

    it('should strip image tags', () => {
      expect(htmlToText('Text <img src="image.png" alt="Image"> More')).toBe('Text More');
    });
  });

  describe('Script and Style Removal', () => {
    it('should remove script tags and content', () => {
      expect(htmlToText('<script>alert("xss")</script>Hello')).toBe('Hello');
    });

    it('should remove inline script content', () => {
      expect(htmlToText('<script type="text/javascript">var x = 1;</script>Text')).toBe('Text');
    });

    it('should remove style tags and content', () => {
      expect(htmlToText('<style>.foo { color: red; }</style>Hello')).toBe('Hello');
    });

    it('should remove multiple script tags', () => {
      expect(htmlToText('<script>a()</script>Text<script>b()</script>')).toBe('Text');
    });
  });

  describe('HTML Entity Decoding', () => {
    it('should decode &nbsp;', () => {
      expect(htmlToText('Hello&nbsp;World')).toBe('Hello World');
    });

    it('should decode &amp;', () => {
      expect(htmlToText('Tom &amp; Jerry')).toBe('Tom & Jerry');
    });

    it('should decode &lt;', () => {
      expect(htmlToText('1 &lt; 2')).toBe('1 < 2');
    });

    it('should decode &gt;', () => {
      expect(htmlToText('2 &gt; 1')).toBe('2 > 1');
    });

    it('should decode &quot;', () => {
      expect(htmlToText('&quot;quoted&quot;')).toBe('"quoted"');
    });

    it('should decode &#39; (apostrophe)', () => {
      expect(htmlToText('it&#39;s')).toBe("it's");
    });

    it('should decode multiple entities', () => {
      expect(htmlToText('&lt;div&gt; &amp; &quot;test&quot;')).toBe('<div> & "test"');
    });
  });

  describe('Whitespace Handling', () => {
    it('should collapse multiple spaces', () => {
      expect(htmlToText('Hello    World')).toBe('Hello World');
    });

    it('should collapse newlines', () => {
      expect(htmlToText('Hello\n\nWorld')).toBe('Hello World');
    });

    it('should collapse tabs', () => {
      expect(htmlToText('Hello\t\tWorld')).toBe('Hello World');
    });

    it('should trim leading whitespace', () => {
      expect(htmlToText('   Hello World')).toBe('Hello World');
    });

    it('should trim trailing whitespace', () => {
      expect(htmlToText('Hello World   ')).toBe('Hello World');
    });

    it('should handle mixed whitespace', () => {
      expect(htmlToText('  Hello  \n  World  \t  ')).toBe('Hello World');
    });
  });

  describe('Truncation', () => {
    it('should truncate to maxLength', () => {
      expect(htmlToText('Hello World', 5)).toBe('Hello...');
    });

    it('should not truncate if text is shorter than maxLength', () => {
      expect(htmlToText('Hello', 10)).toBe('Hello');
    });

    it('should handle exact maxLength', () => {
      expect(htmlToText('Hello', 5)).toBe('Hello');
    });

    it('should truncate HTML content after stripping tags', () => {
      expect(htmlToText('<p>Hello World</p>', 5)).toBe('Hello...');
    });

    it('should handle maxLength of 0', () => {
      expect(htmlToText('Hello', 0)).toBe('Hello');
    });

    it('should handle maxLength of 1', () => {
      expect(htmlToText('Hello', 1)).toBe('H...');
    });

    it('should truncate long text', () => {
      const longText = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.';
      expect(htmlToText(longText, 20)).toBe('Lorem ipsum dolor si...');
    });
  });

  describe('Complex HTML', () => {
    it('should handle email-like HTML structure', () => {
      const html = `
        <html>
          <head><style>.foo { color: red; }</style></head>
          <body>
            <div class="container">
              <p>Hello,</p>
              <p>This is a test email.</p>
              <p>Best regards,<br>Test</p>
            </div>
          </body>
        </html>
      `;
      const result = htmlToText(html);
      expect(result).toContain('Hello');
      expect(result).toContain('test email');
      expect(result).toContain('Best regards');
    });

    it('should handle table content', () => {
      const html = '<table><tr><td>Cell 1</td><td>Cell 2</td></tr></table>';
      expect(htmlToText(html)).toBe('Cell 1 Cell 2');
    });

    it('should handle list content', () => {
      const html = '<ul><li>Item 1</li><li>Item 2</li></ul>';
      expect(htmlToText(html)).toBe('Item 1 Item 2');
    });

    it('should handle heading tags', () => {
      const html = '<h1>Title</h1><h2>Subtitle</h2><p>Content</p>';
      expect(htmlToText(html)).toBe('Title Subtitle Content');
    });
  });
});

// ============================================================================
// decodeHtmlEntities() TESTS
// ============================================================================

describe('decodeHtmlEntities()', () => {
  describe('Empty Input Handling', () => {
    it('should return empty string for empty input', () => {
      expect(decodeHtmlEntities('')).toBe('');
    });

    it('should return empty string for null input', () => {
      expect(decodeHtmlEntities(null as unknown as string)).toBe('');
    });

    it('should return empty string for undefined input', () => {
      expect(decodeHtmlEntities(undefined as unknown as string)).toBe('');
    });
  });

  describe('Named Entities', () => {
    it('should decode &lt;', () => {
      expect(decodeHtmlEntities('&lt;')).toBe('<');
    });

    it('should decode &gt;', () => {
      expect(decodeHtmlEntities('&gt;')).toBe('>');
    });

    it('should decode &amp;', () => {
      expect(decodeHtmlEntities('&amp;')).toBe('&');
    });

    it('should decode &quot;', () => {
      expect(decodeHtmlEntities('&quot;')).toBe('"');
    });

    it('should decode &#39;', () => {
      expect(decodeHtmlEntities('&#39;')).toBe("'");
    });

    it('should decode &nbsp;', () => {
      expect(decodeHtmlEntities('&nbsp;')).toBe(' ');
    });

    it('should decode case-insensitive entities', () => {
      expect(decodeHtmlEntities('&LT;&GT;&AMP;&NBSP;')).toBe('< > & ');
    });
  });

  describe('Numeric Entities', () => {
    it('should decode decimal numeric entities', () => {
      expect(decodeHtmlEntities('&#60;')).toBe('<');
    });

    it('should decode hexadecimal numeric entities (lowercase)', () => {
      expect(decodeHtmlEntities('&#x3c;')).toBe('<');
    });

    it('should decode hexadecimal numeric entities (uppercase)', () => {
      expect(decodeHtmlEntities('&#x3C;')).toBe('<');
    });

    it('should decode multiple numeric entities', () => {
      expect(decodeHtmlEntities('&#72;&#101;&#108;&#108;&#111;')).toBe('Hello');
    });

    it('should decode special characters via numeric entity', () => {
      expect(decodeHtmlEntities('&#8217;')).toBe('\u2019'); // Right single quotation mark
    });
  });

  describe('Mixed Content', () => {
    it('should decode mixed entities and text', () => {
      expect(decodeHtmlEntities('Hello &amp; World')).toBe('Hello & World');
    });

    it('should decode multiple different entities', () => {
      expect(decodeHtmlEntities('&lt;p&gt;Hello&lt;/p&gt;')).toBe('<p>Hello</p>');
    });

    it('should preserve non-entity text', () => {
      expect(decodeHtmlEntities('Hello World')).toBe('Hello World');
    });

    it('should handle incomplete entities', () => {
      expect(decodeHtmlEntities('Hello & World')).toBe('Hello & World');
    });
  });
});

// ============================================================================
// isHtmlContent() TESTS
// ============================================================================

describe('isHtmlContent()', () => {
  describe('Empty/Invalid Input', () => {
    it('should return false for empty string', () => {
      expect(isHtmlContent('')).toBe(false);
    });

    it('should return false for null input', () => {
      expect(isHtmlContent(null as unknown as string)).toBe(false);
    });

    it('should return false for undefined input', () => {
      expect(isHtmlContent(undefined as unknown as string)).toBe(false);
    });

    it('should return false for non-string input', () => {
      expect(isHtmlContent(123 as unknown as string)).toBe(false);
    });

    it('should return false for whitespace only', () => {
      expect(isHtmlContent('   ')).toBe(false);
    });
  });

  describe('DOCTYPE Detection', () => {
    it('should detect HTML5 DOCTYPE', () => {
      expect(isHtmlContent('<!DOCTYPE html>')).toBe(true);
    });

    it('should detect HTML4 DOCTYPE', () => {
      expect(isHtmlContent('<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 4.01//EN">')).toBe(true);
    });

    it('should detect XHTML DOCTYPE', () => {
      expect(isHtmlContent('<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Strict//EN">')).toBe(true);
    });
  });

  describe('HTML Tag Detection', () => {
    it('should detect <html> tag', () => {
      expect(isHtmlContent('<html><body>Content</body></html>')).toBe(true);
    });

    it('should detect <body> tag', () => {
      expect(isHtmlContent('<body>Content</body>')).toBe(true);
    });

    it('should detect <head> tag', () => {
      expect(isHtmlContent('<head><title>Title</title></head>')).toBe(true);
    });

    it('should detect <div> tag', () => {
      expect(isHtmlContent('<div>Content</div>')).toBe(true);
    });

    it('should detect <div> with attributes', () => {
      expect(isHtmlContent('<div class="container">Content</div>')).toBe(true);
    });

    it('should detect <div dir="auto">', () => {
      expect(isHtmlContent('<div dir="auto">Content</div>')).toBe(true);
    });

    it('should detect <span> tag', () => {
      expect(isHtmlContent('<span>Content</span>')).toBe(true);
    });

    it('should detect <p> tag', () => {
      expect(isHtmlContent('<p>Paragraph</p>')).toBe(true);
    });

    it('should detect <p> with attributes', () => {
      expect(isHtmlContent('<p style="color: red;">Paragraph</p>')).toBe(true);
    });

    it('should detect <br> tag', () => {
      expect(isHtmlContent('Line 1<br>Line 2')).toBe(true);
    });

    it('should detect <br/> self-closing tag', () => {
      expect(isHtmlContent('Line 1<br/>Line 2')).toBe(true);
    });

    it('should detect <br /> self-closing tag with space', () => {
      expect(isHtmlContent('Line 1<br />Line 2')).toBe(true);
    });

    it('should detect <img> tag', () => {
      expect(isHtmlContent('<img src="image.png">')).toBe(true);
    });

    it('should detect <a href> tag', () => {
      expect(isHtmlContent('<a href="https://example.com">Link</a>')).toBe(true);
    });

    it('should detect <style> tag', () => {
      expect(isHtmlContent('<style>.foo { color: red; }</style>')).toBe(true);
    });

    it('should detect <blockquote> tag', () => {
      expect(isHtmlContent('<blockquote>Quote</blockquote>')).toBe(true);
    });

    it('should detect <ul> tag', () => {
      expect(isHtmlContent('<ul><li>Item</li></ul>')).toBe(true);
    });

    it('should detect <ol> tag', () => {
      expect(isHtmlContent('<ol><li>Item</li></ol>')).toBe(true);
    });

    it('should detect <table> tag', () => {
      expect(isHtmlContent('<table><tr><td>Cell</td></tr></table>')).toBe(true);
    });
  });

  describe('Closing Tag Detection', () => {
    it('should detect </div>', () => {
      expect(isHtmlContent('Content</div>')).toBe(true);
    });

    it('should detect </p>', () => {
      expect(isHtmlContent('Content</p>')).toBe(true);
    });

    it('should detect </span>', () => {
      expect(isHtmlContent('Content</span>')).toBe(true);
    });

    it('should detect </a>', () => {
      expect(isHtmlContent('Link</a>')).toBe(true);
    });

    it('should detect </table>', () => {
      expect(isHtmlContent('</table>')).toBe(true);
    });
  });

  describe('Gmail-specific Detection', () => {
    it('should detect Gmail class in double quotes', () => {
      expect(isHtmlContent('<div class="gmail_quote">Quoted text</div>')).toBe(true);
    });

    it('should detect Gmail class in single quotes', () => {
      expect(isHtmlContent("<div class='gmail_default'>Text</div>")).toBe(true);
    });

    it('should detect Gmail signature class', () => {
      expect(isHtmlContent('<div class="gmail_signature">Signature</div>')).toBe(true);
    });
  });

  describe('HTML-Encoded Content Detection', () => {
    it('should detect HTML-encoded content with &lt;html&gt;', () => {
      expect(isHtmlContent('&lt;html&gt;&lt;body&gt;Content&lt;/body&gt;&lt;/html&gt;')).toBe(true);
    });

    it('should detect HTML-encoded div', () => {
      expect(isHtmlContent('&lt;div&gt;Content&lt;/div&gt;')).toBe(true);
    });

    it('should detect HTML-encoded with mixed entities', () => {
      expect(isHtmlContent('&lt;p&gt;Hello &amp; World&lt;/p&gt;')).toBe(true);
    });
  });

  describe('Non-HTML Content', () => {
    it('should return false for plain text', () => {
      expect(isHtmlContent('Hello World')).toBe(false);
    });

    it('should return false for text with less than/greater than math', () => {
      expect(isHtmlContent('1 < 2 and 3 > 2')).toBe(false);
    });

    it('should return false for JSON-like content', () => {
      expect(isHtmlContent('{"key": "value"}')).toBe(false);
    });

    it('should return false for markdown', () => {
      expect(isHtmlContent('# Heading\n\n**Bold text**')).toBe(false);
    });

    it('should return false for code snippets', () => {
      expect(isHtmlContent('function foo() { return bar; }')).toBe(false);
    });

    it('should return false for URLs', () => {
      expect(isHtmlContent('https://example.com/path?query=value')).toBe(false);
    });
  });

  describe('Edge Cases', () => {
    it('should detect content starting with valid tag', () => {
      expect(isHtmlContent('<div>Content')).toBe(true);
    });

    it('should return false for random angle brackets', () => {
      expect(isHtmlContent('< random text >')).toBe(false);
    });

    it('should return false for arrow notation', () => {
      expect(isHtmlContent('a -> b -> c')).toBe(false);
    });

    it('should return false for XML processing instruction', () => {
      expect(isHtmlContent('<?xml version="1.0"?>')).toBe(false);
    });

    it('should handle content with leading whitespace', () => {
      expect(isHtmlContent('  <div>Content</div>')).toBe(true);
    });

    it('should handle content with newlines', () => {
      expect(isHtmlContent('\n\n<div>Content</div>\n\n')).toBe(true);
    });
  });
});

// ============================================================================
// sanitizeHtmlContent() TESTS
// ============================================================================

describe('sanitizeHtmlContent()', () => {
  describe('Empty Input Handling', () => {
    it('should return empty string for empty input', () => {
      expect(sanitizeHtmlContent('')).toBe('');
    });

    it('should return empty string for null input', () => {
      expect(sanitizeHtmlContent(null as unknown as string)).toBe('');
    });

    it('should return empty string for undefined input', () => {
      expect(sanitizeHtmlContent(undefined as unknown as string)).toBe('');
    });
  });

  describe('Allowed Tags', () => {
    it('should allow <p> tags', () => {
      const result = sanitizeHtmlContent('<p>Paragraph</p>');
      expect(result).toContain('<p>');
      expect(result).toContain('</p>');
    });

    it('should allow <div> tags', () => {
      const result = sanitizeHtmlContent('<div>Content</div>');
      expect(result).toContain('<div>');
    });

    it('should allow <span> tags', () => {
      const result = sanitizeHtmlContent('<span>Text</span>');
      expect(result).toContain('<span>');
    });

    it('should allow <strong> tags', () => {
      const result = sanitizeHtmlContent('<strong>Bold</strong>');
      expect(result).toContain('<strong>');
    });

    it('should allow <em> tags', () => {
      const result = sanitizeHtmlContent('<em>Italic</em>');
      expect(result).toContain('<em>');
    });

    it('should allow <b> tags', () => {
      const result = sanitizeHtmlContent('<b>Bold</b>');
      expect(result).toContain('<b>');
    });

    it('should allow <i> tags', () => {
      const result = sanitizeHtmlContent('<i>Italic</i>');
      expect(result).toContain('<i>');
    });

    it('should allow <u> tags', () => {
      const result = sanitizeHtmlContent('<u>Underline</u>');
      expect(result).toContain('<u>');
    });

    it('should allow <a> tags', () => {
      const result = sanitizeHtmlContent('<a href="https://example.com">Link</a>');
      expect(result).toContain('<a');
      expect(result).toContain('href');
    });

    it('should allow <img> tags', () => {
      const result = sanitizeHtmlContent('<img src="image.png" alt="Image">');
      expect(result).toContain('<img');
    });

    it('should allow <br> tags', () => {
      const result = sanitizeHtmlContent('Line 1<br>Line 2');
      expect(result).toContain('<br');
    });

    it('should allow <hr> tags', () => {
      const result = sanitizeHtmlContent('<hr>');
      expect(result).toContain('<hr');
    });

    it('should allow heading tags', () => {
      const result = sanitizeHtmlContent('<h1>Title</h1><h2>Subtitle</h2>');
      expect(result).toContain('<h1>');
      expect(result).toContain('<h2>');
    });

    it('should allow <ul> and <li> tags', () => {
      const result = sanitizeHtmlContent('<ul><li>Item</li></ul>');
      expect(result).toContain('<ul>');
      expect(result).toContain('<li>');
    });

    it('should allow <ol> and <li> tags', () => {
      const result = sanitizeHtmlContent('<ol><li>Item</li></ol>');
      expect(result).toContain('<ol>');
    });

    it('should allow <table> structure tags', () => {
      const result = sanitizeHtmlContent('<table><thead><tr><th>Header</th></tr></thead><tbody><tr><td>Cell</td></tr></tbody></table>');
      expect(result).toContain('<table>');
      expect(result).toContain('<thead>');
      expect(result).toContain('<tbody>');
      expect(result).toContain('<tr>');
      expect(result).toContain('<th>');
      expect(result).toContain('<td>');
    });

    it('should allow <blockquote> tags', () => {
      const result = sanitizeHtmlContent('<blockquote>Quote</blockquote>');
      expect(result).toContain('<blockquote>');
    });

    it('should allow <pre> tags', () => {
      const result = sanitizeHtmlContent('<pre>Code</pre>');
      expect(result).toContain('<pre>');
    });

    it('should allow <code> tags', () => {
      const result = sanitizeHtmlContent('<code>inline code</code>');
      expect(result).toContain('<code>');
    });

    it('should allow <center> tags', () => {
      const result = sanitizeHtmlContent('<center>Centered</center>');
      expect(result).toContain('<center>');
    });

    it('should allow <font> tags', () => {
      const result = sanitizeHtmlContent('<font color="red">Red text</font>');
      expect(result).toContain('<font');
    });
  });

  describe('Forbidden Tags', () => {
    it('should remove <script> tags', () => {
      const result = sanitizeHtmlContent('<script>alert("xss")</script>Hello');
      expect(result).not.toContain('<script');
      expect(result).not.toContain('alert');
    });

    it('should remove <iframe> tags', () => {
      const result = sanitizeHtmlContent('<iframe src="https://evil.com"></iframe>Content');
      expect(result).not.toContain('<iframe');
      expect(result).toContain('Content');
    });

    it('should remove <object> tags', () => {
      const result = sanitizeHtmlContent('<object data="malware.swf"></object>Safe');
      expect(result).not.toContain('<object');
    });

    it('should remove <embed> tags', () => {
      const result = sanitizeHtmlContent('<embed src="malware.swf">Safe');
      expect(result).not.toContain('<embed');
    });

    it('should remove <form> tags', () => {
      const result = sanitizeHtmlContent('<form action="/steal"><input type="text"></form>');
      expect(result).not.toContain('<form');
      expect(result).not.toContain('<input');
    });

    it('should remove <input> tags', () => {
      const result = sanitizeHtmlContent('<input type="hidden" value="secret">');
      expect(result).not.toContain('<input');
    });

    it('should remove <style> tags', () => {
      const result = sanitizeHtmlContent('<style>.evil { background: url(hack.js); }</style>Content');
      expect(result).not.toContain('<style');
      expect(result).toContain('Content');
    });
  });

  describe('Forbidden Attributes', () => {
    it('should remove onclick attribute', () => {
      const result = sanitizeHtmlContent('<div onclick="alert(1)">Click me</div>');
      expect(result).not.toContain('onclick');
    });

    it('should remove onerror attribute', () => {
      const result = sanitizeHtmlContent('<img src="x" onerror="alert(1)">');
      expect(result).not.toContain('onerror');
    });

    it('should remove onload attribute', () => {
      const result = sanitizeHtmlContent('<body onload="alert(1)">Content</body>');
      expect(result).not.toContain('onload');
    });

    it('should remove onmouseover attribute', () => {
      const result = sanitizeHtmlContent('<div onmouseover="alert(1)">Hover</div>');
      expect(result).not.toContain('onmouseover');
    });
  });

  describe('Allowed Attributes', () => {
    it('should keep href attribute', () => {
      const result = sanitizeHtmlContent('<a href="https://example.com">Link</a>');
      expect(result).toContain('href="https://example.com"');
    });

    it('should keep src attribute', () => {
      const result = sanitizeHtmlContent('<img src="image.png">');
      expect(result).toContain('src="image.png"');
    });

    it('should keep alt attribute', () => {
      const result = sanitizeHtmlContent('<img src="x" alt="Description">');
      expect(result).toContain('alt="Description"');
    });

    it('should keep title attribute', () => {
      const result = sanitizeHtmlContent('<a href="x" title="Tooltip">Link</a>');
      expect(result).toContain('title="Tooltip"');
    });

    it('should keep class attribute', () => {
      const result = sanitizeHtmlContent('<div class="container">Content</div>');
      expect(result).toContain('class="container"');
    });

    it('should keep align attribute', () => {
      const result = sanitizeHtmlContent('<div align="center">Centered</div>');
      expect(result).toContain('align="center"');
    });

    it('should keep valign attribute', () => {
      const result = sanitizeHtmlContent('<td valign="top">Cell</td>');
      expect(result).toContain('valign="top"');
    });

    it('should keep bgcolor attribute', () => {
      const result = sanitizeHtmlContent('<table bgcolor="#ffffff"><tr><td>Cell</td></tr></table>');
      expect(result).toContain('bgcolor="#ffffff"');
    });

    it('should keep color attribute', () => {
      const result = sanitizeHtmlContent('<font color="red">Red</font>');
      expect(result).toContain('color="red"');
    });

    it('should keep border attribute', () => {
      const result = sanitizeHtmlContent('<table border="1"><tr><td>Cell</td></tr></table>');
      expect(result).toContain('border="1"');
    });

    it('should keep cellpadding attribute', () => {
      const result = sanitizeHtmlContent('<table cellpadding="5"><tr><td>Cell</td></tr></table>');
      expect(result).toContain('cellpadding="5"');
    });

    it('should keep cellspacing attribute', () => {
      const result = sanitizeHtmlContent('<table cellspacing="0"><tr><td>Cell</td></tr></table>');
      expect(result).toContain('cellspacing="0"');
    });
  });

  describe('Style Attribute Filtering', () => {
    it('should keep non-width styles', () => {
      const result = sanitizeHtmlContent('<div style="color: red; font-size: 14px;">Text</div>');
      expect(result).toContain('color: red');
      expect(result).toContain('font-size: 14px');
    });

    it('should remove width style', () => {
      const result = sanitizeHtmlContent('<div style="width: 100px; color: red;">Text</div>');
      expect(result).not.toContain('width: 100px');
      expect(result).toContain('color: red');
    });

    it('should remove min-width style', () => {
      const result = sanitizeHtmlContent('<div style="min-width: 100px; padding: 10px;">Text</div>');
      expect(result).not.toContain('min-width');
      expect(result).toContain('padding');
    });

    it('should remove max-width style', () => {
      const result = sanitizeHtmlContent('<div style="max-width: 500px; margin: 10px;">Text</div>');
      expect(result).not.toContain('max-width');
      expect(result).toContain('margin');
    });

    it('should remove empty style attribute', () => {
      const result = sanitizeHtmlContent('<div style="width: 100px;">Text</div>');
      expect(result).not.toContain('style=""');
    });
  });

  describe('Link Handling', () => {
    it('should add target="_blank" to links', () => {
      const result = sanitizeHtmlContent('<a href="https://example.com">Link</a>');
      expect(result).toContain('target="_blank"');
    });

    it('should add rel="noopener noreferrer" to links', () => {
      const result = sanitizeHtmlContent('<a href="https://example.com">Link</a>');
      expect(result).toContain('rel="noopener noreferrer"');
    });

    it('should not duplicate target if already present', () => {
      const result = sanitizeHtmlContent('<a href="https://example.com" target="_self">Link</a>');
      // Should only have one target attribute
      const matches = result.match(/target=/g);
      expect(matches?.length).toBe(1);
    });
  });

  describe('Body Extraction', () => {
    it('should extract body content from full HTML', () => {
      const html = '<html><head><title>Test</title></head><body><p>Content</p></body></html>';
      const result = sanitizeHtmlContent(html);
      expect(result).toContain('<p>Content</p>');
      expect(result).not.toContain('<html');
      expect(result).not.toContain('<head');
      expect(result).not.toContain('<title');
    });

    it('should handle HTML without body tag', () => {
      const html = '<html><head></head><div>Content</div></html>';
      const result = sanitizeHtmlContent(html);
      expect(result).toContain('Content');
      expect(result).not.toContain('<html');
    });

    it('should remove DOCTYPE', () => {
      const html = '<!DOCTYPE html><html><body><p>Content</p></body></html>';
      const result = sanitizeHtmlContent(html);
      expect(result).not.toContain('DOCTYPE');
    });

    it('should handle body with attributes', () => {
      const html = '<body style="margin: 0;" class="email"><p>Content</p></body>';
      const result = sanitizeHtmlContent(html);
      expect(result).toContain('<p>Content</p>');
    });
  });

  describe('HTML-Encoded Content Handling', () => {
    it('should decode HTML-encoded content before sanitizing', () => {
      const encoded = '&lt;p&gt;Hello&lt;/p&gt;';
      const result = sanitizeHtmlContent(encoded);
      expect(result).toContain('<p>');
      expect(result).toContain('Hello');
    });

    it('should decode complex HTML-encoded email', () => {
      const encoded = '&lt;div&gt;&lt;p&gt;Hello &amp; World&lt;/p&gt;&lt;/div&gt;';
      const result = sanitizeHtmlContent(encoded);
      expect(result).toContain('<div>');
      expect(result).toContain('Hello');
    });
  });

  describe('Complex Email Content', () => {
    it('should sanitize Gmail-style email', () => {
      const html = `
        <div class="gmail_quote">
          <div dir="ltr">
            <p>Hello,</p>
            <p>This is a <strong>test</strong> email.</p>
          </div>
        </div>
      `;
      const result = sanitizeHtmlContent(html);
      expect(result).toContain('Hello');
      expect(result).toContain('<strong>test</strong>');
    });

    it('should sanitize Outlook-style email', () => {
      const html = `
        <table border="0" cellpadding="0" cellspacing="0" style="width: 600px;">
          <tr>
            <td>
              <p>Email content</p>
            </td>
          </tr>
        </table>
      `;
      const result = sanitizeHtmlContent(html);
      expect(result).toContain('<table');
      expect(result).toContain('Email content');
      expect(result).not.toContain('width: 600px');
    });

    it('should handle email with images', () => {
      const html = '<p>Check out this image:</p><img src="https://example.com/image.png" alt="Image">';
      const result = sanitizeHtmlContent(html);
      expect(result).toContain('<img');
      expect(result).toContain('src="https://example.com/image.png"');
    });

    it('should handle email with links', () => {
      const html = '<p>Visit <a href="https://example.com">our website</a> for more info.</p>';
      const result = sanitizeHtmlContent(html);
      expect(result).toContain('<a');
      expect(result).toContain('target="_blank"');
    });
  });

  describe('Security Edge Cases', () => {
    it('should handle javascript: protocol in href', () => {
      const html = '<a href="javascript:alert(1)">Click</a>';
      const result = sanitizeHtmlContent(html);
      expect(result).not.toContain('javascript:');
    });

    it('should handle data: protocol in src', () => {
      const html = '<img src="data:text/html,<script>alert(1)</script>">';
      const result = sanitizeHtmlContent(html);
      // DOMPurify may handle this differently - just ensure no script execution
      expect(result).not.toContain('<script>');
    });

    it('should handle nested script injection', () => {
      const html = '<div><scr<script>ipt>alert(1)</scr</script>ipt></div>';
      const result = sanitizeHtmlContent(html);
      expect(result).not.toContain('script');
    });

    it('should handle encoded script tags', () => {
      const html = '<div>&#60;script&#62;alert(1)&#60;/script&#62;</div>';
      const result = sanitizeHtmlContent(html);
      expect(result).not.toContain('<script');
    });

    it('should handle SVG with script', () => {
      const html = '<svg onload="alert(1)"><circle/></svg>';
      const result = sanitizeHtmlContent(html);
      expect(result).not.toContain('onload');
    });
  });
});

// ============================================================================
// INTEGRATION TESTS
// ============================================================================

describe('Integration Tests', () => {
  describe('cn() + Tailwind patterns', () => {
    it('should handle button variant pattern', () => {
      const baseClasses = 'px-4 py-2 rounded-md';
      const primaryVariant = 'bg-blue-500 text-white hover:bg-blue-600';
      const secondaryVariant = 'bg-gray-200 text-gray-800 hover:bg-gray-300';

      const primaryBtn = cn(baseClasses, primaryVariant);
      expect(primaryBtn).toContain('px-4');
      expect(primaryBtn).toContain('bg-blue-500');

      const secondaryBtn = cn(baseClasses, secondaryVariant);
      expect(secondaryBtn).toContain('bg-gray-200');
    });

    it('should handle size variant pattern', () => {
      const base = 'font-medium';
      const sm = 'text-sm px-2 py-1';
      const lg = 'text-lg px-4 py-2';

      expect(cn(base, sm)).toContain('text-sm');
      expect(cn(base, lg)).toContain('text-lg');
    });

    it('should handle disabled state pattern', () => {
      const base = 'bg-blue-500 text-white';
      const disabled = 'bg-gray-300 cursor-not-allowed opacity-50';

      const result = cn(base, disabled);
      expect(result).toContain('bg-gray-300');
      expect(result).toContain('cursor-not-allowed');
      expect(result).not.toContain('bg-blue-500');
    });
  });

  describe('HTML processing pipeline', () => {
    it('should detect, sanitize, and convert email HTML', () => {
      const emailHtml = `
        <html>
          <body>
            <div>
              <p>Hello <strong>World</strong>!</p>
              <a href="https://example.com">Click here</a>
            </div>
          </body>
        </html>
      `;

      // Step 1: Detect it's HTML
      expect(isHtmlContent(emailHtml)).toBe(true);

      // Step 2: Sanitize for safe rendering
      const sanitized = sanitizeHtmlContent(emailHtml);
      expect(sanitized).toContain('<p>');
      expect(sanitized).toContain('<strong>');
      expect(sanitized).toContain('target="_blank"');

      // Step 3: Convert to text for preview
      const text = htmlToText(emailHtml);
      expect(text).toContain('Hello');
      expect(text).toContain('World');
      expect(text).toContain('Click here');
    });

    it('should handle encoded HTML email', () => {
      const encodedHtml = '&lt;p&gt;Hello &amp; World&lt;/p&gt;';

      // Detect encoded HTML
      expect(isHtmlContent(encodedHtml)).toBe(true);

      // Sanitize (which decodes first)
      const sanitized = sanitizeHtmlContent(encodedHtml);
      expect(sanitized).toContain('<p>');
      expect(sanitized).toContain('Hello');

      // Convert to text
      const text = htmlToText(encodedHtml);
      expect(text).toBe('Hello & World');
    });

    it('should process malicious HTML safely', () => {
      const maliciousHtml = `
        <div onclick="stealData()">
          <script>document.cookie</script>
          <p>Safe content</p>
          <img src="x" onerror="alert(1)">
          <a href="javascript:void(0)">Link</a>
        </div>
      `;

      // Should detect as HTML
      expect(isHtmlContent(maliciousHtml)).toBe(true);

      // Sanitize should remove dangerous content
      const sanitized = sanitizeHtmlContent(maliciousHtml);
      expect(sanitized).not.toContain('onclick');
      expect(sanitized).not.toContain('<script>');
      expect(sanitized).not.toContain('onerror');
      expect(sanitized).not.toContain('javascript:');
      expect(sanitized).toContain('Safe content');

      // Text extraction should be safe
      const text = htmlToText(maliciousHtml);
      expect(text).toContain('Safe content');
      expect(text).not.toContain('stealData');
    });
  });

  describe('Entity decoding consistency', () => {
    it('should decode entities consistently across functions', () => {
      const htmlWithEntities = '<p>Tom &amp; Jerry &lt;3 cheese</p>';

      const decoded = decodeHtmlEntities('Tom &amp; Jerry &lt;3 cheese');
      expect(decoded).toBe('Tom & Jerry <3 cheese');

      const text = htmlToText(htmlWithEntities);
      expect(text).toBe('Tom & Jerry <3 cheese');
    });

    it('should handle all common HTML entities', () => {
      const entities = '&lt;&gt;&amp;&quot;&#39;&nbsp;';
      const decoded = decodeHtmlEntities(entities);
      expect(decoded).toBe('<>&"\' ');
    });
  });
});

// ============================================================================
// EDGE CASE TESTS
// ============================================================================

describe('Edge Cases', () => {
  describe('Very long content', () => {
    it('should handle very long HTML content', () => {
      const longContent = '<p>' + 'a'.repeat(10000) + '</p>';
      expect(() => htmlToText(longContent)).not.toThrow();
      expect(() => sanitizeHtmlContent(longContent)).not.toThrow();
    });

    it('should truncate very long text efficiently', () => {
      const longText = 'a'.repeat(10000);
      const truncated = htmlToText(longText, 100);
      expect(truncated.length).toBe(103); // 100 + '...'
    });
  });

  describe('Special characters', () => {
    it('should handle Unicode in class names', () => {
      expect(() => cn('class-\u4e2d\u6587')).not.toThrow();
    });

    it('should handle emoji in HTML', () => {
      const html = '<p>Hello World</p>';
      const text = htmlToText(html);
      expect(text).toBe('Hello World');
    });

    it('should handle RTL content', () => {
      const html = '<div dir="rtl"><p>Content</p></div>';
      const result = sanitizeHtmlContent(html);
      expect(result).toContain('Content');
    });
  });

  describe('Malformed HTML', () => {
    it('should handle unclosed tags', () => {
      const html = '<p>Unclosed paragraph';
      expect(() => htmlToText(html)).not.toThrow();
      expect(() => sanitizeHtmlContent(html)).not.toThrow();
    });

    it('should handle mismatched tags', () => {
      const html = '<p>Text</div>';
      expect(() => htmlToText(html)).not.toThrow();
      expect(() => sanitizeHtmlContent(html)).not.toThrow();
    });

    it('should handle deeply nested tags', () => {
      let html = '';
      for (let i = 0; i < 100; i++) {
        html += '<div>';
      }
      html += 'Content';
      for (let i = 0; i < 100; i++) {
        html += '</div>';
      }
      expect(() => sanitizeHtmlContent(html)).not.toThrow();
    });

    it('should handle empty tags', () => {
      const html = '<p></p><div></div><span></span>';
      expect(() => sanitizeHtmlContent(html)).not.toThrow();
    });
  });

  describe('Browser environment simulation', () => {
    const originalDocument = global.document;
    const originalWindow = global.window;

    afterEach(() => {
      global.document = originalDocument;
      global.window = originalWindow;
    });

    it('should use server-side fallback when window is undefined', () => {
      // @ts-expect-error - intentionally deleting for testing
      delete global.window;
      // @ts-expect-error - intentionally deleting for testing
      delete global.document;

      const html = '<p>Hello &amp; World</p>';
      const text = htmlToText(html);
      expect(text).toContain('Hello');
      expect(text).toContain('World');
    });

    it('should return false for isHtmlContent on server', () => {
      // @ts-expect-error - intentionally deleting for testing
      delete global.window;

      expect(isHtmlContent('<div>Content</div>')).toBe(false);
    });

    it('should return empty for sanitizeHtmlContent on server', () => {
      // @ts-expect-error - intentionally deleting for testing
      delete global.window;

      expect(sanitizeHtmlContent('<div>Content</div>')).toBe('');
    });
  });
});

// ============================================================================
// PERFORMANCE TESTS
// ============================================================================

describe('Performance', () => {
  it('should merge many classes quickly', () => {
    const classes = Array(100).fill('px-4 py-2 bg-blue-500');
    const start = performance.now();
    cn(...classes);
    const end = performance.now();
    expect(end - start).toBeLessThan(100); // Should complete in under 100ms
  });

  it('should process HTML quickly', () => {
    const html = '<div>' + '<p>Test paragraph with some content.</p>'.repeat(100) + '</div>';
    const start = performance.now();
    htmlToText(html);
    const end = performance.now();
    expect(end - start).toBeLessThan(100);
  });

  it('should sanitize HTML quickly', () => {
    const html = '<div>' + '<p>Test <strong>paragraph</strong> with <a href="#">link</a>.</p>'.repeat(100) + '</div>';
    const start = performance.now();
    sanitizeHtmlContent(html);
    const end = performance.now();
    expect(end - start).toBeLessThan(200);
  });
});
