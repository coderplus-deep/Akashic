/**
 * Wraps every Markdown table in a horizontally scrollable, keyboard-focusable
 * region so wide comparison tables never break the reading column on phones.
 */
/** @typedef {{ type: string, tagName?: string, properties?: Record<string, unknown>, children?: Node[] }} Node */

export default function rehypeTables() {
  return (/** @type {Node} */ tree) => {
    const walk = (/** @type {Node} */ node) => {
      if (!node.children) return;
      node.children = node.children.map((child) => {
        if (child.type === 'element' && child.tagName === 'table') {
          return {
            type: 'element',
            tagName: 'div',
            properties: { className: ['table-scroll'], tabIndex: 0, role: 'region', ariaLabel: 'Table (scrolls sideways)' },
            children: [child],
          };
        }
        walk(child);
        return child;
      });
    };
    walk(tree);
  };
}
