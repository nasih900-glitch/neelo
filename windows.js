'use strict';
const shareButton = document.querySelector('#share');
const hint = document.querySelector('#hint');
const download = document.querySelector('#get');
const url = new URL('./windows.html', location.href).href;
const data = {title: 'Neelo Desk for Windows', url};
const phone = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// The iPhone passes a temporary address in the fragment. It is never part of
// an HTTP request to the site. Only a click can initiate the local fetch.
function phoneOffer() {
  if (!location.hash.startsWith('#desk=')) return null;
  const fragment = location.hash;
  history.replaceState(null, '', location.pathname);
  const parts = /^#desk=(\d{1,3}(?:\.\d{1,3}){3}),([a-f0-9]{32})$/.exec(fragment);
  if (!parts || !window.isSecureContext || !crypto.subtle) return null;
  const ip = parts[1].split('.').map(Number);
  if (ip.some(n => n > 255) || ip.join('.') !== parts[1]) return null;
  const [a, b] = ip;
  if (!(a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31))) return null;
  return 'http://' + parts[1] + ':8473/neelo-setup/' + parts[2];
}

// Compatibility with the previous iPhone release. Build 14 and later
// send the fixed HTTPS page only, without a fragment or local file request.
const previous = {
  name: 'Neelo-Desk-Setup-2.2-build13.exe',
  digest: "172998e61c9429f450dbb69bbad9c2e66117775f7788b03715f09b8993baeb1e"
};
async function verifiedPackage(address, signal) {
  const response = await fetch(address, {
    mode: 'cors', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
    cache: 'no-store', signal
  });
  const size = 6227048;
  if (response.status !== 200 || response.headers.get('Content-Length') !== String(size) ||
    response.headers.get('Content-Type') !== 'application/octet-stream' || !response.body) {
    throw new Error('Unexpected installer response');
  }
  const bytes = new Uint8Array(size);
  const reader = response.body.getReader();
  let offset = 0;
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      if (offset + value.length > size) throw new Error('Unexpected file size');
      bytes.set(value, offset);
      offset += value.length;
    }
  } finally {
    reader.releaseLock();
  }
  if (offset !== size) throw new Error('Incomplete transfer');
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const actual = Array.from(digest, n => n.toString(16).padStart(2, '0')).join('');
  if (actual !== previous.digest) throw new Error('File mismatch');
  return new Blob([bytes], {type: 'application/octet-stream'});
}

function enableTransfer(address) {
  const name = download.pathname.split('/').pop();
  let busy = false;
  hint.textContent = 'If asked, allow access to your iPhone. If you decline, the same file downloads from Neelo.';
  document.querySelector('#intro').textContent = 'Receive Neelo Desk from your iPhone over Wi-Fi.';
  download.addEventListener('click', async function receive(event) {
    event.preventDefault();
    if (busy) return;
    busy = true;
    download.setAttribute('aria-disabled', 'true');
    download.textContent = 'Receiving…';
    hint.textContent = 'Checking the Windows installer. Keep Neelo open on your iPhone.';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    const save = document.createElement('a');
    save.href = download.href;
    save.download = name;
    let localURL;
    try {
      const file = await verifiedPackage(address, controller.signal);
      localURL = URL.createObjectURL(file);
      save.href = localURL;
      hint.textContent = 'Verified the file from your iPhone. Open it in Downloads and choose Install.';
    } catch {
      // Never save partial, unverified or substitute LAN responses.
      hint.textContent = 'Wi-Fi transfer unavailable. Downloading the same installer from Neelo instead.';
    } finally {
      clearTimeout(timer);
      controller.abort();
      download.removeAttribute('aria-disabled');
      download.textContent = 'Download again';
      busy = false;
      download.removeEventListener('click', receive);
    }
    document.body.appendChild(save);
    save.click();
    save.remove();
    if (localURL) setTimeout(() => URL.revokeObjectURL(localURL), 60000);
  });
}
const offer = phoneOffer();

let shareAvailable = typeof navigator.share === 'function';
try {
  if (shareAvailable && navigator.canShare) shareAvailable = navigator.canShare(data);
} catch {
  shareAvailable = false;
}
const original = phone ? 'Only the setup link is shared. Your notes stay private.' : hint.textContent;
hint.textContent = original;
hint.setAttribute('aria-live','polite');
if (phone) {
  document.querySelector('#intro').textContent = 'Send this link to yourself and open it on your Windows laptop.';
  shareButton.textContent = shareAvailable ? 'Share setup link' : 'Copy setup link';
  shareButton.hidden = false;
  download.hidden = true;
  document.querySelector('.start').hidden = true;
  document.querySelector('.safety').hidden = true;
} else if (offer) {
  download.href = new URL('./' + previous.name, location.href).href;
  document.querySelector('#installer-name').textContent = previous.name;
  document.querySelector('#checksum').textContent = previous.digest;
  document.querySelector('.eyebrow').textContent = 'Windows 10 & 11 · x64 · 2.2 · Build 13';
  document.title = 'Neelo Desk for Windows · Build 13';
  enableTransfer(offer);
} else {
  download.addEventListener('click', () => {
    hint.textContent = 'Once the file downloads, open it and choose Install.';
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
