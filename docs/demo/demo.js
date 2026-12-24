/* Added only to the read-only demo in docs/demo/ (see make_demo.py). Nothing on this page saves: every button
 * that would save says so instead, and this browser keeps no drafts either. */
(function () {
  'use strict';
  var SAVES = '[data-save], [data-vote-kind], [data-saved-remove], [data-join-pool], '
    + '#pool-submit, #toggle-pool, #remove-signature, #edit-signature';
  var box = null;
  var timer = null;

  Storage.prototype.setItem = function () {};

  function say() {
    if (!box) {
      box = document.createElement('div');
      box.id = 'demo-notice';
      box.setAttribute('role', 'alert');
      box.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483647;margin:0 auto;max-width:420px;'
        + 'padding:14px 18px;border-radius:12px;background:#24352b;color:#fff;font:600 16px/1.4 system-ui,sans-serif;'
        + 'text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.35)';
    }
    // an open dialog sits above the rest of the page, so the notice has to go inside it to be seen
    (document.querySelector('dialog[open]') || document.body).appendChild(box);
    box.textContent = 'This is a demo: nothing is saved.';
    box.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(function () { box.hidden = true; }, 3500);
  }

  function block(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
    say();
  }
  // Capture on window, so these run before the page's own handlers.
  window.addEventListener('click', function (event) {
    if (event.target.closest && event.target.closest(SAVES)) block(event);
  }, true);
  window.addEventListener('submit', function (event) {
    if (event.target.id === 'sign-form') block(event);
  }, true);
})();
