<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { loginAdmin } from '@/modules/auth/api/authApi'
import AppButton from '@/shared/components/AppButton.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import { MODULE_NAV_ITEMS, NAV_ICON_PATHS } from '@/shared/constants/navigation'
import { useAuthStore } from '@/shared/stores/authStore'

const router = useRouter()
const authStore = useAuthStore()
const form = reactive({
  account: '',
  password: '',
})
const loading = ref(false)
const error = ref('')
const isPasswordVisible = ref(false)
const isCapsLockOn = ref(false)
const accountInput = ref(null)

// 左側品牌面板的圖塊：標誌 + 各功能模組的圖示與代表色（與側欄同一份設定）
const moduleItems = MODULE_NAV_ITEMS

onMounted(() => accountInput.value?.focus())

// 輸入密碼時偵測大寫鎖定，避免輸錯還不知道原因
const updateCapsLock = (event) => {
  if (typeof event?.getModifierState === 'function') {
    isCapsLockOn.value = event.getModifierState('CapsLock')
  }
}

const login = async () => {
  error.value = ''

  if (!form.account.trim() || !form.password) {
    error.value = '請輸入帳號與密碼。'
    return
  }

  loading.value = true
  try {
    const admin = await loginAdmin({
      account: form.account.trim(),
      password: form.password,
    })

    if (!admin) {
      throw new Error('登入失敗，請確認帳號與密碼。')
    }

    authStore.signIn(admin.token)
    router.push('/dashboard')
  } catch (err) {
    error.value = err?.message || '登入失敗，請稍後再試。'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="login-page">
    <section class="login-brand" aria-label="CC 日本動漫代購 後臺管理系統">
      <!-- 窄螢幕才顯示的精簡頂列 -->
      <div class="login-brand__top">
        <img class="login-brand__mark" src="/cc-admin-mark.svg" alt="" />
        <span class="login-brand__name">CC 後臺</span>
      </div>

      <div class="login-brand__body">
        <div class="login-tiles" aria-hidden="true">
          <span class="login-tile login-tile--mark" style="--i: 0">
            <img src="/cc-admin-mark.svg" alt="" />
          </span>
          <span
            v-for="(item, index) in moduleItems"
            :key="item.key"
            class="login-tile"
            :style="{ '--accent': item.accent, '--i': index + 1 }"
          >
            <svg viewBox="0 0 24 24">
              <path v-for="d in NAV_ICON_PATHS[item.icon]" :key="d" :d="d" />
            </svg>
          </span>
        </div>

        <div class="login-brand__text">
          <p class="login-brand__eyebrow">CC 後臺</p>
          <p class="login-brand__title">日本動漫代購<br />後臺管理系統</p>
        </div>
      </div>
    </section>

    <section class="login-main" aria-labelledby="login-title">
      <div class="login-card">
        <div class="login-heading">
          <h1 id="login-title">登入後臺</h1>
          <p>請使用管理員帳號登入</p>
        </div>

        <form class="login-form" novalidate @submit.prevent="login">
          <div class="login-field">
            <label for="login-account">帳號</label>
            <input
              id="login-account"
              ref="accountInput"
              v-model="form.account"
              autocomplete="username"
              autocapitalize="none"
              spellcheck="false"
              name="account"
              placeholder="請輸入帳號"
              type="text"
            />
          </div>

          <div class="login-field">
            <label for="login-password">密碼</label>
            <div class="login-password">
              <input
                id="login-password"
                v-model="form.password"
                autocomplete="current-password"
                name="password"
                placeholder="請輸入密碼"
                :type="isPasswordVisible ? 'text' : 'password'"
                :aria-describedby="isCapsLockOn ? 'login-capslock' : undefined"
                @keydown="updateCapsLock"
                @keyup="updateCapsLock"
                @blur="isCapsLockOn = false"
              />
              <button
                type="button"
                class="login-password__toggle"
                :aria-label="isPasswordVisible ? '隱藏密碼' : '顯示密碼'"
                :aria-pressed="isPasswordVisible"
                aria-controls="login-password"
                @click="isPasswordVisible = !isPasswordVisible"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                  <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
                  <path v-if="isPasswordVisible" d="m4 4 16 16" />
                </svg>
              </button>
            </div>
            <p v-if="isCapsLockOn" id="login-capslock" class="login-hint">大寫鎖定已開啟</p>
          </div>

          <MessageBlock v-if="error" role="alert">{{ error }}</MessageBlock>

          <AppButton class="login-submit" variant="primary" type="submit" elevated :disabled="loading">
            {{ loading ? '登入中...' : '登入' }}
          </AppButton>
        </form>

        <p class="login-footnote">後臺不開放自行註冊，需要帳號請洽系統管理員。</p>
      </div>
    </section>
  </main>
</template>

<style scoped lang="scss" src="../styles/login-page.scss"></style>
