/** @jsxImportSource react */
/**
 * 上传按钮：点开系统的文件选择（可多选），逐个传进素材库；上传期间按钮显示进度、不可再点。
 * 文件先按官方限制在本地判断（类型、大小），不合规的直接提示、不发请求。
 */
import { useRef } from 'react'
import { Loader2, Upload } from 'lucide-react'
import { Button } from '@shadcn/components/ui/button.tsx'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { MATERIAL_UPLOAD_ACCEPT } from '../utils'
import type { T_MaterialLibrary } from '../hooks/useMaterialLibrary'

interface I_UploadButtonProps {
  library: T_MaterialLibrary
  isDisabled: boolean
}

export default function UploadButton({ library, isDisabled }: I_UploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const progress = library.uploadProgress
  const isUploading = isNotNil(progress)

  return (
    <>
      <Button
        size="sm"
        onClick={() => inputRef.current?.click()}
        disabled={isDisabled || isUploading}
        title="图片、语音、视频都可以传"
      >
        {isUploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
        {isUploading ? `上传中 ${progress.done}/${progress.total}` : '上传素材'}
      </Button>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={MATERIAL_UPLOAD_ACCEPT}
        className="hidden"
        aria-label="选择要上传的素材"
        onChange={(event) => {
          // 先把文件取成数组再清空选择：文件列表是输入框上的活引用，清空后它就空了
          const list = event.target.files
          const files = isNil(list) ? [] : Array.from(list)
          event.target.value = ''
          void library.uploadFiles(files)
        }}
      />
    </>
  )
}
