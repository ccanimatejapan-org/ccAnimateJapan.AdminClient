import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

// 量某個元素目前的寬度（ResizeObserver）。用在「版面夠寬才把明細排在旁邊」這類判斷：
// 量的是容器本身，所以側欄收合 / 展開也算得對，不用猜視窗寬度。不支援 ResizeObserver 時寬度維持 0。
export const useElementWidth = (elementRef) => {
  const width = ref(0)
  let observer = null

  const disconnect = () => {
    observer?.disconnect()
    observer = null
  }

  const observe = (element) => {
    disconnect()
    if (!element || typeof ResizeObserver === 'undefined') return

    width.value = element.getBoundingClientRect().width
    observer = new ResizeObserver(([entry]) => {
      width.value = entry.contentRect.width
    })
    observer.observe(element)
  }

  onMounted(() => observe(elementRef.value))
  watch(elementRef, (element) => observe(element), { flush: 'post' })
  onBeforeUnmount(disconnect)

  return width
}
