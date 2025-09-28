export interface TagData {
  value: number | string | boolean
  timestamp: string
  topic: string
}

export interface WebSocketMessage {
  type: 'initial' | 'update'
  topic?: string
  data: TagData | Record<string, TagData>
  timestamp?: string
}

export interface ConnectionStatus {
  connected: boolean
  error?: string
  reconnecting?: boolean
}