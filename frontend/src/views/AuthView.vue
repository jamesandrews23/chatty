<template>
  <div class="auth-view">
    <div class="auth-container">
      <h1>Chat App</h1>
      <p>Authentication view - to be implemented</p>
    </div>
  </div>
</template>

<script>
export default {
  name: 'AuthView'
};
</script>

<style scoped>
.auth-view {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.auth-container {
  background: white;
  padding: 2rem;
  border-radius: 8px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  text-align: center;
}
</style>
