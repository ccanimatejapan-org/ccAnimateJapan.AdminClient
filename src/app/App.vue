<script setup>
import GlobalLoadingOverlay from '@/shared/components/GlobalLoadingOverlay.vue'
import ServerErrorDialog from '@/shared/components/ServerErrorDialog.vue'
</script>

<template>
  <router-view />
  <GlobalLoadingOverlay />
  <ServerErrorDialog />
</template>
