<template>
  <div class="statusbar">
    <span>Demo mode</span>
    <NuxtLink to="/">home</NuxtLink>
    <NuxtLink to="/banking">banking portal</NuxtLink>
    <span style="margin-left:auto;">no real bank</span>
  </div>
  <div class="container" style="padding-top:34px;">
    <slot />
  </div>
</template>
