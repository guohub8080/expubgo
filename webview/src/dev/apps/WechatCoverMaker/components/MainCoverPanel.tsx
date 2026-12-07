/** @jsxImportSource react */
/**
 * 2.35:1 面板 —— 图源入口
 * 两种来源（站长定规）：① 本地选择/拖拽（纯浏览器 File API，无服务器）② 微信图链（仅 mmbiz.qpic.cn）
 * mmbiz 图的加载由浏览器插件完成，壳子零代理（见 AGENTS.md 预览页纯度·适用范围）。
 */
import { useRef, useState, type DragEvent } from 'react'
import { useAtom } from 'jotai'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { ImagePlus, Link2, RefreshCw, X } from 'lucide-react'
import { Button } from '@shadcn/components/ui/button'
import { Input } from '@shadcn/components/ui/input'
import { cn } from '@shadcn/lib/utils.ts'
import { mainCoverAtom, isMmbizUrl } from '../store/coverImageStore'

const MainCoverPanel = () => {
	const [source, setSource] = useAtom(mainCoverAtom)
	const [isDragging, setIsDragging] = useState(false)
	const [urlInput, setUrlInput] = useState('')
	const [urlError, setUrlError] = useState<string | null>(null)
	const fileInputRef = useRef<HTMLInputElement>(null)

	/** 载入本地文件：换图时回收旧 objectURL */
	const loadLocalFile = (file: File) => {
		if (!file.type.startsWith('image/')) return
		if (source?.kind === 'local') URL.revokeObjectURL(source.previewUrl)
		setSource({ kind: 'local', file, previewUrl: URL.createObjectURL(file) })
	}

	const onDrop = (event: DragEvent<HTMLDivElement>) => {
		event.preventDefault()
		setIsDragging(false)
		const file = event.dataTransfer.files[0]
		if (isNotNil(file)) loadLocalFile(file)
	}

	/** 移除当前图源 */
	const removeSource = () => {
		if (source?.kind === 'local') URL.revokeObjectURL(source.previewUrl)
		setSource(null)
	}

	/** 提交微信图链 */
	const submitUrl = () => {
		const url = urlInput.trim()
		if (url.length === 0) {
			setUrlError('请填入微信图链')
			return
		}
		if (!isMmbizUrl(url)) {
			setUrlError('仅支持微信图链（mmbiz.qpic.cn）')
			return
		}
		setUrlError(null)
		if (source?.kind === 'local') URL.revokeObjectURL(source.previewUrl)
		setSource({ kind: 'wechat', url })
		setUrlInput('')
	}

	return (
		<div className="flex flex-col items-center gap-3 pt-6">
			<div
				className={cn(
					'relative w-full max-w-[900px] aspect-[2.35/1] rounded-lg border border-dashed border-border bg-muted/40',
					'flex items-center justify-center overflow-hidden',
					isDragging && 'border-primary bg-primary/5',
				)}
				onDragOver={(event) => {
					event.preventDefault()
					setIsDragging(true)
				}}
				onDragLeave={() => setIsDragging(false)}
				onDrop={onDrop}
				onClick={() => {
					if (isNil(source)) fileInputRef.current?.click()
				}}
			>
				{isNil(source) ? (
					<div className="flex flex-col items-center gap-2 text-center px-6">
						<ImagePlus className="w-8 h-8 text-muted-foreground" />
						<p className="text-sm text-muted-foreground">拖拽图片到这里，或点击选择本地文件</p>
						<p className="text-xs text-muted-foreground/70">2.35:1 · 900 × 383</p>
					</div>
				) : (
					<>
						<img
							src={source.kind === 'local' ? source.previewUrl : source.url}
							alt="2.35:1 封面预览"
							className="h-full w-full object-cover"
							draggable={false}
						/>
						<div className="absolute right-3 top-3 flex gap-2">
							<Button
								variant="secondary"
								size="sm"
								onClick={(event) => {
									event.stopPropagation()
									fileInputRef.current?.click()
								}}
							>
								<RefreshCw className="w-4 h-4" />
							</Button>
							<Button
								variant="secondary"
								size="sm"
								onClick={(event) => {
									event.stopPropagation()
									removeSource()
								}}
							>
								<X className="w-4 h-4" />
							</Button>
						</div>
					</>
				)}
				<input
					ref={fileInputRef}
					type="file"
					accept="image/*"
					className="hidden"
					onChange={(event) => {
						const file = event.target.files?.[0]
						if (isNotNil(file)) loadLocalFile(file)
						event.target.value = ''
					}}
				/>
			</div>

			<div className="flex w-full max-w-[900px] items-center gap-2">
				<Link2 className="w-4 h-4 shrink-0 text-muted-foreground" />
				<Input
					value={urlInput}
					placeholder="粘贴微信图链（mmbiz.qpic.cn）"
					onChange={(event) => {
						setUrlInput(event.target.value)
						setUrlError(null)
					}}
					onKeyDown={(event) => {
						if (event.key === 'Enter') submitUrl()
					}}
					className={cn(urlError !== null && 'border-destructive')}
				/>
				<Button size="sm" onClick={submitUrl}>使用</Button>
			</div>
			{isNotNil(urlError) && (
				<p className="-mt-1 self-start pl-6 text-xs text-destructive">{urlError}</p>
			)}
		</div>
	)
}

export default MainCoverPanel
