'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { primaryButton } from '@/components/ui'

const BUCKET = 'product-images'
const MAX_FILE_SIZE = 5 * 1024 * 1024
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export function ShopItemImageUpload({
  itemId,
  itemName,
  image,
}: {
  itemId: string
  itemName: string
  image: string | null
}) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  async function uploadImage() {
    if (!file) {
      setError('Choose an image first.')
      return
    }

    setPending(true)
    setError(null)
    setMessage(null)
    try {
      const supabase = createClient()
      const storage = supabase.storage.from(BUCKET)
      const path = `${itemId}/image`
      const { error: uploadError } = await storage.upload(path, file, {
        cacheControl: '3600',
        contentType: file.type,
        upsert: true,
      })
      if (uploadError) throw new Error(uploadError.message)

      const { data } = storage.getPublicUrl(path)
      const { error: saveError } = await supabase.rpc('admin_set_shop_item_image', {
        p_id: itemId,
        p_image: `${data.publicUrl}?v=${Date.now()}`,
      })
      if (saveError) throw new Error(saveError.message)

      setFile(null)
      if (inputRef.current) inputRef.current.value = ''
      setMessage('Image saved.')
      router.refresh()
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Could not upload the image.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 border-y border-slate-100 py-3">
      {image ? (
        <Image src={image} alt={`Current image of ${itemName}`} width={96} height={72} className="h-[72px] w-24 rounded-sm object-cover" />
      ) : (
        <div className="flex h-[72px] w-24 items-center justify-center rounded-sm bg-slate-100 text-xs text-slate-500">No image</div>
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <label className="block text-sm font-medium" htmlFor={`image-${itemId}`}>Product image</label>
        <input
          ref={inputRef}
          id={`image-${itemId}`}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={pending}
          className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-sm file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-semibold"
          onChange={(event) => {
            const selected = event.currentTarget.files?.[0] ?? null
            setError(null)
            setMessage(null)
            if (selected && !ALLOWED_TYPES.includes(selected.type)) {
              setFile(null)
              setError('Choose a JPG, PNG, or WebP image.')
              event.currentTarget.value = ''
              return
            }
            if (selected && selected.size > MAX_FILE_SIZE) {
              setFile(null)
              setError('The image must be 5 MB or smaller.')
              event.currentTarget.value = ''
              return
            }
            setFile(selected)
          }}
        />
        <p className="text-xs text-slate-500">JPG, PNG, or WebP; up to 5 MB.</p>
        <button type="button" disabled={!file || pending} onClick={uploadImage} className={primaryButton}>
          {pending ? 'Uploading…' : 'Upload image'}
        </button>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="text-sm text-emerald-800">{message}</p>}
      </div>
    </div>
  )
}
