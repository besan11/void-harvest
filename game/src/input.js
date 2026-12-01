// VOID HARVEST — keyboard + mouse, nothing else. The ship follows the
// pointer when the mouse moves, and the arrow/WASD keys steer it when they
// are held; whichever was used last wins. Space or click fires a bomb.
// Edge-triggered "pressed" state is consumed by the game loop each frame.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressedKeys = new Set();
    this.mouseX = null; // canvas pixels, null until the pointer moves
    this.mouseY = null;
    this.mouseDown = false;
    this.mouseClicked = false;
    this.usingMouse = false;
    this._onKeyDown = (e) => this._key(e, true);
    this._onKeyUp = (e) => this._key(e, false);
    this._onMouseMove = (e) => this._mouseMove(e);
    this._onMouseDown = (e) => {
      this.mouseDown = true;
      this.mouseClicked = true;
      this.usingMouse = true;
      this._mouseMove(e);
    };
    this._onMouseUp = () => {
      this.mouseDown = false;
    };
    this._onBlur = () => {
      this.keys.clear();
      this.mouseDown = false;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
  }

  _key(e, down) {
    const gameKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '];
    if (gameKeys.includes(e.key)) e.preventDefault();
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (down) {
      if (!this.keys.has(key)) this.pressedKeys.add(key);
      this.keys.add(key);
      if (key.startsWith('Arrow') || key === 'w' || key === 'a' || key === 's' || key === 'd') {
        this.usingMouse = false;
      }
    } else {
      this.keys.delete(key);
    }
  }

  _mouseMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    this.mouseX = (e.clientX - rect.left) * scaleX;
    this.mouseY = (e.clientY - rect.top) * scaleY;
    this.usingMouse = true;
  }

  held(key) {
    return this.keys.has(key);
  }

  // True once, on the frame the key went down. Consumed by endFrame().
  pressed(key) {
    return this.pressedKeys.has(key);
  }

  // Any of the "confirm" inputs: Enter, Space, or a click.
  confirmPressed() {
    return this.pressed('Enter') || this.pressed(' ') || this.mouseClicked;
  }

  // Steering vector from the keys, normalised. Zero when none are held.
  steerVector() {
    let x = 0;
    let y = 0;
    if (this.held('ArrowLeft') || this.held('a')) x -= 1;
    if (this.held('ArrowRight') || this.held('d')) x += 1;
    if (this.held('ArrowUp') || this.held('w')) y -= 1;
    if (this.held('ArrowDown') || this.held('s')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  hasSteerKeys() {
    return this.steerVector().x !== 0 || this.steerVector().y !== 0;
  }

  // Call at the end of every frame: edge state lives exactly one frame.
  endFrame() {
    this.pressedKeys.clear();
    this.mouseClicked = false;
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this.canvas.removeEventListener('mousemove', this._onMouseMove);
    this.canvas.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
  }
}
