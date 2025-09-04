import { getAllByText, getByText, queryByText } from '@testing-library/dom';
import { describe, expect, test } from 'vitest';
import { For, If, IfOrElse, Switch } from '@/components';
import { createSignal } from '@/reactivity';
import { html } from '@/template';
import { render } from './utils';

describe('Built-in Components', () => {
  test('IfOrElse', () => {
    const [loading, setLoading] = createSignal(true);
    const template = IfOrElse(
      loading,
      () => html`<span>Loading...</span>`,
      () => html`<span>Done.</span>`
    );

    const container = render(template);
    expect(getByText(container, 'Loading...')).toBeDefined();
    expect(queryByText(container, 'Done.')).toBe(null);

    setLoading(false);
    expect(queryByText(container, 'Loading...')).toBe(null);
    expect(getByText(container, 'Done.')).toBeDefined();
  });

  test('If', () => {
    const [loading, setLoading] = createSignal(true);
    const template = If(loading, () => html`<span>Loading...</span>`);

    const container = render(template);
    expect(getByText(container, 'Loading...')).toBeDefined();

    setLoading(false);
    expect(queryByText(container, 'Loading...')).toBe(null);
  });

  test('For', () => {
    const [tasks, setTasks] = createSignal(['Inhale', 'Exhale']);
    const template = html`<ul>
      ${For(tasks, (value, index) => html`<li data-testid="${`todo-${index}`}">TODO: ${value}</li>`)}
    </ul>`;

    const container = render(template);
    expect(getAllByText(container, /TODO:/)).toHaveLength(2);

    setTasks([...tasks(), 'Repeat']);
    expect(getAllByText(container, /TODO:/)).toHaveLength(3);
  });

  test('Switch', () => {
    const [count, setCount] = createSignal(0);
    const template = Switch(
      count,
      [
        {
          when: value => value < 0,
          render: () => html`<div>Negative Number</div>`
        },
        {
          when: value => value === 0,
          render: () => html`<div>Zero</div>`
        },
        {
          when: value => value > 100,
          render: () => html`<div>Big Number</div>`
        }
      ],
      value => html`<div>Regular Number: ${value}</div>`
    );

    const container = render(template);
    expect(getByText(container, 'Zero')).toBeDefined();

    setCount(-1);
    expect(getByText(container, 'Negative Number')).toBeDefined();

    setCount(101);
    expect(getByText(container, 'Big Number')).toBeDefined();

    setCount(42);
    expect(getByText(container, 'Regular Number: 42')).toBeDefined();
  });
});
