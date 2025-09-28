import { defineStore } from 'pinia'
import { ref, reactive } from 'vue'
import type { TagData, WebSocketMessage, ConnectionStatus } from '@/types'

export const useWebSocketStore = defineStore('websocket', () => {
  const ws = ref<WebSocket | null>(null)
  const status = reactive<ConnectionStatus>({ connected: false })
  const tags = reactive<Record<string, TagData>>({})

  const WEBSOCKET_URL = 'ws://localhost:3001'
  const RECONNECT_INTERVAL = 5000
  let reconnectTimeout: number | null = null

  const connect = () => {
    if (ws.value?.readyState === WebSocket.OPEN) {
      return
    }

    try {
      status.reconnecting = true
      ws.value = new WebSocket(WEBSOCKET_URL)

      ws.value.onopen = () => {
        console.log('📡 Connected to WebSocket server')
        status.connected = true
        status.error = undefined
        status.reconnecting = false

        if (reconnectTimeout) {
          clearTimeout(reconnectTimeout)
          reconnectTimeout = null
        }
      }

      ws.value.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data)
          handleMessage(message)
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error)
        }
      }

      ws.value.onclose = () => {
        console.log('🔌 WebSocket connection closed')
        status.connected = false
        status.reconnecting = false
        attemptReconnect()
      }

      ws.value.onerror = (error) => {
        console.error('❌ WebSocket error:', error)
        status.error = 'Connection failed'
        status.connected = false
      }

    } catch (error) {
      console.error('❌ Failed to create WebSocket connection:', error)
      status.error = 'Failed to connect'
      status.connected = false
      attemptReconnect()
    }
  }

  const disconnect = () => {
    if (reconnectTimeout) {
      clearTimeout(reconnectTimeout)
      reconnectTimeout = null
    }

    if (ws.value) {
      ws.value.close()
      ws.value = null
    }

    status.connected = false
    status.reconnecting = false
  }

  const attemptReconnect = () => {
    if (reconnectTimeout) return

    console.log(`🔄 Reconnecting in ${RECONNECT_INTERVAL / 1000}s...`)
    reconnectTimeout = setTimeout(() => {
      reconnectTimeout = null
      connect()
    }, RECONNECT_INTERVAL) as unknown as number
  }

  const handleMessage = (message: WebSocketMessage) => {
    switch (message.type) {
      case 'initial':
        // Load all initial tag data
        Object.assign(tags, message.data as Record<string, TagData>)
        console.log('📊 Loaded initial tag data:', Object.keys(tags).length)
        break

      case 'update':
        // Update specific tag
        if (message.topic && message.data && typeof message.data === 'object') {
          tags[message.topic] = message.data as TagData
          console.log(`📊 Tag updated: ${message.topic}`, message.data)
        }
        break
    }
  }

  return {
    status,
    tags,
    connect,
    disconnect
  }
})