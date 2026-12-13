<script setup>
defineProps({
  disabled: Boolean,
  pending: Boolean,
  error: { type: String, default: '' },
  author: { type: String, default: '' },
});

const title = defineModel('title', { type: String, required: true });
const body = defineModel('body', { type: String, required: true });
const emit = defineEmits(['publish']);
</script>

<template>
  <section class="composer" aria-labelledby="composer-title">
    <h2 id="composer-title">Новый пост</h2>
    <form :aria-busy="pending" @submit.prevent="emit('publish')">
      <fieldset :disabled="disabled || pending">
        <label for="post-title">Заголовок</label>
        <input id="post-title" v-model="title" required maxlength="150" placeholder="О чём пост?" />

        <label for="post-body">Текст поста</label>
        <textarea id="post-body" v-model="body" required maxlength="2000" rows="5"
          placeholder="Поделитесь мыслью." />

        <p v-if="author" class="author-note">Автор: {{ author }}</p>
        <button class="button button-primary" type="submit">
          {{ pending ? 'Публикация…' : 'Опубликовать' }}
        </button>
      </fieldset>
      <p v-if="error" class="error-message" role="alert">{{ error }}</p>
    </form>
  </section>
</template>
