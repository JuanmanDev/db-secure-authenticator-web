<script setup lang="ts">
// Launcher
</script>

<template>
  <div class="container" style="justify-content:center;">
    <div class="card center fade-up">
      <h2 style="font-size:22px;">DB Secure Authenticator</h2>
      <p class="muted" style="margin-top:6px;">MFA for online banking</p>
    </div>

    <NuxtLink to="/start" class="btn" style="text-align:center; text-decoration:none; margin-bottom:12px;">
      Open Authenticator
    </NuxtLink>
    <NuxtLink to="/banking" class="btn secondary" style="text-align:center; text-decoration:none;">
      Banking Portal
    </NuxtLink>

    <p class="muted center" style="margin-top:24px; font-size:12px;">
      The portal sends approval requests to the authenticator — approve them with
      CRONTO visual verification.
    </p>
  </div>
</template>
