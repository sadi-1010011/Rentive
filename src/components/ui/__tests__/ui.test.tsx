import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ConfirmDialog, Input, Modal, SearchInput, Tabs } from '@/components/ui';

describe('UI Kit primitives', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.style.overflow = '';
  });

  it('generates unique DOM IDs for Inputs sharing the same label', () => {
    render(
      <div>
        <Input label="Email Address" value="" onChange={() => {}} />
        <Input label="Email Address" value="" onChange={() => {}} />
      </div>,
    );

    const inputs = screen.getAllByLabelText('Email Address');
    expect(inputs).toHaveLength(2);
    expect(inputs[0].id).not.toBe(inputs[1].id);
  });

  it('cancels pending debounced search when cleared in SearchInput', () => {
    const onSearch = vi.fn();
    render(<SearchInput onSearch={onSearch} debounceMs={300} placeholder="Search..." />);

    const input = screen.getByPlaceholderText('Search...');
    fireEvent.change(input, { target: { value: 'camera' } });

    const clearBtn = screen.getByLabelText('Clear search');
    fireEvent.click(clearBtn);
    expect(onSearch).toHaveBeenCalledWith('');
    expect(onSearch).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(350);
    });
    expect(onSearch).toHaveBeenCalledTimes(1);
  });

  it('preserves body scroll lock across stacked Modals', () => {
    const { rerender } = render(
      <>
        <Modal isOpen={true} onClose={() => {}} title="Outer">
          <p>Outer body</p>
        </Modal>
        <Modal isOpen={true} onClose={() => {}} title="Inner">
          <p>Inner body</p>
        </Modal>
      </>,
    );

    expect(document.body.style.overflow).toBe('hidden');

    rerender(
      <>
        <Modal isOpen={true} onClose={() => {}} title="Outer">
          <p>Outer body</p>
        </Modal>
        <Modal isOpen={false} onClose={() => {}} title="Inner">
          <p>Inner body</p>
        </Modal>
      </>,
    );

    // Outer modal is still open, so scroll lock must remain
    expect(document.body.style.overflow).toBe('hidden');

    rerender(
      <>
        <Modal isOpen={false} onClose={() => {}} title="Outer">
          <p>Outer body</p>
        </Modal>
        <Modal isOpen={false} onClose={() => {}} title="Inner">
          <p>Inner body</p>
        </Modal>
      </>,
    );

    expect(document.body.style.overflow).toBe('');
  });

  it('exposes accessible roles on Tabs and ConfirmDialog', () => {
    const onChange = vi.fn();
    const onConfirm = vi.fn();

    render(
      <div>
        <Tabs
          layoutId="test-tabs"
          value="one"
          onChange={onChange}
          options={[
            { value: 'one', label: 'One' },
            { value: 'two', label: 'Two', badge: 2 },
          ]}
        />
        <ConfirmDialog
          isOpen={true}
          onClose={() => {}}
          onConfirm={onConfirm}
          title="Delete Item"
          message="Are you sure?"
          confirmLabel="Delete"
        />
      </div>,
    );

    const tabs = screen.getAllByRole('tab');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'false');

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('keeps focus on the active input inside Modal when parent re-renders with an inline onClose', () => {
    function FormModal({ valueA, valueB, onChangeA, onChangeB }: {
      valueA: string;
      valueB: string;
      onChangeA: (v: string) => void;
      onChangeB: (v: string) => void;
    }) {
      return (
        <Modal isOpen={true} onClose={() => {}} title="Add Customer">
          <Input label="First Field" value={valueA} onChange={(e) => onChangeA(e.target.value)} />
          <Input label="Second Field" value={valueB} onChange={(e) => onChangeB(e.target.value)} />
        </Modal>
      );
    }

    const { rerender } = render(
      <FormModal valueA="" valueB="" onChangeA={() => {}} onChangeB={() => {}} />,
    );

    const first = screen.getByLabelText('First Field');
    const second = screen.getByLabelText('Second Field');

    // Opening modal focuses the first form field rather than the Close button
    expect(first).toHaveFocus();

    second.focus();
    expect(second).toHaveFocus();

    // Simulate typing triggering parent re-render with a fresh inline onClose arrow function
    rerender(<FormModal valueA="A" valueB="b" onChangeA={() => {}} onChangeB={() => {}} />);
    expect(second).toHaveFocus();
  });
});
