'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function TelegramTokenLink() {
  const [token, setToken] = useState('')
  const url = token
    ? `https://api.telegram.org/bot${token}/getUpdates`
    : 'https://api.telegram.org/bot{token}/getUpdates'

  return (
    <div className="space-y-2">
      <Label htmlFor="telegram_token">Token del bot</Label>
      <Input
        id="telegram_token"
        type="text"
        placeholder="1234567890:ABCdefGHIjklMNOpqrsTUVwxyz"
        value={token}
        onChange={(_e) => setToken(e.target.value)}
        autoComplete="off"
      />
      <p className="text-xs text-muted-foreground">
        Pega tu token y luego haz clic en el enlace para obtener el chat_id:
        <br />
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="underline break-all"
        >
          {url}
        </a>
      </p>
    </div>
  )
}
