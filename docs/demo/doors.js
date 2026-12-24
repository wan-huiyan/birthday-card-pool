// Card doors: the clay cover splits down the middle and swings open onto the messages inside.
const stage = document.getElementById('card-stage');
const doors = document.getElementById('card-doors');
const inside = document.getElementById('sheet-scroll');
const closeBtn = document.getElementById('card-close');

function setOpen(open) {
  if (!stage || open === stage.classList.contains('is-open')) return;
  stage.classList.toggle('is-open', open);
  stage.classList.toggle('is-closed', !open);
  doors.setAttribute('aria-expanded', String(open));
  inside.inert = !open;
  closeBtn.hidden = !open;
  doors.tabIndex = open ? -1 : 0;
  // Keep keyboard users next to where they were: the doors' own focus moves to "Close the card", and back on close.
  if (open && document.activeElement === doors) closeBtn.focus({ preventScroll: true });
  if (!open) doors.focus({ preventScroll: true });
}

// Size the cover photo to cover the stage, then hinge the doors at data-seam (a fraction of the photo's
// width, set per event in the config) so the seam never cuts through a face. Width, height and seam are
// written onto #card-stage by the build.
const IMG_RATIO = (Number(stage?.dataset.coverW) || 1536) / (Number(stage?.dataset.coverH) || 1024);
const SEAM_IN_IMAGE = Number(stage?.dataset.seam) || 0.5;
function fitCover() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  const imgW = Math.max(w, h * IMG_RATIO), imgH = imgW / IMG_RATIO;
  const x = (w - imgW) / 2, y = (h - imgH) / 2;
  const seam = Math.min(w - 40, Math.max(40, x + imgW * SEAM_IN_IMAGE));
  const set = (k, v) => stage.style.setProperty(k, v.toFixed(1) + 'px');
  set('--img-w', imgW); set('--img-h', imgH); set('--img-x', x); set('--img-y', y); set('--seam', seam);
}

if (stage) {
  fitCover();
  new ResizeObserver(fitCover).observe(stage);
  doors.addEventListener('click', () => setOpen(true));
  closeBtn.addEventListener('click', () => setOpen(false));
  // Never let a closed card get in the way of signing: anything that shows or edits your note opens it.
  document.getElementById('sign-panel')?.addEventListener('focusin', () => setOpen(true));
  ['wand-toggle', 'edit-signature'].forEach((id) => document.getElementById(id)?.addEventListener('click', () => setOpen(true), true));
}
