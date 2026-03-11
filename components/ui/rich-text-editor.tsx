"use client"

import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import Underline from '@tiptap/extension-underline'
import TiptapImage from '@tiptap/extension-image'
import NextImage from 'next/image'
import { Bold, Italic, Underline as UnderlineIcon, Link as LinkIcon, Image as ImageIcon, Smile } from 'lucide-react'
import { Button } from './button'
import { useState, useCallback, useRef, useEffect } from 'react'
import { Input } from './input'
import { Label } from './label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select'
import dynamic from 'next/dynamic'

const EmojiPicker = dynamic(() => import('emoji-picker-react'), { ssr: false })

const SOCIAL_MEDIA_ICONS = {
  whatsapp: { name: 'WhatsApp', url: 'https://cdn-icons-png.flaticon.com/16/15713/15713434.png' },
  instagram: { name: 'Instagram', url: 'https://cdn-icons-png.flaticon.com/16/174/174855.png' },
  x: { name: 'X', url: 'https://cdn-icons-png.flaticon.com/16/5969/5969020.png' },
  telegram: { name: 'Telegram', url: 'https://cdn-icons-png.flaticon.com/16/2111/2111646.png' },
}

const PAYMENT_METHODS_ICONS = {
  nequi: { name: 'Nequi', url: 'https://cdn.prod.website-files.com/6317a229ebf7723658463b4b/652fd8b75306a15707b8a415_32x32%20N.png' },
  bancolombia: { name: 'Bancolombia', url: 'https://www.bancolombia.com/contenthandler/!ut/p/digest!3Nw-E9X86SVE4X26R8RwGg/dav/fs-type1/themes/PersonasTheme/images/favicon.ico' },
}

interface RichTextEditorProps {
  value?: string
  onChange?: (html: string) => void
  placeholder?: string
}

export function RichTextEditor({ value = '', onChange }: RichTextEditorProps) {
  const [showLinkInput, setShowLinkInput] = useState(false)
  const [showImageInput, setShowImageInput] = useState(false)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const [imageUrl, setImageUrl] = useState('')

  const linkInputRef = useRef<HTMLDivElement>(null)
  const imageInputRef = useRef<HTMLDivElement>(null)
  const emojiPickerRef = useRef<HTMLDivElement>(null)

  // Cerrar popups al hacer click fuera
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (linkInputRef.current && !linkInputRef.current.contains(event.target as Node)) {
        setShowLinkInput(false)
      }
      if (imageInputRef.current && !imageInputRef.current.contains(event.target as Node)) {
        setShowImageInput(false)
      }
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target as Node)) {
        setShowEmojiPicker(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Underline,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          target: '_blank',
          rel: 'noopener noreferrer',
        },
      }),
      TiptapImage.configure({
        inline: true,
        HTMLAttributes: {
          style: 'width: 16px; height: 16px; display: inline-block; vertical-align: middle;',
        },
      }),
    ],
    content: value,
    onUpdate: ({ editor }) => {
      onChange?.(editor.getHTML())
    },
    editorProps: {
      attributes: {
        class: 'prose prose-sm max-w-none focus:outline-none min-h-[100px] p-3 border rounded-md',
      },
    },
  })

  const setLink = useCallback(() => {
    if (!editor || !linkUrl) return

    const { from, to } = editor.state.selection
    const selectedText = editor.state.doc.textBetween(from, to, ' ')

    if (selectedText) {
      editor
        .chain()
        .focus()
        .extendMarkRange('link')
        .setLink({ href: linkUrl })
        .run()
    }

    setLinkUrl('')
    setShowLinkInput(false)
  }, [editor, linkUrl])

  const addImage = useCallback(() => {
    if (!editor || !imageUrl) return

    editor.chain().focus().setImage({ src: imageUrl }).run()

    setImageUrl('')
    setShowImageInput(false)
  }, [editor, imageUrl])

  const addEmoji = useCallback((emojiData: any) => {
    if (!editor) return
    editor.chain().focus().insertContent(emojiData.emoji).run()
    setShowEmojiPicker(false)
  }, [editor])

  const addSocialIcon = useCallback((platform: string) => {
    if (!editor) return
    const icon = SOCIAL_MEDIA_ICONS[platform as keyof typeof SOCIAL_MEDIA_ICONS]
    if (icon) {
      editor.chain().focus().setImage({ src: icon.url }).run()
    }
  }, [editor])

  const addPaymentIcon = useCallback((platform: string) => {
    if (!editor) return
    const icon = PAYMENT_METHODS_ICONS[platform as keyof typeof PAYMENT_METHODS_ICONS]
    if (icon) {
      editor.chain().focus().setImage({ src: icon.url }).run()
    }
  }, [editor])

  if (!editor) {
    return null
  }

  return (
    <div className="border rounded-md">
      <div className="border-b p-2 flex flex-wrap gap-1 bg-gray-50">
        <Button
          type="button"
          variant={editor.isActive('bold') ? 'default' : 'ghost'}
          size="sm"
          onClick={() => editor.chain().focus().toggleBold().run()}
          title="Negrita"
        >
          <Bold className="h-4 w-4" />
        </Button>

        <Button
          type="button"
          variant={editor.isActive('italic') ? 'default' : 'ghost'}
          size="sm"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title="Itálica"
        >
          <Italic className="h-4 w-4" />
        </Button>

        <Button
          type="button"
          variant={editor.isActive('underline') ? 'default' : 'ghost'}
          size="sm"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          title="Subrayado"
        >
          <UnderlineIcon className="h-4 w-4" />
        </Button>

        <div className="relative" ref={linkInputRef}>
          <Button
            type="button"
            variant={editor.isActive('link') ? 'default' : 'ghost'}
            size="sm"
            onClick={() => {
              setShowLinkInput(!showLinkInput)
              setShowImageInput(false)
              setShowEmojiPicker(false)
            }}
            title="Agregar enlace"
          >
            <LinkIcon className="h-4 w-4" />
          </Button>

          {showLinkInput && (
            <div className="absolute top-full left-0 mt-1 p-2 bg-white border rounded-md shadow-lg z-10 min-w-[300px]">
              <Label htmlFor="link-url" className="text-xs">URL del enlace</Label>
              <div className="flex gap-2 mt-1">
                <Input
                  id="link-url"
                  type="url"
                  placeholder="https://ejemplo.com"
                  value={linkUrl}
                  onChange={(_e) => setLinkUrl(e.target.value)}
                  onKeyDown={(_e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      setLink()
                    }
                  }}
                  className="text-sm"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={setLink}
                >
                  Agregar
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Selecciona texto primero, luego agrega el enlace
              </p>
            </div>
          )}
        </div>

        <div className="relative" ref={imageInputRef}>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setShowImageInput(!showImageInput)
              setShowLinkInput(false)
              setShowEmojiPicker(false)
            }}
            title="Agregar imagen"
          >
            <ImageIcon className="h-4 w-4" />
          </Button>

          {showImageInput && (
            <div className="absolute top-full left-0 mt-1 p-2 bg-white border rounded-md shadow-lg z-10 min-w-[300px]">
              <Label htmlFor="image-url" className="text-xs">URL de la imagen</Label>
              <div className="flex gap-2 mt-1">
                <Input
                  id="image-url"
                  type="url"
                  placeholder="https://ejemplo.com/imagen.jpg"
                  value={imageUrl}
                  onChange={(_e) => setImageUrl(e.target.value)}
                  onKeyDown={(_e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addImage()
                    }
                  }}
                  className="text-sm"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={addImage}
                >
                  Agregar
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Las imágenes se mostrarán a 16px × 16px
              </p>
            </div>
          )}
        </div>

        <div className="relative" ref={emojiPickerRef}>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setShowEmojiPicker(!showEmojiPicker)
              setShowLinkInput(false)
              setShowImageInput(false)
            }}
            title="Agregar emoji"
          >
            <Smile className="h-4 w-4" />
          </Button>

          {showEmojiPicker && (
            <div className="absolute top-full left-0 mt-1 z-10">
              <EmojiPicker onEmojiClick={addEmoji} />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 ml-2 pl-2 border-l">
          <Label htmlFor="social-media" className="text-xs text-muted-foreground whitespace-nowrap">
            Red Social:
          </Label>
          <Select onValueChange={addSocialIcon}>
            <SelectTrigger id="social-media" className="h-8 w-[140px] text-xs">
              <SelectValue placeholder="Seleccionar" />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(SOCIAL_MEDIA_ICONS).map(([key, icon]) => (
                <SelectItem key={key} value={key}>
                  <div className="flex items-center gap-2">
                    <NextImage src={icon.url} alt={icon.name} width={16} height={16} />
                    {icon.name}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2 ml-2 pl-2 border-l">
          <Label htmlFor="payment-method" className="text-xs text-muted-foreground whitespace-nowrap">
            Medio de Pago:
          </Label>
          <Select onValueChange={addPaymentIcon}>
            <SelectTrigger id="payment-method" className="h-8 w-[140px] text-xs">
              <SelectValue placeholder="Seleccionar" />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(PAYMENT_METHODS_ICONS).map(([key, icon]) => (
                <SelectItem key={key} value={key}>
                  <div className="flex items-center gap-2">
                    <NextImage src={icon.url} alt={icon.name} width={16} height={16} />
                    {icon.name}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <EditorContent editor={editor} />
    </div>
  )
}
