export type Locale = 'en' | 'ja'

export type Language = 'auto' | Locale

export type Message = {
  message: string
  placeholders?: Record<string, { content: string }>
}

export type Messages = Record<string, Message>
