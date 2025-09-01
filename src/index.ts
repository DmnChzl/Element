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
type TemplateValue = PrimitiveValue | Node | EventHandler | (() => TemplateValue);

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

const isEventAttribute = (attr: string): boolean => DOM_EVENTS.has(attr);
const isPropAttribute = (attr: string): boolean => DOM_PROPS.has(attr);

function getBindingType(attr: string): BindingType {
  if (isEventAttribute(attr)) return 'event';
  if (isPropAttribute(attr)) return 'property';
  return 'attribute';
}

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
      applyBinding(binding, resolveValue(raw))
      return;
    }

    applyBinding(binding, resolveValue(raw));
  });
}

function applyAttributeBinding(binding: Binding, value: PrimitiveValue) {
  const element = binding.node as Element;
  element.setAttribute(binding.key, String(value));
}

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

function applyPropertyBinding(binding: Binding, value: PrimitiveValue) {
  const element = binding.node as Element;
  if (value) {
    element.setAttribute(binding.key, String(value));
  } else {
    element.removeAttribute(binding.key);
  }
}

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

function applyTextBinding(binding: Binding, value: PrimitiveValue | Node) {
  const parent = binding.node.parentNode;
  if (!parent) return;

  const node = createTextNode(value);
  parent.replaceChild(node, binding.node);
  binding.node = node;
}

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
