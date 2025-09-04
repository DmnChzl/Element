import { createEffect, type Signal } from './reactivity';

/* --- Template System --- */
type BindingType = 'attribute' | 'event' | 'property' | 'text';

interface Binding {
  index: number;
  key: string;
  type: BindingType;
  node: Node;
  eventListener?: EventListener;
}

type EventHandler = (event: Event) => void;
type PrimitiveValue = string | number | boolean;
type TemplateValue = PrimitiveValue | Node | Signal | EventHandler | (() => TemplateValue);

const DOM_EVENTS = new Set([
  'onblur',
  'onchange',
  'onclick',
  'oncontextmenu',
  'ondblclick',
  'onfocus',
  'oninput',
  'onkeydown',
  'onkeypress',
  'onkeyup',
  'onmousedown',
  'onmousemove',
  'onmouseout',
  'onmouseover',
  'onmouseup',
  'onresize',
  'onscroll',
  'onsubmit'
]);

const DOM_PROPS = new Set([
  'checked',
  'defaultChecked',
  'defaultSelected',
  'defaultValue',
  'disabled',
  'hidden',
  'innerHTML',
  'innerText',
  'readOnly',
  'required',
  'selected',
  'textContent',
  'value'
]);

// Determines if an attribute is a DOM event
const isEventAttribute = (attr: string): boolean => DOM_EVENTS.has(attr);
// Determines if an attribute is a DOM property
const isPropAttribute = (attr: string): boolean => DOM_PROPS.has(attr);

/**
 * Determines the binding type based on the attribute name
 *
 * @param {string} attr Attribute name
 * @returns {BindingType} Corresponding binding type
 */
function getBindingType(attr: string): BindingType {
  if (isEventAttribute(attr)) return 'event';
  if (isPropAttribute(attr)) return 'property';
  return 'attribute';
}

/**
 * Traverses a DOM tree to find all bindings
 * Bindings are identified by HTML comments of the form <!--binding-x-->
 *
 * @param {Node} root Root node to traverse
 * @returns {Binding[]} List of found bindings, sorted by index
 */
function createBindings(root: Node): Binding[] {
  let bindings: Binding[] = [];

  const walk = (node: Node) => {
    if (node.nodeType === Node.COMMENT_NODE && node.nodeValue?.startsWith('binding-')) {
      const [_, indexStr] = node.nodeValue.split('-');
      bindings = [
        ...bindings,
        {
          index: Number(indexStr),
          key: '',
          node,
          type: 'text'
        }
      ];
    }

    if (node.nodeType === Node.ELEMENT_NODE) {
      const attributes = [...(node as Element).attributes];
      for (const attr of attributes) {
        const matches = attr.value.match(/<!--binding-(\d+)-->/);
        if (matches) {
          const [_, indexStr] = matches;
          const type = getBindingType(attr.name);
          const key = type === 'event' ? attr.name.substring(2) : attr.name;

          bindings = [
            ...bindings,
            {
              index: Number(indexStr),
              key,
              node,
              type
            }
          ];
        }
      }
    }

    for (const child of node.childNodes) {
      walk(child);
    }
  };

  walk(root);
  return bindings.sort((a, b) => a.index - b.index);
}

// Resolves a value that may be a function
function resolveValue(raw: unknown): PrimitiveValue | Node {
  try {
    if (typeof raw === 'function') {
      return resolveValue(raw());
    }
    if (raw instanceof Node) {
      return raw;
    }
    if (typeof raw === 'string' || typeof raw === 'number' || typeof raw === 'boolean') {
      return raw;
    }

    throw new Error('Unknown Value');
  } catch {
    return String(raw);
  }
}

/**
 * Applies all bindings to their respective DOM nodes
 *
 * @param {Array<Binding>} bindings List of bindings to apply
 * @param {Array<TemplateValue>} values Interpolated values from the template
 */
function applyAllBindings(bindings: Binding[], values: TemplateValue[]) {
  bindings.forEach(binding => {
    const raw = values[binding.index];

    if (binding.type === 'event') {
      applyEventBinding(binding, raw as EventHandler);
      return;
    }
    if (typeof raw === 'function') {
      createEffect(() => applyBinding(binding, resolveValue(raw)));
      return;
    }

    applyBinding(binding, resolveValue(raw));
  });
}

/**
 * Applies an attribute binding
 *
 * @param {Binding} binding Binding configuration
 * @param {PrimitiveValue} value Value to apply
 */
function applyAttributeBinding(binding: Binding, value: PrimitiveValue) {
  const element = binding.node as Element;
  element.setAttribute(binding.key, String(value));
}

/**
 * Applies an event binding
 *
 * @param {Binding} binding Binding configuration
 * @param {EventHandler} value Event handler to apply
 */
function applyEventBinding(binding: Binding, value: EventHandler) {
  const element = binding.node as Element;
  element.removeAttribute(`on${binding.key}`);

  if (binding.eventListener) {
    element.removeEventListener(binding.key, binding.eventListener);
  }

  if (typeof value === 'function') {
    const listener = (event: Event) => {
      try {
        value(event);
      } catch {
        // oxlint-disable-next-line no-console
        console.warn('Event Handler Error');
      }
    };

    element.addEventListener(binding.key, listener);
    binding.eventListener = listener;
  }
}

/**
 * Applies a property binding
 *
 * @param {Binding} binding Binding configuration
 * @param {PrimitiveValue} value Value to apply to the property
 */
function applyPropertyBinding(binding: Binding, value: PrimitiveValue) {
  const element = binding.node as Element;
  if (value) {
    element.setAttribute(binding.key, String(value));
  } else {
    element.removeAttribute(binding.key);
  }
}

/**
 * Creates a text node from various input types
 *
 * @param {PrimitiveValue | Node} value The value to convert to a text node
 * @returns {Node} A text node
 */
function createTextNode(value: PrimitiveValue | Node): Node {
  if (value instanceof DocumentFragment) {
    const wrapper = document.createElement('span');
    wrapper.appendChild(value);
    return wrapper;
  }
  if (value instanceof Node) {
    return value;
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return document.createTextNode(String(value));
  }
  return document.createTextNode('');
}

/**
 * Applies a text binding
 *
 * @param {Binding} binding Binding configuration
 * @param {PrimitiveValue | Node} value Content to insert
 */
function applyTextBinding(binding: Binding, value: PrimitiveValue | Node) {
  const parent = binding.node.parentNode;
  if (!parent) return;

  const node = createTextNode(value);
  parent.replaceChild(node, binding.node);
  binding.node = node;
}

/**
 * Applies a binding according to its type
 *
 * @param {Binding} binding Binding configuration
 * @param {PrimitiveValue | Node} value Value to apply
 */
function applyBinding(binding: Binding, value: PrimitiveValue | Node) {
  switch (binding.type) {
    case 'attribute':
      applyAttributeBinding(binding, value as PrimitiveValue);
      break;
    case 'property':
      applyPropertyBinding(binding, value as PrimitiveValue);
      break;
    case 'text':
      applyTextBinding(binding, value);
      break;
  }
}

const templateCache = new WeakMap<TemplateStringsArray, Node>();

/**
 * Template literal function to create reactive DOM elements
 *
 * @param {TemplateStringsArray} template Template string array
 * @param {Array<TemplateValue>} values Values interpolated in the template
 * @returns {Node} DOM node
 *
 * @example
 * ```ts
 * const [greeting, setGreeting] = createSignal('World');
 * const element = html`<div>Hello ${greeting}!</div>`;
 * ```
 */
export function html(template: TemplateStringsArray, ...values: TemplateValue[]): Node {
  if (!templateCache.has(template)) {
    const htmlString = template.reduce((acc, str, idx) => {
      const bindingStr = idx < values.length ? `<!--binding-${idx}-->` : '';
      return acc + str + bindingStr;
    }, '');

    const tpl = document.createElement('template');
    tpl.innerHTML = htmlString;
    templateCache.set(template, tpl.content);
  }

  const node = templateCache.get(template)?.cloneNode(true) as Node;
  const bindings = createBindings(node);
  applyAllBindings(bindings, values);
  return node;
}
