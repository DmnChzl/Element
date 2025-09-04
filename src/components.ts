import { createEffect } from './reactivity';

/* --- Built-in Components --- */
type Falsy = false | null | undefined | 0 | -0 | 0n | '';
type Truthy<T> = T extends Falsy ? never : T;

/**
 * Removes all DOM elements between two comment markers
 *
 * @param {Comment} start The starting comment marker
 * @param {Comment} end The ending comment marker
 */
function clearMarkers(start: Comment, end: Comment) {
  if (!start.parentNode || !end.parentNode) return;

  let currentNode = start.nextSibling;
  while (currentNode && currentNode !== end) {
    const nextNode = currentNode.nextSibling;
    currentNode.parentNode?.removeChild(currentNode);
    currentNode = nextNode;
  }
}

/**
 * Creates a reactive conditional rendering component with if/else logic,
 * automatically re-renders when the predicate changes
 *
 * @template T The type of value returned by the predicate
 * @param {() => T} predicate Function that returns a value to evaluate as truthy/falsy
 * @param {(value: Truthy<T>) => Node} renderIf Function to render when predicate is truthy
 * @param {() => Node} renderElse Function to render when predicate is falsy
 * @returns {Node} A node containing the conditional content
 *
 * @example
 * ```ts
 * const [loading, setLoading] = createSignal(true);
 * const template = IfOrElse(
 *   loading,
 *   (value) => html`<span>Loading...</span>`,
 *   () => html`<span>Done.</span>`
 * );
 * ```
 */
export function IfOrElse<T>(predicate: () => T, renderIf: (value: Truthy<T>) => Node, renderElse: () => Node): Node {
  const startMarker = document.createComment('if-container-start');
  const endMarker = document.createComment('if-container-end');
  let prevCondition: boolean | null = null;

  const initialValue = predicate();
  const firstCondition = Boolean(initialValue);
  const node = firstCondition ? renderIf(initialValue as Truthy<T>) : renderElse();
  prevCondition = firstCondition;

  createEffect(() => {
    const value = predicate();
    const nextCondition = Boolean(value);

    if (nextCondition === prevCondition) return;
    prevCondition = nextCondition;

    clearMarkers(startMarker, endMarker);
    const nextNode = nextCondition ? renderIf(value as Truthy<T>) : renderElse();

    if (startMarker.parentNode) {
      startMarker.parentNode.insertBefore(nextNode, endMarker);
    }
  });

  const fragment = document.createDocumentFragment();
  fragment.appendChild(startMarker);
  fragment.appendChild(node);
  fragment.appendChild(endMarker);
  return fragment;
}

/**
 * Creates a reactive conditional rendering component with only if logic,
 * automatically re-renders when the predicate changes
 *
 * @template T The type of value returned by the predicate
 * @param {() => T} predicate Function that returns a value to evaluate as truthy/falsy
 * @param {(value: T) => Node} renderIf Function to render when predicate is truthy
 * @returns {Node} A node containing the conditional content
 *
 * @example
 * ```ts
 * const [loading, setLoading] = createSignal(true);
 * const template = If(
 *   loading,
 *   (value) => html`<span>Loading...</span>`
 * );
 * ```
 */
export function If<T>(predicate: () => T, renderIf: (value: T) => Node): Node {
  return IfOrElse(predicate, renderIf, () => document.createTextNode(''));
}

/**
 * Creates a reactive list rendering component,
 * automatically re-renders when the items array changes
 *
 * @template T The type of items in the array
 * @param {() => Array<T>} items Function that returns an array of items to render
 * @param {(item: T, index: number) => Node} renderItem Function to render each item
 * @returns {Node} A node containing all rendered items
 *
 * @example
 * ```ts
 * const [tasks, _setTasks] = createSignal(['Inhale', 'Exhale', 'Repeat']);
 * const template = For(
 *   tasks,
 *   (value, index) => html`<li>${index} - ${value}</li>`
 * );
 * ```
 */
export function For<T>(items: () => Array<T>, renderItem: (item: T, index: number) => Node): Node {
  const startMarker = document.createComment('for-container-start');
  const endMarker = document.createComment('for-container-end');
  let prevValues: Array<T> = [];

  const initialValues = items();
  const nodes = initialValues.map(renderItem);
  prevValues = [...initialValues];

  createEffect(() => {
    const values = items();

    if (values.length === prevValues.length) {
      if (values.every((val, idx) => Object.is(val, prevValues[idx]))) return;
    }

    if (startMarker.parentNode) {
      clearMarkers(startMarker, endMarker);

      values.forEach((val, idx) => {
        const node = renderItem(val, idx);
        startMarker.parentNode?.insertBefore(node, endMarker);
      });
    }

    prevValues = [...values];
  });

  const fragment = document.createDocumentFragment();
  fragment.appendChild(startMarker);
  nodes.forEach(node => fragment.appendChild(node));
  fragment.appendChild(endMarker);
  return fragment;
}

interface Case<T> {
  when: (value: T) => boolean;
  render: (value: T) => Node;
}

/**
 * Creates a reactive multi-case rendering component,
 * automatically re-renders when the expression changes
 *
 * @template T The type of the expression value
 * @param {() => T} expression Function that returns the value to evaluate
 * @param {Array<Case>} cases Array of case objects with predicate and render functions
 * @param {(value: T) => Node} defaultRender Function to render when no case matches
 * @returns {Node} A node containing the matched case content
 *
 * @example
 * ```ts
 * const [count, setCount] = createSignal(42);
 *
 * const template = Switch(
 *   count,
 *   [
 *     { when: (value) => value < 0, render: (value) => html`<div>Negative Number: ${value}</div>` },
 *     { when: (value) => value === 0, render: () => html`<div>Zero</div>` },
 *     { when: (value) => value > 100, render: (value) => html`<div>Big Number: ${value}</div>` }
 *   ],
 *   (value) => html`<div>Regular Number: ${value}</div>`
 * );
 * ```
 */
export function Switch<T>(expression: () => T, cases: Array<Case<T>>, defaultRender?: (value: T) => Node): Node {
  const startMarker = document.createComment('switch-container-start');
  const endMarker = document.createComment('switch-container-end');
  let prevValue: T;
  let prevIndex = -1;

  const initialValue = expression();
  const initialIndex = cases.findIndex(c => c.when(initialValue));
  const initialRenderer = initialIndex >= 0 ? cases[initialIndex].render : defaultRender;
  const node = initialRenderer ? initialRenderer(initialValue) : document.createTextNode('');

  prevValue = initialValue;
  prevIndex = initialIndex;

  createEffect(() => {
    const value = expression();
    const index = cases.findIndex(c => c.when(value));

    if (Object.is(value, prevValue) && index === prevIndex) return;

    prevValue = value;
    prevIndex = index;

    clearMarkers(startMarker, endMarker);

    const renderer = index >= 0 ? cases[index].render : defaultRender;
    const nextNode = renderer ? renderer(value) : document.createTextNode('');

    if (startMarker.parentNode) {
      startMarker.parentNode.insertBefore(nextNode, endMarker);
    }
  });

  const fragment = document.createDocumentFragment();
  fragment.appendChild(startMarker);
  fragment.appendChild(node);
  fragment.appendChild(endMarker);
  return fragment;
}
