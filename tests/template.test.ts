import { fireEvent, getByRole, getByTestId, getByText } from '@testing-library/dom';
import { describe, expect, it, vi } from 'vitest';
import { html } from '@/template';
import { render } from './utils';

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
