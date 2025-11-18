document.addEventListener('DOMContentLoaded', () => {
  const checkbox = document.getElementById('toggle');
  const pinCheckbox = document.getElementById('pinFocus');

  function setCheckbox(state) {
    checkbox.checked = !!state;
  }

  // Load current values
  try {
    chrome.storage.sync.get({ df_enabled: true, df_pin_focus: false }, (items) => {
      setCheckbox(items.df_enabled);
      if (pinCheckbox) pinCheckbox.checked = !!items.df_pin_focus;
    });
  } catch (e) {
    // fallback: assume enabled
    setCheckbox(true);
    if (pinCheckbox) pinCheckbox.checked = false;
  }

  checkbox.addEventListener('change', () => {
    const value = checkbox.checked;
    try {
      chrome.storage.sync.set({ df_enabled: value });
    } catch (e) {}
  });

  if (pinCheckbox) {
    pinCheckbox.addEventListener('change', () => {
      const v = pinCheckbox.checked;
      try { chrome.storage.sync.set({ df_pin_focus: v }); } catch (e) {}
    });
  }
});
