// Keyboard + mouse input. The game never reads the network; it only reads
// the keys below and the pointer position over the canvas.

import { KEYS } from './config.js';

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const pointer = { x: 0, y: 0, down: false };

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
    if (KEYS.shoot.includes(event.code)) event.preventDefault();
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onPointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    pointer.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }
  function onPointerDown(event) {
    onPointerMove(event);
    pointer.down = true;
    pressed.add('Pointer');
  }
  function onPointerUp() {
    pointer.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  return {
    pointer,
    isHeld(codeList) {
      return codeList.some((c) => held.has(c));
    },
    // True once, on the frame the key went down; consumed by endFrame().
    wasPressed(codeList) {
      return codeList.some((c) => pressed.has(c));
    },
    moveX() {
      let x = 0;
      if (this.isHeld(KEYS.left)) x -= 1;
      if (this.isHeld(KEYS.right)) x += 1;
      return x;
    },
    moveY() {
      let y = 0;
      if (this.isHeld(KEYS.up)) y -= 1;
      if (this.isHeld(KEYS.down)) y += 1;
      return y;
    },
    endFrame() {
      pressed.clear();
    },
  };
}
