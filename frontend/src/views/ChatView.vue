<template>
  <div class="chat-view">
    <div class="chat-container">
      <h1>Chat Interface</h1>
      <p>Chat view - to be implemented</p>
    </div>
  </div>
</template>

<script>
export default {
  name: 'ChatView'
};
</script>

<style scoped>
.chat-view {
  display: flex;
  height: 100vh;
  background: #f5f5f5;
}

.chat-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 1rem;
}
</style>
