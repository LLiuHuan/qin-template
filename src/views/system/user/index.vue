<script setup lang="ts">
import PagePlaceholder from '@/views/shared/page-placeholder.vue';

defineOptions({ name: 'SystemUserPage' });
</script>

<template>
  <PagePlaceholder
    icon="lucide:users"
    section-key="route.system"
    title-key="route.user"
  />
</template>
