<script setup lang="ts">
import { useData } from 'vitepress'
import { VPButton } from 'vitepress/theme'
import { ref, watch } from 'vue'

const { page, frontmatter } = useData()
const showSource = ref(false)
const status = ref('')
watch(() => page.value.relativePath, () => {
  showSource.value = false
  status.value = ''
})

async function copySource() {
  try {
    await navigator.clipboard.writeText(frontmatter.value.markdownSource)
    status.value = 'コピーしました'
  } catch {
    showSource.value = true
    status.value = '本文を選択してコピーしてください'
  }
}
</script>

<template>
  <section v-if="frontmatter.markdownSource" class="vp-doc" aria-label="記事の操作">
    <p>
      <VPButton theme="alt" text="Markdownをコピー" @click="copySource" />{{ ' ' }}
      <VPButton theme="alt" :text="showSource ? 'Markdownを閉じる' : 'Markdownを表示'"
        :aria-expanded="showSource" @click="showSource = !showSource" />
      <span role="status">{{ status }}</span>
    </p>
    <div v-if="showSource">
      <div class="language-markdown"><pre tabindex="0"><code>{{ frontmatter.markdownSource }}</code></pre></div>
    </div>
  </section>
</template>
