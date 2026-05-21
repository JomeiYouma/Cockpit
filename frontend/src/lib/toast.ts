export type ToastTone = 'success' | 'error' | 'info';

export interface Toast {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

const listeners = new Set<() => void>();
let toasts: Toast[] = [];

function notify(): void {
  listeners.forEach((l) => l());
}

export const toastStore = {
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  getSnapshot(): Toast[] {
    return toasts;
  },
  push(input: Omit<Toast, 'id'>): string {
    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : Math.random().toString(36).slice(2);
    toasts = [...toasts, { id, ...input }];
    notify();
    setTimeout(() => toastStore.dismiss(id), 5000);
    return id;
  },
  dismiss(id: string): void {
    toasts = toasts.filter((t) => t.id !== id);
    notify();
  },
};

export const toast = {
  success: (title: string, description?: string) =>
    toastStore.push({ title, description, tone: 'success' }),
  error: (title: string, description?: string) =>
    toastStore.push({ title, description, tone: 'error' }),
  info: (title: string, description?: string) =>
    toastStore.push({ title, description, tone: 'info' }),
};
