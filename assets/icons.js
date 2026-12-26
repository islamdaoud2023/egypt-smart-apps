/* =====================================================================
   assets/icons.js — Crisp minimal SVG icons, garment visuals, & pantry tiles
   ===================================================================== */
(function (global) {
  'use strict';

  const UI_ICONS = {
    camera: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`,
    image: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>`,
    volume: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
    mic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>`,
    sparkle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/></svg>`,
    plane: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.8 19.2L16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.2-1.1.7l-.3.8 6.1 3.3-3.1 3.1-2.4-.5-.7.7 2.2 2.2 2.2 2.2.7-.7-.5-2.4 3.1-3.1 3.3 6.1.8-.3c.5-.2.8-.6.7-1.1z"/></svg>`,
    pot: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-6z"/><path d="M2 11h20"/><path d="M9 11V7a3 3 0 0 1 6 0v4"/><path d="M9 4h6"/></svg>`,
    hanger: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6a2 2 0 1 0-2-2"/><path d="M12 6v2l9 7a2 2 0 0 1-1.2 3.5H4.2A2 2 0 0 1 3 15l9-7z"/></svg>`,
    bookmark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>`,
    external: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
    clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    info: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`
  };

  function garmentSvg(type, hex) {
    const stroke = hex.toLowerCase() === '#f7f5f0' || hex.toLowerCase() === '#ffffff' || hex.toLowerCase() === '#e5d4b7'
      ? '#C2B7A7' : 'rgba(0,0,0,0.16)';
    if (type === 'pants') {
      return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <path d="M22 10h36l5 60H45l-5-38-5 38H17L22 10z" fill="${hex}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <line x1="22" y1="18" x2="58" y2="18" stroke="rgba(0,0,0,0.15)" stroke-width="2"/>
        <circle cx="40" cy="14" r="2" fill="rgba(0,0,0,0.28)"/>
      </svg>`;
    }
    if (type === 'shoes') {
      return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 46c6-12 10-18 14-20l8 9c7 6 16 8 28 10 6 1 8 5 7 11H11c-2-3-1-7 1-10z" fill="${hex}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <rect x="10" y="54" width="60" height="7" rx="3.5" fill="#F2ECE4" stroke="#C9BFA9" stroke-width="1.5"/>
        <path d="M35 39l8-4M40 43l8-4" stroke="rgba(255,255,255,0.55)" stroke-width="2" stroke-linecap="round"/>
      </svg>`;
    }
    if (type === 'jacket') {
      return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <path d="M26 12L10 24l4 30h10V32v38h32V32v22h10l4-30-16-12-10 8-4-6-4 6-10-8z" fill="${hex}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <line x1="40" y1="20" x2="40" y2="70" stroke="rgba(0,0,0,0.22)" stroke-width="2.2"/>
        <rect x="27" y="44" width="9" height="10" rx="2" fill="rgba(0,0,0,0.08)"/>
        <rect x="44" y="44" width="9" height="10" rx="2" fill="rgba(0,0,0,0.08)"/>
      </svg>`;
    }
    // Default shirt / top
    return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <path d="M28 12Q40 22 52 12l18 12-7 15-8-5v36H25V34l-8 5-7-15 18-12z" fill="${hex}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M29 13l11 11 11-11" fill="none" stroke="${stroke}" stroke-width="1.8"/>
      <circle cx="40" cy="34" r="1.8" fill="${stroke}"/>
      <circle cx="40" cy="46" r="1.8" fill="${stroke}"/>
    </svg>`;
  }

  function ingredientSvg(id) {
    const map = {
      eggs: `<svg viewBox="0 0 64 64"><ellipse cx="24" cy="34" rx="13" ry="17" transform="rotate(-12 24 34)" fill="#F9EFE0" stroke="#D5C2A7" stroke-width="2"/><ellipse cx="40" cy="32" rx="13" ry="17" transform="rotate(14 40 32)" fill="#EED7BA" stroke="#CBB08E" stroke-width="2"/></svg>`,
      tomato: `<svg viewBox="0 0 64 64"><circle cx="32" cy="36" r="19" fill="#DA3E2A"/><path d="M32 16l-4 7-7-2 6 5-3 6 8-4 8 4-3-6 6-5-7 2z" fill="#287347"/><ellipse cx="24" cy="29" rx="4" ry="2.5" transform="rotate(-30 24 29)" fill="#fff" opacity=".32"/></svg>`,
      potato: `<svg viewBox="0 0 64 64"><ellipse cx="32" cy="34" rx="22" ry="15" transform="rotate(-14 32 34)" fill="#D3AC73" stroke="#AD864E" stroke-width="2"/><circle cx="24" cy="31" r="2" fill="#8C6A3D"/><circle cx="40" cy="37" r="1.8" fill="#8C6A3D"/><circle cx="32" cy="27" r="1.5" fill="#8C6A3D"/></svg>`,
      onion: `<svg viewBox="0 0 64 64"><path d="M32 12c2 7 18 13 18 27 0 11-8 17-18 17s-18-6-18-17c0-14 16-20 18-27z" fill="#C97B8E" stroke="#9F5467" stroke-width="2"/><path d="M32 14c-6 10-8 25 0 42M32 14c6 10 8 25 0 42" fill="none" stroke="#E5B0BD" stroke-width="2"/></svg>`,
      chicken: `<svg viewBox="0 0 64 64"><path d="M18 39c0-10 9-19 20-19 8 0 14 5 14 12 0 11-12 18-23 16l-7 7-7-7 7-7c-3-1-4-1-4-2z" fill="#D4844E" stroke="#A65E2E" stroke-width="2"/><circle cx="14" cy="51" r="4" fill="#F2ECE4" stroke="#C9BFA9" stroke-width="1.5"/><circle cx="19" cy="55" r="4" fill="#F2ECE4" stroke="#C9BFA9" stroke-width="1.5"/></svg>`,
      rice: `<svg viewBox="0 0 64 64"><path d="M12 31h40c0 13-9 22-20 22s-20-9-20-22z" fill="#196A75"/><path d="M14 31c2-11 10-16 18-16s16 5 18 16z" fill="#FAF6EE" stroke="#DFD5C3" stroke-width="2"/><ellipse cx="26" cy="24" rx="2.5" ry="1.3" fill="#E3D9C6"/><ellipse cx="36" cy="22" rx="2.5" ry="1.3" fill="#E3D9C6"/><ellipse cx="33" cy="27" rx="2.5" ry="1.3" fill="#E3D9C6"/></svg>`,
      pasta: `<svg viewBox="0 0 64 64"><rect x="14" y="20" width="9" height="28" rx="4" transform="rotate(-22 18 34)" fill="#E7C269" stroke="#BA9235" stroke-width="1.8"/><rect x="28" y="16" width="9" height="32" rx="4" transform="rotate(8 32 32)" fill="#F0D07B" stroke="#BA9235" stroke-width="1.8"/><rect x="41" y="20" width="9" height="28" rx="4" transform="rotate(24 45 34)" fill="#E2BA5D" stroke="#BA9235" stroke-width="1.8"/></svg>`,
      foul: `<svg viewBox="0 0 64 64"><ellipse cx="23" cy="28" rx="9" ry="12" transform="rotate(-25 23 28)" fill="#9E6A44" stroke="#73482B" stroke-width="1.8"/><ellipse cx="41" cy="29" rx="9" ry="12" transform="rotate(22 41 29)" fill="#8A5736" stroke="#633A20" stroke-width="1.8"/><ellipse cx="32" cy="42" rx="11" ry="8" fill="#B17B53" stroke="#73482B" stroke-width="1.8"/></svg>`,
      lentils: `<svg viewBox="0 0 64 64"><circle cx="24" cy="25" r="7" fill="#E88A38"/><circle cx="40" cy="26" r="7" fill="#DA7422"/><circle cx="32" cy="39" r="7" fill="#F09A48"/><circle cx="21" cy="40" r="6" fill="#D56C1E"/><circle cx="43" cy="41" r="6" fill="#E5812D"/></svg>`,
      cheese: `<svg viewBox="0 0 64 64"><path d="M12 46L32 16l20 14v16H12z" fill="#F5CF6B" stroke="#CCA237" stroke-width="2" stroke-linejoin="round"/><circle cx="27" cy="37" r="4" fill="#D9AF42"/><circle cx="41" cy="39" r="3" fill="#D9AF42"/><circle cx="35" cy="28" r="2.5" fill="#D9AF42"/></svg>`,
      pepper: `<svg viewBox="0 0 64 64"><path d="M22 22c-6 2-8 10-7 20 1 9 6 12 11 10 3 2 9 2 12 0 5 2 10-1 11-10 1-10-1-18-7-20H22z" fill="#3C9658" stroke="#246338" stroke-width="2"/><path d="M32 22v-8c0-3 3-4 6-3" fill="none" stroke="#246338" stroke-width="3.5" stroke-linecap="round"/></svg>`,
      garlic: `<svg viewBox="0 0 64 64"><path d="M32 12c2 8 17 14 17 26 0 9-7 15-17 15s-17-6-17-15c0-12 15-18 17-26z" fill="#F5EFE6" stroke="#CBBFA9" stroke-width="2"/><path d="M32 15c-6 11-7 24-1 38M32 15c6 11 7 24 1 38" fill="none" stroke="#DDD2BE" stroke-width="1.8"/></svg>`,
      milk: `<svg viewBox="0 0 64 64"><path d="M22 14h20l4 9v27a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4V23l4-9z" fill="#FFFFFF" stroke="#B7C6CE" stroke-width="2"/><rect x="18" y="30" width="28" height="12" fill="#DCECF2"/><rect x="25" y="10" width="14" height="5" rx="2" fill="#196A75"/></svg>`,
      bread: `<svg viewBox="0 0 64 64"><ellipse cx="32" cy="34" rx="22" ry="15" fill="#E3C395" stroke="#B38D5B" stroke-width="2"/><ellipse cx="32" cy="31" rx="16" ry="8" fill="#EFD4AA" opacity=".7"/><circle cx="24" cy="36" r="2" fill="#B38D5B"/><circle cx="38" cy="29" r="1.8" fill="#B38D5B"/></svg>`,
      carrot: `<svg viewBox="0 0 64 64"><path d="M18 48L40 16l10 10L18 48z" fill="#E87528" stroke="#B55213" stroke-width="2" stroke-linejoin="round"/><path d="M44 19l6-8M47 22l9-3M41 16l-2-9" stroke="#287347" stroke-width="3" stroke-linecap="round"/></svg>`,
      lemon: `<svg viewBox="0 0 64 64"><ellipse cx="32" cy="33" rx="20" ry="14" transform="rotate(-20 32 33)" fill="#F7D852" stroke="#C9A821" stroke-width="2"/><circle cx="13" cy="40" r="3" fill="#C9A821"/><circle cx="51" cy="26" r="3" fill="#C9A821"/><ellipse cx="28" cy="27" rx="5" ry="2.5" transform="rotate(-20 28 27)" fill="#FFF" opacity=".45"/></svg>`
    };
    return map[id] || `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="20" fill="#E7DFD2"/></svg>`;
  }

  global.EgyptIcons = {
    ui: UI_ICONS,
    garmentSvg,
    ingredientSvg
  };
})(window);
