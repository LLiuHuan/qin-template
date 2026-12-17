<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import { notify, QinIcon } from '@/components/core/base';
import { DataPanel, StatusBadge } from '@/components/core/data-view';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSessionStore } from '@/store/modules/session';

defineOptions({ name: 'AccountProfilePage' });

const sessionStore = useSessionStore();

const displayName = computed(() => sessionStore.user?.name ?? '');
const accountName = computed(
  () => sessionStore.loginAccount || sessionStore.user?.id || '—',
);
const roleNames = computed(() => sessionStore.user?.roles ?? []);
const avatarText = computed(() => displayName.value.slice(0, 1) || 'U');

/**
 * 会话摘要里没有登录时间字段，静态模板只能记录本次打开页面的时间，
 * 接入真实项目时替换成后端返回的登录日志即可。
 */
const loginTime = ref('—');

onMounted(() => {
  loginTime.value = new Intl.DateTimeFormat('zh-CN', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(new Date());
});

const initialForm = {
  email: sessionStore.user?.email ?? '',
  nickName: sessionStore.user?.name ?? '',
  phone: '',
  remark: sessionStore.user?.description ?? '',
};

const form = reactive({ ...initialForm });

function resetForm(): void {
  Object.assign(form, initialForm);
}

function handleSave(): void {
  notify('演示环境未接入接口');
}
</script>

<template>
  <section class="mx-auto max-w-7xl space-y-5">
    <div>
      <h1 class="text-3xl font-semibold tracking-tight">
        {{ $t('route.accountProfile') }}
      </h1>
      <p class="text-muted-foreground mt-2 max-w-3xl text-sm leading-6">
        个人中心展示当前会话里的账号信息，表单只在本地生效，不会提交到服务端。
      </p>
    </div>

    <div class="grid gap-4 xl:grid-cols-[18rem_1fr]">
      <DataPanel description="来自登录后保存的会话摘要。" title="账号信息">
        <div class="space-y-4">
          <div class="flex items-center gap-3">
            <span
              class="bg-primary/10 text-primary-text inline-flex size-14 shrink-0 items-center justify-center rounded-full text-lg font-semibold"
            >
              {{ avatarText }}
            </span>
            <div class="min-w-0">
              <p class="truncate text-base font-medium">
                {{ displayName || '未命名用户' }}
              </p>
              <p class="text-muted-foreground text-xs">模板演示账号</p>
            </div>
          </div>

          <dl class="space-y-3">
            <div class="flex items-start justify-between gap-3">
              <dt class="text-muted-foreground text-sm">昵称</dt>
              <dd class="text-sm font-medium">{{ displayName || '—' }}</dd>
            </div>
            <div class="flex items-start justify-between gap-3">
              <dt class="text-muted-foreground text-sm">账号</dt>
              <dd class="text-sm font-medium">{{ accountName }}</dd>
            </div>
            <div class="flex items-start justify-between gap-3">
              <dt class="text-muted-foreground text-sm">角色</dt>
              <dd class="flex flex-wrap justify-end gap-1">
                <StatusBadge v-for="role in roleNames" :key="role" tone="info">
                  {{ role }}
                </StatusBadge>
                <span v-if="roleNames.length === 0" class="text-sm">—</span>
              </dd>
            </div>
            <div class="flex items-start justify-between gap-3">
              <dt class="text-muted-foreground text-sm">登录时间</dt>
              <dd class="text-sm font-medium">{{ loginTime }}</dd>
            </div>
          </dl>

          <p class="text-muted-foreground text-xs leading-5">
            演示环境按本次打开页面的时间展示登录时间，未接入登录日志接口。
          </p>
        </div>
      </DataPanel>

      <DataPanel
        description="修改后点击保存只会弹出提示，不会请求接口。"
        title="基本资料"
      >
        <form class="space-y-4" @submit.prevent="handleSave">
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="space-y-1.5">
              <label class="text-sm font-medium" for="profile-nickname">
                昵称
              </label>
              <Input
                id="profile-nickname"
                v-model="form.nickName"
                placeholder="请输入昵称"
              />
            </div>
            <div class="space-y-1.5">
              <label class="text-sm font-medium" for="profile-email">
                邮箱
              </label>
              <Input
                id="profile-email"
                v-model="form.email"
                placeholder="请输入邮箱"
                type="email"
              />
            </div>
            <div class="space-y-1.5">
              <label class="text-sm font-medium" for="profile-phone">
                手机号
              </label>
              <Input
                id="profile-phone"
                v-model="form.phone"
                placeholder="请输入手机号"
              />
            </div>
            <div class="space-y-1.5">
              <label class="text-sm font-medium" for="profile-remark">
                个人说明
              </label>
              <Input
                id="profile-remark"
                v-model="form.remark"
                placeholder="一句话介绍自己"
              />
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <Button type="submit">
              <QinIcon class="size-4" icon="lucide:check" />
              保存资料
            </Button>
            <Button type="button" variant="outline" @click="resetForm">
              重置
            </Button>
            <span class="text-muted-foreground text-xs">
              演示环境未接入接口
            </span>
          </div>
        </form>
      </DataPanel>
    </div>
  </section>
</template>
