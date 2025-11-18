(function() {
  'use strict';
  const HIDE_ATTR = 'data-df-hidden';
  const SELECTORS = [
    '[data-test-id="homefeed"]',
    '[data-test-id="home-feed"]',
    '[data-test-id*="feed"]',
    '.HomeFeed',
    '.feed',
    '[role="main"]'
  ];

  let observer = null;
  let intervalId = null;
  let enabled = true; // default; will be loaded from storage
  let pinFocus = false; // when true, on pin pages keep only the closeup component

  function hideElement(el) {
    try {
      if (!el || el.hasAttribute(HIDE_ATTR)) return false;
      el.setAttribute(HIDE_ATTR, 'true');
      el.style.setProperty('display', 'none', 'important');
      el.style.setProperty('visibility', 'hidden', 'important');
      el.style.setProperty('height', '0', 'important');
      el.style.setProperty('overflow', 'hidden', 'important');
      el.style.setProperty('width', '0', 'important');
      el.style.setProperty('padding', '0', 'important');
      el.style.setProperty('margin', '0', 'important');
      return true;
    } catch (e) {
      return false;
    }
  }

  function showAllHidden() {
    document.querySelectorAll('[' + HIDE_ATTR + ']').forEach(el => {
      try {
        el.removeAttribute(HIDE_ATTR);
        el.style.removeProperty('display');
        el.style.removeProperty('visibility');
        el.style.removeProperty('height');
        el.style.removeProperty('overflow');
        el.style.removeProperty('width');
        el.style.removeProperty('padding');
        el.style.removeProperty('margin');
      } catch (e) {}
    });
  }

  function isMainPage() {
    try {
      const p = (location.pathname || '/').toLowerCase();
      // root
      if (p === '/' || p === '') return true;
      // query on root
      if (p.startsWith('/?')) return true;
      // modern Pinterest uses explicit home paths like /home or /homefeed
      if (p === '/home' || p === '/home/') return true;
      if (p === '/homefeed' || p === '/homefeed/') return true;
      if (p.startsWith('/homefeed') || p.startsWith('/home')) return true;
      return false;
    } catch (e) { return false; }
  }

  function isMainFeedContainer(el) {
    try {
      if (!el) return false;
      // Explicit homefeed markers are accepted
      if (el.matches && el.matches('[data-test-id="homefeed"], [data-test-id="home-feed"]')) return true;
      // Prefer containers that declare role=list and contain multiple pin items (direct or nested)
      if (el.getAttribute && el.getAttribute('role') === 'list') {
        const pins = el.querySelectorAll('[data-test-id="pin"]');
        if (pins && pins.length >= 3) return true;
      }
      return false;
    } catch (e) { return false; }
  }

  function hideFeed() {
    if (!enabled) return 0;
    // Only operate on the main homepage
    if (!isMainPage()) return 0;
    let removed = 0;

    // Prefer explicit homefeed containers
    const homeSelectors = ['[data-test-id="homefeed"]', '[data-test-id="home-feed"]', 'main [role="list"]', 'div[role="list"]'];
    const seen = new Set();
    homeSelectors.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        if (seen.has(el)) return;
        if (!isMainFeedContainer(el)) return;
        if (hideElement(el)) { removed++; seen.add(el); }
      });
    });

    // Fallback heuristic (limited to main page only): large containers with many images and pin items
    if (removed === 0) {
      // Only consider elements that meet the strict main-feed container test
      const candidates = Array.from(document.querySelectorAll('div, section'))
        .filter(el => {
          try {
            if (el.hasAttribute(HIDE_ATTR)) return false;
            if (!isMainFeedContainer(el)) return false;
            const rect = el.getBoundingClientRect();
            if (rect.width < 300 || rect.height < 200) return false;
            return true;
          } catch (e) { return false; }
        })
        .slice(0, 4);
      candidates.forEach(el => { if (hideElement(el)) removed++; });
    }

    return removed;
  }

  function isPinPage() {
    try {
      const p = location.pathname || '/';
      return p.startsWith('/pin/');
    } catch (e) { return false; }
  }

  function keepOnlyCloseup() {
    // Find the closeup main component
    const keep = document.querySelector('[data-test-id="closeup-body-style"]')
      || document.querySelector('[data-test-id="closeup-visual-container"]')
      || document.querySelector('[data-test-id="closeup-body-sticky-content"]');
    if (!keep) return 0;

    // Find the top-level ancestor under body that contains the closeup
    let ancestor = keep;
    while (ancestor.parentElement && ancestor.parentElement !== document.body) {
      ancestor = ancestor.parentElement;
    }

    // Hide other top-level siblings of that ancestor so only the closeup remains
    Array.from(document.body.children).forEach(child => {
      if (child === ancestor) return;
      if (child.contains(keep)) return;
      hideElement(child);
    });

    // Ensure closeup itself is visible
    let cur = keep;
    while (cur && cur !== document.body) {
      try { cur.style.removeProperty('display'); cur.style.removeProperty('visibility'); } catch (e) {}
      cur = cur.parentElement;
    }

    // Additionally hide recommendation grid items (common structure uses data-grid-item on list items)
    try {
      const gridItems = document.querySelectorAll('[data-grid-item="true"][role="listitem"]');
      gridItems.forEach(item => {
        // don't hide the keep element or its ancestors
        if (item.contains(keep) || keep.contains(item)) return;
        hideElement(item);
      });
      // also attempt to hide common class-pattern grid items as a fallback
      document.querySelectorAll('.V3gVHw.TfR6nu.v65fHc').forEach(item => {
        if (item.contains(keep) || keep.contains(item)) return;
        hideElement(item);
      });
    } catch (e) {}

    return 1;
  }

  function startObservers() {
    if (observer) return;
    observer = new MutationObserver(() => { if (enabled) hideFeed(); });
    try {
      observer.observe(document.documentElement || document.body, { childList: true, subtree: true });
    } catch (e) {}
    intervalId = setInterval(() => { if (enabled) hideFeed(); }, 1500);
  }

  function stopObservers() {
    if (observer) { observer.disconnect(); observer = null; }
    if (intervalId) { clearInterval(intervalId); intervalId = null; }
  }

  function applyState() {
    // If pin-focus is enabled and we're on a pin page, keep only the closeup
    if (pinFocus && isPinPage()) {
      // first undo any previous hiding so we have a clean baseline
      showAllHidden();
      stopObservers();
      keepOnlyCloseup();
      return;
    }

    if (enabled) {
      hideFeed();
      startObservers();
    } else {
      stopObservers();
      showAllHidden();
    }
  }

  // Load setting from storage (sync preferable, fallback to local)
  try {
    chrome.storage.sync.get({ df_enabled: true, df_pin_focus: false }, (items) => {
      if (typeof items.df_enabled === 'boolean') enabled = items.df_enabled;
      if (typeof items.df_pin_focus === 'boolean') pinFocus = items.df_pin_focus;
      applyState();
    });
  } catch (e) {
    // If chrome.storage isn't available, fall back to enabled
    applyState();
  }

  // Listen for changes from the popup
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (changes.df_enabled) {
        enabled = !!changes.df_enabled.newValue;
      }
      if (changes.df_pin_focus) {
        pinFocus = !!changes.df_pin_focus.newValue;
      }
      applyState();
    });
  } catch (e) {}

  if (document.readyState === 'complete' || document.readyState === 'interactive') applyState();
  else window.addEventListener('DOMContentLoaded', applyState);

})();
