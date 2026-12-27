<template lang="pug">
div
	b-alert(variant="danger", v-for="error in errors", :key='error.time', :show='!error.dismissed', dismissible, @dismissed="error.dismissed = true")
		div {{ error.msg }}
		div.mt-2(v-if="error.isTimeout")
			b-button.mr-2(size="sm", variant="outline-danger", @click="reloadPage") Retry / Reload
			b-button(size="sm", variant="outline-secondary", to="/settings") Adjust Request Timeout
	slot
</template>

<script lang="ts">
// Based on: https://medium.com/@dillonchanis/handling-errors-in-vue-with-error-boundaries-91f6ead0093b
export default {
  name: 'ErrorBoundary',
  data() {
    return {
      errors: [],
    };
  },
  methods: {
    reloadPage() {
      window.location.reload();
    },
  },
  errorCaptured(err, _vm, _info) {
    // Ignore request cancellation errors
    if (err.code === 'ERR_CANCELED') {
      return;
    }

    const isTimeout =
      err.code === 'ECONNABORTED' ||
      (typeof err.message === 'string' && /timeout of \d+ms exceeded/i.test(err.message));

    // fallback
    let msg = err;
    // use server error response if available; err.isAxiosError doesn't help much here…
    if (isTimeout) {
      msg = `Request timed out (${err.message}). Your activity data is still being recorded safely — try a shorter date range, retry, or increase Request Timeout in Settings → Developer.`;
    } else if (err.response && err.response.data && err.response.data.message) {
      msg = err.response.data.message;
    } else if (err.name && err.message) {
      msg = `${err.name}: ${err.message}.
				See dev console (F12) and/or server logs for more info.`;
    }

    // Avoid stacking duplicate active error alerts
    const alreadyVisible = this.errors.some(e => !e.dismissed && e.msg === msg);
    if (!alreadyVisible) {
      this.errors.push({
        msg: msg,
        isTimeout: isTimeout,
        time: `${new Date().toISOString()}-${this.errors.length}`,
        dismissed: false,
      });
    }
  },
};
</script>
