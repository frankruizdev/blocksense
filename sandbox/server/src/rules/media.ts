import type { AuditIssue } from '../../../shared/types.js';
import { findAnchors, findTags, getAttr, hasAttr, setImageAlt } from '../html.js';
import type { ParsedBlock } from '../parser.js';
import { makeIssue, nearbyAlt } from './issue.js';

const WEAK_ALT = /^(image|photo|picture|img|untitled|screenshot|graphic|icon)$/i;
const FILENAME_ALT = /\.(png|jpe?g|gif|webp|svg)$/i;
const CAMERA_ALT = /^(img|dsc|pxl|photo)[_-]?\d+/i;

export function collectImageRules(blocks: ParsedBlock[]): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const block of blocks) {
    const images = findTags(block.innerHTML, 'img');
    images.forEach((tag, imageIndex) => {
      const suffix = images.length > 1 ? `-${imageIndex}` : '';
      const suggested = nearbyAlt(blocks, block);
      if (!hasAttr(tag, 'alt')) {
        issues.push(
          makeIssue(
            block,
            'image-missing-alt',
            'error',
            'accessibility',
            'Image is missing an alt attribute',
            'Content images need alt text so assistive technology can describe them.',
            setImageAlt(block.originalMarkup, suggested),
            true,
            suffix,
          ),
        );
        return;
      }
      const alt = (getAttr(tag, 'alt') ?? '').trim();
      if (!alt) {
        issues.push(
          makeIssue(
            block,
            'image-empty-alt',
            'warning',
            'accessibility',
            'Image alt text is empty',
            'Empty alt text marks an image as decorative. Add a specific description if the image carries meaning.',
            setImageAlt(block.originalMarkup, suggested),
            true,
            suffix,
          ),
        );
        return;
      }
      if (WEAK_ALT.test(alt) || FILENAME_ALT.test(alt) || CAMERA_ALT.test(alt) || alt.length < 4) {
        issues.push(
          makeIssue(
            block,
            'image-weak-alt',
            'warning',
            'accessibility',
            'Image alt text is too generic',
            'Replace filenames and words like "image" with a short description of what the picture shows.',
            setImageAlt(block.originalMarkup, suggested),
            true,
            suffix,
          ),
        );
      }
      if (!hasAttr(tag, 'width') || !hasAttr(tag, 'height')) {
        issues.push(
          makeIssue(
            block,
            'image-missing-dimensions',
            'info',
            'performance',
            'Image is missing width or height',
            'Width and height help the browser reserve space and reduce layout shift.',
            block.originalMarkup,
            false,
            suffix,
          ),
        );
      }
    });
  }
  return issues;
}

function isMalformedHref(href: string): boolean {
  if (!href || href === '#' || href === 'http://' || href === 'https://') {
    return true;
  }
  if (/^javascript:/i.test(href)) {
    return true;
  }
  if (/^(https?:\/\/|\/|#|mailto:|tel:)/i.test(href)) {
    return false;
  }
  return true;
}

export function collectLinkRules(blocks: ParsedBlock[]): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const block of blocks) {
    const anchors = findAnchors(block.innerHTML);
    anchors.forEach((anchor, linkIndex) => {
      const suffix = anchors.length > 1 ? `-${linkIndex}` : '';
      if (!anchor.text) {
        issues.push(
          makeIssue(
            block,
            'link-empty-text',
            'error',
            'accessibility',
            'Link has no accessible name',
            'Links need visible text or an accessible name so people know where they go.',
            block.originalMarkup.replace(anchor.tag, `${anchor.tag}Learn more`),
            true,
            suffix,
          ),
        );
      }
      if (anchor.href === null || anchor.href.trim() === '') {
        issues.push(
          makeIssue(
            block,
            'link-empty-href',
            'error',
            'accessibility',
            'Link is missing a destination',
            'Empty href values create dead controls. Point the link at a real URL or remove it.',
            block.originalMarkup.replace(/href=(["'])\s*\1/, 'href="/"'),
            true,
            suffix,
          ),
        );
      } else if (isMalformedHref(anchor.href.trim())) {
        issues.push(
          makeIssue(
            block,
            'link-malformed',
            'warning',
            'accessibility',
            'Link destination looks malformed',
            'Use a full URL, a site path, or a mailto/tel link instead of a placeholder or script URL.',
            block.originalMarkup.replace(anchor.href, '/'),
            true,
            suffix,
          ),
        );
      }
    });
  }
  return issues;
}
