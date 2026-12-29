'use strict';
const shareButton = document.querySelector('#share');
const qrCard = document.querySelector('#qr-card');
const hint = document.querySelector('#hint');
const download = document.querySelector('#get');
const url = new URL('./w', location.href).href;
const data = {title: 'Nilofer Desk for Windows', url};
const phone = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// Clear any legacy #desk= fragment without downgrading away from Build 18 native WPF.
if (location.hash.startsWith('#desk=')) {
  history.replaceState(null, '', location.pathname);
}

let shareAvailable = typeof navigator.share === 'function';
try {
  if (shareAvailable && navigator.canShare) shareAvailable = navigator.canShare(data);
} catch {
  shareAvailable = false;
}
const original = phone ? 'Share or open nasih900-glitch.github.io/neelo/w on your Windows PC.' : hint.textContent;
hint.textContent = original;
hint.setAttribute('aria-live', 'polite');
if (phone) {
  document.querySelector('#intro').textContent = 'Send this short link to your Windows PC to download Nilofer Desk.';
  shareButton.textContent = shareAvailable ? 'Share short link' : 'Copy short link';
  shareButton.hidden = false;
  download.hidden = true;
  if (qrCard) qrCard.hidden = true;
  document.querySelector('.start').hidden = true;
  document.querySelector('.safety').hidden = true;
} else {
  download.addEventListener('click', () => {
    hint.textContent = 'Once Neelo-Desk-Setup-2.4-build18.exe downloads, open it and choose Install.';
  });
}
shareButton.addEventListener('click', async () => {
  hint.textContent = original;
  if (shareAvailable) {
    try {
      await navigator.share(data);
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    hint.textContent='Link copied. Send it to yourself and open it on Windows.';
  } catch {
    const input = document.querySelector('#url');
    input.value = url;
    document.querySelector('#fallback').hidden = false;
    input.focus();
    input.select();
  }
});
