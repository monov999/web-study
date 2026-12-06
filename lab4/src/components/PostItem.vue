<script setup>
defineProps({
  post: { type: Object, required: true },
  author: { type: String, required: true },
  pending: Boolean,
  error: { type: String, default: '' },
});

const emit = defineEmits(['remove']);
</script>

<template>
  <article class="post" :aria-labelledby="`title-${post.key}`" :aria-busy="pending">
    <header>
      <p class="post-meta">
        <span>{{ author }}</span>
        <span v-if="post.isLocal" class="local-post">Добавлено вами</span>
      </p>
      <h3 :id="`title-${post.key}`">{{ post.title }}</h3>
    </header>
    <p class="post-body">{{ post.body }}</p>
    <footer class="post-actions">
      <button class="button button-delete" type="button" :disabled="pending"
        :aria-label="`Удалить пост «${post.title}»`" @click="emit('remove', post)">
        {{ pending ? 'Удаление…' : 'Удалить' }}
      </button>
    </footer>
    <p v-if="error" class="error-message" role="alert">{{ error }}</p>
  </article>
</template>
