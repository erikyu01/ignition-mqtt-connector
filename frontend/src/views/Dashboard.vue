<template>
  <div class="dashboard">
    <!-- Header -->
    <div class="header">
      <h1>
        <el-icon class="header-icon"><Monitor /></el-icon>
        Ignition MQTT Dashboard
      </h1>

      <div class="header-controls">
        <el-tag
          :type="connectionStatus.connected ? 'success' : 'danger'"
          size="large"
          class="status-tag"
        >
          <el-icon>
            <component :is="connectionStatus.connected ? Connection : Close" />
          </el-icon>
          {{ connectionStatus.connected ? 'Connected' : 'Disconnected' }}
          <span v-if="connectionStatus.reconnecting"> (Reconnecting...)</span>
        </el-tag>

        <el-button
          :icon="Refresh"
          @click="reconnect"
          :disabled="connectionStatus.reconnecting"
        >
          Reconnect
        </el-button>
      </div>
    </div>

    <!-- Stats Summary -->
    <div class="stats-row">
      <el-row :gutter="20">
        <el-col :span="6">
          <el-card class="stat-card">
            <el-statistic title="Total Tags" :value="totalTags" />
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card class="stat-card">
            <el-statistic title="Active Tags" :value="activeTags" />
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card class="stat-card">
            <el-statistic title="Last Update" :value="lastUpdateTime" />
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card class="stat-card">
            <el-statistic
              title="Connection Status"
              :value="connectionStatus.connected ? 'Online' : 'Offline'"
            />
          </el-card>
        </el-col>
      </el-row>
    </div>

    <!-- Main Content -->
    <div class="content">
      <el-row :gutter="20">
        <!-- Tag Cards -->
        <el-col :span="8">
          <div class="section-title">
            <h2>Live Tag Values</h2>
          </div>

          <div v-if="Object.keys(tags).length === 0" class="empty-state">
            <el-empty description="No tag data available">
              <template #image>
                <el-icon size="64"><DataBoard /></el-icon>
              </template>
            </el-empty>
          </div>

          <div v-else class="tags-container">
            <TagCard
              v-for="(tagData, topic) in tags"
              :key="topic"
              :topic="topic"
              :tag-data="tagData"
              :is-connected="connectionStatus.connected"
            />
          </div>
        </el-col>

        <!-- Charts -->
        <el-col :span="16">
          <div class="section-title">
            <h2>Real-time Charts</h2>
          </div>

          <div v-if="numericTags.length === 0" class="empty-state">
            <el-empty description="No numeric tags for charting">
              <template #image>
                <el-icon size="64"><TrendCharts /></el-icon>
              </template>
            </el-empty>
          </div>

          <div v-else class="charts-container">
            <!-- Motor Speed Chart -->
            <RealtimeChart
              v-if="motorTags.length > 0"
              title="Motor Performance"
              :tags="motorTags"
              :tag-data="tags"
            />

            <!-- Tank Level Chart -->
            <RealtimeChart
              v-if="tankTags.length > 0"
              title="Tank Levels"
              :tags="tankTags"
              :tag-data="tags"
            />

            <!-- General Numeric Tags Chart -->
            <RealtimeChart
              v-if="otherNumericTags.length > 0"
              title="Other Measurements"
              :tags="otherNumericTags"
              :tag-data="tags"
            />
          </div>
        </el-col>
      </el-row>
    </div>

    <!-- Debug Info (only in development) -->
    <div v-if="showDebug" class="debug-panel">
      <el-collapse>
        <el-collapse-item title="Debug Information" name="debug">
          <pre>{{ debugInfo }}</pre>
        </el-collapse-item>
      </el-collapse>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import {
  Monitor,
  Connection,
  Close,
  Refresh,
  DataBoard,
  TrendCharts
} from '@element-plus/icons-vue'
import { useWebSocketStore } from '@/stores/websocket'
import TagCard from '@/components/TagCard.vue'
import RealtimeChart from '@/components/RealtimeChart.vue'

const wsStore = useWebSocketStore()

const connectionStatus = computed(() => wsStore.status)
const tags = computed(() => wsStore.tags)

const totalTags = computed(() => Object.keys(tags.value).length)

const activeTags = computed(() => {
  return Object.values(tags.value).filter(tag =>
    tag.timestamp && (Date.now() - new Date(tag.timestamp).getTime()) < 60000
  ).length
})

const lastUpdateTime = computed(() => {
  const timestamps = Object.values(tags.value)
    .map(tag => new Date(tag.timestamp).getTime())
    .filter(time => !isNaN(time))

  if (timestamps.length === 0) return 'Never'

  const latest = new Date(Math.max(...timestamps))
  return latest.toLocaleTimeString()
})

const numericTags = computed(() => {
  return Object.entries(tags.value)
    .filter(([_, tag]) => typeof tag.value === 'number')
    .map(([topic]) => topic)
})

const motorTags = computed(() =>
  numericTags.value.filter(topic => topic.includes('motor'))
)

const tankTags = computed(() =>
  numericTags.value.filter(topic => topic.includes('tank'))
)

const otherNumericTags = computed(() =>
  numericTags.value.filter(topic =>
    !topic.includes('motor') && !topic.includes('tank')
  )
)

const showDebug = computed(() => import.meta.env.DEV)

const debugInfo = computed(() => ({
  connectionStatus: connectionStatus.value,
  tagCount: totalTags.value,
  tags: Object.fromEntries(
    Object.entries(tags.value).map(([topic, data]) => [
      topic,
      {
        value: data.value,
        timestamp: data.timestamp,
        age: data.timestamp ? Date.now() - new Date(data.timestamp).getTime() : null
      }
    ])
  )
}))

const reconnect = () => {
  wsStore.disconnect()
  setTimeout(() => wsStore.connect(), 1000)
}

onMounted(() => {
  wsStore.connect()
})

onUnmounted(() => {
  wsStore.disconnect()
})
</script>

<style scoped>
.dashboard {
  min-height: 100vh;
  background-color: #f5f7fa;
  padding: 20px;
}

.header {
  background: white;
  padding: 20px;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  margin-bottom: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header h1 {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  color: #303133;
}

.header-icon {
  color: #409EFF;
}

.header-controls {
  display: flex;
  align-items: center;
  gap: 16px;
}

.status-tag {
  font-size: 14px;
  padding: 8px 12px;
}

.stats-row {
  margin-bottom: 20px;
}

.stat-card {
  text-align: center;
}

.content {
  background: white;
  padding: 20px;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  min-height: 600px;
}

.section-title {
  margin-bottom: 20px;
  padding-bottom: 10px;
  border-bottom: 2px solid #e4e7ed;
}

.section-title h2 {
  margin: 0;
  color: #303133;
  font-size: 20px;
}

.tags-container {
  max-height: 600px;
  overflow-y: auto;
}

.charts-container {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.empty-state {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 200px;
  color: #909399;
}

.debug-panel {
  margin-top: 20px;
  background: white;
  border-radius: 8px;
  overflow: hidden;
}

.debug-panel pre {
  background: #f8f9fa;
  padding: 16px;
  margin: 0;
  font-size: 12px;
  color: #606266;
  overflow-x: auto;
}
</style>