<script setup lang="ts">
import { QinIcon, QinLogo } from '@/components/core/base';

defineOptions({ name: 'AuthBrandPanel' });

defineProps<{ appName: string; currentYear: number; dark: boolean }>();
</script>

<template>
  <aside
    class="auth-brand-panel qin-theme-grid-background relative flex min-h-dvh min-w-0 flex-none flex-col overflow-hidden p-10 xl:p-14"
    :data-dark="dark"
  >
    <QinLogo class="relative z-10 h-auto! w-fit flex-none" :text="appName">
      <template #text>
        <span
          class="text-lg leading-tight font-semibold whitespace-nowrap text-(--auth-text) xl:text-xl"
        >
          {{ appName }}
        </span>
      </template>
    </QinLogo>

    <div class="relative z-10 mx-auto my-auto w-full max-w-170 py-8">
      <p
        class="mb-4 flex items-center gap-3 text-xs font-medium text-(--auth-muted)"
      >
        <span class="auth-brand-signal" />
        {{ $t('auth.brandEyebrow') }}
      </p>
      <h1
        class="max-w-xl text-[36px] leading-[1.18] font-semibold xl:text-[44px]"
      >
        <span class="block">{{ $t('auth.brandTitle') }}</span>
        <span class="auth-brand-highlight mt-1.5 block">
          {{ $t('auth.brandHighlight') }}
        </span>
      </h1>
      <p
        class="mt-5 max-w-lg text-[14px] leading-6 text-(--auth-muted) xl:text-[15px]"
      >
        {{ $t('auth.brandDescription') }}
      </p>

      <div aria-hidden="true" class="auth-workspace mt-8">
        <div class="auth-workspace-toolbar">
          <div class="flex gap-1.5">
            <span class="bg-[#ff6b6b]" />
            <span class="bg-[#f7c948]" />
            <span class="bg-[#42c58a]" />
          </div>
          <div class="auth-workspace-search">
            <QinIcon class="size-3" icon="lucide:search" />
            <i />
          </div>
          <QinIcon class="size-3.5 text-(--auth-icon)" icon="lucide:bell" />
        </div>

        <div class="auth-workspace-body">
          <nav class="auth-workspace-nav">
            <span class="is-active"
              ><QinIcon icon="lucide:layout-dashboard"
            /></span>
            <span><QinIcon icon="lucide:chart-no-axes-combined" /></span>
            <span><QinIcon icon="lucide:users-round" /></span>
            <span><QinIcon icon="lucide:folder-kanban" /></span>
            <span class="mt-auto"><QinIcon icon="lucide:settings-2" /></span>
          </nav>

          <div class="auth-workspace-content">
            <div class="auth-workspace-heading">
              <div>
                <i class="w-20!" />
                <i class="mt-2 w-32! opacity-50" />
              </div>
              <span
                ><QinIcon class="size-3.5" icon="lucide:calendar-days"
              /></span>
            </div>

            <div class="auth-workspace-metrics">
              <div>
                <span class="auth-primary-metric">
                  <QinIcon icon="lucide:chart-spline" />
                </span>
                <strong>86.4K</strong>
                <small class="text-[#64d59c]">+12.8%</small>
              </div>
              <div>
                <span class="bg-[#f7c948]/12 text-[#f7c948]">
                  <QinIcon icon="lucide:users-round" />
                </span>
                <strong>4,820</strong>
                <small class="text-[#64d59c]">+8.2%</small>
              </div>
              <div>
                <span class="bg-[#ff7b72]/12 text-[#ff8e87]">
                  <QinIcon icon="lucide:circle-check-big" />
                </span>
                <strong>98.6%</strong>
                <small class="text-(--auth-icon)">+0.6%</small>
              </div>
            </div>

            <div class="auth-workspace-lower">
              <div class="auth-workspace-chart">
                <div class="auth-chart-labels">
                  <i />
                  <span
                    ><b class="bg-primary" /> <b class="bg-[#64d59c]"
                  /></span>
                </div>
                <svg viewBox="0 0 360 112" preserveAspectRatio="none">
                  <g class="auth-chart-grid">
                    <path d="M0 14H360M0 42H360M0 70H360M0 98H360" />
                  </g>
                  <path
                    class="auth-chart-secondary"
                    d="M0 88C35 90 43 69 76 73s45 15 75 5 43-36 77-28 49 23 76 8 35-21 66-30"
                  />
                  <path
                    class="auth-chart-primary"
                    d="M0 91c34-5 49-28 77-25s43 16 73 5 40-43 75-40 42 29 72 20 37-32 63-38"
                  />
                </svg>
              </div>

              <div class="auth-workspace-activity">
                <i class="mb-2 w-14!" />
                <div v-for="index in 3" :key="index">
                  <span :class="`activity-${index}`">
                    <QinIcon
                      :icon="index === 2 ? 'lucide:user-round' : 'lucide:check'"
                    />
                  </span>
                  <p><i /><i /></p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div
      class="relative z-10 mx-auto flex w-full max-w-170 flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--auth-footer)]"
    >
      <span>© {{ currentYear }} {{ appName }}</span>
      <span class="h-3 w-px bg-(--auth-line)" />
      <span class="flex items-center gap-1.5">
        <QinIcon
          class="size-4 text-(--auth-icon-strong)"
          icon="lucide:shield-check"
        />
        {{ $t('auth.secure') }}
      </span>
      <span class="h-3 w-px bg-(--auth-line)" />
      <span class="flex items-center gap-1.5">
        <QinIcon
          class="size-4 text-(--auth-icon-strong)"
          icon="lucide:badge-check"
        />
        {{ $t('auth.reliable') }}
      </span>
    </div>
  </aside>
</template>

<style scoped>
.auth-brand-panel {
  --auth-text: #263248;
  --auth-muted: rgb(38 50 72 / 62%);
  --auth-footer: rgb(38 50 72 / 48%);
  --auth-icon: rgb(38 50 72 / 40%);
  --auth-icon-strong: color-mix(in srgb, var(--primary) 70%, #263248);
  --auth-line: rgb(38 50 72 / 10%);
  --auth-surface: rgb(255 255 255 / 53%);
  --auth-surface-strong: rgb(255 255 255 / 68%);
  --auth-surface-deep: rgb(241 245 249 / 62%);
  --auth-skeleton: rgb(38 50 72 / 13%);
  --auth-metric: rgb(38 50 72 / 82%);
  --auth-chart-grid: rgb(38 50 72 / 8%);
  --auth-shadow: 0 28px 70px rgb(43 68 105 / 14%);

  width: 65vw;
  color: var(--auth-text);
  border-right: 1px solid var(--auth-line);
  transition:
    background 0.3s ease,
    border-color 0.3s ease;
}

@media (max-width: 1600px) {
  .auth-brand-panel {
    width: 60vw;
  }
}

.auth-brand-panel[data-dark='true'] {
  --auth-text: #f7f9fc;
  --auth-muted: rgb(247 249 252 / 54%);
  --auth-footer: rgb(247 249 252 / 38%);
  --auth-icon: rgb(247 249 252 / 34%);
  --auth-icon-strong: color-mix(in srgb, var(--primary) 46%, white);
  --auth-line: rgb(255 255 255 / 8%);
  --auth-surface: rgb(21 27 41 / 56%);
  --auth-surface-strong: rgb(28 35 50 / 72%);
  --auth-surface-deep: rgb(13 18 29 / 58%);
  --auth-skeleton: rgb(255 255 255 / 12%);
  --auth-metric: rgb(255 255 255 / 82%);
  --auth-chart-grid: rgb(255 255 255 / 5%);
  --auth-shadow: 0 32px 80px rgb(0 0 0 / 35%);
}

.auth-brand-signal {
  width: 26px;
  height: 6px;
  border-radius: 999px;
  background: var(--primary);
  box-shadow: 0 0 16px color-mix(in srgb, var(--primary) 58%, transparent);
}

.auth-brand-highlight {
  color: transparent;
  background: linear-gradient(
    110deg,
    color-mix(in srgb, var(--primary) 84%, #263248),
    var(--primary)
  );
  background-clip: text;
}

.auth-brand-panel[data-dark='true'] .auth-brand-highlight {
  background: linear-gradient(
    110deg,
    color-mix(in srgb, var(--primary) 55%, white),
    color-mix(in srgb, var(--primary) 78%, white)
  );
  background-clip: text;
}

.auth-workspace {
  overflow: hidden;
  border: 1px solid var(--auth-line);
  border-radius: 8px;
  background: var(--auth-surface);
  box-shadow: var(--auth-shadow);
  backdrop-filter: blur(24px) saturate(1.18);
}

.auth-workspace-toolbar {
  display: grid;
  grid-template-columns: 1fr minmax(100px, 180px) 1fr;
  align-items: center;
  height: 34px;
  padding: 0 12px;
  border-bottom: 1px solid var(--auth-line);
  background: var(--auth-surface-strong);
}

.auth-workspace-toolbar > div:first-child > span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.auth-workspace-toolbar > svg {
  justify-self: end;
}

.auth-workspace-search {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 20px;
  padding: 0 8px;
  border: 1px solid var(--auth-line);
  border-radius: 5px;
  color: var(--auth-icon);
  background: var(--auth-surface);
}

.auth-workspace-search i,
.auth-workspace-heading i,
.auth-chart-labels > i,
.auth-workspace-activity > i,
.auth-workspace-activity p i {
  display: block;
  width: 100%;
  height: 4px;
  border-radius: 999px;
  background: var(--auth-skeleton);
}

.auth-workspace-body {
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr);
  min-height: 244px;
}

.auth-workspace-nav {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  padding: 12px 0;
  border-right: 1px solid var(--auth-line);
  background: var(--auth-surface-deep);
}

.auth-workspace-nav span {
  display: grid;
  width: 26px;
  height: 26px;
  place-items: center;
  border-radius: 6px;
  color: var(--auth-icon);
}

.auth-workspace-nav span :deep(svg) {
  width: 13px;
  height: 13px;
}

.auth-workspace-nav .is-active {
  color: #fff;
  background: var(--primary);
}

.auth-workspace-content {
  min-width: 0;
  padding: 14px;
}

.auth-workspace-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.auth-workspace-heading > div {
  width: 136px;
}

.auth-workspace-heading > span {
  display: grid;
  width: 28px;
  height: 24px;
  place-items: center;
  border: 1px solid var(--auth-line);
  border-radius: 5px;
  color: var(--auth-icon);
}

.auth-workspace-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: 14px;
  border: 1px solid var(--auth-line);
  border-radius: 6px;
}

.auth-workspace-metrics > div {
  display: grid;
  grid-template-columns: 24px 1fr;
  gap: 2px 7px;
  min-width: 0;
  padding: 9px;
}

.auth-workspace-metrics > div + div {
  border-left: 1px solid var(--auth-line);
}

.auth-workspace-metrics span {
  display: grid;
  grid-row: span 2;
  width: 24px;
  height: 24px;
  place-items: center;
  border-radius: 6px;
}

.auth-workspace-metrics span :deep(svg) {
  width: 12px;
  height: 12px;
}

.auth-primary-metric {
  color: color-mix(in srgb, var(--primary) 76%, var(--auth-text));
  background: color-mix(in srgb, var(--primary) 16%, transparent);
}

.auth-workspace-metrics strong {
  overflow: hidden;
  color: var(--auth-metric);
  font-size: 10px;
  line-height: 1.2;
  text-overflow: ellipsis;
}

.auth-workspace-metrics small {
  font-size: 8px;
  line-height: 1.2;
}

.auth-workspace-lower {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(105px, 0.8fr);
  gap: 10px;
  margin-top: 10px;
}

.auth-workspace-chart,
.auth-workspace-activity {
  overflow: hidden;
  height: 116px;
  border: 1px solid var(--auth-line);
  border-radius: 6px;
}

.auth-chart-labels {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 10px 0;
}

.auth-chart-labels > i {
  width: 54px;
}

.auth-chart-labels span {
  display: flex;
  gap: 5px;
}

.auth-chart-labels b {
  display: block;
  width: 13px;
  height: 3px;
  border-radius: 999px;
}

.auth-workspace-chart svg {
  width: 100%;
  height: 92px;
  overflow: visible;
}

.auth-chart-grid {
  fill: none;
  stroke: var(--auth-chart-grid);
  stroke-width: 1;
}

.auth-chart-primary,
.auth-chart-secondary {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}

.auth-chart-primary {
  stroke: color-mix(in srgb, var(--primary) 78%, white);
  stroke-width: 2;
}

.auth-chart-secondary {
  stroke: #64d59c;
  stroke-width: 1.5;
  opacity: 0.66;
}

.auth-workspace-activity {
  padding: 10px;
}

.auth-workspace-activity > div {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 27px;
  border-bottom: 1px solid var(--auth-line);
}

.auth-workspace-activity > div > span {
  display: grid;
  width: 17px;
  height: 17px;
  flex: none;
  place-items: center;
  border-radius: 5px;
}

.auth-workspace-activity span :deep(svg) {
  width: 9px;
  height: 9px;
}

.auth-workspace-activity p {
  display: grid;
  width: 100%;
  gap: 4px;
}

.auth-workspace-activity p i:last-child {
  width: 62%;
  opacity: 0.55;
}

.activity-1 {
  color: #64d59c;
  background: rgb(100 213 156 / 12%);
}

.activity-2 {
  color: color-mix(in srgb, var(--primary) 76%, var(--auth-text));
  background: color-mix(in srgb, var(--primary) 13%, transparent);
}

.activity-3 {
  color: #f7c948;
  background: rgb(247 201 72 / 12%);
}

@media (max-width: 1180px) {
  .auth-brand-panel {
    display: none;
  }

  .auth-workspace-lower {
    grid-template-columns: minmax(0, 1fr);
  }

  .auth-workspace-activity {
    display: none;
  }

  .auth-workspace-chart {
    height: 104px;
  }

  .auth-workspace-content {
    padding: 11px;
  }

  .auth-workspace-metrics > div {
    gap: 2px 5px;
    padding: 7px;
  }
}

@media (max-height: 760px) {
  .auth-workspace {
    margin-top: 22px;
  }

  .auth-workspace-body {
    min-height: 214px;
  }

  .auth-workspace-content {
    padding: 10px;
  }

  .auth-workspace-lower {
    margin-top: 8px;
  }

  .auth-workspace-chart,
  .auth-workspace-activity {
    height: 98px;
  }
}

@media (max-height: 650px) {
  .auth-workspace {
    display: none;
  }
}
</style>
