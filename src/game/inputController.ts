import {
  AimTouchState,
  EngineWorldState,
  findNearestEnemy,
  MoveTouchState,
  ViewportMetrics,
  WORLD_H,
  WORLD_W,
} from './engineState';

export interface InputSnapshotView {
  readonly focusActive: boolean;
  readonly autoAimEnabled: boolean;
  readonly hasMouseMoved: boolean;
  readonly usedTouchInput: boolean;
  readonly mouseWorldX: number;
  readonly mouseWorldY: number;
  readonly moveTouch: MoveTouchState | null;
  readonly aimTouch: AimTouchState | null;
}

export interface PlayerControlOutput {
  moveX: number;
  moveY: number;
  focus: boolean;
  usingAutoAim: boolean;
}

/**
 * Encapsulates keyboard, mouse, and multi-touch virtual joystick input handling
 * plus predictive velocity-leading auto-aim for touch/keyboard-only play.
 */
export class InputController {
  private canvas: HTMLCanvasElement;
  private getViewport: () => ViewportMetrics;
  private isActiveGameplay: () => boolean;
  private getPlayerAimAngle: () => number;
  private onCanvasWorldClick?: (worldX: number, worldY: number) => boolean;

  private heldKeys = new Set<string>();
  private mouseWorldX = WORLD_W * 0.5;
  private mouseWorldY = WORLD_H * 0.25;
  private hasMouseMoved = false;
  private touchFocusActive = false;
  private autoAimEnabled = false;
  private usedTouchInput = false;
  private moveTouch: MoveTouchState | null = null;
  private aimTouch: AimTouchState | null = null;

  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleBlurBound: () => void;
  private handleMouseMoveBound: (e: MouseEvent) => void;
  private handlePointerDownBound: (e: PointerEvent) => void;
  private handlePointerMoveBound: (e: PointerEvent) => void;
  private handlePointerUpBound: (e: PointerEvent) => void;

  constructor(
    canvas: HTMLCanvasElement,
    getViewport: () => ViewportMetrics,
    isActiveGameplay: () => boolean,
    getPlayerAimAngle: () => number,
    onCanvasWorldClick?: (worldX: number, worldY: number) => boolean
  ) {
    this.canvas = canvas;
    this.getViewport = getViewport;
    this.isActiveGameplay = isActiveGameplay;
    this.getPlayerAimAngle = getPlayerAimAngle;
    this.onCanvasWorldClick = onCanvasWorldClick;

    this.handleKeyDownBound = this.onKeyDown.bind(this);
    this.handleKeyUpBound = this.onKeyUp.bind(this);
    this.handleBlurBound = this.onWindowBlur.bind(this);
    this.handleMouseMoveBound = this.onMouseMove.bind(this);
    this.handlePointerDownBound = this.onPointerDown.bind(this);
    this.handlePointerMoveBound = this.onPointerMove.bind(this);
    this.handlePointerUpBound = this.onPointerUp.bind(this);

    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('blur', this.handleBlurBound);
    window.addEventListener('mousemove', this.handleMouseMoveBound);
    this.canvas.addEventListener('pointerdown', this.handlePointerDownBound, {
      passive: false,
    });
    window.addEventListener('pointermove', this.handlePointerMoveBound, {
      passive: false,
    });
    window.addEventListener('pointerup', this.handlePointerUpBound);
    window.addEventListener('pointercancel', this.handlePointerUpBound);
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('blur', this.handleBlurBound);
    window.removeEventListener('mousemove', this.handleMouseMoveBound);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDownBound);
    window.removeEventListener('pointermove', this.handlePointerMoveBound);
    window.removeEventListener('pointerup', this.handlePointerUpBound);
    window.removeEventListener('pointercancel', this.handlePointerUpBound);
  }

  public setTouchFocus(active: boolean): void {
    this.touchFocusActive = active;
  }

  public setAutoAimEnabled(enabled: boolean): void {
    this.autoAimEnabled = enabled;
  }

  public isAutoAimEnabled(): boolean {
    return this.autoAimEnabled;
  }

  public clearActiveInputs(): void {
    this.heldKeys.clear();
    this.moveTouch = null;
    this.aimTouch = null;
  }

  public isFocusActive(): boolean {
    return (
      this.touchFocusActive ||
      this.heldKeys.has('ShiftLeft') ||
      this.heldKeys.has('ShiftRight')
    );
  }

  public getView(): InputSnapshotView {
    return {
      focusActive: this.isFocusActive(),
      autoAimEnabled: this.autoAimEnabled,
      hasMouseMoved: this.hasMouseMoved,
      usedTouchInput: this.usedTouchInput,
      mouseWorldX: this.mouseWorldX,
      mouseWorldY: this.mouseWorldY,
      moveTouch: this.moveTouch,
      aimTouch: this.aimTouch,
    };
  }

  /**
   * Computes normalized movement vector, Focus state, and updates `world.player.aimAngle`
   * + `world.autoAimTargetId` (right touch stick -> mouse -> predictive velocity-lead auto-aim).
   */
  public computeMovementAndAim(
    world: EngineWorldState,
    dt: number
  ): PlayerControlOutput {
    const p = world.player;
    const focus = this.isFocusActive();

    let moveX = 0;
    let moveY = 0;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) moveY -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) moveY += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) moveX -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) moveX += 1;

    if (moveX !== 0 || moveY !== 0) {
      const len = Math.hypot(moveX, moveY);
      moveX /= len;
      moveY /= len;
    } else if (this.moveTouch) {
      // Analog left-thumb virtual stick vector (0..1 magnitude)
      moveX = this.moveTouch.dx;
      moveY = this.moveTouch.dy;
    }

    // Aim 360°: right touch stick -> mouse -> predictive target-leading auto-aim!
    let usingAutoAim = false;
    world.autoAimTargetId = -1;

    if (this.aimTouch && this.aimTouch.engaged) {
      p.aimAngle = this.aimTouch.angle;
    } else if (!this.autoAimEnabled && this.hasMouseMoved && !this.usedTouchInput) {
      p.aimAngle = Math.atan2(this.mouseWorldY - p.y, this.mouseWorldX - p.x);
    } else if (world.enemies.length > 0) {
      const nearest = findNearestEnemy(world, p.x, p.y);
      if (nearest) {
        usingAutoAim = true;
        world.autoAimTargetId = nearest.id;
        // Predict target intercept using primary projectile velocity so moving cats get hit reliably
        const leadSpeed = Math.max(360, world.castPlan?.blocks[0]?.speed ?? 650);
        const dist = Math.hypot(nearest.x - p.x, nearest.y - p.y);
        const travelTime = Math.min(0.6, dist / leadSpeed);
        const predX = nearest.x + nearest.vx * travelTime * 0.92;
        const predY = nearest.y + nearest.vy * travelTime * 0.92;
        const desired = Math.atan2(predY - p.y, predX - p.x);

        let diff = desired - p.aimAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.aimAngle += diff * Math.min(1, 28 * dt);
      }
    } else {
      // Face cleanly upward toward incoming top-edge airspace when sky is clear
      const desired = -Math.PI / 2;
      let diff = desired - p.aimAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.aimAngle += diff * Math.min(1, 8 * dt);
    }

    return { moveX, moveY, focus, usingAutoAim };
  }

  private onKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      if (this.isActiveGameplay()) {
        e.preventDefault();
      }
    }
    this.heldKeys.add(code);
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.heldKeys.delete(e.code);
  }

  private onWindowBlur(): void {
    this.clearActiveInputs();
  }

  private onMouseMove(e: MouseEvent): void {
    if (this.usedTouchInput) return;
    const rect = this.canvas.getBoundingClientRect();
    const { viewOffsetX, viewOffsetY, viewScale } = this.getViewport();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const wx = (localX - viewOffsetX) / viewScale;
    const wy = (localY - viewOffsetY) / viewScale;
    this.mouseWorldX = Math.max(0, Math.min(WORLD_W, wx));
    this.mouseWorldY = Math.max(0, Math.min(WORLD_H, wy));
    this.hasMouseMoved = true;
  }

  private onPointerDown(e: PointerEvent): void {
    if (!this.isActiveGameplay()) return;

    const rect = this.canvas.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const { viewOffsetX, viewOffsetY, viewScale } = this.getViewport();
    const worldX = (localX - viewOffsetX) / viewScale;
    const worldY = (localY - viewOffsetY) / viewScale;

    if (this.onCanvasWorldClick?.(worldX, worldY)) {
      e.preventDefault();
      return;
    }

    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;

    e.preventDefault();
    this.usedTouchInput = true;
    this.hasMouseMoved = false;

    const isLeftHalf = localX < rect.width * 0.5;

    if (isLeftHalf && !this.moveTouch) {
      this.moveTouch = {
        id: e.pointerId,
        originX: localX,
        originY: localY,
        currX: localX,
        currY: localY,
        dx: 0,
        dy: 0,
      };
    } else if (!isLeftHalf && !this.aimTouch) {
      this.aimTouch = {
        id: e.pointerId,
        originX: localX,
        originY: localY,
        currX: localX,
        currY: localY,
        angle: this.getPlayerAimAngle(),
        engaged: false,
      };
    } else if (!this.moveTouch) {
      this.moveTouch = {
        id: e.pointerId,
        originX: localX,
        originY: localY,
        currX: localX,
        currY: localY,
        dx: 0,
        dy: 0,
      };
    }
  }

  private onPointerMove(e: PointerEvent): void {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;

    const rect = this.canvas.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const maxRadius = 58;

    if (this.moveTouch && e.pointerId === this.moveTouch.id) {
      e.preventDefault();
      const rawDx = localX - this.moveTouch.originX;
      const rawDy = localY - this.moveTouch.originY;
      const dist = Math.hypot(rawDx, rawDy);
      const clampedDist = Math.min(maxRadius, dist);
      const scale = dist > 0.001 ? clampedDist / dist : 0;

      this.moveTouch.currX = this.moveTouch.originX + rawDx * scale;
      this.moveTouch.currY = this.moveTouch.originY + rawDy * scale;

      // Apply subtle 6px deadzone for crisp micro-dodging
      if (dist > 6) {
        const mag = Math.min(1, (dist - 6) / (maxRadius - 6));
        this.moveTouch.dx = (rawDx / dist) * mag;
        this.moveTouch.dy = (rawDy / dist) * mag;
      } else {
        this.moveTouch.dx = 0;
        this.moveTouch.dy = 0;
      }
      return;
    }

    if (this.aimTouch && e.pointerId === this.aimTouch.id) {
      e.preventDefault();
      const rawDx = localX - this.aimTouch.originX;
      const rawDy = localY - this.aimTouch.originY;
      const dist = Math.hypot(rawDx, rawDy);
      const clampedDist = Math.min(maxRadius, dist);
      const scale = dist > 0.001 ? clampedDist / dist : 0;

      this.aimTouch.currX = this.aimTouch.originX + rawDx * scale;
      this.aimTouch.currY = this.aimTouch.originY + rawDy * scale;

      if (dist > 10) {
        this.aimTouch.angle = Math.atan2(rawDy, rawDx);
        this.aimTouch.engaged = true;
      }
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (this.moveTouch && e.pointerId === this.moveTouch.id) {
      this.moveTouch = null;
    }
    if (this.aimTouch && e.pointerId === this.aimTouch.id) {
      this.aimTouch = null;
    }
  }
}
