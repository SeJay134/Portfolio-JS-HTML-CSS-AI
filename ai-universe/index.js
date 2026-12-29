const host = document.querySelector('#scene');
const button = document.querySelector('#motion');
const status = document.querySelector('#status');
try {
  const { mountUniverse } = await import('./core/mount.js');
  const universe = await mountUniverse(host, { onMotionChange(paused) {
    button.textContent = paused ? 'Resume motion' : 'Pause motion';
  }});
  button.hidden = false;
  button.addEventListener('click', () => universe.toggleMotion());
  status.textContent = 'Live 3D prototype · Reality fracture & cinematic glass.';
  window.addEventListener('pagehide', event => {
    if (!event.persisted) universe.dispose();
  }, { once: true });
} catch (error) {
  console.warn('AI Universe fallback:', error);
  status.textContent = '3D preview unavailable. Static alternative displayed.';
}
