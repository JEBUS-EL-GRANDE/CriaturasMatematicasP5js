let toastTimer: number | null = null;

export function showToast(message: string, variant: 'success' | 'error' | 'info' = 'info'): void {
  const el = document.getElementById('global-toast');
  if (!el) return;

  el.textContent = message;
  el.className = 'toast';
  if (variant === 'success') el.classList.add('is-success');
  if (variant === 'error') el.classList.add('is-error');
  el.hidden = false;

  if (toastTimer !== null) {
    window.clearTimeout(toastTimer);
  }
  toastTimer = window.setTimeout(() => {
    el.hidden = true;
    toastTimer = null;
  }, 3600);
}

