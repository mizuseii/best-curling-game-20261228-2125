// Input: mouse aim, hold-to-charge weight, curl keys, shot-call keys,
// sweeping holds, and the club keys (H help, P pause, R restart, M mute).
// This module only translates devices into intent callbacks; main.js owns
// the match state machine that decides what an intent means right now.

import { W, H, clamp } from './config.js';
import { buttons } from './hud-scoreboard.js';

export class ThrowInput {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks;
    this.mouse = { x: 1012, y: 360, down: false };
    this.keys = new Set();
    this.chargeHeld = false;
    this.sweepHeld = false;
    this.bind();
  }

  toCanvas(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: clamp(((event.clientX - rect.left) / rect.width) * W, 0, W),
      y: clamp(((event.clientY - rect.top) / rect.height) * H, 0, H),
    };
  }

  bind() {
    const c = this.canvas;
    c.addEventListener('mousemove', (e) => {
      const p = this.toCanvas(e);
      this.mouse.x = p.x; this.mouse.y = p.y;
      this.hooks.onAim(p.x, p.y);
    });
    c.addEventListener('mousedown', (e) => {
      const p = this.toCanvas(e);
      this.mouse.x = p.x; this.mouse.y = p.y;
      this.mouse.down = true;
      const hit = buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
      if (hit) { this.hooks.onButton(hit.id); return; }
      this.chargeHeld = true;
      this.sweepHeld = true;
      this.hooks.onPress(p.x, p.y);
    });
    window.addEventListener('mouseup', () => {
      if (!this.mouse.down) return;
      this.mouse.down = false;
      const wasCharging = this.chargeHeld;
      this.chargeHeld = false;
      this.sweepHeld = this.keys.has(' ') || this.keys.has('s');
      if (wasCharging) this.hooks.onRelease();
    });
    c.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      const p = this.toCanvas(t);
      this.mouse.x = p.x; this.mouse.y = p.y; this.mouse.down = true;
      this.hooks.onAim(p.x, p.y);
      this.chargeHeld = true; this.sweepHeld = true;
      this.hooks.onPress(p.x, p.y);
    }, { passive: false });
    c.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      const p = this.toCanvas(t);
      this.mouse.x = p.x; this.mouse.y = p.y;
      this.hooks.onAim(p.x, p.y);
    }, { passive: false });
    c.addEventListener('touchend', (e) => {
      e.preventDefault();
      this.mouse.down = false;
      const wasCharging = this.chargeHeld;
      this.chargeHeld = false; this.sweepHeld = false;
      if (wasCharging) this.hooks.onRelease();
    }, { passive: false });

    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if (key === ' ') e.preventDefault();
      if (e.repeat) return;
      this.keys.add(key);
      if (key === ' ') { this.chargeHeld = true; this.sweepHeld = true; this.hooks.onPress(this.mouse.x, this.mouse.y); }
      if (key === 's') this.sweepHeld = true;
      if (key === 'a' || key === 'q') this.hooks.onCurl(-1);
      if (key === 'd' || key === 'e') this.hooks.onCurl(1);
      if (key === '1') this.hooks.onButton('call:Draw');
      if (key === '2') this.hooks.onButton('call:Guard');
      if (key === '3') this.hooks.onButton('call:Takeout');
      if (key === 'h') this.hooks.onHelp();
      if (key === 'p') this.hooks.onPause();
      if (key === 'r') this.hooks.onRestart();
      if (key === 'm') this.hooks.onMute();
      if (key === 'enter') this.hooks.onConfirm();
      // Arrow keys nudge the aim point for keyboard-only skips.
      const nudge = 14;
      if (key === 'arrowleft') { this.mouse.x -= nudge; this.hooks.onAim(this.mouse.x, this.mouse.y); }
      if (key === 'arrowright') { this.mouse.x += nudge; this.hooks.onAim(this.mouse.x, this.mouse.y); }
      if (key === 'arrowup') { this.mouse.y -= nudge; this.hooks.onAim(this.mouse.x, this.mouse.y); }
      if (key === 'arrowdown') { this.mouse.y += nudge; this.hooks.onAim(this.mouse.x, this.mouse.y); }
    });
    window.addEventListener('keyup', (e) => {
      const key = e.key.toLowerCase();
      this.keys.delete(key);
      if (key === ' ') {
        const wasCharging = this.chargeHeld;
        this.chargeHeld = false;
        this.sweepHeld = this.mouse.down || this.keys.has('s');
        if (wasCharging) this.hooks.onRelease();
      }
      if (key === 's') this.sweepHeld = this.mouse.down || this.keys.has(' ');
    });
  }

  // True while any sweep input is held (Space, mouse, touch or S).
  get sweeping() {
    return this.sweepHeld || this.keys.has('s');
  }
}
