<script lang="ts" setup>
/**
 * 弹弓按钮：按住圆形按扣拖出去，拉过阈值后松手即触发。
 *
 * 实现说明：
 * - 纯 Vue + Web Animations，不依赖 motion / 图标包，几何与弹簧都是本仓库自己写的
 *   （参考了「拉拽式微交互」这一常见交互形态，但代码不是任何第三方组件的移植）。
 * - 拖拽用 Pointer Events + `setPointerCapture`，`touch-action: none` 阻止移动端滚动；
 *   橡皮筋用 `raw / (1 + raw / maxPull)` 收敛，永远不会被拖出视口。
 * - 松手后按释放速度做弹簧回位（半隐式欧拉积分，位移与速度同时收敛即停）；
 *   “上膛”松手会触发 `trigger` 并放出一圈粒子，轻点（未拖动）也触发。
 * - 键盘：按钮本身是原生 `<button>`，Enter / Space 走 click 分支触发；
 *   拖拽中按 Esc 取消。
 * - `prefers-reduced-motion: reduce` 下不做弹簧与粒子，直接复位。
 */
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue';

import { QinIcon } from '../qin-icon';

defineOptions({ name: 'QinSlingButton' });

const props = withDefaults(
  defineProps<{
    /** 无障碍名称，会写到内部按钮的 aria-label。 */
    label: string;
    /** 缺口提示文案，读屏用，给了才渲染 `aria-describedby`。 */
    hint?: string;
    /** 按钮直径（px）。 */
    size?: number;
    strokeWidth?: number;
    /** 最大拉伸距离（px）。 */
    maxPull?: number;
    /** 拉出多远算“上膛”（px）。 */
    armAt?: number;
    /** 触发时飞出的粒子数量，0 表示不放粒子。 */
    particles?: number;
    disabled?: boolean;
    /** 轻点（没有拖动）是否也触发，默认 true。 */
    tapTriggers?: boolean;
    padColor?: string;
    iconColor?: string;
    accentColor?: string;
    /** 井口底色，默认透明（静止不显示，拖拽时按需显示）。 */
    wellColor?: string;
    bandColor?: string;
    /** 图标名，默认向上箭头。 */
    icon?: string;
  }>(),
  {
    accentColor: 'var(--primary)',
    armAt: 40,
    bandColor: 'color-mix(in oklab, var(--primary) 40%, var(--background))',
    disabled: false,
    hint: '',
    icon: 'lucide:arrow-up',
    iconColor: 'var(--primary-foreground)',
    maxPull: 132,
    padColor: 'var(--primary)',
    particles: 10,
    size: 44,
    strokeWidth: 3,
    tapTriggers: true,
    // 静止时井口不画任何底色，只在拖拽时按需显示（详见模板里的 circle 注释）。
    wellColor: 'transparent',
  },
);

const emit = defineEmits<{ trigger: [] }>();

const GAP = 4;
const DOT_MS = 300;
const SLOP_FINE = 4;
const SLOP_COARSE = 8;
const FINGER_MAX = 3000;
const HAND_MAX = 6000;
const SPRING_STIFFNESS = 460;
const SPRING_DAMPING = 28;
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';

interface Sample {
  x: number;
  y: number;
  t: number;
}

interface Grip {
  id: number;
  startX: number;
  startY: number;
  scale: number;
  moved: boolean;
  history: Sample[];
  rawOrigin: { x: number; y: number };
  slop: number;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const prefersReducedMotion = (): boolean =>
  globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const ariaHintId = useId();

const rootEl = ref<HTMLSpanElement | null>(null);
const padEl = ref<HTMLButtonElement | null>(null);
const bandEl = ref<SVGPathElement | null>(null);
const hotBandEl = ref<SVGPathElement | null>(null);
const arcEl = ref<SVGCircleElement | null>(null);
const tensionEl = ref<SVGGElement | null>(null);
const iconEl = ref<HTMLSpanElement | null>(null);

const wellRadius = computed(() => props.size / 2 + GAP + props.strokeWidth);
const padRadius = computed(() => props.size / 2 - props.strokeWidth / 2);
const halfExtent = computed(() => wellRadius.value + props.strokeWidth + 2);
const svgExtent = computed(() => halfExtent.value * 2);
const dotSize = computed(() => Math.max(6, Math.round(props.size / 8)));
const armDistance = computed(() => Math.min(props.armAt, props.maxPull * 0.8));
const particleCount = computed(() => Math.max(0, Math.round(props.particles)));
const iconSize = computed(() => Math.round(props.size * 0.42));

const held = ref(false);
const armed = ref(false);
const active = ref(false);
const moveTransform = ref('translate3d(0px, 0px, 0)');

const position = { x: 0, y: 0 };
const velocity = { x: 0, y: 0 };
const direction = { x: 0, y: -1 };

let grip: Grip | null = null;
let springFrame = 0;
let activeTimer: ReturnType<typeof setTimeout> | undefined;
let dotTimer: ReturnType<typeof setTimeout> | undefined;
let skipClick = false;
let skipClickTimer: ReturnType<typeof setTimeout> | undefined;

const faceClass = computed(() => {
  if (held.value) return 'scale-95';
  if (armed.value) return 'scale-105';
  return 'hover:scale-105';
});

function paint(): void {
  const band = bandEl.value;
  const hotBand = hotBandEl.value;
  const arc = arcEl.value;
  const tension = tensionEl.value;
  if (!band || !hotBand || !arc || !tension) return;

  const { x, y } = position;
  const distance = Math.hypot(x, y);
  const projected = x * direction.x + y * direction.y;
  // 拉出距离相对阈值的比例，用于进度环与“上膛”高亮。
  const power = clamp(projected / armDistance.value, 0, 1);

  let path = '';
  if (distance > 0.5) {
    const angle = Math.atan2(y, x);
    // 两圆外公切线的切点角度：井口半径与按扣半径之差决定偏移量。
    const offset = Math.acos(
      clamp((wellRadius.value - padRadius.value) / distance, -1, 1),
    );
    path = [angle + offset, angle - offset]
      .map((theta) => {
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);
        const fromX = (wellRadius.value * cos).toFixed(2);
        const fromY = (wellRadius.value * sin).toFixed(2);
        const toX = (x + padRadius.value * cos).toFixed(2);
        const toY = (y + padRadius.value * sin).toFixed(2);
        return `M${fromX},${fromY}L${toX},${toY}`;
      })
      .join('');
  }

  band.setAttribute('d', path);
  hotBand.setAttribute('d', path);
  hotBand.style.opacity = String(power);
  tension.style.opacity = String(clamp(projected / 6, 0, 1));

  arc.setAttribute('stroke-dasharray', `${power} ${1 - power}`);
  arc.setAttribute('stroke-dashoffset', String(power / 2));
  arc.style.opacity = power > 0.01 ? '1' : '0';
  const rotation = (Math.atan2(-direction.y, -direction.x) * 180) / Math.PI;
  arc.setAttribute('transform', `rotate(${rotation})`);

  if (grip) {
    const icon = iconEl.value;
    if (icon) {
      const angle = (Math.atan2(direction.y, direction.x) * 180) / Math.PI + 90;
      icon.style.transition = 'none';
      icon.style.transform = `rotate(${angle * clamp(distance / 12, 0, 1)}deg)`;
    }
  }
}

function relaxIcon(): void {
  const icon = iconEl.value;
  if (!icon) return;
  icon.style.transition = prefersReducedMotion()
    ? 'none'
    : 'transform 360ms cubic-bezier(0.23, 1, 0.32, 1)';
  icon.style.transform = 'rotate(0deg)';
}

function setPosition(x: number, y: number): void {
  position.x = x;
  position.y = y;
  moveTransform.value = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
  paint();
}

function stopSpring(): void {
  if (springFrame !== 0) {
    cancelAnimationFrame(springFrame);
    springFrame = 0;
  }
}

function settle(initialX: number, initialY: number): void {
  stopSpring();
  if (prefersReducedMotion()) {
    setPosition(0, 0);
    return;
  }

  velocity.x = initialX;
  velocity.y = initialY;
  let last = performance.now();

  const step = (now: number): void => {
    const delta = Math.min(32, now - last) / 1000;
    last = now;
    velocity.x +=
      (-SPRING_STIFFNESS * position.x - SPRING_DAMPING * velocity.x) * delta;
    velocity.y +=
      (-SPRING_STIFFNESS * position.y - SPRING_DAMPING * velocity.y) * delta;
    const nextX = position.x + velocity.x * delta;
    const nextY = position.y + velocity.y * delta;
    if (
      Math.hypot(nextX, nextY) < 0.4 &&
      Math.hypot(velocity.x, velocity.y) < 4
    ) {
      springFrame = 0;
      setPosition(0, 0);
      return;
    }
    setPosition(nextX, nextY);
    springFrame = requestAnimationFrame(step);
  };

  springFrame = requestAnimationFrame(step);
}

function launchDots(): void {
  const root = rootEl.value;
  if (!root) return;
  const dots = root.querySelectorAll<HTMLElement>('[data-sling-dot]');
  if (dots.length === 0) return;

  const baseAngle = Math.atan2(-direction.y, -direction.x);
  const cone = (60 * Math.PI) / 180;
  const reach = Math.max(36, props.size * 1.2);
  const radius = wellRadius.value;

  dots.forEach((dot, index) => {
    const lead = index === 0;
    const angle =
      baseAngle + (lead ? 0 : (Math.random() + Math.random() - 1) * (cone / 2));
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const travel = lead ? reach : reach * (0.3 + Math.random());
    const drift = lead ? 0 : (Math.random() - 0.5) * reach * 0.4;
    const scale = lead ? 1 : 0.35 + Math.random() * 0.55;
    const duration = lead ? DOT_MS : DOT_MS * (0.7 + Math.random());
    const delay = lead ? 0 : Math.random() * 70;

    dot.animate(
      [
        {
          transform: `translate(${cos * radius}px, ${sin * radius}px) scale(${scale})`,
        },
        {
          transform: `translate(${cos * (radius + travel) - sin * drift}px, ${
            sin * (radius + travel) + cos * drift
          }px) scale(${scale * 0.4})`,
        },
      ],
      { delay, duration, easing: EASE_OUT, fill: 'none' },
    );
    dot.animate([{ opacity: 1 }, { opacity: 1 }, { opacity: 0 }], {
      delay,
      duration,
      easing: 'linear',
      fill: 'none',
    });
  });
}

function fire(): void {
  emit('trigger');
  active.value = true;
  globalThis.clearTimeout(activeTimer);
  activeTimer = globalThis.setTimeout(() => {
    active.value = false;
  }, 260);

  if (prefersReducedMotion()) return;
  globalThis.clearTimeout(dotTimer);
  dotTimer = globalThis.setTimeout(launchDots, 120);
}

function onPointerDown(event: PointerEvent): void {
  if (props.disabled || grip || event.button !== 0) return;
  const root = rootEl.value;
  if (!root) return;

  const rect = root.getBoundingClientRect();
  const layoutWidth = root.offsetWidth || rect.width;
  const scale = layoutWidth > 0 ? rect.width / layoutWidth : 1;

  stopSpring();

  const distance = Math.hypot(position.x, position.y);
  const clamped = Math.min(distance, props.maxPull * 0.95);
  const rawDistance =
    distance > 0.5 ? (props.maxPull * clamped) / (props.maxPull - clamped) : 0;

  grip = {
    id: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    scale: scale > 0 ? scale : 1,
    moved: false,
    history: [],
    rawOrigin:
      distance > 0.5
        ? {
            x: (rawDistance * position.x) / distance,
            y: (rawDistance * position.y) / distance,
          }
        : { x: 0, y: 0 },
    slop: event.pointerType === 'touch' ? SLOP_COARSE : SLOP_FINE,
  };

  held.value = true;
  try {
    padEl.value?.setPointerCapture(event.pointerId);
  } catch {
    // 某些浏览器在指针已释放时会抛错，忽略即可。
  }
}

function onPointerMove(event: PointerEvent): void {
  const current = grip;
  if (!current || current.id !== event.pointerId) return;

  const rawX =
    current.rawOrigin.x + (event.clientX - current.startX) / current.scale;
  const rawY =
    current.rawOrigin.y + (event.clientY - current.startY) / current.scale;

  if (
    !current.moved &&
    Math.hypot(rawX - current.rawOrigin.x, rawY - current.rawOrigin.y) >
      current.slop
  ) {
    current.moved = true;
  }

  const raw = Math.hypot(rawX, rawY);
  if (raw < 0.01) return;

  const pulled = (props.maxPull * raw) / (props.maxPull + raw);
  direction.x = rawX / raw;
  direction.y = rawY / raw;
  setPosition(pulled * direction.x, pulled * direction.y);

  const now = performance.now();
  current.history.push({
    t: now,
    x: pulled * direction.x,
    y: pulled * direction.y,
  });
  while (current.history.length > 4) current.history.shift();
  // 只保留最近 80ms 的采样，释放速度才不会被起步的慢速帧拉低。
  for (;;) {
    const oldest = current.history[0];
    if (!oldest || now - oldest.t <= 80) break;
    current.history.shift();
  }

  const nextArmed = pulled >= armDistance.value;
  if (nextArmed !== armed.value) armed.value = nextArmed;
}

function release(pointerId: number, cancelled: boolean): void {
  const current = grip;
  if (!current || current.id !== pointerId) return;

  grip = null;
  skipClick = true;
  globalThis.clearTimeout(skipClickTimer);
  skipClickTimer = globalThis.setTimeout(() => {
    skipClick = false;
  }, 300);

  try {
    padEl.value?.releasePointerCapture(pointerId);
  } catch {
    // 已经释放过了。
  }

  let vx = 0;
  let vy = 0;
  const first = current.history[0];
  const last = current.history[current.history.length - 1];
  if (!cancelled && first && last) {
    const delta = last.t - first.t;
    if (delta > 0 && performance.now() - last.t < 50) {
      vx = ((last.x - first.x) / delta) * 1000;
      vy = ((last.y - first.y) / delta) * 1000;
    }
  }
  const speed = Math.hypot(vx, vy);
  if (speed > FINGER_MAX) {
    vx *= FINGER_MAX / speed;
    vy *= FINGER_MAX / speed;
  }

  const fired = !cancelled && (current.moved ? armed.value : props.tapTriggers);
  if (fired) {
    fire();
  } else if (current.moved) {
    relaxIcon();
  }

  const settleSpeed = Math.hypot(vx, vy);
  if (settleSpeed > HAND_MAX) {
    vx *= HAND_MAX / settleSpeed;
    vy *= HAND_MAX / settleSpeed;
  }
  settle(vx, vy);

  armed.value = false;
  held.value = false;
}

function onPointerUp(event: PointerEvent): void {
  release(event.pointerId, false);
}

function onPointerCancel(event: PointerEvent): void {
  release(event.pointerId, true);
}

function onClick(): void {
  if (skipClick) {
    skipClick = false;
    return;
  }
  if (props.disabled) return;
  fire();
}

function onEscape(): void {
  if (grip) release(grip.id, true);
}

// 尺寸变化后重置几何，避免旧的位移对不上新的井口。
watch(
  () => [props.size, props.strokeWidth, props.maxPull],
  () => {
    stopSpring();
    setPosition(0, 0);
  },
);

onBeforeUnmount(() => {
  stopSpring();
  globalThis.clearTimeout(activeTimer);
  globalThis.clearTimeout(dotTimer);
  globalThis.clearTimeout(skipClickTimer);
});
</script>

<template>
  <span
    ref="rootEl"
    class="relative inline-block touch-none align-middle select-none"
    :style="{ height: `${size}px`, width: `${size}px` }"
  >
    <svg
      aria-hidden="true"
      class="pointer-events-none absolute top-1/2 left-1/2 overflow-visible"
      :style="{
        height: `${svgExtent}px`,
        margin: `${-halfExtent}px 0 0 ${-halfExtent}px`,
        width: `${svgExtent}px`,
      }"
      :viewBox="`${-halfExtent} ${-halfExtent} ${svgExtent} ${svgExtent}`"
    >
      <g
        ref="tensionEl"
        class="transition-opacity duration-150"
        :style="{ opacity: 0 }"
      >
        <path
          ref="bandEl"
          fill="none"
          stroke-linecap="round"
          :stroke="bandColor"
          :stroke-width="armed ? strokeWidth * 1.5 : strokeWidth"
        />
        <path
          ref="hotBandEl"
          fill="none"
          stroke-linecap="round"
          :stroke="accentColor"
          :stroke-width="armed ? strokeWidth * 1.5 : strokeWidth"
        />
      </g>
      <!-- 井口只提供几何（橡皮筋与进度环的基准半径），不画静止底色；
           需要“凹槽”视觉时传 wellColor，拖拽中才会显示。 -->
      <circle
        class="transition-[fill] duration-200"
        :fill="active ? wellColor : 'transparent'"
        :r="wellRadius"
      />
      <circle
        ref="arcEl"
        fill="none"
        pathLength="1"
        :r="wellRadius"
        stroke-dasharray="0 1"
        stroke-linecap="butt"
        :stroke="accentColor"
        :stroke-width="armed ? strokeWidth * 1.5 : strokeWidth"
        :style="{ opacity: 0 }"
      />
    </svg>

    <span
      v-for="index in particleCount"
      :key="index"
      aria-hidden="true"
      class="pointer-events-none absolute top-1/2 left-1/2 rounded-full opacity-0"
      data-sling-dot
      :style="{
        background: accentColor,
        height: `${dotSize}px`,
        margin: `${-dotSize / 2}px 0 0 ${-dotSize / 2}px`,
        width: `${dotSize}px`,
      }"
    />

    <span
      class="absolute inset-0 will-change-transform"
      :style="{ transform: moveTransform }"
    >
      <button
        ref="padEl"
        type="button"
        class="block size-full cursor-grab rounded-full border-0 bg-transparent p-0 active:cursor-grabbing"
        :aria-describedby="hint ? ariaHintId : undefined"
        :aria-disabled="disabled || undefined"
        :aria-label="label"
        :data-armed="armed ? '' : undefined"
        :data-held="held ? '' : undefined"
        @click="onClick"
        @keydown.esc="onEscape"
        @lostpointercapture="onPointerCancel"
        @pointercancel="onPointerCancel"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
      >
        <span
          class="flex size-full items-center justify-center rounded-full shadow-lg transition-transform duration-150 ease-out"
          :class="faceClass"
          :style="{ background: padColor, color: iconColor }"
        >
          <span ref="iconEl" class="inline-flex will-change-transform">
            <QinIcon
              :icon="icon"
              :style="{ height: `${iconSize}px`, width: `${iconSize}px` }"
            />
          </span>
        </span>
      </button>
    </span>

    <span v-if="hint" :id="ariaHintId" class="sr-only">{{ hint }}</span>
  </span>
</template>
