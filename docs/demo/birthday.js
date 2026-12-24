// The birthday keepsake has its own dialog, separate from gift details.
const dialog = document.getElementById('birthday-dialog');
const viewport = document.getElementById('birthday-art-viewport');
const zoom = document.getElementById('birthday-zoom');
const help = document.getElementById('birthday-zoom-help');
let opener = null;

function resetZoom() {
  viewport.classList.remove('is-zoomed');
  zoom.setAttribute('aria-pressed', 'false');
  zoom.textContent = 'Zoom in';
  help.textContent = 'Use Zoom in to see the little details.';
  viewport.scrollTop = 0;
  viewport.scrollLeft = 0;
}

document.querySelectorAll('.birthday-call-open').forEach((button) => {
  button.addEventListener('click', () => {
    opener = button;
    resetZoom();
    dialog.showModal();
    document.body.classList.add('birthday-dialog-open');
  });
});

zoom.addEventListener('click', () => {
  const enlarged = viewport.classList.toggle('is-zoomed');
  zoom.setAttribute('aria-pressed', String(enlarged));
  zoom.textContent = enlarged ? 'Fit picture' : 'Zoom in';
  help.textContent = enlarged ? 'Swipe or scroll across the picture to find everyone.' : 'Use Zoom in to see the little details.';
  if (!enlarged) {
    viewport.scrollTop = 0;
    viewport.scrollLeft = 0;
  }
});

dialog.querySelector('.birthday-dialog-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  document.body.classList.remove('birthday-dialog-open');
  opener?.focus({ preventScroll: true });
});
dialog.addEventListener('click', (event) => {
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
});
