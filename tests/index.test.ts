import { fireEvent, getByRole, getByTestId, getByText } from '@testing-library/dom';
import { describe, expect, it, test, vi } from 'vitest';
import { createComputed, createEffect, createSignal } from '@/reactivity';
import { html } from '@/template';
import { render } from './utils';

test('createSignal', () => {
  const [count, setCount] = createSignal(0);
  expect(count()).toEqual(0);
  setCount(42);
  expect(count()).toEqual(42);
});

test('createComputed', () => {
  const [count, _setCount] = createSignal(21);
  const doubleCount = createComputed(() => count() * 2);
  expect(count()).toEqual(21);
  expect(doubleCount()).toEqual(42);
});

test('createEffect', () => {
  const [count, setCount] = createSignal(0);
  let effectIdx = 0;
  let cleanupIdx = 0;

  createEffect(() => {
    const value = count();
    console.log('Count is', value);
    effectIdx++;

    return () => {
      console.log('Count was', value);
      cleanupIdx++;
    };
  });

  expect(effectIdx).toEqual(1);
  expect(cleanupIdx).toEqual(0);

  for (let idx = 0; idx < 5; idx++) {
    setCount(count() + 1);
  }

  expect(effectIdx).toEqual(6);
  expect(cleanupIdx).toEqual(5);
});

test('disposeEffect', () => {
  const [count, setCount] = createSignal(0);
  let cleanupIdx = 0;

  const disposeEffect = createEffect(() => {
    const value = count();

    return () => {
      console.log('Count was', value);
      cleanupIdx++;
    };
  });

  expect(cleanupIdx).toEqual(0);

  setCount(count() + 1);
  disposeEffect();

  for (let idx = 0; idx < 3; idx++) {
    setCount(count() + 1);
  }

  expect(cleanupIdx).toEqual(2);
});

describe('Template System', () => {
  it('should renders with attributes', () => {
    const classAttr = 'appearance-none';
    const styleAttr = 'cursor: pointer;';
    const container = render(html`<div class="${classAttr}" style="${styleAttr}">Lorem ipsum dolor sit amet</div>`);
    const div = getByText(container, 'Lorem ipsum dolor sit amet');
    expect(div.getAttribute('class')).toEqual(classAttr);
    expect(div.getAttribute('style')).toEqual(styleAttr);
  });

  it('should triggers an event', () => {
    const onClick = vi.fn();
    const container = render(html`<button onclick="${(e: Event) => onClick(e)}" type="button">Okay</button>`);
    const button = getByRole(container, 'button', { name: 'Okay' });
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalled();
  });

  it('should renders with a property', () => {
    const property = 'click-me';
    const container = render(html`<p data-testid="${property}">Lorem ipsum dolor sit amet</p>`);
    const p = getByTestId(container, property);
    expect(p).toBeDefined();
  });

  it('should renders with an inner text', () => {
    const text = 'Lorem ipsum dolor sit amet';
    const container = render(html`<span>${text}</span>`);
    const span = getByText(container, text);
    expect(span).toBeDefined();
  });

  it('should renders with children', () => {
    // prettier-ignore
    const container = render(html`<h1>Title</h1><h2>SubTitle</h2>`);
    expect(container.hasChildNodes()).toBe(true);
    expect(container.childNodes).toHaveLength(2);
  });
});
