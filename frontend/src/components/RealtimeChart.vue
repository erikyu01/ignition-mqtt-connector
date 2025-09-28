<template>
  <el-card class="chart-card">
    <template #header>
      <div class="chart-header">
        <span>{{ title }}</span>
        <el-button-group size="small">
          <el-button
            :type="timeRange === '1m' ? 'primary' : ''"
            @click="setTimeRange('1m')"
          >1M</el-button>
          <el-button
            :type="timeRange === '5m' ? 'primary' : ''"
            @click="setTimeRange('5m')"
          >5M</el-button>
          <el-button
            :type="timeRange === '15m' ? 'primary' : ''"
            @click="setTimeRange('15m')"
          >15M</el-button>
        </el-button-group>
      </div>
    </template>

    <div class="chart-container">
      <v-chart
        :option="chartOption"
        :style="{ height: '300px', width: '100%' }"
        autoresize
      />
    </div>
  </el-card>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { LineChart } from 'echarts/charts'
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent
} from 'echarts/components'
import VChart from 'vue-echarts'

use([
  CanvasRenderer,
  LineChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent
])

interface DataPoint {
  timestamp: Date
  value: number
}

interface Props {
  title: string
  tags: string[]
  tagData: Record<string, any>
}

const props = defineProps<Props>()

const timeRange = ref<'1m' | '5m' | '15m'>('5m')
const dataHistory = ref<Record<string, DataPoint[]>>({})

const timeRangeMs = computed(() => {
  switch (timeRange.value) {
    case '1m': return 60 * 1000
    case '5m': return 5 * 60 * 1000
    case '15m': return 15 * 60 * 1000
    default: return 5 * 60 * 1000
  }
})

const setTimeRange = (range: '1m' | '5m' | '15m') => {
  timeRange.value = range
}

const chartOption = computed(() => {
  const series = props.tags.map((tag, index) => {
    const history = dataHistory.value[tag] || []
    const colors = ['#409EFF', '#67C23A', '#E6A23C', '#F56C6C', '#909399']

    return {
      name: tag.split('/').pop() || tag,
      type: 'line',
      data: history.map(point => [point.timestamp, point.value]),
      smooth: true,
      symbol: 'none',
      lineStyle: {
        width: 2,
        color: colors[index % colors.length]
      },
      areaStyle: {
        opacity: 0.1,
        color: colors[index % colors.length]
      }
    }
  })

  return {
    animation: false,
    grid: {
      left: '3%',
      right: '4%',
      bottom: '15%',
      top: '15%',
      containLabel: true
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross'
      },
      formatter: (params: any) => {
        if (!params || params.length === 0) return ''

        const time = new Date(params[0].value[0]).toLocaleTimeString()
        let result = `Time: ${time}<br/>`

        params.forEach((item: any) => {
          result += `${item.seriesName}: ${item.value[1]?.toFixed(2) || '--'}<br/>`
        })

        return result
      }
    },
    legend: {
      data: series.map(s => s.name)
    },
    xAxis: {
      type: 'time',
      axisLabel: {
        formatter: (value: number) => {
          return new Date(value).toLocaleTimeString()
        }
      }
    },
    yAxis: {
      type: 'value',
      scale: true
    },
    dataZoom: [
      {
        type: 'inside',
        xAxisIndex: [0],
        start: 0,
        end: 100
      }
    ],
    series
  }
})

const updateHistory = () => {
  const now = new Date()
  const cutoff = new Date(now.getTime() - timeRangeMs.value)

  props.tags.forEach(tag => {
    const tagValue = props.tagData[tag]

    if (tagValue && typeof tagValue.value === 'number') {
      if (!dataHistory.value[tag]) {
        dataHistory.value[tag] = []
      }

      // Add new data point
      dataHistory.value[tag].push({
        timestamp: new Date(tagValue.timestamp || now),
        value: tagValue.value
      })

      // Remove old data points
      dataHistory.value[tag] = dataHistory.value[tag].filter(
        point => point.timestamp >= cutoff
      )

      // Limit array size
      if (dataHistory.value[tag].length > 1000) {
        dataHistory.value[tag] = dataHistory.value[tag].slice(-1000)
      }
    }
  })
}

// Watch for tag data changes
watch(() => props.tagData, updateHistory, { deep: true })

// Clean up old data periodically
let cleanupInterval: number

onMounted(() => {
  cleanupInterval = setInterval(() => {
    const cutoff = new Date(Date.now() - timeRangeMs.value)
    Object.keys(dataHistory.value).forEach(tag => {
      dataHistory.value[tag] = dataHistory.value[tag].filter(
        point => point.timestamp >= cutoff
      )
    })
  }, 10000) as unknown as number
})

onUnmounted(() => {
  if (cleanupInterval) {
    clearInterval(cleanupInterval)
  }
})
</script>

<style scoped>
.chart-card {
  margin-bottom: 16px;
}

.chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.chart-container {
  width: 100%;
  height: 300px;
}
</style>