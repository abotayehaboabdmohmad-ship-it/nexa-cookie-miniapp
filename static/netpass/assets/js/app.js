/* NetPass clone — local front-end app (no external services). */
(function () {
  "use strict";

  var CFG = window.NETPASS_CONFIG;
  var SITE = CFG.site;
  var C = CFG.content;
  var DAY = 86400000;

  /* ---------------- storage ---------------- */
  function readStore(name, fallback) {
    try {
      var raw = localStorage.getItem(SITE.storagePrefix + ":" + name);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function writeStore(name, value) {
    try { localStorage.setItem(SITE.storagePrefix + ":" + name, JSON.stringify(value)); } catch (e) {}
  }
  function visitorId() {
    var id = readStore("visitor", null);
    if (!id) {
      id = "v-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
      writeStore("visitor", id);
    }
    return id;
  }

  /* ---------------- icons ---------------- */
  var I = {
    play: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="0" class="relative ml-0.5 text-[#e50914] transition-transform duration-300 group-hover:scale-110"><polygon points="6 3 20 12 6 21 6 3"></polygon></svg>',
    globe: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-globe text-[#ff5a64]" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"></path><path d="M2 12h20"></path></svg>',
    chevron: '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-white/50 transition-transform duration-300" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg>',
    sun: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-sun"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path></svg>',
    moon: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-moon"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>',
    code: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-muse-400"><path d="m18 16 4-4-4-4"></path><path d="m6 8-4 4 4 4"></path><path d="m14.5 4-5 16"></path></svg>',
    lock: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-lock"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>',
    sparkles: '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-sparkles text-muse-400"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"></path><path d="M20 3v4"></path><path d="M22 5h-4"></path><path d="M4 17v2"></path><path d="M5 18H3"></path></svg>',
    key: '<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-key-round text-muse-300"><path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"></path><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"></circle></svg>',
    ticket: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-ticket text-muse-400"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"></path><path d="M13 5v2"></path><path d="M13 17v2"></path><path d="M13 11v2"></path></svg>',
    shieldCheck: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-check text-[#ff6b74]"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg>',
    arrowRight: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-right text-[#ff6b74] transition-transform group-hover:translate-x-1"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>',
    spinner: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="animate-spin"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>',
    phone: '<svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"></rect><path d="M12 18h.01"></path></svg>',
    x: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>',
    back: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"></path><path d="M19 12H5"></path></svg>',
    copy: '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path></svg>',
    check: '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"></path></svg>',
    calendar: '<svg xmlns="http://www.w3.org/2000/svg" width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v4"></path><path d="M16 2v4"></path><rect width="18" height="18" x="3" y="4" rx="2"></rect><path d="M3 10h18"></path></svg>',
    clock: '<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>',
    lockSmall: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-lock text-muse-400/70"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>',
    crown: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"></path><path d="M5 21h14"></path></svg>',
    circlePlay: '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polygon points="10 8 16 12 10 16 10 8"></polygon></svg>',
    circleHelp: '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><path d="M12 17h.01"></path></svg>',
    graduation: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 text-[#ff6b74]" aria-hidden="true"><path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"></path><path d="M22 10v6"></path><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"></path></svg>',
    apple: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-white"><path d="M12 20.94c1.5 0 2.75 1.06 4 1.06 3 0 6-8 6-12.22A4.91 4.91 0 0 0 17 5c-2.22 0-4 1.44-5 2-1-.56-2.78-2-5-2a4.9 4.9 0 0 0-5 4.78C2 14 5 22 8 22c1.25 0 2.5-1.06 4-1.06Z"></path><path d="M10 2c1 .5 2 2 2 5"></path></svg>',
    smartphone: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-white"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"></rect><path d="M12 18h.01"></path></svg>',
    share: '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"></line><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"></line></svg>',
    alert: '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>',
    gift: '<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-muse-300"><rect x="3" y="8" width="18" height="4" rx="1"></rect><path d="M12 8v13"></path><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"></path><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"></path></svg>'
  };

  var SH = '<svg viewBox="0 0 92 90" width="26" height="26" class="site-gears shrink-0" aria-hidden="true">' +
    '<g transform="translate(32 32)"><g class="site-gear" style="animation-duration:8.4s;animation-direction:normal">' +
    '<path d="M21.00 0.00L25.93 1.87L25.49 5.10L20.24 5.59L18.92 9.11L22.56 12.93L20.76 15.66L15.81 13.82L13.09 16.42L14.71 21.44L11.91 23.11L8.25 19.31L4.67 20.47L3.95 25.70L0.70 25.99L-0.94 20.98L-4.67 20.47L-7.59 24.87L-10.65 23.72L-9.95 18.49L-13.09 16.42L-17.63 19.11L-19.88 16.75L-16.99 12.34L-18.92 9.11L-24.17 9.57L-25.18 6.47L-20.66 3.75L-21.00 0.00L-25.93 -1.87L-25.49 -5.10L-20.24 -5.59L-18.92 -9.11L-22.56 -12.93L-20.76 -15.66L-15.81 -13.82L-13.09 -16.42L-14.71 -21.44L-11.91 -23.11L-8.25 -19.31L-4.67 -20.47L-3.95 -25.70L-0.70 -25.99L0.94 -20.98L4.67 -20.47L7.59 -24.87L10.65 -23.72L9.95 -18.49L13.09 -16.42L17.63 -19.11L19.88 -16.75L16.99 -12.34L18.92 -9.11L24.17 -9.57L25.18 -6.47L20.66 -3.75Z M14 0A14 14 0 1 0 -14 0A14 14 0 1 0 14 0Z" fill-rule="evenodd" fill="url(#site-gear-fill)"></path>' +
    '<circle r="15.6" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="0.8"></circle></g></g>' +
    '<g transform="translate(68 54)"><g class="site-gear" style="animation-duration:7.2s;animation-direction:reverse">' +
    '<path d="M16.00 0.00L19.93 1.67L19.47 4.57L15.22 4.94L13.86 8.00L16.42 11.41L14.58 13.69L10.71 11.89L8.00 13.86L8.52 18.10L5.78 19.15L3.33 15.65L0.00 16.00L-1.67 19.93L-4.57 19.47L-4.94 15.22L-8.00 13.86L-11.41 16.42L-13.69 14.58L-11.89 10.71L-13.86 8.00L-18.10 8.52L-19.15 5.78L-15.65 3.33L-16.00 0.00L-19.93 -1.67L-19.47 -4.57L-15.22 -4.94L-13.86 -8.00L-16.42 -11.41L-14.58 -13.69L-10.71 -11.89L-8.00 -13.86L-8.52 -18.10L-5.78 -19.15L-3.33 -15.65L-0.00 -16.00L1.67 -19.93L4.57 -19.47L4.94 -15.22L8.00 -13.86L11.41 -16.42L13.69 -14.58L11.89 -10.71L13.86 -8.00L18.10 -8.52L19.15 -5.78L15.65 -3.33Z M10.5 0A10.5 10.5 0 1 0 -10.5 0A10.5 10.5 0 1 0 10.5 0Z" fill-rule="evenodd" fill="url(#site-gear-fill)"></path>' +
    '<circle r="12.1" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="0.8"></circle></g></g>' +
    '<g transform="translate(44 73)"><g class="site-gear" style="animation-duration:5.4s;animation-direction:normal">' +
    '<path d="M11.00 0.00L13.91 1.56L13.34 4.23L10.05 4.47L8.43 7.07L9.65 10.14L7.50 11.82L4.82 9.89L1.91 10.83L0.88 13.97L-1.85 13.88L-2.66 10.67L-5.50 9.53L-8.31 11.27L-10.34 9.44L-8.90 6.47L-10.34 3.76L-13.61 3.29L-13.99 0.59L-10.97 -0.77L-10.34 -3.76L-12.54 -6.22L-11.09 -8.54L-7.91 -7.64L-5.50 -9.53L-5.60 -12.83L-3.01 -13.67L-1.15 -10.94L1.91 -10.83L3.95 -13.43L6.49 -12.41L6.15 -9.12L8.43 -7.07L11.66 -7.75L12.94 -5.33L10.57 -3.03Z M7 0A7 7 0 1 0 -7 0A7 7 0 1 0 7 0Z" fill-rule="evenodd" fill="url(#site-gear-fill)"></path>' +
    '<circle r="8.6" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="0.8"></circle></g></g>' +
    '<defs><linearGradient id="site-gear-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"></stop><stop offset="100%" stop-color="#ffd9dc"></stop></linearGradient></defs></svg>';

  /* ---------------- card + claim lucide icons ---------------- */
  var LUC = {
    "shield-check": '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path>',
    "copy": '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path>',
    "calendar-days": '<path d="M8 2v4"></path><path d="M16 2v4"></path><rect width="18" height="18" x="3" y="4" rx="2"></rect><path d="M3 10h18"></path><path d="M8 14h.01"></path><path d="M12 14h.01"></path><path d="M16 14h.01"></path><path d="M8 18h.01"></path><path d="M12 18h.01"></path><path d="M16 18h.01"></path>',
    "timer": '<line x1="10" x2="14" y1="2" y2="2"></line><line x1="12" x2="15" y1="14" y2="11"></line><circle cx="12" cy="14" r="8"></circle>',
    "lock": '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path>',
    "link": '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>',
    "link2": '<path d="M9 17H7A5 5 0 0 1 7 7h2"></path><path d="M15 7h2a5 5 0 1 1 0 10h-2"></path><line x1="8" x2="16" y1="12" y2="12"></line>',
    "arrow-right": '<path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path>',
    "loader-circle": '<path d="M21 12a9 9 0 1 1-6.219-8.56"></path>',
    "rotate3d": '<path d="M16.466 7.5C15.643 4.237 13.952 2 12 2 9.239 2 7 6.477 7 12s2.239 10 5 10c.342 0 .677-.069 1-.2"></path><path d="m15.194 13.707 3.814 1.86-1.86 3.814"></path><path d="M19 15.57c-1.804.885-4.274 1.43-7 1.43-5.523 0-10-2.239-10-5s4.477-5 10-5c4.838 0 8.873 1.718 9.8 4"></path>',
    "sparkles": '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"></path><path d="M20 3v4"></path><path d="M22 5h-4"></path><path d="M4 17v2"></path><path d="M5 18H3"></path>',
    "monitor-smartphone": '<path d="M18 8V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h8"></path><path d="M10 19v-3.96 3.15"></path><path d="M7 19h5"></path><rect width="6" height="10" x="16" y="12" rx="2"></rect>',
    "clock3": '<circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16.5 12"></polyline>',
    "credit-card": '<rect width="20" height="14" x="2" y="5" rx="2"></rect><line x1="2" x2="22" y1="10" y2="10"></line>',
    "circle-alert": '<circle cx="12" cy="12" r="10"></circle><line x1="12" x2="12" y1="8" y2="12"></line><line x1="12" x2="12.01" y1="16" y2="16"></line>',
    "chevron-down": '<path d="m6 9 6 6 6-6"></path>',
    "rotate-ccw": '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path>',
    "circle-check": '<circle cx="12" cy="12" r="10"></circle><path d="m9 12 2 2 4-4"></path>',
    "arrow-up-right": '<path d="M7 7h10v10"></path><path d="M7 17 17 7"></path>',
    "share2": '<circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"></line><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"></line>',
    "graduation-cap": '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"></path><path d="M22 10v6"></path><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"></path>',
    "maximize-2": '<polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" x2="14" y1="3" y2="10"></line><line x1="3" x2="10" y1="21" y2="14"></line>',
    "check": '<path d="M20 6 9 17l-5-5"></path>',
    "x": '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>',
    "user-round": '<circle cx="12" cy="8" r="5"></circle><path d="M20 21a8 8 0 0 0-16 0"></path>',
    "image-plus": '<path d="M16 5h6"></path><path d="M19 2v6"></path><path d="M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5"></path><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"></path><circle cx="9" cy="9" r="2"></circle>',
    "send-horizontal": '<path d="M3.714 3.048a.498.498 0 0 0-.683.627l2.843 7.627a2 2 0 0 1 0 1.396l-2.842 7.627a.498.498 0 0 0 .682.627l18-8.5a.5.5 0 0 0 0-.904z"></path><path d="M6 12h16"></path>'
  };
  function icon(name, cls, style, size) {
    var s = size || 24;
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-' + name + (cls ? " " + cls : "") + '"' + (style ? ' style="' + style + '"' : '') + '>' + LUC[name] + '</svg>';
  }

  /* ---------------- helpers ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (m) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m];
    });
  }
  function pad2(n) { return String(n).padStart(2, "0"); }
  function fmtKey(key) {
    var k = String(key || "").trim();
    if (k.length <= 8) return k;
    return k.slice(0, 4) + "••••" + k.slice(-4);
  }
  function fmtDate(ts) {
    var d = new Date(ts);
    return pad2(d.getMonth() + 1) + "/" + pad2(d.getDate()) + "/" + d.getFullYear();
  }
  function fmtLeft(ms) {
    var n = Math.max(0, Math.floor(ms / 1000));
    return Math.floor(n / 86400) + "d " + pad2(Math.floor((n % 86400) / 3600)) + ":" + pad2(Math.floor((n % 3600) / 60)) + ":" + pad2(n % 60);
  }
  function fmtShort(ms) {
    var n = Math.max(0, Math.floor(ms / 1000));
    var d = Math.floor(n / 86400);
    if (d >= 1) return C.daysLeft.replace("{n}", d);
    var h = Math.floor(n / 3600);
    if (h >= 1) return C.hoursLeft.replace("{n}", h);
    return C.daysLeft.replace("{n}", 0);
  }
  /* ---------------- sfx (WebAudio, live oscillator map) ---------------- */
  var audioCtx = null;
  function getAudio() {
    if (typeof window === "undefined") return null;
    if (!audioCtx) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }
  function tone(ctx, freq, offset, dur, vol, type, endFreq) {
    try {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      var t = ctx.currentTime + offset;
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, t);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
      gain.gain.setValueAtTime(1e-4, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(1e-4, t + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (e) {}
  }
  function sfx(kind) {
    var ctx = getAudio();
    if (!ctx) return;
    if (kind === "click") {
      tone(ctx, 1200, 0, 0.06, 0.08, "triangle", 700);
    } else if (kind === "toggle") {
      tone(ctx, 660, 0, 0.07, 0.08, "triangle");
      tone(ctx, 990, 0.05, 0.08, 0.07, "triangle");
    } else if (kind === "step") {
      tone(ctx, 523.25, 0, 0.12, 0.09);
      tone(ctx, 783.99, 0.08, 0.18, 0.09);
    } else if (kind === "success") {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(ctx, f, i * 0.09, 0.35, 0.09); });
      tone(ctx, 2093, 0.36, 0.4, 0.03);
    } else if (kind === "error") {
      tone(ctx, 330, 0, 0.16, 0.1, "sawtooth", 260);
      tone(ctx, 247, 0.14, 0.24, 0.09, "sawtooth", 196);
    }
  }
  function bindSfx() {
    document.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target.closest('button, a, [role="switch"], [role="button"]') : null;
      if (!t || t.hasAttribute("disabled") || t.getAttribute("aria-disabled") === "true") return;
      if (t.getAttribute("type") === "submit") return;
      sfx(t.getAttribute("role") === "switch" ? "toggle" : "click");
    }, true);
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
  }

  /* ---------------- keys registry ---------------- */
  function getKeys() { return readStore("keys", {}); }
  function setKeys(v) { writeStore("keys", v); }
  function resolveKey(rawKey) {
    var k = String(rawKey || "").trim().toUpperCase();
    var spec = SITE.keys[k];
    if (!spec) return null;
    var store = getKeys();
    if (!store[k]) {
      var now = Date.now();
      var act = typeof spec.activatedAt === "number" ? spec.activatedAt : now;
      store[k] = {
        key: k,
        activatedAt: act,
        expiresAt: typeof spec.expiresAt === "number" ? spec.expiresAt : act + spec.planDays * DAY,
        planDays: spec.planDays,
        secretNumber: spec.secretNumber || k,
        securityCode: spec.securityCode,
        claimCycle: Math.floor(Math.max(0, now - act) / DAY),
        claimUsed: 0
      };
      store[k].claimCycle = Math.floor(Math.max(0, now - act) / DAY);
      // Seed the current cycle to mirror the live card; ?claims=fresh starts with a full pool for testing.
      var fresh = /[?&]claims=fresh\b/.test(location.search);
      store[k].claimUsed = fresh ? 0 : Math.max(0, Math.min(C.claimDailyLimit || 15, typeof spec.initialUsed === "number" ? spec.initialUsed : 0));
      setKeys(store);
    }
    return store[k];
  }
  function saveRecord(rec) {
    if (!rec) return;
    var store = getKeys();
    store[rec.key] = rec;
    setKeys(store);
  }
  function cardFromRecord(rec) {
    var planMs = rec.planDays * DAY;
    return {
      key: rec.key,
      secretNumber: rec.secretNumber || rec.key,
      securityCode: rec.securityCode,
      planMinutes: rec.planDays * 1440,
      activatedAt: rec.activatedAt,
      expiresAt: typeof rec.expiresAt === "number" ? rec.expiresAt : rec.activatedAt + planMs
    };
  }
  // Daily claim pool: 15 per cycle counted from card activation, resets every 24h.
  function syncClaimUsage(rec) {
    var limit = C.claimDailyLimit || 15;
    var now = Date.now();
    var cycle = Math.floor(Math.max(0, now - rec.activatedAt) / DAY);
    var changed = false;
    if (rec.claimCycle !== cycle) { rec.claimCycle = cycle; rec.claimUsed = 0; changed = true; }
    if (typeof rec.claimUsed !== "number" || rec.claimUsed < 0) { rec.claimUsed = 0; changed = true; }
    if (changed) saveRecord(rec);
    var resetsAt = rec.activatedAt + (cycle + 1) * DAY;
    var used = Math.min(limit, rec.claimUsed);
    return { used: used, limit: limit, period: "day", resetsAt: resetsAt, cycle: cycle, left: Math.max(0, limit - used) };
  }
  function buildClaimLink(device, key, expiresAt) {
    var base = location.href.replace(/[#?].*$/, "").replace(/[^\/]*$/, "claim.html");
    return base + "?d=" + encodeURIComponent(device) + "&k=" + encodeURIComponent(key) + "&v=" + encodeURIComponent(visitorId()) + "&exp=" + encodeURIComponent(String(expiresAt));
  }

  /* ---------------- embers ---------------- */
  function spawnEmbers(count) {
    var host = $("#emberField");
    if (!host) return;
    var colors = ["0,255,120", "0,220,157", "150,255,190", "0,255,157"];
    var frag = document.createDocumentFragment();
    for (var i = 0; i < count; i++) {
      var s = document.createElement("span");
      s.className = "ember";
      var size = (2 + Math.random() * 3.6).toFixed(2);
      var c = colors[Math.floor(Math.random() * colors.length)];
      s.style.left = (Math.random() * 100).toFixed(2) + "%";
      s.style.width = size + "px";
      s.style.height = size + "px";
      s.style.background = "radial-gradient(circle, rgba(" + c + ",0.95) 0%, rgba(" + c + ",0.35) 40%, transparent 70%)";
      s.style.animationDuration = (9 + Math.random() * 10).toFixed(2) + "s, " + (1.2 + Math.random() * 1.6).toFixed(2) + "s";
      s.style.animationDelay = "-" + (Math.random() * 18).toFixed(2) + "s, -" + (Math.random() * 2.4).toFixed(2) + "s";
      s.style.setProperty("--dx", ((Math.random() - 0.5) * 70).toFixed(1) + "px");
      frag.appendChild(s);
    }
    host.appendChild(frag);
  }

  /* ---------------- views ---------------- */
  var els = {};
  var state = {
    view: "form",
    key: "",
    card: null,
    record: null,
    usage: null,
    timers: [],
    claim: { device: "mobile", claiming: null, error: "", results: {}, tutorialOpen: false, copied: {} }
  };

  function clearTimers() {
    state.timers.forEach(function (t) { clearInterval(t); });
    state.timers = [];
  }

  function setView(view) {
    state.view = view;
    $all("[data-view]").forEach(function (el) {
      el.hidden = el.getAttribute("data-view") !== view;
    });
    var main = $("#main");
    if (main) {
      main.classList.toggle("max-w-4xl", view === "card");
      main.classList.toggle("max-w-2xl", view !== "card");
    }
    var emblem = $("#heroEmblem");
    if (emblem) emblem.hidden = view === "card";
    var ks = $("#keysSlot");
    if (ks) ks.hidden = view !== "form";
  }

  function showError(title, message, showRetry) {
    clearTimers();
    sfx("error");
    var box = $("#errorSlot");
    box.innerHTML =
      '<div class="glass-strong reward-card np-error-card relative rounded-3xl p-6 shadow-premium sm:p-8">' +
        '<div class="np-error-icon">' + I.alert + '</div>' +
        '<h2 class="font-display text-xl font-bold text-white">' + esc(title) + '</h2>' +
        '<p class="mx-auto mt-2 max-w-sm text-sm text-white/55">' + esc(message) + '</p>' +
        '<div class="mt-6 flex flex-wrap items-center justify-center gap-2.5">' +
          (showRetry ? '<button type="button" data-action="retry" class="lg lg-solid lg-press inline-flex items-center justify-center rounded-full px-6 py-3 text-sm font-semibold text-white">' + esc(C.tryAgain) + '</button>' : '') +
          '<button type="button" data-action="reset" class="lg lg-press inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-medium text-white/85">' + I.back + '<span>' + esc(C.anotherCodeLabel) + '</span></button>' +
        '</div>' +
      '</div>';
    setView("error");
  }

  var lastReveal = null;

  function reveal(rawKey) {
    var k = String(rawKey || "").trim().toUpperCase();
    if (!k) { showError(C.errorVerifyTitle, C.errorEmptyKey, false); return; }
    lastReveal = k;
    var btn = $("#revealBtn");
    var btnHtml = btn ? btn.innerHTML : "";
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="glass-reveal-shine" aria-hidden="true"></span>' + I.spinner + esc(C.verifyingLabel);
    }
    setView("loading");
    state.key = k;
    setTimeout(function () {
      var rec = resolveKey(k);
      if (rec) {
        if (btn) { btn.innerHTML = btnHtml; btn.disabled = false; }
        openCard(rec);
        return;
      }
      // Admin-panel generated keys: redeem on server, then open the
      // original src access card + save under My Keys.
      var tg = window.Telegram && window.Telegram.WebApp;
      var auth = new URLSearchParams(location.search).get("auth") || "";
      try { auth = auth || localStorage.getItem("miniapp_auth") || ""; } catch (e) {}
      fetch("/api/keys/redeem", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({key: k, auth: auth, initData: tg ? tg.initData || "" : ""})
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (btn) { btn.innerHTML = btnHtml; btn.disabled = false; }
        if (!d || d.error || !d.ok) {
          showError(C.errorVerifyTitle, (d && d.error) || C.errorVerifyFailed, true);
          return;
        }
        try { localStorage.setItem("access_token", d.access_token || ""); } catch (e) {}
        var now = Date.now();
        var exp = d.expires_at ? d.expires_at * 1000 : now + 30 * DAY;
        var rec2 = {
          key: k, activatedAt: now, expiresAt: exp,
          planDays: Math.max(1, Math.round((exp - now) / DAY)),
          secretNumber: k, securityCode: "•••",
          claimCycle: 0, claimUsed: 0
        };
        saveRecord(rec2);
        openCard(rec2);
      }).catch(function () {
        if (btn) { btn.innerHTML = btnHtml; btn.disabled = false; }
        showError(C.errorVerifyTitle, C.errorNetwork || C.errorVerifyFailed, true);
      });
    }, 650);
  }

  function openCard(rec) {
    clearTimers();
    state.record = rec;
    state.card = cardFromRecord(rec);
    state.usage = syncClaimUsage(rec);
    state.claim = { device: "mobile", claiming: null, error: "", results: {}, tutorialOpen: false, copied: {} };
    renderCard();
    renderKeys();
    setView("card");
    sfx("success");
    var t = setInterval(function () { tickCard(); tickClaim(); }, 1000);
    state.timers.push(t);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Live n3d crystal: 14 extruded layers + gradient face, unique gradient ids per card side.
  function n3dHtml(id, className, style) {
    var layers = "";
    for (var c = 0; c < 14; c++) {
      var u = c / 13;
      var f = Math.round(70 - u * 52);
      layers +=
        '<svg viewBox="0 0 40 52" class="n3d-layer" style="transform: translateZ(calc(var(--u, 1px) * ' + (-(c + 1) * 1.5) + '));">' +
          '<path d="M0 0h11v52H0zM29 0h11v52H29z" fill="hsl(357 92% ' + (f * 0.42) + '%)"></path>' +
          '<path d="M0 0h11l29 52H29z" fill="hsl(357 92% ' + (f * 0.55) + '%)"></path>' +
        '</svg>';
    }
    layers +=
      '<svg viewBox="0 0 40 52" class="n3d-layer n3d-face">' +
        '<defs>' +
          '<linearGradient id="' + id + 'bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#c20812"></stop><stop offset="100%" stop-color="#8a050c"></stop></linearGradient>' +
          '<linearGradient id="' + id + 'rib" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff3a44"></stop><stop offset="45%" stop-color="#e50914"></stop><stop offset="100%" stop-color="#b5060f"></stop></linearGradient>' +
          '<linearGradient id="' + id + 'shine" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#fff" stop-opacity="0"></stop><stop offset="50%" stop-color="#fff" stop-opacity="0.75"></stop><stop offset="100%" stop-color="#fff" stop-opacity="0"></stop></linearGradient>' +
          '<filter id="' + id + 'blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6"></feGaussianBlur></filter>' +
          '<clipPath id="' + id + 'clip"><path d="M0 0h11v52H0zM29 0h11v52H29z"></path><path d="M0 0h11l29 52H29z"></path></clipPath>' +
          '<clipPath id="' + id + 'bars"><path d="M0 0h11v52H0zM29 0h11v52H29z"></path></clipPath>' +
        '</defs>' +
        '<path d="M0 0h11v52H0zM29 0h11v52H29z" fill="url(#' + id + 'bar)"></path>' +
        '<g clip-path="url(#' + id + 'bars)"><path d="M0 0h11l29 52H29z" fill="#000" fill-opacity="0.6" filter="url(#' + id + 'blur)"></path></g>' +
        '<path d="M0 0h11l29 52H29z" fill="url(#' + id + 'rib)"></path>' +
        '<path d="M0 0h11M29 0h11" stroke="#ffb3b7" stroke-opacity="0.7" stroke-width="0.6"></path>' +
        '<path d="M0.3 0.3L29.3 51.7" stroke="#fff" stroke-opacity="0.25" stroke-width="0.35"></path>' +
        '<g clip-path="url(#' + id + 'clip)"><g transform="skewX(-18)"><rect class="n3d-shine" x="-30" y="-10" width="18" height="72" fill="url(#' + id + 'shine)"></rect></g></g>' +
      '</svg>';
    return '<div class="n3d ' + (className || "") + '"' + (style ? ' style="' + style + '"' : '') + ' aria-hidden="true">' +
      '<div class="n3d-glow"></div>' +
      '<div class="n3d-float"><div class="n3d-spin">' + layers + '</div></div>' +
    '</div>';
  }

  function renderCard() {
    var d = state.card;
    if (!d) return;
    var now = Date.now();
    var left = d.expiresAt - now;
    var active = left > 0;
    var total = d.expiresAt - d.activatedAt;
    var pct = active && total > 0 ? Math.min(1, left / total) : 0;
    var planDays = Math.round(d.planMinutes / 1440);
    var planLabel = C.planLabel.replace("{n}", planDays + " Days");
    var circ = 2 * Math.PI * 26;
    var ringColor = active ? "#ff1f2d" : "#f5c451";

    var front =
      '<div class="access-frame" style="border-radius: calc(var(--u) * 47);">' +
      '<div class="access-card relative flex aspect-[920/570] w-full flex-col overflow-hidden" style="border-radius: calc(var(--u) * 44); padding: calc(var(--u) * 38) calc(var(--u) * 35) calc(var(--u) * 33);">' +
        '<div class="pointer-events-none absolute inset-0" aria-hidden="true">' +
          '<div class="access-texture"></div>' +
          '<div class="access-streak access-streak-a"></div>' +
          '<div class="access-streak access-streak-b"></div>' +
          n3dHtml("npn0", "absolute", "right: calc(var(--u) * 58); top: calc(var(--u) * 78); width: calc(var(--u) * 160); height: calc(var(--u) * 210);") +
          '<div class="access-holo" style="--gx: 30%; --gy: 0%;"></div>' +
          '<div class="access-glare" style="--gx: 30%; --gy: 0%;"></div>' +
          '<div class="access-sheen"></div>' +
        '</div>' +
        '<div class="relative flex items-center justify-between" style="padding-left: calc(var(--u) * 14); padding-right: calc(var(--u) * 14);">' +
          '<span class="lg inline-flex items-center rounded-full font-semibold ' + (active ? "lg-green text-green-300" : "lg-red text-red-200") + '" style="font-size: max(10px, calc(var(--u) * 26)); line-height: 1.2; height: calc(var(--u) * 52); gap: calc(var(--u) * 14); padding-left: calc(var(--u) * 22); padding-right: calc(var(--u) * 26);">' +
            '<span class="rounded-full ' + (active ? "access-dot bg-green-400" : "bg-red-400") + '" style="width: calc(var(--u) * 16); height: calc(var(--u) * 16);"></span>' +
            (active ? C.cardActiveLabel : C.cardExpiredLabel) + '</span>' +
          '<span class="inline-flex items-center text-white/85" style="font-size: max(9px, calc(var(--u) * 22)); line-height: 1.2; gap: calc(var(--u) * 14);">' +
            '<span class="lg lg-icon inline-flex items-center justify-center rounded-full" style="width: calc(var(--u) * 50); height: calc(var(--u) * 50);">' +
              icon("shield-check", "text-white", "width: calc(var(--u) * 26); height: calc(var(--u) * 26);") +
            '</span>' + esc(C.cardSecureAccessLabel) + '</span>' +
        '</div>' +
        '<div class="relative" style="margin-top: calc(var(--u) * 50); padding-left: calc(var(--u) * 14);">' +
          '<div class="flex items-center" style="gap: calc(var(--u) * 18);">' +
            '<p class="text-white/60" style="font-size: max(10px, calc(var(--u) * 30)); line-height: 1.2;">' + esc(C.cardSecretLabel) + '</p>' +
          '</div>' +
          '<div class="flex items-center" style="margin-top: calc(var(--u) * 3); gap: calc(var(--u) * 24);">' +
            '<span class="relative block min-w-0 break-all font-display font-bold tracking-tight" style="font-size: calc(var(--u) * 32); line-height: 1.1;">' +
              '<span class="access-number-glow absolute inset-0" aria-hidden="true">' + esc(d.secretNumber) + '</span>' +
              '<span class="access-number relative block">' + esc(d.secretNumber) + '</span>' +
            '</span>' +
            '<button type="button" data-action="copy-secret" aria-label="' + esc(C.copySecretLabel) + '" class="lg lg-icon lg-press inline-flex shrink-0 items-center justify-center rounded-full text-white" style="width: calc(var(--u) * 64); height: calc(var(--u) * 64);">' +
              icon("copy", "", "width: calc(var(--u) * 28); height: calc(var(--u) * 28);") +
            '</button>' +
          '</div>' +
        '</div>' +
        '<div class="relative grid grid-cols-[270fr_340fr_215fr]" style="margin-top: calc(var(--u) * 35); height: calc(var(--u) * 140); gap: calc(var(--u) * 14);">' +
          '<div class="access-tile flex min-w-0 items-center" style="border-radius: calc(var(--u) * 22); padding: 0 calc(var(--u) * 22); gap: calc(var(--u) * 16);">' +
            '<span class="lg lg-icon inline-flex shrink-0 items-center justify-center rounded-full" style="width: calc(var(--u) * 56); height: calc(var(--u) * 56);">' +
              icon("calendar-days", "text-white", "width: calc(var(--u) * 27); height: calc(var(--u) * 27);") +
            '</span>' +
            '<div class="min-w-0 whitespace-nowrap">' +
              '<p class="text-white/60" style="font-size: max(7px, calc(var(--u) * 20)); line-height: 1.2;">' + esc(C.cardExpiryLabel) + '</p>' +
              '<p class="font-display font-semibold text-white" style="font-size: calc(var(--u) * 30); line-height: 1.2; margin-top: calc(var(--u) * 4);">' + fmtDate(d.expiresAt) + '</p>' +
              '<p class="text-white/50" style="font-size: max(7px, calc(var(--u) * 18)); line-height: 1.2;">(' + esc(planDays + " Days") + ')</p>' +
            '</div>' +
          '</div>' +
          '<div class="access-tile flex min-w-0 items-center" style="border-radius: calc(var(--u) * 22); padding: 0 calc(var(--u) * 24); gap: calc(var(--u) * 22);">' +
            '<div class="relative shrink-0" style="width: calc(var(--u) * 90); height: calc(var(--u) * 90);">' +
              '<svg viewBox="0 0 64 64" class="h-full w-full -rotate-90"><circle cx="32" cy="32" r="26" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="5.5"></circle>' +
              '<circle id="cardRing" cx="32" cy="32" r="26" fill="none" stroke="' + ringColor + '" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="' + circ + '" stroke-dashoffset="' + (circ * (1 - pct)) + '" class="access-ring"></circle></svg>' +
              icon("timer", "absolute inset-0 m-auto " + (active ? "text-red-300/90" : "text-amber-200"), "width: calc(var(--u) * 34); height: calc(var(--u) * 34);") +
            '</div>' +
            '<div class="min-w-0 whitespace-nowrap">' +
              '<p class="text-white/60" style="font-size: max(7px, calc(var(--u) * 20)); line-height: 1.2;">' + esc(C.cardTimeLeftLabel) + '</p>' +
              '<p id="cardTimeLeft" class="font-display font-bold tabular-nums text-white" style="font-size: calc(var(--u) * 30); line-height: 1.2; margin-top: calc(var(--u) * 4);">' + fmtLeft(left) + '</p>' +
              '<p id="cardLiveLabel" class="text-white/50" style="font-size: max(7px, calc(var(--u) * 20)); line-height: 1.2;">' + (active ? C.cardLiveLabel : C.cardEndedLabel) + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="access-tile flex min-w-0 items-center" style="border-radius: calc(var(--u) * 22); padding: 0 calc(var(--u) * 18); gap: calc(var(--u) * 14);">' +
            '<span class="lg lg-icon inline-flex shrink-0 items-center justify-center rounded-full" style="width: calc(var(--u) * 52); height: calc(var(--u) * 52);">' +
              icon("lock", "text-white", "width: calc(var(--u) * 24); height: calc(var(--u) * 24);") +
            '</span>' +
            '<div class="min-w-0 whitespace-nowrap">' +
              '<p class="text-white/60" style="font-size: max(7px, calc(var(--u) * 18)); line-height: 1.2;">' + esc(C.cardSecurityLabel) + '</p>' +
              '<p class="lg lg-inset flex items-center justify-center font-display font-bold tracking-wider text-white" style="font-size: calc(var(--u) * 30); line-height: 1.2; margin-top: calc(var(--u) * 8); width: calc(var(--u) * 104); height: calc(var(--u) * 52); border-radius: calc(var(--u) * 16);">' + esc(d.securityCode) + '</p>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="access-tile access-status relative flex items-center justify-between overflow-hidden" style="margin-top: calc(var(--u) * 31); height: calc(var(--u) * 80); border-radius: calc(var(--u) * 22); padding: 0 calc(var(--u) * 16) 0 calc(var(--u) * 32);">' +
          '<div class="flex items-center text-white/90" style="font-size: max(9px, calc(var(--u) * 22)); line-height: 1.2; gap: calc(var(--u) * 22);">' +
            '<span id="cardStatusIcon" class="lg lg-icon inline-flex shrink-0 items-center justify-center rounded-full ' + (active ? "lg-green" : "lg-red") + '" style="width: calc(var(--u) * 54); height: calc(var(--u) * 54);">' +
              icon("shield-check", active ? "fill-green-500 text-green-950" : "fill-red-500 text-red-950", "width: calc(var(--u) * 30); height: calc(var(--u) * 30);") +
            '</span>' +
            '<span id="cardStatusText">' + statusText(active) + '</span>' +
          '</div>' +
          '<span class="lg lg-red inline-flex items-center rounded-full font-semibold text-white" style="font-size: max(8px, calc(var(--u) * 17)); line-height: 1.2; height: calc(var(--u) * 44); padding-left: calc(var(--u) * 22); padding-right: calc(var(--u) * 22);">' + esc(planLabel) + '</span>' +
          '<span class="access-status-glow ' + (active ? "text-green-500" : "text-red-500") + '" aria-hidden="true"></span>' +
        '</div>' +
      '</div></div>';

    var back =
      '<div class="access-frame" style="border-radius: calc(var(--u) * 47);">' +
        '<div class="access-card relative flex h-full w-full flex-col overflow-hidden" style="border-radius: calc(var(--u) * 44);">' +
          '<div class="pointer-events-none absolute inset-0">' +
            '<div class="access-texture"></div><div class="access-streak access-streak-a"></div>' +
            '<div class="access-glare" style="--gx: 30%; --gy: 0%;"></div><div class="access-sheen"></div>' +
          '</div>' +
          '<div class="access-stripe relative w-full" style="margin-top: calc(var(--u) * 64); height: calc(var(--u) * 92);"></div>' +
          '<div class="relative flex flex-1 items-center" style="padding: 0 calc(var(--u) * 56); gap: calc(var(--u) * 40);">' +
            n3dHtml("npn1", "relative shrink-0", "width: calc(var(--u) * 150); height: calc(var(--u) * 196);") +
            '<div class="min-w-0">' +
              '<p class="access-brand font-display font-bold tracking-[0.2em] text-[#e50914]" style="font-size: calc(var(--u) * 64); line-height: 1.1;">' + esc(C.cardBackBrand) + '</p>' +
              '<p class="text-white/70" style="font-size: max(9px, calc(var(--u) * 26)); line-height: 1.2; margin-top: calc(var(--u) * 8);">' + esc(C.cardBackSub) + '</p>' +
              '<span class="relative block min-w-0 break-all font-mono font-bold" style="font-size: max(9px, calc(var(--u) * 30)); line-height: 1.2; margin-top: calc(var(--u) * 22);">' +
                '<span class="access-number-glow absolute inset-0" aria-hidden="true">' + esc(d.secretNumber) + '</span>' +
                '<span class="access-number relative block">' + esc(d.secretNumber) + '</span>' +
              '</span>' +
            '</div>' +
          '</div>' +
          '<p class="relative text-center text-white/40" style="font-size: max(8px, calc(var(--u) * 18)); line-height: 1.2; padding-bottom: calc(var(--u) * 30);">' + esc(planLabel) + ' · ' + esc(C.cardSecureAccessLabel) + '</p>' +
        '</div>' +
      '</div>';

    els.cardSlot.innerHTML =
      '<div class="access-wrap mx-auto w-full max-w-[860px]" id="accessWrap">' +
        '<div class="access-tilt face-front" id="accessTilt" style="transform: rotateX(0deg) rotateY(0deg);">' +
          front +
          '<div class="access-back" aria-hidden="true">' + back + '</div>' +
        '</div>' +
        '<p class="mt-4 flex items-center justify-center gap-2 text-xs text-white/45">' +
          icon("rotate3d", "access-hint text-muse-300", null, 14) + esc(C.dragHint) +
        '</p>' +
      '</div>' +
      '<div id="claimPanel"></div>' +
      '<button type="button" data-action="reset" class="lg lg-press mx-auto mt-6 flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium text-white/85">' +
        icon("rotate-ccw", "", null, 14) + esc(C.anotherCodeLabel) +
      '</button>';

    renderClaimPanel();
    bindCard();
  }

  /* ---------------- claim panel ---------------- */
  function splitClaimTitle(title) {
    var parts = String(title || "").trim().split(/\s+/);
    if (parts.length < 3) return ["", parts.join(" ")];
    return [parts.slice(0, -2).join(" "), parts.slice(-2).join(" ")];
  }
  function claimDevice(key) {
    var list = C.claimDevices || [];
    for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i];
    return list[0];
  }
  function fmtHms(msLeft) {
    var total = Math.max(0, Math.ceil(msLeft / 1000));
    return pad2(Math.floor(total / 3600)) + ":" + pad2(Math.floor((total % 3600) / 60)) + ":" + pad2(total % 60);
  }
  function claimCountdown(msLeft) {
    var g = Math.max(0, Math.floor(msLeft / 1000));
    var y = Math.floor(g / 86400), v = Math.floor((g % 86400) / 3600);
    return (y > 0 ? y + "d " : "") + (y > 0 || v > 0 ? pad2(v) + ":" : "") + pad2(Math.floor((g % 3600) / 60)) + ":" + pad2(g % 60);
  }
  function fmtUtcStamp(ts) {
    try {
      return new Date(ts).toLocaleString("en-US", { timeZone: "UTC", hour12: false, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    } catch (e) { return fmtDate(ts); }
  }
  function claimIconHtml(spec, className, delay) {
    var d = delay || 0;
    if (spec.video) {
      return '<span class="relative inline-block ' + className + '" aria-hidden="true">' +
        '<video data-loop-icon="true" src="' + esc(spec.video) + '" autoplay loop playsinline preload="metadata" disablepictureinpicture controlslist="nodownload" class="pointer-events-none h-full w-full rounded-xl object-cover"></video>' +
      '</span>';
    }
    if (spec.photo) {
      return '<span class="cx-3d relative inline-block ' + className + '" aria-hidden="true">' +
        '<span class="cx-3d-floor" style="animation-delay: ' + d + 'ms;"></span>' +
        '<span class="cx-3d-spin cx-3d-photo ' + spec.photo + ' absolute inset-0 overflow-hidden rounded-xl" style="animation-delay: ' + d + 'ms;">' +
          '<img src="' + esc(spec.icon) + '" alt="" class="h-full w-full object-cover" draggable="false">' +
          '<span class="cx-3d-shine absolute inset-0" style="animation-delay: ' + (d + 600) + 'ms;"></span>' +
        '</span>' +
      '</span>';
    }
    var mask = "mask: url('" + esc(spec.icon) + "') center center / contain no-repeat; animation-delay: " + (d + 600) + "ms;";
    return '<span class="cx-3d relative inline-block ' + className + '" aria-hidden="true">' +
      '<span class="cx-3d-floor" style="animation-delay: ' + d + 'ms;"></span>' +
      '<span class="cx-3d-spin absolute inset-0" style="animation-delay: ' + d + 'ms;">' +
        '<img src="' + esc(spec.icon) + '" alt="" class="h-full w-full object-contain" draggable="false">' +
        '<span class="cx-3d-shine absolute inset-0" style="' + mask + '"></span>' +
      '</span>' +
    '</span>';
  }
  function tutorialCardHtml(opts) {
    var hasFullImg = !!opts.fullscreenImg;
    var fullChip = hasFullImg
      ? '<span class="icon-video relative inline-block shrink-0 overflow-hidden rounded-[8px] h-full w-full rounded-[inherit]" aria-hidden="true"><img src="' + esc(opts.fullscreenImg) + '" alt="" loading="lazy" decoding="async" class="h-full w-full object-cover"></span>'
      : '<span class="h-full w-full rounded-[inherit]" aria-hidden="true">' + icon("maximize-2", "", null, 13) + '</span>';
    var shareChip = icon("share2", "", null, 13);
    return '<div class="cx-shell relative min-w-0 overflow-hidden rounded-[28px] p-4 sm:p-5">' +
      '<span class="cx-edge" aria-hidden="true"></span>' +
      '<div class="mb-4 flex items-center gap-3">' +
        '<span class="cx-glass flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">' + (opts.iconHtml || icon(opts.iconName || "credit-card", "text-white", null, 20)) + '</span>' +
        '<div class="min-w-0">' +
          '<p class="truncate font-display text-base font-bold cx-t1">' + esc(opts.title) + '</p>' +
          '<p class="truncate text-xs cx-t3">' + esc(opts.hint) + '</p>' +
        '</div>' +
      '</div>' +
      '<div class="tut-video relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black">' +
        '<video src="' + esc(opts.video) + '" controls controlslist="nodownload" disablepictureinpicture playsinline preload="metadata" class="absolute inset-0 h-full w-full bg-black object-contain"></video>' +
        '<div aria-live="polite" class="edu-notice pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center p-2.5 transition-all duration-700 sm:p-3 translate-y-0 opacity-100">' +
          '<span class="edu-notice-pill inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-white sm:text-xs">' +
            icon("graduation-cap", "shrink-0 text-[#ff6b74]", null, 14) +
            '<span class="truncate">' + esc(C.eduNotice) + '</span>' +
          '</span>' +
        '</div>' +
      '</div>' +
      '<div class="mt-4 grid grid-cols-2 gap-2.5">' +
        '<button type="button" class="tut-btn tut-btn-primary group" data-tut="fullscreen">' +
          '<span class="tut-btn-chip" aria-hidden="true">' + fullChip + '</span>' +
          '<span class="truncate">' + esc(C.fullScreen) + '</span>' +
        '</button>' +
        '<button type="button" class="tut-btn tut-btn-ghost group" data-tut="share">' +
          '<span class="tut-btn-chip" aria-hidden="true">' + shareChip + '</span>' +
          '<span class="truncate">' + esc(C.shareVideo) + '</span>' +
        '</button>' +
      '</div>' +
    '</div>';
  }
  function paymentTutorialHtml() {
    return '<div class="cx-device mt-3">' +
      tutorialCardHtml({
        title: C.paymentIssueLabel,
        hint: C.paymentIssueSub,
        iconName: "credit-card",
        video: C.paymentIssueVideo,
        fullscreenImg: "assets/img/tut-fullscreen.jpg"
      }) +
    '</div>';
  }
  function claimResultHtml(meta, result) {
    var now = Date.now();
    var ms = result.expiresAt - now;
    var copied = !!state.claim.copied[meta.key];
    var heading = '<div class="flex items-center gap-4">' +
      '<span class="cx-glass flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl">' + claimIconHtml(meta, "h-11 w-11", 300) + '</span>' +
      '<div class="min-w-0 flex-1">' +
        '<p class="truncate font-display text-lg font-bold cx-t1">' + esc(meta.label) + ' link</p>' +
        '<p class="truncate text-xs cx-t3">' + esc(meta.hint) + '</p>' +
      '</div>' +
      '<span class="cx-ready inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide">' +
        '<span class="access-dot h-2 w-2 rounded-full bg-green-400"></span>' + esc(C.claimReadyLabel) +
      '</span>' +
    '</div>';
    var field = '<div class="cx-field mt-5 flex min-w-0 items-center gap-3 rounded-full px-4 py-3">' +
      icon("link", "shrink-0 text-muse-400", null, 16) +
      '<p class="truncate font-mono text-[13px] text-white/75" title="' + esc(result.link) + '">' + esc(result.link) + '</p>' +
    '</div>';
    var actions = '<div class="mt-3 grid grid-cols-2 gap-3">' +
      '<button type="button" data-action="copy-claim-link" data-device="' + esc(meta.key) + '" data-link="' + esc(result.link) + '" class="cx-ghost inline-flex min-w-0 items-center justify-center gap-2 rounded-full px-3 py-3 text-[15px] font-semibold' + (copied ? " cx-ghost-ok" : "") + '">' +
        (copied ? icon("circle-check", "text-green-300", null, 17) : icon("copy", "cx-t1", null, 17)) +
        '<span class="truncate cx-t1">' + esc(copied ? C.claimCopiedLabel : C.claimCopyLabel) + '</span>' +
      '</button>' +
      '<a href="' + esc(result.link) + '" target="_blank" rel="noopener noreferrer" class="cx-cta inline-flex min-w-0 items-center justify-center gap-2 rounded-full px-3 py-3 text-[15px] font-semibold text-white">' +
        '<span class="icon-video relative inline-block shrink-0 overflow-hidden rounded-[8px] h-6 w-6" aria-hidden="true"><img src="assets/img/open-link-icon.jpg" alt="" loading="lazy" decoding="async" class="h-full w-full object-cover"></span>' +
        '<span class="truncate">' + esc(C.claimOpenLabel) + '</span>' +
      '</a>' +
    '</div>';
    var expiryEnd = result.expiresAt !== null ? '<div class="cx-rule my-5" aria-hidden="true"></div>' +
      '<div class="flex min-w-0 items-center justify-between gap-3">' +
        '<div class="min-w-0">' +
          '<p class="text-[10px] font-semibold uppercase tracking-[0.16em] cx-t3">' + esc(C.claimExpiryTitle) + ' (UTC)</p>' +
          '<p class="mt-1 truncate text-sm font-semibold cx-t1">' + esc(fmtUtcStamp(result.expiresAt)) + '</p>' +
        '</div>' +
        (ms <= 0
          ? '<span class="cx-timer shrink-0 rounded-2xl px-3.5 py-2 text-sm font-semibold text-red-200">' + esc(C.claimExpiryEnded) + '</span>'
          : '<div class="cx-timer flex shrink-0 items-center gap-2 rounded-2xl px-3 py-2">' + icon("clock3", "cx-t1", null, 18) +
              '<div><p class="text-[10px] font-medium uppercase tracking-wider cx-t2">' + esc(C.claimCountdownTemplate.replace("{time}", "").trim() || "Ends in") + '</p>' +
              '<p class="font-display text-base font-bold tabular-nums leading-tight cx-t1" data-claim-exp="' + result.expiresAt + '">' + claimCountdown(ms) + '</p></div></div>') +
      '</div>' : "";
    return '<div class="cx-shell cx-device relative min-w-0 overflow-hidden rounded-[28px] p-5 sm:p-6" style="animation-delay: 0ms;">' +
      '<span class="cx-edge" aria-hidden="true"></span>' + heading + field + actions + expiryEnd +
    '</div>';
  }

  function renderClaimPanel() {
    var host = $("#claimPanel");
    if (!host) return;
    var usage = state.usage;
    if (!usage && state.record) usage = syncClaimUsage(state.record);
    var left = usage ? Math.max(0, usage.limit - usage.used) : null;
    var limitReached = left === 0;
    var claiming = state.claim.claiming;
    var activeDevice = claimDevice(state.claim.device);
    var parts = splitClaimTitle(C.claimTitle);
    var devices = C.claimDevices || [];
    var msLeft = usage && usage.resetsAt ? usage.resetsAt - Date.now() : null;
    var urgent = limitReached;

    var deviceButtons = devices.map(function (spec, idx) {
      var on = spec.key === state.claim.device;
      var done = !!state.claim.results[spec.key];
      return '<button type="button" role="radio" aria-checked="' + (on ? "true" : "false") + '" data-action="claim-device" data-claim-device="' + esc(spec.key) + '" class="cx-opt relative flex min-w-0 flex-col items-center rounded-[20px] px-1.5 pb-3 pt-3 sm:px-3 ' + (on ? "cx-opt-on" : "") + '">' +
        (done ? '<span class="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-green-500">' + icon("circle-check", "text-white", "width:12px;height:12px;", 12) + '</span>' : '') +
        claimIconHtml(spec, "h-14 w-14 sm:h-16 sm:w-16", idx * 700) +
        '<span class="mt-2 w-full truncate text-center text-[13px] font-semibold cx-t1 sm:text-sm">' + esc(spec.label) + '</span>' +
        '<span class="hidden w-full truncate text-center text-[11px] cx-t3 min-[400px]:block">' + esc(spec.hint) + '</span>' +
      '</button>';
    }).join("");

    var btnInner;
    if (claiming) {
      btnInner = icon("loader-circle", "animate-spin", null, 20) + esc(C.claimLoadingLabel);
    } else if (limitReached) {
      btnInner = esc(C.claimLimitReached);
    } else {
      btnInner = icon("link2", "shrink-0", null, 20) +
        '<span class="truncate" id="claimBtnLabel">' + esc(C.claimButtonLabel + " · " + activeDevice.label) + '</span>' +
        icon("arrow-right", "shrink-0 transition-transform group-hover:translate-x-1", null, 18);
    }

    var errorLine = state.claim.error
      ? '<p class="mt-4 flex items-center justify-center gap-2 text-center text-sm text-red-300">' + icon("circle-alert", "shrink-0", null, 14) + esc(state.claim.error) + '</p>'
      : '';

    var timerHtml = msLeft !== null
      ? '<div class="cx-timer mx-auto mt-5 flex max-w-[440px] items-center justify-between gap-3 rounded-2xl px-4 py-3">' +
          '<div class="flex min-w-0 items-center gap-2.5">' +
            icon("clock3", "shrink-0 " + (urgent ? "text-red-300" : "cx-t1"), null, 18) +
            '<div class="min-w-0">' +
              '<p class="text-[10px] font-semibold uppercase tracking-[0.16em] cx-t2">' + esc(C.claimLimitRefillsLabel) + '</p>' +
              '<p class="truncate text-xs cx-t3">' + esc(C.claimRefillSub) + '</p>' +
            '</div>' +
          '</div>' +
          '<p class="shrink-0 font-display text-xl font-bold tabular-nums ' + (urgent ? "text-red-300" : "cx-t1") + '" data-refill-timer="' + usage.resetsAt + '">' + fmtHms(msLeft) + '</p>' +
        '</div>'
      : '';
    var noteHtml = usage
      ? '<p class="mt-5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-xs text-white/40">' +
          icon("lock", "shrink-0 text-muse-400/70", null, 13) +
          '<span id="claimLeftNote">' + esc(C.claimLockNote.replace("{left}", String(left)).replace("{limit}", String(usage.limit))) + '</span>' +
        '</p>'
      : '<p class="mt-5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-xs text-white/40">' +
          icon("lock", "shrink-0 text-muse-400/70", null, 13) + '<span>' + esc(C.claimOneAtATime) + '</span>' +
        '</p>';

    var paymentBlock = C.paymentIssueVideo
      ? '<div class="mt-5 anim-paused" id="paymentWrap">' +
          '<button type="button" data-action="toggle-payment" aria-expanded="' + (state.claim.tutorialOpen ? "true" : "false") + '" class="cx-shell group relative flex w-full items-center gap-4 overflow-hidden rounded-[24px] px-5 py-4 text-left transition-transform active:scale-[0.99]">' +
            '<span class="cx-edge" aria-hidden="true"></span>' +
            '<span class="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-amber-300/30 bg-amber-400/10">' +
              icon("credit-card", "text-amber-300", null, 20) +
              icon("circle-alert", "absolute -right-1 -top-1 rounded-full bg-[#120a0a] text-red-400", null, 14) +
            '</span>' +
            '<span class="min-w-0 flex-1">' +
              '<span class="block truncate font-display text-base font-bold cx-t1">' + esc(C.paymentIssueLabel) + '</span>' +
              '<span class="block truncate text-xs cx-t3">' + esc(C.paymentIssueSub) + '</span>' +
            '</span>' +
            '<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e50914] text-white shadow-[0_0_18px_rgba(229,9,20,0.45)] transition-transform group-hover:scale-105">' +
              icon("chevron-down", "transition-transform duration-300 " + (state.claim.tutorialOpen ? "rotate-180" : ""), null, 18) +
            '</span>' +
          '</button>' +
          (state.claim.tutorialOpen ? paymentTutorialHtml() : "") +
        '</div>'
      : '';

    var resultsHtml = devices.filter(function (spec) { return !!state.claim.results[spec.key]; }).map(function (spec) {
      return claimResultHtml(spec, state.claim.results[spec.key]);
    }).join("");
    var resultsBlock = resultsHtml ? '<div class="mt-5 grid min-w-0 grid-cols-1 gap-4 text-left">' + resultsHtml + '</div>' : "";

    host.innerHTML =
      '<div class="cx-shell relative mt-6 overflow-hidden rounded-[32px] px-5 pb-6 pt-8 sm:px-8 sm:pb-8 sm:pt-10">' +
        '<span class="cx-edge" aria-hidden="true"></span>' +
        '<div class="flex flex-col items-center text-center">' +
          '<div class="cx-glass flex h-20 w-20 items-center justify-center rounded-[22px]">' +
            claimIconHtml({ icon: C.claimIcon }, "h-20 w-20", 0) +
          '</div>' +
          (C.claimPercent ? '<span class="cx-badge mt-5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tabular-nums">' + icon("sparkles", "", null, 12) + esc(C.claimPercent) + '%</span>' : '') +
          '<h3 class="mt-3 font-display text-2xl font-bold leading-tight cx-t1 sm:text-[28px]">' +
            (parts[0] ? esc(parts[0]) + ' ' : '') +
            '<span class="text-[#ff2a3a]">' + esc(parts[1]) + '</span>' +
          '</h3>' +
          '<p class="mx-auto mt-2 max-w-sm text-sm leading-relaxed cx-t2">' + esc(C.claimNote) + '</p>' +
        '</div>' +
        '<div class="cx-rule my-6" aria-hidden="true"></div>' +
        '<div class="mb-3 flex items-center justify-between gap-3">' +
          '<p class="flex items-center gap-2 text-sm font-medium text-white/80">' + icon("monitor-smartphone", "text-muse-400", null, 16) + 'Choose your device</p>' +
          (usage ? '<span id="claimUsagePill" class="cx-usage rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ' + (limitReached ? "text-red-300" : "cx-t1") + '">' + left + '/' + usage.limit + ' ' + esc(C.claimLeftLabel) + '</span>' : '') +
        '</div>' +
        '<div class="grid grid-cols-3 gap-2 sm:gap-3" role="radiogroup" aria-label="Device">' + deviceButtons + '</div>' +
        '<button type="button" data-action="claim" id="claimBtn"' + ((claiming || limitReached) ? ' disabled=""' : '') + ' class="cx-cta cx-cta-gold group mx-auto mt-6 flex w-full max-w-[440px] items-center justify-center gap-3 rounded-full px-6 py-4 text-lg font-semibold">' + btnInner + '</button>' +
        errorLine + timerHtml + noteHtml +
      '</div>' +
      paymentBlock +
      resultsBlock;
    observeLoopVideos(host);
  }

  function refreshClaimDevices() {
    var host = $("#claimPanel");
    if (!host) return;
    var activeDevice = claimDevice(state.claim.device);
    $all("[data-claim-device]", host).forEach(function (b) {
      var on = b.getAttribute("data-claim-device") === state.claim.device;
      b.setAttribute("aria-checked", on ? "true" : "false");
      b.classList.toggle("cx-opt-on", on);
    });
    var lbl = $("#claimBtnLabel");
    if (lbl) lbl.textContent = C.claimButtonLabel + " · " + activeDevice.label;
  }

  function togglePaymentTutorial() {
    state.claim.tutorialOpen = !state.claim.tutorialOpen;
    var host = $("#claimPanel");
    if (!host) return;
    var btn = host.querySelector('[data-action="toggle-payment"]');
    if (btn) {
      btn.setAttribute("aria-expanded", state.claim.tutorialOpen ? "true" : "false");
      var chev = btn.querySelector("svg.lucide-chevron-down");
      if (chev) chev.classList.toggle("rotate-180", state.claim.tutorialOpen);
    }
    var wrap = $("#paymentWrap");
    if (wrap) {
      var oldSlot = wrap.querySelector(".cx-device");
      if (oldSlot) oldSlot.remove();
      if (state.claim.tutorialOpen) wrap.insertAdjacentHTML("beforeend", paymentTutorialHtml());
      observeLoopVideos(wrap);
    }
  }

  function observeLoopVideos(root) {
    if (!root || typeof IntersectionObserver === "undefined") return;
    var targets = root.querySelectorAll("video[data-loop-icon]");
    for (var i = 0; i < targets.length; i++) {
      (function (video) {
        video.muted = true;
        var io = new IntersectionObserver(function (entries) {
          var hit = entries[0].isIntersecting;
          video.classList.toggle("anim-paused", !hit);
          if (hit) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
          else video.pause();
        }, { rootMargin: "120px" });
        io.observe(video);
      })(targets[i]);
    }
    var wrap = root.querySelector("#paymentWrap") || (root.id === "paymentWrap" ? root : null);
    if (wrap && !wrap.dataset.animObserved) {
      wrap.dataset.animObserved = "1";
      var io2 = new IntersectionObserver(function (entries) {
        wrap.classList.toggle("anim-paused", !entries[0].isIntersecting);
      }, { rootMargin: "120px" });
      io2.observe(wrap);
    }
  }

  function performClaim(deviceKey) {
    var rec = state.record;
    if (!rec || state.claim.claiming) return;
    var usage = syncClaimUsage(rec);
    state.usage = usage;
    state.claim.device = deviceKey;
    if (usage.left <= 0) { state.claim.error = ""; sfx("error"); renderClaimPanel(); return; }
    if (!state.card || state.card.expiresAt <= Date.now()) {
      state.claim.error = C.claimExpiredError;
      sfx("error");
      renderClaimPanel();
      return;
    }
    state.claim.error = "";
    sfx("click");
    state.claim.claiming = deviceKey;
    renderClaimPanel();
    setTimeout(function () {
      if (!state.record || state.record !== rec) return;
      var u = syncClaimUsage(rec);
      if (u.left <= 0) {
        state.claim.claiming = null;
        state.claim.error = C.errorNetwork;
        sfx("error");
        renderClaimPanel();
        return;
      }
      rec.claimUsed = Math.min(u.limit, (rec.claimUsed || 0) + 1);
      saveRecord(rec);
      var now = Date.now();
      var expiresAt = now + (C.claimLinkTtlMs || 900000);
      state.claim.results[deviceKey] = {
        link: buildClaimLink(deviceKey, rec.key, expiresAt),
        expiresAt: expiresAt
      };
      state.claim.claiming = null;
      state.usage = syncClaimUsage(rec);
      sfx("success");
      renderClaimPanel();
    }, 850);
  }

  function tickClaim() {
    if (state.view !== "card" || !state.record) return;
    var usage = syncClaimUsage(state.record);
    if (!state.usage || state.usage.cycle !== usage.cycle || state.usage.used !== usage.used) {
      state.usage = usage;
      if (!state.claim.claiming) renderClaimPanel();
      return;
    }
    state.usage = usage;
    var now = Date.now();
    var refill = $("[data-refill-timer]");
    if (refill) {
      var resetsAt = Number(refill.getAttribute("data-refill-timer"));
      refill.textContent = fmtHms(resetsAt - now);
    }
    $all("[data-claim-exp]").forEach(function (el) {
      var exp = Number(el.getAttribute("data-claim-exp"));
      var ms = exp - now;
      if (ms <= 0) {
        el.className = "cx-timer shrink-0 rounded-2xl px-3.5 py-2 text-sm font-semibold text-red-200";
        el.removeAttribute("data-claim-exp");
        el.textContent = C.claimExpiryEnded;
      } else {
        el.textContent = claimCountdown(ms);
      }
    });
  }

  function statusText(active) {
    if (active) {
      var w = C.cardActiveWord;
      var idx = C.cardStatusActive.indexOf(w);
      if (idx >= 0) return esc(C.cardStatusActive.slice(0, idx)) + '<span class="font-semibold text-green-400">' + esc(w) + '</span>' + esc(C.cardStatusActive.slice(idx + w.length));
      return esc(C.cardStatusActive);
    }
    var e = C.cardExpiredWord;
    var j = C.cardStatusExpired.indexOf(e);
    if (j >= 0) return esc(C.cardStatusExpired.slice(0, j)) + '<span class="font-semibold text-red-400">' + esc(e) + '</span>' + esc(C.cardStatusExpired.slice(j + e.length));
    return esc(C.cardStatusExpired);
  }

  function tickCard() {
    var d = state.card;
    if (!d) return;
    var now = Date.now();
    var left = d.expiresAt - now;
    var active = left > 0;
    var total = d.expiresAt - d.activatedAt;
    var pct = active && total > 0 ? Math.min(1, left / total) : 0;
    var tl = $("#cardTimeLeft");
    if (tl) tl.textContent = fmtLeft(left);
    var ring = $("#cardRing");
    if (ring) ring.setAttribute("stroke-dashoffset", String((2 * Math.PI * 26) * (1 - pct)));
    if (!active && ring) ring.setAttribute("stroke", "#f5c451");
    var live = $("#cardLiveLabel");
    if (live && live.textContent !== (active ? C.cardLiveLabel : C.cardEndedLabel)) {
      live.textContent = active ? C.cardLiveLabel : C.cardEndedLabel;
      var st = $("#cardStatusText");
      if (st) st.innerHTML = statusText(active);
    }
  }

  /* ---------------- card drag / tilt ---------------- */
  function bindCard() {
    var tilt = $("#accessTilt");
    var wrap = $("#accessWrap");
    if (!tilt || !wrap) return;
    var st = { x: 0, y: 0, rx: 0, ry: 0, v: 0, startX: 0, startY: 0, lastX: 0, lastY: 0, lastT: 0, down: false, dragging: false, justDragged: false, raf: 0, frame: 0, back: false };

    function apply() {
      tilt.style.transform = "rotateX(" + (st.x + st.rx) + "deg) rotateY(" + (st.y + st.ry) + "deg)";
    }
    function setFaces(isDragging) {
      var backNow = (Math.round(st.y / 180) % 2 + 2) % 2 === 1;
      st.back = backNow;
      tilt.classList.toggle("is-dragging", isDragging);
      tilt.classList.toggle("face-front", !isDragging && !backNow);
      tilt.classList.toggle("face-back", !isDragging && backNow);
      apply();
    }
    function scheduleFace() {
      if (st.frame) return;
      st.frame = requestAnimationFrame(function () { st.frame = 0; setFaces(true); });
    }
    function momentum() {
      var step = function () {
        st.y += st.v * 16; st.v *= 0.94;
        if (Math.abs(st.v) > 0.02) { setFaces(true); st.raf = requestAnimationFrame(step); return; }
        st.y = Math.round(st.y / 180) * 180; st.x = 0; setFaces(false);
      };
      st.raf = requestAnimationFrame(step);
    }
    function setGlare(px, py) {
      $all(".access-holo, .access-glare", tilt).forEach(function (el) {
        el.style.setProperty("--gx", px); el.style.setProperty("--gy", py);
      });
    }
    tilt.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      cancelAnimationFrame(st.raf);
      st.down = true; st.dragging = false;
      st.startX = st.lastX = e.clientX; st.startY = st.lastY = e.clientY;
      st.lastT = e.timeStamp; st.v = 0;
    });
    tilt.addEventListener("pointermove", function (e) {
      if (!st.down) {
        if (e.pointerType === "mouse") {
          if (st.frame) return;
          st.frame = requestAnimationFrame(function () {
            st.frame = 0;
            var r = tilt.getBoundingClientRect();
            var vx = (e.clientX - r.left) / r.width;
            var vy = (e.clientY - r.top) / r.height;
            st.ry = (vx - 0.5) * 14; st.rx = (0.5 - vy) * 12;
            apply(); setGlare(vx * 100 + "%", vy * 100 + "%");
          });
        }
        return;
      }
      if (!st.dragging) {
        var ddx = Math.abs(e.clientX - st.startX);
        var ddy = Math.abs(e.clientY - st.startY);
        if (ddx < 6 && ddy < 6) return;
        if (e.pointerType !== "mouse" && ddy >= ddx) { st.down = false; return; }
        st.dragging = true;
        try { tilt.setPointerCapture(e.pointerId); } catch (err) {}
        st.rx = 0; st.ry = 0; setGlare("30%", "0%");
      }
      var dx = e.clientX - st.lastX;
      var dt = Math.max(1, e.timeStamp - st.lastT);
      st.y += dx * 0.6;
      if (e.pointerType === "mouse") st.x = Math.max(-35, Math.min(35, st.x - (e.clientY - st.lastY) * 0.4));
      st.v = dx * 0.6 / dt;
      st.lastX = e.clientX; st.lastY = e.clientY; st.lastT = e.timeStamp;
      scheduleFace();
    });
    function up() {
      st.down = false;
      if (st.dragging) {
        st.dragging = false;
        cancelAnimationFrame(st.frame); st.frame = 0;
        st.justDragged = true;
        setTimeout(function () { st.justDragged = false; }, 0);
        momentum();
      }
    }
    tilt.addEventListener("pointerup", up);
    tilt.addEventListener("pointercancel", up);
    tilt.addEventListener("pointerleave", function () { if (!st.down) { cancelAnimationFrame(st.frame); st.frame = 0; st.rx = 0; st.ry = 0; apply(); setGlare("30%", "0%"); } });
    tilt.addEventListener("dragstart", function (e) { e.preventDefault(); });
    tilt.addEventListener("click", function (e) {
      if (st.justDragged) { e.preventDefault(); e.stopPropagation(); return; }
      var r = tilt.getBoundingClientRect();
      var vx = (e.clientX - r.left) / r.width;
      var vy = (e.clientY - r.top) / r.height;
      st.ry = (vx - 0.5) * 14; st.rx = (0.5 - vy) * 12;
      apply(); setGlare(vx * 100 + "%", vy * 100 + "%");
    });
    tilt.addEventListener("dblclick", function () { flipCard(); });

    // card buttons inside the card area
    tilt.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-action]");
      if (!btn) return;
      var act = btn.getAttribute("data-action");
      if (act === "copy-secret") {
        copyText(state.card.secretNumber).then(function () { sfx("success"); });
        btn.innerHTML = I.check;
        btn.classList.add("text-green-300");
        setTimeout(function () { btn.innerHTML = I.copy; btn.classList.remove("text-green-300"); }, 1400);
      }
    });
  }

  function flipCard() {
    var tilt = $("#accessTilt");
    if (!tilt) return;
    var cur = tilt.style.transform || "";
    var m = /rotateY\((-?[\d.]+)deg\)/.exec(cur);
    var y = m ? parseFloat(m[1]) : 0;
    var target = (Math.round(y / 180) % 2 + 2) % 2 === 1 ? y - 180 : y + 180;
    var backNow = (Math.round((target) / 180) % 2 + 2) % 2 === 1;
    tilt.classList.remove("face-front", "face-back");
    tilt.classList.add("is-dragging");
    tilt.style.transform = "rotateX(0deg) rotateY(" + target + "deg)";
    setTimeout(function () {
      tilt.classList.remove("is-dragging");
      tilt.classList.add(backNow ? "face-back" : "face-front");
    }, 700);
  }

  /* ---------------- my keys ---------------- */
  function renderKeys() {
    var host = $("#keysSlot");
    if (!host) return;
    var store = getKeys();
    var keys = Object.keys(store);
    if (!keys.length) { host.innerHTML = ""; return; }
    var rows = keys.map(function (k, i) {
      var rec = store[k];
      var expiresAt = typeof rec.expiresAt === "number" ? rec.expiresAt : rec.activatedAt + rec.planDays * DAY;
      var left = expiresAt - Date.now();
      var ready = left > 0;
      return '<li class="cx-device cx-opt flex items-center gap-3 rounded-2xl p-2.5 pl-3.5" style="animation-delay:' + (i * 80) + 'ms">' +
        '<div class="min-w-0 flex-1">' +
          '<p class="truncate font-mono text-sm tracking-wider cx-t1" title="' + esc(k) + '">' + esc(fmtKey(k)) + '</p>' +
          '<span class="mt-1 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ' + (ready ? "cx-ready" : "cx-ghost") + '">' +
            '<span class="h-1.5 w-1.5 rounded-full ' + (ready ? "bg-emerald-400" : "bg-red-400") + '"></span>' + (ready ? fmtShort(left) : esc(C.expiredLabel)) + '</span>' +
        '</div>' +
        '<button type="button" data-key-open="' + esc(k) + '" class="cx-cta group inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-white">' + esc(C.openLabel) +
          '<span class="icon-video relative inline-block shrink-0 overflow-hidden rounded-[8px] h-5 w-5" aria-hidden="true"><img src="assets/img/tut-fullscreen.jpg" alt="" loading="lazy" decoding="async" class="h-full w-full object-cover"></span>' +
        '</button>' +
        '<button type="button" data-key-remove="' + esc(k) + '" aria-label="' + esc(C.removeLabel) + '" title="' + esc(C.removeLabel) + '" class="cx-ghost flex h-9 w-9 shrink-0 items-center justify-center rounded-full cx-t2">' + I.x + '</button>' +
      '</li>';
    }).join("");
    host.innerHTML =
      '<section class="cx-shell relative mt-6 overflow-hidden rounded-[28px] p-4 sm:p-5" aria-label="' + esc(C.myKeysTitle) + '">' +
        '<span class="cx-edge" aria-hidden="true"></span>' +
        '<div class="mb-4 flex items-center gap-3">' +
          '<span class="cx-glass relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl">' +
            '<span class="icon-video pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]" aria-hidden="true">' +
              '<video src="public/media/help-orb.mp4" autoplay muted loop playsinline preload="auto" class="h-full w-full object-cover"></video>' +
            '</span>' +
          '</span>' +
          '<div class="min-w-0">' +
            '<p class="font-display text-base font-bold cx-t1">' + esc(C.myKeysTitle) + '</p>' +
            '<p class="flex items-center gap-1 text-xs cx-t3">' + I.phone + esc(C.myKeysSubtitle) + '</p>' +
          '</div>' +
        '</div>' +
        '<ul class="space-y-2.5">' + rows + '</ul>' +
      '</section>';
  }

  /* ---------------- FAQ ---------------- */
  function renderFaq() {
    var host = $("#faqSlot");
    if (!host) return;
    host.innerHTML = C.faq.map(function (item, i) {
      var open = i === 0;
      return '<div class="faq-item rounded-2xl' + (open ? " faq-item-open" : "") + '">' +
        '<button type="button" id="faq-q-' + i + '" aria-expanded="' + open + '" aria-controls="faq-a-' + i + '" class="flex w-full items-center gap-3 rounded-2xl px-3 py-3.5 text-left sm:px-4">' +
          '<span class="faq-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold">' + (i + 1) + '</span>' +
          '<span class="min-w-0 flex-1 text-[15px] font-semibold leading-snug cx-t1">' + esc(item.q) + '</span>' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 cx-t3 transition-transform duration-300 ' + (open ? "rotate-180 text-[#ff5a64]" : "") + '"><path d="m6 9 6 6 6-6"></path></svg>' +
        '</button>' +
        '<div id="faq-a-' + i + '" role="region" aria-labelledby="faq-q-' + i + '" class="grid transition-[grid-template-rows,opacity] duration-300 ease-out ' + (open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0") + '">' +
          '<div class="overflow-hidden"><p class="px-3 pb-4 pl-[52px] text-sm leading-relaxed cx-t2 sm:px-4 sm:pl-[56px]">' + esc(item.a) + '</p></div>' +
        '</div>' +
      '</div>';
    }).join("");
  }

  /* ---------------- static text fill ---------------- */
  function fillText() {
    $all("[data-t]").forEach(function (el) {
      var k = el.getAttribute("data-t");
      if (C[k] !== undefined) el.textContent = C[k];
    });
    var y = $("#year");
    if (y) y.textContent = String(new Date().getFullYear());
  }

  /* ---------------- modals ---------------- */
  var modalBackdrop = null;
  function openModal(title, body) {
    closeModal();
    modalBackdrop = document.createElement("div");
    modalBackdrop.className = "np-modal-backdrop";
    modalBackdrop.innerHTML =
      '<div class="np-modal" role="dialog" aria-modal="true">' +
        '<h3 class="font-display text-lg font-bold text-white">' + esc(title) + '</h3>' +
        '<p class="mt-2 text-sm text-white/60">' + esc(body) + '</p>' +
        '<button type="button" data-action="close-modal" class="lg lg-solid lg-press mt-5 inline-flex items-center justify-center rounded-full px-6 py-2.5 text-sm font-semibold text-white">' + esc(C.closeLabel) + '</button>' +
      '</div>';
    document.body.appendChild(modalBackdrop);
    modalBackdrop.addEventListener("click", function (e) {
      if (e.target === modalBackdrop || e.target.closest("[data-action=close-modal]")) closeModal();
    });
  }
  function closeModal() {
    if (modalBackdrop) { modalBackdrop.remove(); modalBackdrop = null; }
  }

  /* ---------------- support chat ---------------- */
  function supportAvatar(size) {
    return '<span class="relative inline-flex shrink-0" style="width:' + size + 'px;height:' + size + 'px;">' +
      '<span class="inline-flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-white text-red-400 ring-1 ring-red-500/40">' +
        '<img src="' + esc(C.chatAgentAvatar) + '" alt="" class="agent-avatar-img">' +
      '</span>' +
    '</span>';
  }
  function buildChat() {
    var host = $("#supportHost");
    var helpBtn = $("#helpBtn");
    var backdrop = $("#supportBackdrop");
    if (!host || !helpBtn) return;
    var orbVideo = helpBtn.querySelector("video");
    if (orbVideo) orbVideo.muted = true;
    var orbHtml = helpBtn.innerHTML;
    var chips = (C.chatChips || []).map(function (t) {
      return '<button type="button" data-chip="' + esc(t) + '" class="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-white/70 transition hover:border-muse-400/40 hover:text-white active:scale-95 disabled:opacity-50">' + esc(t) + '</button>';
    }).join("");

    host.innerHTML =
      '<section id="supportPanel" role="dialog" aria-label="Live support chat" class="support-panel fixed inset-x-2 bottom-2 z-[70] flex h-[min(640px,calc(100dvh-1rem))] flex-col overflow-hidden rounded-[28px] border border-muse-400/25 text-white shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9),0_0_0_1px_rgba(229,9,20,0.06)] sm:inset-x-auto sm:bottom-auto sm:right-6 sm:top-20 sm:h-[min(600px,calc(100dvh-6rem))] sm:w-[390px]" style="display:none">' +
        '<header class="relative overflow-hidden px-5 pb-5 pt-5">' +
          '<div class="support-head-bg absolute inset-0"></div>' +
          '<div class="relative flex items-center gap-3">' +
            '<span class="relative inline-flex">' + supportAvatar(44) +
              '<span class="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-[#0c1623] bg-muse-400"></span>' +
            '</span>' +
            '<div class="min-w-0 flex-1">' +
              '<h2 class="font-display text-base font-semibold leading-tight">' + esc(C.chatTitle) + '</h2>' +
              '<p class="mt-0.5 flex items-center gap-1.5 text-xs text-muse-300"><span class="support-live-dot"></span> ' + esc(C.chatHeaderText) + '</p>' +
            '</div>' +
            '<button type="button" id="supportClose" aria-label="Close chat" class="rounded-full border border-white/10 bg-white/5 p-2 text-white/70 transition hover:rotate-90 hover:border-muse-400/40 hover:text-white">' + icon("x", "", null, 16) + '</button>' +
          '</div>' +
        '</header>' +
        '<div class="support-scroll flex-1 space-y-3 overflow-y-auto px-4 py-4" id="supportScroll">' +
          '<div class="flex items-end gap-2 support-msg-in">' + supportAvatar(32) +
            '<div class="flex max-w-[80%] flex-col items-start">' +
              '<span class="mb-1 flex items-center gap-1.5 px-1"><span class="text-[11px] font-semibold text-muse-300">' + esc(C.chatAgent) + '</span></span>' +
              '<div class="rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.06] px-4 py-3 text-[14px] leading-relaxed text-white/90">' + esc(C.chatWelcome) + '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<form class="support-foot border-t border-white/5 p-3" id="supportForm">' +
          '<button type="button" role="switch" aria-checked="false" id="humanSwitch" class="mb-2 flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition active:scale-[0.99] disabled:opacity-60 border-white/10 bg-white/[0.03] hover:border-white/20">' +
            '<span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/5 text-white/60">' + icon("user-round", "", null, 14) + '</span>' +
            '<span class="min-w-0 flex-1">' +
              '<span class="block text-xs font-semibold text-white/85">' + esc(C.chatHumanLabel) + '</span>' +
              '<span class="block truncate text-[10px] text-white/45" id="humanHint">' + esc(C.chatHumanHint) + '</span>' +
            '</span>' +
            '<span class="relative h-5 w-9 shrink-0 rounded-full transition-colors duration-300 bg-white/15" id="humanTrack"><span class="absolute top-0.5 left-0 h-4 w-4 rounded-full bg-white shadow transition-transform duration-300 translate-x-0.5" id="humanKnob"></span></span>' +
          '</button>' +
          '<div class="support-chips -mx-3 mb-2 flex gap-2 overflow-x-auto px-3 pb-0.5" id="supportChips">' + chips + '</div>' +
          '<div class="mb-2 grid grid-cols-2 gap-2" id="supportIdentity">' +
            '<input placeholder="Your name *" class="support-input" autocomplete="name" id="supportName" maxlength="60">' +
            '<input placeholder="Email / Telegram" class="support-input" id="supportContact" maxlength="120">' +
          '</div>' +
          '<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" class="hidden" id="supportFile">' +
          '<div id="supportAttach"></div>' +
          '<p class="mb-2 hidden px-1 text-xs text-red-300" id="supportError"></p>' +
          '<div class="flex items-end gap-1 rounded-2xl border border-white/10 bg-white/[0.04] p-1.5 transition focus-within:border-muse-400/60 focus-within:shadow-[0_0_0_4px_rgba(229,9,20,0.08)]">' +
            '<button type="button" id="supportAttachBtn" aria-label="Attach a photo" title="Attach a photo" class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white/55 transition hover:bg-muse-400/10 hover:text-muse-300 active:scale-95 disabled:opacity-40">' + icon("image-plus", "", null, 19) + '</button>' +
            '<textarea rows="1" placeholder="' + esc(C.chatPlaceholder) + '" id="supportInput" class="max-h-28 min-h-[40px] flex-1 resize-none bg-transparent py-2.5 text-[14px] text-white placeholder:text-white/35 focus:outline-none"></textarea>' +
            '<button type="submit" disabled id="supportSend" aria-label="Send message" class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-muse-300 to-muse-500 text-[#030a14] transition hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100">' + icon("send-horizontal", "", null, 18) + '</button>' +
          '</div>' +
          '<p class="mt-2 flex items-center justify-center gap-1.5 text-[10px] text-white/30">' + icon("shield-check", "", null, 12) + ' ' + esc(C.chatFooter) + '</p>' +
        '</form>' +
      '</section>';

    var panel = $("#supportPanel");
    var scroll = $("#supportScroll");
    var form = $("#supportForm");
    var input = $("#supportInput");
    var sendBtn = $("#supportSend");
    var nameInput = $("#supportName");
    var contactInput = $("#supportContact");
    var identity = $("#supportIdentity");
    var errorEl = $("#supportError");
    var fileInput = $("#supportFile");
    var attachBox = $("#supportAttach");
    var humanSwitch = $("#humanSwitch");
    var humanHint = $("#humanHint");
    var humanTrack = $("#humanTrack");
    var humanKnob = $("#humanKnob");
    var chat = { open: false, human: false, started: false, file: null };

    function scrollDown() { if (scroll) scroll.scrollTop = scroll.scrollHeight; }
    function setError(msg) {
      if (!errorEl) return;
      errorEl.textContent = msg || "";
      errorEl.classList.toggle("hidden", !msg);
    }
    function setChatOpen(open) {
      chat.open = open;
      panel.style.display = open ? "flex" : "none";
      if (backdrop) backdrop.style.display = open ? "block" : "none";
      helpBtn.innerHTML = open ? icon("x", "", null, 16) : orbHtml;
      if (!open) {
        var restored = helpBtn.querySelector("video");
        if (restored) {
          restored.muted = true;
          var rp = restored.play();
          if (rp && rp.catch) rp.catch(function () {});
        }
      }
      helpBtn.setAttribute("aria-expanded", String(open));
      if (open) { scrollDown(); setTimeout(function () { if (input) input.focus(); }, 80); }
    }
    function addUserMsg(text, fileName) {
      var row = document.createElement("div");
      row.className = "flex justify-end support-msg-in";
      row.innerHTML = '<div class="flex max-w-[80%] flex-col items-end">' +
        '<span class="mb-1 flex items-center gap-1.5 px-1"><span class="text-[11px] font-semibold text-muse-300">' + esc((nameInput && nameInput.value.trim()) || "You") + '</span></span>' +
        '<div class="rounded-2xl rounded-br-md border border-white/10 bg-[#e50914]/85 px-4 py-3 text-[14px] leading-relaxed text-white">' + esc(text || "") +
          (fileName ? '<span class="mt-1 block text-[11px] text-white/80">' + esc(fileName) + '</span>' : '') +
        '</div>' +
      '</div>';
      scroll.appendChild(row);
      scrollDown();
    }
    function addAgentMsg(text) {
      var row = document.createElement("div");
      row.className = "flex items-end gap-2 support-msg-in";
      row.innerHTML = supportAvatar(32) +
        '<div class="flex max-w-[80%] flex-col items-start">' +
          '<span class="mb-1 flex items-center gap-1.5 px-1"><span class="text-[11px] font-semibold text-muse-300">' + esc(C.chatAgent) + '</span></span>' +
          '<div class="rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.06] px-4 py-3 text-[14px] leading-relaxed text-white/90">' + esc(text) + '</div>' +
        '</div>';
      scroll.appendChild(row);
      scrollDown();
    }
    function addTyping() {
      var row = document.createElement("div");
      row.className = "flex items-end gap-2 support-msg-in";
      row.setAttribute("aria-live", "polite");
      row.innerHTML = supportAvatar(32) +
        '<div class="flex flex-col items-start">' +
          '<span class="mb-1 flex items-center gap-1.5 px-1"><span class="text-[11px] font-semibold text-muse-300">' + esc(C.chatAgent) + '</span></span>' +
          '<div class="flex items-center gap-1 rounded-2xl rounded-bl-md border border-sky-400/30 bg-sky-400/[0.08] px-4 py-3.5">' +
            '<span class="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-300/80" style="animation-delay:0ms"></span>' +
            '<span class="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-300/80" style="animation-delay:150ms"></span>' +
            '<span class="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-300/80" style="animation-delay:300ms"></span>' +
          '</div>' +
        '</div>';
      scroll.appendChild(row);
      scrollDown();
      return row;
    }
    function replyFor(text) {
      var t = String(text || "").toLowerCase();
      if (t.indexOf("access key") !== -1 || t.indexOf("use my") !== -1) return "Enter your access key on the home page to reveal your secure access card. If it fails, check the key and try again.";
      if (t.indexOf("buy") !== -1) return "Access keys are available from our official sellers. Tap Seller in the header to get started.";
      if (t.indexOf("usdt") !== -1 || t.indexOf("top up") !== -1) return "Open the Seller panel to top up with USDT and receive your access key once the payment confirms.";
      return C.chatAutoReply;
    }
    function sendCurrent() {
      var text = input.value.trim();
      var file = chat.file;
      if (!text && !file) return;
      if (!chat.started && !(nameInput.value || "").trim()) { setError("Please enter your name first."); nameInput.focus(); return; }
      setError("");
      chat.started = true;
      if (identity) identity.classList.add("hidden");
      addUserMsg(text || "Sent a photo", file ? file.name : "");
      input.value = "";
      input.style.height = "";
      sendBtn.disabled = true;
      chat.file = null;
      if (attachBox) attachBox.innerHTML = "";
      var typing = addTyping();
      var answer = chat.human ? "A support agent has been notified. Please wait for the team reply." : replyFor(text);
      setTimeout(function () { if (typing && typing.parentNode) typing.remove(); addAgentMsg(answer); }, 900);
    }

    helpBtn.addEventListener("click", function () { setChatOpen(!chat.open); });
    var closeBtn = $("#supportClose");
    if (closeBtn) closeBtn.addEventListener("click", function () { setChatOpen(false); });
    if (backdrop) backdrop.addEventListener("click", function () { setChatOpen(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && chat.open) setChatOpen(false); });
    form.addEventListener("submit", function (e) { e.preventDefault(); sendCurrent(); });
    input.addEventListener("input", function () {
      sendBtn.disabled = !input.value.trim() && !chat.file;
      input.style.height = "auto";
      input.style.height = Math.min(112, input.scrollHeight) + "px";
    });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendCurrent(); }
    });
    var chipHost = $("#supportChips");
    if (chipHost) chipHost.addEventListener("click", function (e) {
      var b = e.target.closest("[data-chip]");
      if (!b) return;
      if (!chat.started && !(nameInput.value || "").trim()) { setError("Please enter your name first."); nameInput.focus(); return; }
      input.value = b.getAttribute("data-chip") || "";
      sendCurrent();
    });
    humanSwitch.addEventListener("click", function () {
      chat.human = !chat.human;
      humanSwitch.setAttribute("aria-checked", String(chat.human));
      humanSwitch.classList.toggle("border-muse-400/40", chat.human);
      humanSwitch.classList.toggle("bg-muse-400/10", chat.human);
      humanSwitch.classList.toggle("border-white/10", !chat.human);
      humanSwitch.classList.toggle("bg-white/[0.03]", !chat.human);
      humanHint.textContent = chat.human ? C.chatHumanHintOn : C.chatHumanHint;
      humanTrack.classList.toggle("bg-muse-400", chat.human);
      humanTrack.classList.toggle("bg-white/15", !chat.human);
      humanKnob.style.transform = chat.human ? "translateX(16px)" : "";
    });
    var attachBtn = $("#supportAttachBtn");
    if (attachBtn) attachBtn.addEventListener("click", function () { fileInput.click(); });
    fileInput.addEventListener("change", function () {
      var f = fileInput.files && fileInput.files[0];
      fileInput.value = "";
      if (!f) return;
      chat.file = { name: f.name };
      sendBtn.disabled = false;
      if (attachBox) {
        attachBox.innerHTML = '<div class="mb-2 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white/75"><span class="min-w-0 truncate">' + esc(f.name) + '</span><button type="button" id="supportAttachClear" aria-label="Remove photo" class="shrink-0 text-white/50 hover:text-white">' + I.x + '</button></div>';
        var clear = $("#supportAttachClear");
        if (clear) clear.addEventListener("click", function () { chat.file = null; attachBox.innerHTML = ""; sendBtn.disabled = !input.value.trim(); });
      }
    });
  }

  /* ---------------- language menu ---------------- */
  function bindLang() {
    var trigger = $("#langTrigger");
    var menu = $("#langMenu");
    var quick = $("#langQuick");
    if (!trigger || !menu) return;
    function closeMenu() { menu.hidden = true; trigger.setAttribute("aria-expanded", "false"); }
    function toggleMenu(e) {
      if (e) e.stopPropagation();
      menu.hidden = !menu.hidden;
      trigger.setAttribute("aria-expanded", String(!menu.hidden));
    }
    trigger.addEventListener("click", toggleMenu);
    if (quick) quick.addEventListener("click", toggleMenu);
    document.addEventListener("click", function (e) {
      if (!menu.hidden && !e.target.closest("#langMenu") && !e.target.closest("#langTrigger") && !e.target.closest("#langQuick")) closeMenu();
    });
    menu.addEventListener("click", function (e) {
      var b = e.target.closest("button[role=option]");
      if (!b) return;
      var code = b.getAttribute("data-lang") || "en";
      var labelSpan = b.querySelector("span.font-medium");
      var codeEl = b.querySelector(".lang-code");
      $all("button[role=option]", menu).forEach(function (opt) {
        var on = opt === b;
        opt.setAttribute("aria-selected", String(on));
        opt.classList.toggle("lang-item-on", on);
        opt.classList.toggle("text-white", on);
        opt.classList.toggle("text-white/70", !on);
        opt.classList.toggle("hover:bg-white/[0.06]", !on);
        opt.classList.toggle("hover:text-white", !on);
        var c = opt.querySelector(".lang-code");
        if (c) c.classList.toggle("lang-code-on", on);
        var check = opt.querySelector("svg.lucide-check");
        if (on && !check) {
          opt.insertAdjacentHTML("beforeend", icon("check", "shrink-0 text-[#ff5a64]", null, 15));
        } else if (!on && check) check.remove();
      });
      var codeTxt = (codeEl ? codeEl.textContent : code).toUpperCase();
      var nameTxt = labelSpan ? labelSpan.textContent : codeTxt;
      quick.textContent = codeTxt;
      quick.setAttribute("aria-label", nameTxt);
      quick.title = nameTxt;
      var trigLabel = trigger.lastChild;
      if (trigLabel && trigLabel.nodeType === 3) trigLabel.nodeValue = codeTxt;
      closeMenu();
    });
  }

  /* ---------------- theme ---------------- */
  function bindTheme() {
    var btn = $("#themeBtn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var root = document.documentElement;
      var light = root.classList.toggle("theme-light");
      btn.innerHTML = light ? I.moon : I.sun;
      btn.title = light ? C.themeToDark : C.themeToLight;
      btn.setAttribute("aria-label", btn.title);
    });
  }

  /* ---------------- FAQ accordion ---------------- */
  function bindFaq() {
    var host = $("#faqSlot");
    if (!host) return;
    host.addEventListener("click", function (e) {
      var btn = e.target.closest("button[aria-expanded]");
      if (!btn) return;
      var item = btn.closest(".faq-item");
      var panel = document.getElementById(btn.getAttribute("aria-controls"));
      var open = btn.getAttribute("aria-expanded") === "true";
      // close siblings
      $all(".faq-item", host).forEach(function (el) {
        if (el === item) return;
        var b = el.querySelector("button[aria-expanded]");
        var p = el.querySelector('[role="region"]');
        if (!b || !p) return;
        b.setAttribute("aria-expanded", "false");
        p.classList.remove("grid-rows-[1fr]", "opacity-100");
        p.classList.add("grid-rows-[0fr]", "opacity-0");
        var ic = b.querySelector("svg");
        if (ic) ic.classList.remove("rotate-180", "text-[#ff5a64]");
        el.classList.remove("faq-item-open");
      });
      btn.setAttribute("aria-expanded", String(!open));
      item.classList.toggle("faq-item-open", !open);
      if (panel) {
        panel.classList.toggle("grid-rows-[1fr]", !open);
        panel.classList.toggle("opacity-100", !open);
        panel.classList.toggle("grid-rows-[0fr]", open);
        panel.classList.toggle("opacity-0", open);
      }
      var chev = btn.querySelector("svg");
      if (chev) {
        chev.classList.toggle("rotate-180", !open);
        chev.classList.toggle("text-[#ff5a64]", !open);
      }
    });
  }

  /* ---------------- tutorial buttons ---------------- */
  function bindTutorial() {
    document.addEventListener("click", function (e) {
      var btn = e.target.closest(".tut-btn");
      if (!btn) return;
      var shell = btn.closest(".cx-shell");
      var video = shell ? shell.querySelector("video") : null;
      var label = btn.getAttribute("data-tut");
      if (label === "fullscreen" && video) {
        if (video.requestFullscreen) video.requestFullscreen().catch(function () {});
        else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
      } else if (label === "share") {
        var url = video ? video.currentSrc || video.src : location.href;
        copyText(url);
        var span = btn.querySelector("span:last-child");
        if (span) {
          var old = span.textContent;
          span.textContent = C.copied;
          setTimeout(function () { span.textContent = old; }, 1400);
        }
      }
    });
  }

  /* ---------------- global actions ---------------- */
  function bindActions() {
    document.addEventListener("click", function (e) {
      var el = e.target.closest("[data-action]");
      if (!el) return;
      var act = el.getAttribute("data-action");
      if (act === "reset") {
        clearTimers();
        var input = $("#promo-code");
        if (input) { input.value = ""; }
        setView("form");
        renderKeys();
        setTimeout(function () { if (input) input.focus(); }, 60);
      } else if (act === "retry") {
        var input = $("#promo-code");
        setView("form");
        if (lastReveal) { if (input) input.value = lastReveal; reveal(lastReveal); }
      } else if (act === "claim-device") {
        var dev = el.getAttribute("data-claim-device") || "mobile";
        if (state.claim.claiming || state.claim.device === dev) return;
        state.claim.device = dev;
        state.claim.error = "";
        refreshClaimDevices();
      } else if (act === "claim") {
        performClaim(state.claim.device);
      } else if (act === "copy-claim-link") {
        var link = el.getAttribute("data-link") || "";
        var devKey = el.getAttribute("data-device") || "";
        copyText(link);
        el.classList.add("cx-ghost-ok");
        var lbl = el.querySelector("span.cx-t1");
        if (lbl) lbl.textContent = C.claimCopiedLabel;
        state.claim.copied[devKey] = true;
        setTimeout(function () {
          el.classList.remove("cx-ghost-ok");
          if (lbl) lbl.textContent = C.claimCopyLabel;
          delete state.claim.copied[devKey];
        }, 1600);
      } else if (act === "toggle-payment") {
        togglePaymentTutorial();
      } else if (act === "login") {
        setView("form");
        var form = $("#keyForm"), input = $("#promo-code");
        if (form) form.scrollIntoView({behavior: "smooth", block: "center"});
        if (input) setTimeout(function () { input.focus(); }, 350);
      } else if (act === "seller") {
        openModal(C.sellerNoticeTitle, C.sellerNoticeBody);
      } else if (act === "admin") {
        location.href = "/admin" + location.search;
      }
    });

    document.addEventListener("click", function (e) {
      var open = e.target.closest("[data-key-open]");
      if (open) {
        var k = open.getAttribute("data-key-open");
        var rec = getKeys()[k];
        if (rec) openCard(rec);
        return;
      }
      var rm = e.target.closest("[data-key-remove]");
      if (rm) {
        var key = rm.getAttribute("data-key-remove");
        var store = getKeys();
        delete store[key];
        setKeys(store);
        renderKeys();
      }
    });
  }

  /* ---------------- init ---------------- */
  function init() {
    els = {
      cardSlot: $("#cardSlot"),
      keysSlot: $("#keysSlot")
    };
    fillText();
    spawnEmbers(48);
    renderFaq();
    bindFaq();
    bindLang();
    bindTheme();
    bindSfx();
    bindActions();

    // status pill
    var status = $("#siteStatus");
    if (status) {
      if (SITE.online) {
        $("#siteStatusText").textContent = C.siteOnline;
        status.classList.add("site-status-on");
      } else {
        $("#siteStatusText").textContent = C.siteOffline;
        status.classList.remove("site-status-on");
      }
    }

    // key input: uppercase + button enable
    var input = $("#promo-code");
    var btn = $("#revealBtn");
    if (input && btn) {
      input.addEventListener("input", function () {
        var pos = input.selectionStart;
        input.value = input.value.toUpperCase();
        try { input.setSelectionRange(pos, pos); } catch (e) {}
        btn.disabled = false;
      });
    }
    var form = $("#keyForm");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var val = input ? input.value.trim() : "";
        if (!val) { showError(C.errorVerifyTitle, C.errorEmptyKey, false); return; }
        reveal(val);
      });
    }

    // watch tutorial scroll
    var wt = $("#watchTutorial");
    if (wt) wt.addEventListener("click", function () { var t = $("#tutorial"); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); });

    buildChat();
    bindTutorial();
    renderKeys();
    setView("form");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
