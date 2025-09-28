<template>
  <el-card class="tag-card" :class="{ 'connected': isConnected }">
    <template #header>
      <div class="card-header">
        <span class="tag-name">{{ tagName }}</span>
        <el-tag
          :type="getStatusType()"
          size="small"
        >
          {{ isConnected ? 'Live' : 'Offline' }}
        </el-tag>
      </div>
    </template>

    <div class="tag-content">
      <div class="tag-value" :class="getValueClass()">
        {{ formatValue(tagData?.value) }}
      </div>

      <div class="tag-meta">
        <div class="topic">
          <el-icon><Connection /></el-icon>
          {{ topic }}
        </div>
        <div class="timestamp" v-if="tagData?.timestamp">
          <el-icon><Clock /></el-icon>
          {{ formatTimestamp(tagData.timestamp) }}
        </div>
      </div>
    </div>
  </el-card>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Connection, Clock } from '@element-plus/icons-vue'
import type { TagData } from '@/types'

interface Props {
  topic: string
  tagData?: TagData
  isConnected: boolean
}

const props = defineProps<Props>()

const tagName = computed(() => {
  const parts = props.topic.split('/')
  return parts[parts.length - 1] || props.topic
})

const getStatusType = () => {
  return props.isConnected ? 'success' : 'danger'
}

const getValueClass = () => {
  const value = props.tagData?.value
  if (typeof value === 'number') {
    return value > 50 ? 'value-high' : 'value-normal'
  }
  return 'value-normal'
}

const formatValue = (value: any) => {
  if (value === null || value === undefined) return '--'
  if (typeof value === 'number') {
    return value.toFixed(2)
  }
  return String(value)
}

const formatTimestamp = (timestamp: string) => {
  return new Date(timestamp).toLocaleTimeString()
}
</script>

<style scoped>
.tag-card {
  margin-bottom: 16px;
  transition: all 0.3s ease;
}

.tag-card.connected {
  border-color: var(--el-color-success);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.tag-name {
  font-weight: 600;
  font-size: 16px;
}

.tag-content {
  text-align: center;
}

.tag-value {
  font-size: 32px;
  font-weight: bold;
  margin-bottom: 16px;
  transition: color 0.3s ease;
}

.value-normal {
  color: var(--el-color-primary);
}

.value-high {
  color: var(--el-color-warning);
}

.tag-meta {
  display: flex;
  flex-direction: column;
  gap: 8px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.topic, .timestamp {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}
</style>