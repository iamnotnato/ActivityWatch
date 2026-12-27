<template lang="pug">
div
  div.d-sm-flex.justify-content-between.align-items-center.mb-3
    div
      h5.mb-0 Visual color style
      small.text-muted
        | Vibrant gives every application, category, and chart a consistent identity color. Classic uses the traditional muted appearance.
    div.mt-2.mt-sm-0
      b-button-group(size="sm")
        b-button(
          :pressed="colorStyle === 'vibrant'"
          @click="colorStyle = 'vibrant'"
          variant="outline-primary"
        ) Vibrant
        b-button(
          :pressed="colorStyle === 'classic'"
          @click="colorStyle = 'classic'"
          variant="outline-secondary"
        ) Classic

  div.d-flex.justify-content-between
    div
      h5.mb-0 Use fallback colors
      small.text-muted
        | Assign deterministic colors to uncategorized items when no category color is set.
    div
      b-form-checkbox(v-model="useColorFallback", switch)
</template>

<script lang="ts">
import { useSettingsStore } from '~/stores/settings';

export default {
  name: 'ColorSettings',
  computed: {
    colorStyle: {
      get: function () {
        const settingsStore = useSettingsStore();
        return settingsStore.colorStyle || 'vibrant';
      },
      set: function (val: 'vibrant' | 'classic') {
        const settingsStore = useSettingsStore();
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('colorStyle', val);
        }
        settingsStore.update({ colorStyle: val });
      },
    },
    useColorFallback: {
      get: function () {
        const settingsStore = useSettingsStore();
        return settingsStore.useColorFallback;
      },
      set: function (val) {
        const settingsStore = useSettingsStore();
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('useColorFallback', String(val));
        }
        settingsStore.update({ useColorFallback: val });
      },
    },
  },
};
</script>
