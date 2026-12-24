import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ErrorDisplay } from './ErrorDisplay';
import { translations } from '../i18n/translations';

const t = translations['en'].errors;

describe('ErrorDisplay (Batch 4.3 item 3)', () => {
  it('renders the retry button enabled by default', () => {
    const onRetry = vi.fn();
    render(<ErrorDisplay message={t.fetchFailed} onRetry={onRetry} t={t} />);
    const button = screen.getByRole('button', { name: t.retry }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('disables the retry button while a refetch is in flight', () => {
    const onRetry = vi.fn();
    render(<ErrorDisplay message={t.fetchFailed} onRetry={onRetry} disabled={true} t={t} />);
    const button = screen.getByRole('button', { name: t.retry }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    fireEvent.click(button);
    expect(onRetry).not.toHaveBeenCalled();
  });
});
