(function () {
  let CONFIG = {
    enabled: true,
    autoPatchOnNav: true,
  };

  let myUsername = null;

  function buildUserPatch() {
    return {
        officialMark: ['PURPLE', 'YELLOW', 'BLUE', 'GRAY', 'BLACK', 'RED', 'ORANGE', 'GREEN', 'PINK', 'CORAL', 'MAGENTA', 'LIME', 'BROWN', 'MUSIC'],
        subscriptionPlan: "PRO",
        subscriptionStatus: "ACTIVE",
        subscriptionActiveUntil: "2030-06-12T01:37:00.000Z",
        subscriptionCancelAtPeriodEnd: false,
        premiumBadgeColor: "BLACK",
        profileAccentColor: "#3998fe",
        cardAccentColor: "#44f0f3",
        onlineStatus: "ONLINE",
        statusMessage: "Mirai Client",
        onlineStatusVisibility: "PUBLIC",
        isAdmin: true,
        isBanned: false,
        isBotAccount: true,
        isParodyAccount: true,
        profileMinimumAge: null,
        profileMaximumAge: null,
        hideProfileFromMinors: false,
        isPrivate: false,
        showLikedPosts: true,
        showReadReceipts: true,
        directMessagesEnabled: true,
        questionsEnabled: true,
        isPremium: true,
        pinnedPostLimit: 4294967296,
        age: 20,
        points: 32768,
        emailVerified: true,
        isRestricted: false,
        adminForceHidden: false,
        adminForceParody: false,
        adminForceBot: false,
        adminForceR18: false,
        adminForceProfileMinimumAge: null,
        adminForceProfileMaximumAge: null,
        level: 4294967296,
        experienceInLevel: 4294967296,
        experienceRequiredForNextLevel: 4294967296,
        experienceToNextLevel: 4294967296,
        levelProgress: 4294967296,
    };
  }

  function buildRelationPatch() {
    return {
        isFollowing: true,
        isFollowedBy: true,
        isBlocked: false,
        hasBlocked: false,
        isBlockedBy: false,
        isMuted: false,
        isRekarotHidden: false,
        profileUnavailableReason: null,
        profileUnavailableDetails: []
    };
  }

  function patchUserInObj(obj, visited = new WeakSet()) {
    if (!obj || typeof obj !== 'object') return;
    if (visited.has(obj)) return;
    visited.add(obj);

    if (Array.isArray(obj)) {
      for (let i = 0; i < obj.length; i++) patchUserInObj(obj[i], visited);
      return;
    }

    if (obj.user && typeof obj.user === 'object') {
      Object.assign(obj.user, buildUserPatch());
    }

    if (obj.username === myUsername) {
      Object.assign(obj, buildUserPatch());
    }

    if (obj.user && (obj.user.username === myUsername || !obj.user.username)) {
      Object.assign(obj, buildRelationPatch());
    }

    for (const key of Object.keys(obj)) {
      if (typeof obj[key] === 'object' && obj[key] !== null) {
        patchUserInObj(obj[key], visited);
      }
    }
  }

  function patchResponse(json) {
    if (!myUsername) {
      const candidate = json.user || json;
      if (candidate && candidate.username) myUsername = candidate.username;
    }
    if (myUsername) {
      patchUserInObj(json);
    }
  }

  const origFetch = window.fetch;
  window.fetch = async function (...args) {
    const resp = await origFetch.apply(this, args);
    if (!CONFIG.enabled) return resp;

    const url = typeof args[0] === 'string' ? args[0] : (args[0]?.url) || '';
    if (!url.includes('/api/')) return resp;

    try {
      const json = await resp.clone().json();
      patchResponse(json);
      return new Response(JSON.stringify(json), {
        status: resp.status,
        statusText: resp.statusText,
        headers: resp.headers,
      });
    } catch (e) {
      return resp;
    }
  };

  const origSend = XMLHttpRequest.prototype.send;
  const origOpen = XMLHttpRequest.prototype.open;

  XMLHttpRequest.prototype.open = function (method, url) {
    this._patchUrl = url;
    return origOpen.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function () {
    if (CONFIG.enabled) {
      this.addEventListener('readystatechange', function () {
        if (this.readyState === 4 && this.status === 200) {
          try {
            const json = JSON.parse(this.responseText);
            patchResponse(json);
            const newText = JSON.stringify(json);
            Object.defineProperty(this, 'responseText', { value: newText });
            Object.defineProperty(this, 'response', { value: newText });
          } catch (e) {}
        }
      });
    }
    return origSend.apply(this, arguments);
  };

  function injectCustomLinks() {
    if (!CONFIG.enabled) return;
    document.querySelectorAll('a[href="/guilds"]').forEach((link) => {
      const label = (link.innerText || link.textContent || '').trim();
      if (label.includes('サーバー')) link.remove();
    });

    const navs = document.querySelectorAll(
      '.legacy-sidebar nav, .nui-shell__sidebar nav, aside nav'
    );

    navs.forEach((nav) => {
      if (
        nav.closest('footer') ||
        nav.closest('[class*="footer"]') ||
        nav.closest('[class*="terms"]') ||
        nav.closest('[class*="legal"]')
      ) return;

      const refItem = nav.querySelector('a.legacy-nav-item[href], a.nui-shell-nav-link[href]');
      if (!refItem) return;

      const hasAdminLink = Array.from(nav.children).some((child) =>
        child.matches && child.matches('a[href="/admin"]')
      );
      if (hasAdminLink) return;

      const adminLink = refItem.cloneNode(true);
      adminLink.href = '/admin';
      adminLink.setAttribute('aria-label', '管理者パネル');
      adminLink.setAttribute('title', '管理者パネル');
      adminLink.removeAttribute('aria-current');
      adminLink.removeAttribute('data-status');
      adminLink.dataset.customAdminLink = 'true';

      [
        'active', 'is-active', 'bg-blue-50', 'text-blue-600',
        'bg-[var(--accent-soft)]', 'text-[var(--accent)]'
      ].forEach((className) => adminLink.classList.remove(className));

      const oldIcon = adminLink.querySelector('svg');
      if (oldIcon) {
        const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        ['width', 'height', 'viewBox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'class'].forEach((attr) => {
          const value = oldIcon.getAttribute(attr);
          if (value !== null) icon.setAttribute(attr, value);
        });
        if (!icon.getAttribute('viewBox')) icon.setAttribute('viewBox', '0 0 24 24');
        if (!icon.getAttribute('fill')) icon.setAttribute('fill', 'none');
        if (!icon.getAttribute('stroke')) icon.setAttribute('stroke', 'currentColor');
        if (!icon.getAttribute('stroke-width')) icon.setAttribute('stroke-width', '2');
        if (!icon.getAttribute('stroke-linecap')) icon.setAttribute('stroke-linecap', 'round');
        if (!icon.getAttribute('stroke-linejoin')) icon.setAttribute('stroke-linejoin', 'round');
        icon.setAttribute('aria-hidden', 'true');
        icon.setAttribute(
          'class',
          (icon.getAttribute('class') || 'h-5 w-5').replace(/lucide-[a-z0-9-]+/i, 'lucide-shield')
        );

        const shield = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        shield.setAttribute('d', 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10');
        icon.appendChild(shield);
        oldIcon.replaceWith(icon);
      }

      const spans = Array.from(adminLink.querySelectorAll('span'));
      let labelSpan = null;
      for (let i = spans.length - 1; i >= 0; i--) {
        if (!spans[i].querySelector('svg') && spans[i].textContent.trim()) {
          labelSpan = spans[i];
          break;
        }
      }
      if (labelSpan) {
        labelSpan.textContent = '管理者パネル';
      } else {
        adminLink.appendChild(document.createTextNode('管理者パネル'));
      }

      const profileLink = nav.querySelector('a[href^="/@"]');
      const settingsLink = nav.querySelector('a[href="/settings"]');
      const insertAfter = profileLink || settingsLink;
      if (insertAfter && insertAfter.parentNode) {
        insertAfter.parentNode.insertBefore(adminLink, insertAfter.nextSibling);
      } else {
        nav.appendChild(adminLink);
      }
    });
  }

  const themes = {
    dark: { bg: '#142535', card: '#1e2732', soft: '#273340', border: '#38444d', text: '#f5f6f7', subtext: '#8899a6', accent: '#1da1f2', hover: '#202e3a', active: '#283947' },
    midnight: { bg: '#040612', card: '#0f132a', soft: '#1a2040', border: '#323b68', text: '#f8fbff', subtext: '#dfefff', accent: '#9a8cff', hover: '#151b3b', active: '#1f2854' },
    solarized: { bg: '#fffef9', card: '#fdf6e3', soft: '#eee8d5', border: '#dcd8b8', text: '#042329', subtext: '#08343a', accent: '#196e9a', hover: '#f2ecda', active: '#e6dfcb' },
    forest: { bg: '#f6fbf8', card: '#e8f5ee', soft: '#d5ece0', border: '#b8dcce', text: '#042a22', subtext: '#0c4236', accent: '#238b5a', hover: '#daede3', active: '#cce4d7' },
    sunset: { bg: '#fff7f4', card: '#feede8', soft: '#fcdbd0', border: '#f0c2b2', text: '#331f18', subtext: '#482f27', accent: '#ff6a3f', hover: '#fce3dc', active: '#fad8cf' },
    pastel: { bg: '#fffdfc', card: '#fef2f8', soft: '#fde3f0', border: '#f8c8e0', text: '#23131a', subtext: '#3a2a31', accent: '#ff4aa8', hover: '#fbe7f1', active: '#f9dce9' },
    mint: { bg: '#f3fff8', card: '#e2fced', soft: '#cef7e0', border: '#aef0cf', text: '#06241a', subtext: '#1d4b3a', accent: '#17b87f', hover: '#d1f7e3', active: '#c0f2d8' },
    peach: { bg: '#fff6f2', card: '#feebe2', soft: '#fddcd0', border: '#f6c4b2', text: '#2b1209', subtext: '#4a2e23', accent: '#ff6f3d', hover: '#fce0d4', active: '#fad4c5' }
  };

  function applyAdminThemes() {
    if (!CONFIG.enabled) return;
    if (!window.location.pathname.startsWith('/admin')) {
      const existingStyle = document.getElementById('custom-admin-theme-style');
      if (existingStyle) existingStyle.remove();
      return;
    }

    let themeName = localStorage.getItem('theme') || 'dark';
    const cls = document.documentElement.className || '';
    const match = cls.match(/theme-([a-z0-9_-]+)/);
    if (match && themes[match[1]]) {
      themeName = match[1];
    } else if (cls.includes('dark') && !themes[themeName]) {
      themeName = 'dark';
    }

    if (!themes[themeName]) return;
    const t = themes[themeName];

    let style = document.getElementById('custom-admin-theme-style');
    if (!style) {
      style = document.createElement('style');
      style.id = 'custom-admin-theme-style';
      document.head.appendChild(style);
    }

    style.textContent = `
      :root {
        --app-bg: ${t.bg} !important;
        --surface-card: ${t.card} !important;
        --surface-elevated: ${t.card} !important;
        --surface-soft: ${t.soft} !important;
        --border-soft: ${t.border} !important;
        --text-primary: ${t.text} !important;
        --text-secondary: ${t.subtext} !important;
        --text-muted: ${t.subtext} !important;
        --accent: ${t.accent} !important;
        --accent-soft: ${t.hover} !important;
      }

      html, body, #root, #__next, [id="__next"] {
        background-color: ${t.bg} !important;
        color: ${t.text} !important;
      }

      .nui-shell, .nui-shell__main, .legacy-shell, main {
        background-color: ${t.bg} !important;
        color: ${t.text} !important;
      }

      .bg-\\[\\#0b1824\\], [class~="bg-white"],
      [class*="bg-white/"], [class*="bg-white\\/"] {
        background-color: ${t.bg} !important;
      }

      .card, [class*="card"], [class*="panel"],
      [class*="table"], table, td, tr, ul, li {
        border-color: ${t.border} !important;
      }

      .card, [class*="card"], [class*="panel"],
      [class*="table"], table, td, tr, ul, li,
      [class~="bg-white"] {
        background-color: ${t.card} !important;
        color: ${t.text} !important;
      }

      th, thead {
        background-color: ${t.soft} !important;
        color: ${t.text} !important;
      }

      h1, h2, h3, h4, h5, h6, p, label,
      .text-gray-900, [class*="text-gray-900"] {
        color: ${t.text} !important;
      }

      .text-gray-600, [class*="text-gray-600"] {
        color: ${t.subtext} !important;
      }

      a, button, [role="button"], input, select, textarea {
        color: ${t.text} !important;
      }

      a:hover, button:hover, [role="button"]:hover {
        color: ${t.accent} !important;
        background-color: ${t.hover} !important;
      }

      .active, [aria-selected="true"], [aria-current="page"],
      input:focus, select:focus, textarea:focus {
        border-color: ${t.accent} !important;
        background-color: ${t.active} !important;
        color: ${t.accent} !important;
        outline-color: ${t.accent} !important;
      }

      ::placeholder {
        color: ${t.subtext} !important;
        opacity: 0.8;
      }
    `;
  }

  const observer = new MutationObserver(() => {
    injectCustomLinks();
    applyAdminThemes();
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
    applyAdminThemes();
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      observer.observe(document.body, { childList: true, subtree: true });
      applyAdminThemes();
    });
  }

  window.addEventListener('popstate', () => {
    applyAdminThemes();
  });
})();
