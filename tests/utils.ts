/**
 * Renders a given DOM node into a new container element
 *
 * @param {Node} node The DOM node to render
 * @returns {HTMLElement} The container element wrapping the rendered content
 */
export const render = (node: Node): HTMLElement => {
  const container = document.createElement('div');
  container.appendChild(node);
  return container;
};
