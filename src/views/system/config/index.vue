<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import ConfigAPI, {
  ConfigGroup,
  ConfigGroupLabel,
  SecretConfigKeys,
} from '@/api/core/config';
import type { ConfigGroupType, ConfigValues } from '@/api/core/config';
import { notify, QinIcon } from '@/components/core/base';
import { AccessControl } from '@/components/core/base/access-control';
import { DataPanel } from '@/components/core/data-view';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { $t } from '@/locales';

defineOptions({ name: 'SystemConfigPage' });

const groups = Object.values(ConfigGroup) as ConfigGroupType[];

const activeGroup = ref<ConfigGroupType>(ConfigGroup.Basic);
const loading = ref(false);
const saving = ref(false);
const draft = ref<ConfigValues>({});
const initial = ref<ConfigValues>({});

/** 后端只返回当前分组已声明的键；按字母序展示，便于在长分组里定位。 */
const keys = computed(() => Object.keys(draft.value).sort());

const isEmpty = computed(() => keys.value.length === 0);

function isSecret(key: string): boolean {
  return SecretConfigKeys.has(key);
}

/** 用运行时值推断控件类型：后端不返回声明的配置类型。 */
function valueKind(key: string): 'array' | 'boolean' | 'number' | 'string' {
  const value = draft.value[key];
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  return 'string';
}

function asText(key: string): string {
  const value = draft.value[key];
  if (value === null || value === undefined) return '';
  return String(value);
}

function asArrayText(key: string): string {
  const value = draft.value[key];
  return Array.isArray(value) ? value.join(', ') : asText(key);
}

function setText(key: string, value: string): void {
  const kind = valueKind(key);
  if (kind === 'number') {
    // 清空输入时回落为 0，避免把空字符串塞进需要数值的运行时配置。
    draft.value[key] = value === '' ? 0 : Number(value);
    return;
  }
  draft.value[key] = value;
}

function setArrayText(key: string, value: string): void {
  draft.value[key] = value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function setBoolean(key: string, value: boolean): void {
  draft.value[key] = value;
}

async function loadGroup(group: ConfigGroupType): Promise<void> {
  loading.value = true;
  try {
    const values = await ConfigAPI.getConfigGroupApi(group);
    draft.value = values;
    initial.value = JSON.parse(JSON.stringify(values)) as ConfigValues;
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的结果。
  } finally {
    loading.value = false;
  }
}

function changeGroup(value: string | number): void {
  const next = String(value) as ConfigGroupType;
  if (next === activeGroup.value) return;
  activeGroup.value = next;
  void loadGroup(next);
}

/** 只提交用户实际改动的键，避免演示掩码或未触碰的明文被写回。 */
async function save(): Promise<void> {
  const changed = keys.value.filter(
    (key) =>
      JSON.stringify(draft.value[key]) !== JSON.stringify(initial.value[key]),
  );
  if (changed.length === 0) {
    notify($t('systemConfig.noChanges'));
    return;
  }
  saving.value = true;
  try {
    const list: ConfigValues = {};
    for (const key of changed) list[key] = draft.value[key];
    await ConfigAPI.updateConfigGroupApi(activeGroup.value, list);
    initial.value = JSON.parse(JSON.stringify(draft.value)) as ConfigValues;
    notify($t('systemConfig.saved', { count: changed.length }));
  } catch {
    // 请求拦截器已经统一提示错误。
  } finally {
    saving.value = false;
  }
}

function reset(): void {
  draft.value = JSON.parse(JSON.stringify(initial.value)) as ConfigValues;
}

onMounted(() => loadGroup(activeGroup.value));
</script>

<template>
  <div class="space-y-4">
    <DataPanel :padded="false">
      <div class="px-4 pt-4">
        <Tabs :model-value="activeGroup" @update:model-value="changeGroup">
          <TabsList class="flex-wrap">
            <TabsTrigger v-for="group in groups" :key="group" :value="group">
              {{ $t(ConfigGroupLabel[group]) }}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <p class="text-muted-foreground px-4 pt-3 text-xs leading-5">
        {{ $t('systemConfig.groupHint') }}
      </p>
    </DataPanel>

    <DataPanel v-if="loading" class="text-muted-foreground p-4 text-sm">
      {{ $t('common.loading') }}
    </DataPanel>

    <DataPanel v-else-if="isEmpty" class="p-6">
      <p class="text-muted-foreground text-sm">
        {{ $t('systemConfig.empty') }}
      </p>
    </DataPanel>

    <DataPanel v-else>
      <form
        class="grid grid-cols-1 gap-5 lg:grid-cols-2"
        @submit.prevent="save"
      >
        <div
          v-for="key in keys"
          :key="key"
          class="flex flex-col gap-1.5 text-sm"
        >
          <span class="flex items-center gap-2">
            <code
              class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs"
            >
              {{ key }}
            </code>
            <span class="text-muted-foreground/60 text-xs">
              {{ valueKind(key) }}
            </span>
            <span
              v-if="isSecret(key)"
              class="text-xs text-amber-600 dark:text-amber-500"
            >
              {{ $t('systemConfig.secret') }}
            </span>
          </span>

          <Switch
            v-if="valueKind(key) === 'boolean'"
            :model-value="Boolean(draft[key])"
            @update:model-value="(value) => setBoolean(key, value)"
          />

          <Input
            v-else-if="valueKind(key) === 'array'"
            class="h-9 font-mono text-xs"
            :model-value="asArrayText(key)"
            :placeholder="$t('systemConfig.arrayHint')"
            @update:model-value="
              (value) => setArrayText(key, String(value ?? ''))
            "
          />

          <Input
            v-else
            class="h-9 font-mono text-xs"
            :model-value="asText(key)"
            :type="isSecret(key) ? 'password' : 'text'"
            :autocomplete="isSecret(key) ? 'new-password' : 'off'"
            @update:model-value="(value) => setText(key, String(value ?? ''))"
          />

          <span v-if="isSecret(key)" class="text-muted-foreground text-xs">
            {{ $t('systemConfig.secretHint') }}
          </span>
        </div>

        <div
          class="flex items-center gap-2 border-t pt-4 lg:col-span-2"
          :class="'border-border/60'"
        >
          <AccessControl :codes="['sys:config:edit']">
            <Button type="submit" :disabled="saving">
              <QinIcon class="size-4" icon="lucide:save" />
              {{ $t('systemConfig.save') }}
            </Button>
          </AccessControl>
          <Button
            type="button"
            variant="outline"
            :disabled="saving"
            @click="reset"
          >
            {{ $t('systemConfig.reset') }}
          </Button>
          <Button
            type="button"
            variant="ghost"
            :disabled="loading"
            @click="loadGroup(activeGroup)"
          >
            <QinIcon class="size-4" icon="lucide:refresh-cw" />
            {{ $t('systemConfig.reload') }}
          </Button>
        </div>
      </form>
    </DataPanel>
  </div>
</template>
