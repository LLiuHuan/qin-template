<script setup lang="ts">
import HeaderNavigationSettings from './header-navigation-settings.vue';
import LayoutContentSettings from './layout-content-settings.vue';
import SidebarSettings from './sidebar-settings.vue';
import TabbarSettings from './tabbar-settings.vue';
import WorkspaceSettings from './workspace-settings.vue';

defineOptions({ name: 'LayoutPreferences' });
</script>

<template>
  <LayoutContentSettings />
  <SidebarSettings />
  <HeaderNavigationSettings />
  <TabbarSettings />
  <WorkspaceSettings />
</template>
