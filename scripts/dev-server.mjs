import { createServer } from 'node:http';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const rootDir = process.cwd();
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 4173);

function listFiles(dir, limit = 10) {
  if (!existsSync(dir)) {
    return [];
  }

  const results = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      results.push(...listFiles(fullPath, limit));
    } else {
      results.push(relative(rootDir, fullPath));
    }
    if (results.length >= limit) {
      break;
    }
  }
  return results.slice(0, limit);
}

function exists(relPath) {
  return existsSync(join(rootDir, relPath));
}

const projectFiles = {
  frontend: listFiles(join(rootDir, 'apps/frontend/src'), 8),
  backend: listFiles(join(rootDir, 'apps/backend/src'), 8)
};

const navItems = [
  { icon: '⌂', label: 'Dashboard', active: true },
  { icon: '◌', label: 'Companies' },
  { icon: '▣', label: 'Projects' },
  { icon: '▤', label: 'Reports' },
  { icon: '◫', label: 'Tasks' },
  { icon: '◈', label: 'Calendar' },
  { icon: '⌘', label: 'Settings' }
];

const statusCards = [
  {
    title: 'Occupancy',
    value: '67%',
    delta: '+4.2%',
    tone: 'green',
    note: 'This month',
    badge: 'Occupied'
  },
  {
    title: 'Lease Contract',
    value: '24',
    delta: '+6',
    tone: 'teal',
    note: 'Active leases',
    badge: 'Renewal'
  },
  {
    title: 'Financial',
    value: '$9.4M',
    delta: '+12%',
    tone: 'blue',
    note: 'Quarter revenue',
    badge: 'Healthy'
  }
];

const propertyCards = [
  {
    name: 'Property Name',
    tag: 'Active',
    value: '300,000',
    meta: '2,400 sqft · 3 bed',
    tone: 'mint'
  },
  {
    name: 'Property Name',
    tag: 'Upcoming',
    value: '300,000',
    meta: '1,920 sqft · 2 bed',
    tone: 'sand'
  }
];

const appointments = [
  {
    time: '08:00',
    name: 'Morning standup',
    people: ['A', 'B'],
    accent: 'rose'
  },
  {
    time: '10:30',
    name: 'Site inspection',
    people: ['C', 'D', 'E'],
    accent: 'mint'
  },
  {
    time: '12:45',
    name: 'Client review',
    people: ['F'],
    accent: 'amber'
  }
];

const sales = [
  {
    label: 'Renting market',
    image: 'city-grid',
    value: '780k',
    trend: '+9%'
  },
  {
    label: 'Leasing market',
    image: 'tower-glass',
    value: '640k',
    trend: '+4%'
  },
  {
    label: 'Renting market',
    image: 'neighborhood',
    value: '520k',
    trend: '+11%'
  }
];

function renderNav() {
  const items = navItems
    .map(
      item => `
        <button class="nav-item ${item.active ? 'active' : ''}" type="button" aria-label="${item.label}">
          <span class="nav-icon">${item.icon}</span>
          <span class="nav-label">${item.label}</span>
        </button>`
    )
    .join('');

  return `
    <aside class="rail">
      <div class="brand">
        <div class="avatar-shell">
          <div class="avatar"></div>
        </div>
        <div class="brand-dot"></div>
      </div>

      <nav class="nav-list">
        ${items}
      </nav>

      <div class="rail-bottom">
        <button class="mini-btn" type="button">◔</button>
        <button class="mini-btn" type="button">⚙</button>
        <button class="mini-btn" type="button">↗</button>
      </div>
    </aside>
  `;
}

function renderStatusCards() {
  return statusCards
    .map(
      card => `
        <article class="status-card ${card.tone}">
          <div class="status-top">
            <div>
              <p class="status-title">${card.title}</p>
              <p class="status-note">${card.note}</p>
            </div>
            <span class="status-badge">${card.badge}</span>
          </div>
          <div class="status-value">${card.value}</div>
          <div class="status-delta">${card.delta}</div>
          <div class="status-orb"></div>
        </article>
      `
    )
    .join('');
}

function renderPropertyCards() {
  return propertyCards
    .map(
      card => `
        <article class="property-card ${card.tone}">
          <div class="property-thumb"></div>
          <div class="property-copy">
            <div class="property-head">
              <h4>${card.name}</h4>
              <span class="property-tag">${card.tag}</span>
            </div>
            <p>${card.meta}</p>
            <div class="property-bottom">
              <strong>${card.value}</strong>
              <span>Open details</span>
            </div>
          </div>
        </article>
      `
    )
    .join('');
}

function renderAppointments() {
  return appointments
    .map(
      item => `
        <article class="appointment ${item.accent}">
          <div class="appointment-time">${item.time}</div>
          <div class="appointment-main">
            <div class="appointment-title">${item.name}</div>
            <div class="appointment-avatars">
              ${item.people.map(person => `<span>${person}</span>`).join('')}
            </div>
          </div>
        </article>
      `
    )
    .join('');
}

function renderSales() {
  return sales
    .map(
      item => `
        <article class="sale-card">
          <div class="sale-art ${item.image}">
            <span></span>
            <span></span>
            <span></span>
          </div>
          <div class="sale-copy">
            <div class="sale-title">${item.label}</div>
            <div class="sale-meta">${item.value} <span>${item.trend}</span></div>
          </div>
        </article>
      `
    )
    .join('');
}

function pageHtml() {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Multi-Tenant | Skeuomorphic Preview</title>
    <style>
      :root {
        color-scheme: light;
        --bg: #dbe7da;
        --shell: #eff3ef;
        --panel: #f4f7f4;
        --panel-2: #eef3ef;
        --panel-deep: #e7ece8;
        --text: #23302b;
        --muted: #66756d;
        --green: #4f8d6c;
        --green-2: #78ad8a;
        --teal: #7bb2a4;
        --blue: #86a8bf;
        --sand: #d7d0c1;
        --shadow-dark: rgba(95, 111, 98, 0.22);
        --shadow-light: rgba(255, 255, 255, 0.92);
        --line: rgba(88, 106, 94, 0.12);
      }
      * { box-sizing: border-box; }
      html, body {
        margin: 0;
        min-height: 100%;
      }
      body {
        background:
          radial-gradient(circle at 18% 10%, rgba(255,255,255,0.45), transparent 28%),
          radial-gradient(circle at 85% 15%, rgba(142, 181, 156, 0.25), transparent 24%),
          linear-gradient(180deg, #dae7db 0%, #d6e1d7 100%);
        color: var(--text);
        font-family: "Trebuchet MS", "Verdana", "Helvetica Neue", sans-serif;
      }
      .screen {
        width: min(1320px, calc(100vw - 28px));
        margin: 14px auto;
        border-radius: 28px;
        padding: 14px;
        background: linear-gradient(145deg, rgba(255,255,255,0.55), rgba(214,225,215,0.45));
        box-shadow:
          24px 24px 40px rgba(111, 125, 116, 0.22),
          -14px -14px 28px rgba(255,255,255,0.88);
      }
      .app-shell {
        min-height: calc(100vh - 28px);
        border-radius: 24px;
        display: grid;
        grid-template-columns: 88px 1.5fr 0.9fr;
        gap: 14px;
      }
      .rail,
      .workspace,
      .right-panel {
        background: linear-gradient(145deg, rgba(255,255,255,0.82), rgba(232,239,233,0.9));
        border: 1px solid rgba(116, 136, 123, 0.14);
        box-shadow:
          12px 12px 24px var(--shadow-dark),
          -10px -10px 22px rgba(255,255,255,0.92);
      }
      .rail {
        border-radius: 22px;
        padding: 18px 10px 14px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
      }
      .brand {
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
      }
      .avatar-shell {
        width: 46px;
        height: 46px;
        border-radius: 50%;
        background: linear-gradient(145deg, #c7d5c8, #eff4ef);
        box-shadow:
          inset 6px 6px 10px rgba(136, 154, 142, 0.18),
          inset -6px -6px 10px rgba(255,255,255,0.95),
          0 2px 5px rgba(94, 111, 101, 0.12);
        display: grid;
        place-items: center;
      }
      .avatar {
        width: 34px;
        height: 34px;
        border-radius: 50%;
        background:
          radial-gradient(circle at 36% 30%, #f5d2b3 0 26%, transparent 27%),
          radial-gradient(circle at 53% 36%, #d48f60 0 12%, transparent 13%),
          radial-gradient(circle at 48% 60%, #f0c59f 0 20%, transparent 21%),
          linear-gradient(180deg, #734d36 0 38%, #f5d7b9 38% 100%);
        box-shadow: inset 0 -4px 8px rgba(0,0,0,0.1);
      }
      .brand-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: linear-gradient(145deg, #f07d62, #efb19f);
        box-shadow: 0 2px 6px rgba(208, 116, 91, 0.45);
      }
      .nav-list {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .nav-item,
      .mini-btn {
        border: 0;
        cursor: pointer;
        font: inherit;
        color: var(--muted);
      }
      .nav-item {
        height: 34px;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 8px;
        border-radius: 11px;
        background: transparent;
        transition: transform 180ms ease, box-shadow 180ms ease, background 180ms ease;
      }
      .nav-item:hover {
        background: rgba(255,255,255,0.6);
      }
      .nav-item.active {
        background: linear-gradient(145deg, #edf3ee, #dce5dd);
        box-shadow:
          inset 4px 4px 8px rgba(139, 154, 144, 0.18),
          inset -4px -4px 8px rgba(255,255,255,0.9);
      }
      .nav-icon {
        width: 22px;
        height: 22px;
        display: grid;
        place-items: center;
        border-radius: 50%;
        background: linear-gradient(145deg, #f8faf8, #dce5dd);
        box-shadow:
          inset 3px 3px 6px rgba(145, 163, 149, 0.15),
          inset -3px -3px 6px rgba(255,255,255,0.95);
        font-size: 12px;
        color: #56695c;
        flex: 0 0 auto;
      }
      .nav-label {
        display: none;
      }
      .rail-bottom {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .mini-btn {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        background: linear-gradient(145deg, #f7faf7, #dbe5dc);
        box-shadow:
          6px 6px 14px rgba(111, 125, 116, 0.18),
          -4px -4px 12px rgba(255,255,255,0.96);
      }
      .workspace {
        border-radius: 22px;
        padding: 18px 18px 16px;
        overflow: hidden;
      }
      .hero {
        position: relative;
        min-height: 170px;
        border-radius: 22px;
        background:
          linear-gradient(180deg, rgba(248,251,248,0.98), rgba(236,242,237,0.98));
        box-shadow:
          inset 7px 7px 14px rgba(136, 154, 142, 0.12),
          inset -8px -8px 16px rgba(255,255,255,0.9),
          0 8px 18px rgba(110, 123, 114, 0.07);
        overflow: hidden;
      }
      .hero::before {
        content: "";
        position: absolute;
        inset: 0;
        background:
          linear-gradient(180deg, rgba(255,255,255,0.38), transparent 18%),
          radial-gradient(circle at 15% 25%, rgba(151, 183, 163, 0.14), transparent 12%);
        pointer-events: none;
      }
      .skyline {
        position: absolute;
        left: 24px;
        top: 24px;
        width: 320px;
        height: 110px;
        opacity: 0.62;
      }
      .skyline span {
        position: absolute;
        bottom: 0;
        border-radius: 10px 10px 0 0;
        background: linear-gradient(180deg, rgba(202, 213, 206, 0.75), rgba(222, 231, 226, 0.95));
        box-shadow: inset -3px -3px 6px rgba(255,255,255,0.85);
      }
      .skyline span:nth-child(1) { left: 0; width: 36px; height: 54px; }
      .skyline span:nth-child(2) { left: 42px; width: 24px; height: 74px; }
      .skyline span:nth-child(3) { left: 74px; width: 42px; height: 44px; }
      .skyline span:nth-child(4) { left: 122px; width: 32px; height: 82px; }
      .skyline span:nth-child(5) { left: 164px; width: 20px; height: 62px; }
      .skyline span:nth-child(6) { left: 192px; width: 44px; height: 52px; }
      .skyline span:nth-child(7) { left: 246px; width: 28px; height: 90px; }
      .skyline span:nth-child(8) { left: 282px; width: 20px; height: 48px; }
      .welcome {
        position: absolute;
        right: 26px;
        top: 24px;
        width: 220px;
        padding: 18px 20px;
        border-radius: 20px;
        background: linear-gradient(180deg, #eef4ef, #dfe8e0);
        box-shadow:
          inset 5px 5px 10px rgba(141, 156, 146, 0.14),
          inset -5px -5px 10px rgba(255,255,255,0.9),
          10px 10px 18px rgba(105, 119, 110, 0.15);
        color: #3f5148;
      }
      .welcome .small {
        display: block;
        font-size: 12px;
        color: var(--muted);
        margin-bottom: 4px;
      }
      .welcome .name {
        font-size: 21px;
        font-weight: 700;
        line-height: 1.15;
      }
      .hero-footer {
        position: absolute;
        left: 24px;
        bottom: 20px;
        display: flex;
        gap: 10px;
        color: var(--muted);
        font-size: 12px;
      }
      .hero-chip {
        padding: 7px 12px;
        border-radius: 999px;
        background: linear-gradient(145deg, #f3f7f3, #dbe5dc);
        box-shadow:
          inset 3px 3px 6px rgba(137, 152, 142, 0.14),
          inset -3px -3px 6px rgba(255,255,255,0.95);
      }
      .section {
        margin-top: 16px;
      }
      .section-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        margin-bottom: 12px;
      }
      .section-title {
        margin: 0;
        font-size: 16px;
        color: #324238;
      }
      .section-meta {
        font-size: 12px;
        color: var(--muted);
      }
      .ghost-btn {
        border: 0;
        border-radius: 999px;
        padding: 8px 12px;
        background: linear-gradient(145deg, #eff4f0, #dfe7e1);
        color: #506258;
        box-shadow:
          6px 6px 12px rgba(105, 119, 110, 0.13),
          -4px -4px 10px rgba(255,255,255,0.96);
        font: inherit;
      }
      .stats-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr)) 110px;
        gap: 12px;
      }
      .status-card,
      .plus-card {
        min-height: 112px;
        border-radius: 18px;
        padding: 14px 14px 12px;
        background: linear-gradient(145deg, #f7faf7, #dfe8e0);
        box-shadow:
          inset 5px 5px 10px rgba(141, 156, 146, 0.14),
          inset -5px -5px 10px rgba(255,255,255,0.92),
          8px 8px 18px rgba(102, 116, 107, 0.12);
        position: relative;
        overflow: hidden;
      }
      .status-title,
      .status-note,
      .status-value,
      .status-delta,
      .property-head h4,
      .property-copy p,
      .property-bottom,
      .sale-title,
      .sale-meta,
      .appointment-title,
      .appointment-time {
        margin: 0;
      }
      .status-top,
      .property-head,
      .sale-card,
      .appointment {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .status-title {
        font-size: 12px;
        color: var(--muted);
      }
      .status-note {
        font-size: 11px;
        color: #8a978f;
        margin-top: 2px;
      }
      .status-badge {
        display: inline-flex;
        align-items: center;
        padding: 6px 10px;
        border-radius: 999px;
        font-size: 11px;
        background: rgba(255,255,255,0.8);
        color: #56695d;
        box-shadow:
          inset 3px 3px 6px rgba(142, 157, 146, 0.11),
          inset -3px -3px 6px rgba(255,255,255,0.96);
      }
      .status-value {
        font-size: 28px;
        font-weight: 700;
        letter-spacing: -0.04em;
        margin-top: 16px;
      }
      .status-delta {
        font-size: 12px;
        margin-top: 4px;
        color: var(--green);
        font-weight: 700;
      }
      .status-orb {
        position: absolute;
        right: 10px;
        bottom: 10px;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        border: 10px solid rgba(125, 160, 138, 0.55);
        border-left-color: transparent;
        border-top-color: transparent;
        opacity: 0.95;
      }
      .status-card.green .status-orb { border-color: rgba(80, 141, 108, 0.55); border-left-color: transparent; border-top-color: transparent; }
      .status-card.teal .status-orb { border-color: rgba(123, 178, 164, 0.55); border-left-color: transparent; border-top-color: transparent; }
      .status-card.blue .status-orb { border-color: rgba(134, 168, 191, 0.55); border-left-color: transparent; border-top-color: transparent; }
      .plus-card {
        display: grid;
        place-items: center;
        font-size: 42px;
        color: #63766c;
      }
      .property-row {
        margin-top: 16px;
        display: grid;
        grid-template-columns: 1.12fr 0.88fr;
        gap: 12px;
      }
      .property-stack {
        display: grid;
        gap: 12px;
      }
      .filter-chip-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .filter-chip {
        padding: 8px 12px;
        border-radius: 999px;
        background: linear-gradient(145deg, #eff4f0, #dbe5dd);
        color: #5a6a61;
        font-size: 12px;
        box-shadow:
          inset 4px 4px 8px rgba(137, 152, 142, 0.14),
          inset -4px -4px 8px rgba(255,255,255,0.95);
      }
      .property-card {
        min-height: 90px;
        border-radius: 18px;
        padding: 12px;
        background: linear-gradient(145deg, #f7faf7, #dfe8e0);
        box-shadow:
          inset 5px 5px 10px rgba(141, 156, 146, 0.14),
          inset -5px -5px 10px rgba(255,255,255,0.9),
          8px 8px 18px rgba(102, 116, 107, 0.1);
        display: grid;
        grid-template-columns: 86px 1fr;
        gap: 12px;
        align-items: center;
      }
      .property-thumb {
        height: 66px;
        border-radius: 14px;
        background:
          radial-gradient(circle at 20% 25%, rgba(255,255,255,0.85), transparent 18%),
          linear-gradient(135deg, rgba(213, 221, 216, 0.9), rgba(182, 197, 188, 0.92));
        position: relative;
        overflow: hidden;
      }
      .property-thumb::before,
      .property-thumb::after {
        content: "";
        position: absolute;
        inset: auto;
      }
      .property-thumb::before {
        left: 14px;
        bottom: 10px;
        width: 18px;
        height: 28px;
        background: rgba(255,255,255,0.72);
        box-shadow: 18px 8px 0 rgba(255,255,255,0.58), 34px -4px 0 rgba(245,247,246,0.76);
      }
      .property-thumb::after {
        right: 10px;
        bottom: 6px;
        width: 26px;
        height: 14px;
        border-radius: 10px;
        background: rgba(85, 112, 94, 0.14);
      }
      .property-head h4 {
        font-size: 13px;
        color: #37483f;
      }
      .property-tag {
        font-size: 11px;
        padding: 5px 8px;
        border-radius: 999px;
        background: linear-gradient(145deg, #edf2ee, #dce4dd);
        box-shadow:
          inset 3px 3px 6px rgba(142, 157, 146, 0.12),
          inset -3px -3px 6px rgba(255,255,255,0.95);
      }
      .property-copy p {
        font-size: 12px;
        color: var(--muted);
        margin-top: 4px;
      }
      .property-bottom {
        margin-top: 10px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 12px;
        color: #61756a;
      }
      .chart-card {
        min-height: 224px;
        border-radius: 22px;
        padding: 14px;
        background: linear-gradient(145deg, #f7faf7, #dfe8e0);
        box-shadow:
          inset 5px 5px 10px rgba(141, 156, 146, 0.14),
          inset -5px -5px 10px rgba(255,255,255,0.92),
          8px 8px 18px rgba(102, 116, 107, 0.1);
        display: grid;
        grid-template-rows: auto 1fr auto;
        gap: 12px;
      }
      .chart-ring-wrap {
        display: grid;
        place-items: center;
      }
      .chart-ring {
        width: 160px;
        height: 160px;
        border-radius: 50%;
        background:
          conic-gradient(#578b6d 0 66%, #d8e3da 66% 100%);
        position: relative;
        box-shadow:
          inset 8px 8px 14px rgba(110, 124, 115, 0.18),
          inset -8px -8px 14px rgba(255,255,255,0.95);
      }
      .chart-ring::before {
        content: "";
        position: absolute;
        inset: 20px;
        border-radius: 50%;
        background: linear-gradient(145deg, #f7faf7, #e0e8e1);
        box-shadow:
          inset 4px 4px 10px rgba(138, 153, 143, 0.16),
          inset -4px -4px 10px rgba(255,255,255,0.95);
      }
      .chart-label {
        position: relative;
        z-index: 1;
        text-align: center;
        margin-top: -118px;
      }
      .chart-label strong {
        display: block;
        font-size: 14px;
        color: #506258;
      }
      .chart-label span {
        display: block;
        font-size: 26px;
        font-weight: 700;
        margin-top: 6px;
      }
      .chart-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        color: var(--muted);
        font-size: 12px;
      }
      .right-panel {
        border-radius: 22px;
        padding: 16px;
        display: grid;
        grid-template-rows: auto auto auto 1fr;
        gap: 14px;
      }
      .search-bar {
        height: 40px;
        border-radius: 999px;
        background: linear-gradient(145deg, #f7faf7, #dce5dd);
        box-shadow:
          inset 5px 5px 10px rgba(141, 156, 146, 0.14),
          inset -5px -5px 10px rgba(255,255,255,0.92),
          8px 8px 16px rgba(102, 116, 107, 0.1);
        display: flex;
        align-items: center;
        padding: 0 14px;
        color: var(--muted);
        font-size: 12px;
        justify-content: space-between;
      }
      .search-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: linear-gradient(145deg, #a0b6a8, #6f8d7a);
      }
      .appointments,
      .sales-list {
        background: linear-gradient(145deg, #f7faf7, #dfe8e0);
        border-radius: 20px;
        padding: 14px;
        box-shadow:
          inset 5px 5px 10px rgba(141, 156, 146, 0.14),
          inset -5px -5px 10px rgba(255,255,255,0.92),
          8px 8px 18px rgba(102, 116, 107, 0.1);
      }
      .panel-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 10px;
      }
      .panel-head h3 {
        margin: 0;
        font-size: 13px;
        color: #394a40;
      }
      .panel-head span {
        font-size: 11px;
        color: var(--muted);
      }
      .appointment {
        gap: 10px;
        padding: 10px 0;
        border-top: 1px solid rgba(95, 111, 98, 0.08);
      }
      .appointment:first-of-type {
        border-top: 0;
      }
      .appointment-time {
        width: 52px;
        font-size: 11px;
        color: var(--muted);
        font-weight: 700;
      }
      .appointment-main {
        flex: 1;
        display: grid;
        gap: 8px;
      }
      .appointment-title {
        font-size: 12px;
        color: #3a4b42;
      }
      .appointment-avatars {
        display: flex;
        gap: 6px;
      }
      .appointment-avatars span {
        width: 22px;
        height: 22px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        font-size: 10px;
        color: #f7faf7;
        background: linear-gradient(145deg, #86a8bf, #5d7d95);
        box-shadow:
          2px 2px 4px rgba(102, 116, 107, 0.12),
          -2px -2px 4px rgba(255,255,255,0.9);
      }
      .appointment.rose .appointment-avatars span { background: linear-gradient(145deg, #d8a6a1, #b97d79); }
      .appointment.mint .appointment-avatars span { background: linear-gradient(145deg, #8db8a2, #628b74); }
      .appointment.amber .appointment-avatars span { background: linear-gradient(145deg, #dbbd89, #bc9263); }
      .date-pill-row {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      .date-pill {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        font-size: 11px;
        color: #5a6b61;
        background: linear-gradient(145deg, #f7faf7, #dce5dd);
        box-shadow:
          inset 3px 3px 6px rgba(141, 156, 146, 0.12),
          inset -3px -3px 6px rgba(255,255,255,0.95);
      }
      .sale-card {
        gap: 12px;
        padding: 10px 0;
        border-top: 1px solid rgba(95, 111, 98, 0.08);
      }
      .sale-card:first-of-type {
        border-top: 0;
      }
      .sale-art {
        width: 74px;
        height: 52px;
        border-radius: 12px;
        background: linear-gradient(145deg, #dfe7e1, #c6d1ca);
        box-shadow:
          inset 4px 4px 8px rgba(111, 125, 116, 0.12),
          inset -4px -4px 8px rgba(255,255,255,0.96);
        position: relative;
        overflow: hidden;
      }
      .sale-art span {
        position: absolute;
        bottom: 0;
        border-radius: 8px 8px 0 0;
        background: rgba(255,255,255,0.7);
      }
      .sale-art span:nth-child(1) { left: 12px; width: 11px; height: 28px; }
      .sale-art span:nth-child(2) { left: 28px; width: 13px; height: 40px; }
      .sale-art span:nth-child(3) { left: 46px; width: 8px; height: 22px; }
      .sale-art.tower-glass {
        background: linear-gradient(145deg, #d1dbe0, #b8c5ce);
      }
      .sale-art.neighborhood {
        background: linear-gradient(145deg, #dfe5d8, #c7d1c0);
      }
      .sale-copy {
        flex: 1;
      }
      .sale-title {
        font-size: 12px;
        color: #3f5147;
      }
      .sale-meta {
        margin-top: 4px;
        font-size: 11px;
        color: var(--muted);
      }
      .sale-meta span {
        float: right;
        color: var(--green);
        font-weight: 700;
      }
      .footer {
        margin-top: 12px;
        color: var(--muted);
        font-size: 11px;
        text-align: right;
      }
      .project-hint {
        margin-top: 12px;
        padding: 12px 14px;
        border-radius: 18px;
        background: linear-gradient(145deg, #f7faf7, #dce5dd);
        box-shadow:
          inset 5px 5px 10px rgba(141, 156, 146, 0.12),
          inset -5px -5px 10px rgba(255,255,255,0.95),
          8px 8px 16px rgba(102, 116, 107, 0.08);
        color: #5f6f66;
        font-size: 11px;
        line-height: 1.55;
      }
      .project-hint code {
        background: rgba(255,255,255,0.5);
        padding: 2px 6px;
        border-radius: 8px;
      }
      @media (max-width: 1100px) {
        .app-shell {
          grid-template-columns: 88px 1fr;
        }
        .right-panel {
          grid-column: 1 / -1;
        }
      }
      @media (max-width: 780px) {
        .screen { width: calc(100vw - 16px); padding: 8px; }
        .app-shell {
          grid-template-columns: 1fr;
        }
        .rail {
          flex-direction: row;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }
        .nav-list {
          flex-direction: row;
          flex-wrap: wrap;
          justify-content: center;
        }
        .nav-item {
          width: auto;
        }
        .stats-grid,
        .property-row {
          grid-template-columns: 1fr;
        }
      }
    </style>
  </head>
  <body>
    <main class="screen">
      <div class="app-shell">
        ${renderNav()}

        <section class="workspace">
          <div class="hero">
            <div class="skyline" aria-hidden="true">
              <span></span><span></span><span></span><span></span>
              <span></span><span></span><span></span><span></span>
            </div>
            <div class="welcome">
              <span class="small">Welcome Vinita,</span>
              <div class="name">4 January 2020</div>
            </div>
            <div class="hero-footer">
              <span class="hero-chip">Property Status</span>
              <span class="hero-chip">Filter Property</span>
              <span class="hero-chip">New Property</span>
            </div>
          </div>

          <section class="section">
            <div class="section-head">
              <div>
                <h2 class="section-title">Property Status</h2>
                <div class="section-meta">Soft raised cards and calm enterprise surfaces</div>
              </div>
              <button class="ghost-btn" type="button">View more</button>
            </div>
            <div class="stats-grid">
              ${renderStatusCards()}
              <div class="plus-card">+</div>
            </div>
          </section>

          <section class="property-row">
            <div class="property-stack">
              <div class="section-head" style="margin-bottom: 0;">
                <div>
                  <h2 class="section-title">Filter Property</h2>
                  <div class="section-meta">Calm knobs, pills, and soft depth</div>
                </div>
              </div>
              <div class="filter-chip-row">
                <span class="filter-chip">Property Name</span>
                <span class="filter-chip">Bedroom</span>
                <span class="filter-chip">Type</span>
                <span class="filter-chip">More filter</span>
              </div>
              ${renderPropertyCards()}
            </div>

            <article class="chart-card">
              <div class="section-head" style="margin-bottom: 0;">
                <div>
                  <h2 class="section-title">Overall progress</h2>
                  <div class="section-meta">Raised ring chart with soft shadows</div>
                </div>
                <span class="ghost-btn" style="padding: 7px 10px;">2020</span>
              </div>
              <div class="chart-ring-wrap">
                <div class="chart-ring"></div>
                <div class="chart-label">
                  <strong>Overall</strong>
                  <span>200,000</span>
                </div>
              </div>
              <div class="chart-footer">
                <span>Renting market</span>
                <span>Leasing market</span>
              </div>
            </article>
          </section>

          <div class="project-hint">
            Current repo state: the visual preview is now a faithful skeuomorphic concept. The actual app
            shell is still missing in <code>apps/frontend/src</code>, and the backend bootstrap is still absent.
          </div>
        </section>

        <aside class="right-panel">
          <div class="search-bar">
            <span>Search</span>
            <span class="search-dot"></span>
          </div>

          <div>
            <div class="panel-head">
              <h3>Appointment</h3>
              <span>04 jan 2020</span>
            </div>
            <div class="date-pill-row">
              <span class="date-pill">S</span>
              <span class="date-pill">M</span>
              <span class="date-pill">T</span>
              <span class="date-pill">W</span>
              <span class="date-pill">T</span>
            </div>
          </div>

          <div class="appointments">
            <div class="panel-head">
              <h3>Upcoming</h3>
              <span>Today</span>
            </div>
            ${renderAppointments()}
          </div>

          <div class="sales-list">
            <div class="panel-head">
              <h3>Top Sales</h3>
              <span>This week</span>
            </div>
            ${renderSales()}
          </div>
        </aside>
      </div>

      <div class="footer">Skeuomorphic preview running on http://${host}:${port}</div>
    </main>
  </body>
</html>`;
}

const server = createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || `${host}:${port}`}`);

  if (url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(
      JSON.stringify({
        ok: true,
        theme: 'skeuomorphic-dashboard',
        frontendFiles: projectFiles.frontend,
        backendFiles: projectFiles.backend,
        hasFrontendShell: exists('apps/frontend/src/App.tsx') || exists('apps/frontend/src/main.tsx'),
        hasBackendBootstrap: exists('apps/backend/src/main.ts') || exists('apps/backend/src/main.tsx')
      })
    );
    return;
  }

  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(pageHtml());
});

server.on('error', error => {
  console.error('[dev] Failed to start server:', error.message);
  process.exitCode = 1;
});

server.listen(port, host, () => {
  console.log(`[dev] Preview server running at http://${host}:${port}`);
  console.log('[dev] Health check: /health');
});
