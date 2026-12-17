const dialog = document.querySelector('#maintenanceDialog');
let active = false;
let dismissed = false;

async function refreshMaintenance() {
  try {
    const response = await fetch('/api/maintenance', { cache: 'no-store' });
    if (!response.ok) return;
    const state = await response.json();
    if (state.enabled !== active) {
      active = state.enabled === true;
      dismissed = false;
    }
    if (active && !dismissed && !dialog.open) dialog.showModal();
    if (!active && dialog.open) dialog.close();
  } catch {
    // Keep the last known state if a status check temporarily fails.
  }
}

dialog.querySelector('[data-dismiss-maintenance]').addEventListener('click', () => {
  dismissed = true;
  dialog.close();
});
dialog.addEventListener('cancel', () => { dismissed = true; });
refreshMaintenance();
window.setInterval(refreshMaintenance, 30000);
