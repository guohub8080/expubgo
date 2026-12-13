/** @jsxImportSource react */
/**
 * 微信公众号配置 →「本地草稿分组」Tab 与可复用的分组新建/编辑弹窗。
 *
 * 与远程公众号账号彻底解耦：零密钥、纯本地存储，外观采用档案文件夹（FolderCard）
 * 与首页远程公众号的竖版精装书（BookCard）一眼区分。
 */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { ArrowUpRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { HexColorPicker } from 'react-colorful'
import toast from 'react-hot-toast'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover.tsx'
import routerPaths from '@dev/router/paths'
import { FolderCard } from '@apps/WechatLocalDraft/components/FolderCard'
import {
  DEFAULT_LOCAL_GROUP_ID,
  LOCAL_FOLDER_PRESETS,
  useLocalDraftGroups,
  type I_LocalDraftGroup,
  type I_LocalGroupTheme,
} from '@apps/WechatLocalDraft/store/localGroupStore'
import { useWechatLocalDraftStore } from '@apps/WechatLocalDraft/store/useLocalDraftStore'

function normalizeHex(raw: string, fallback: string): string {
  const trimmed = raw.trim()
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toUpperCase() : fallback.toUpperCase()
}

function FolderColorSwatch({
  label,
  value,
  fallback,
  onChange,
}: {
  label: string
  value: string
  fallback: string
  onChange: (next: string) => void
}) {
  const safe = normalizeHex(value, fallback)
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-9 w-full items-center gap-2 rounded-lg border border-border bg-background px-2.5 text-left transition-colors hover:border-foreground/30 hover:bg-muted/40 cursor-pointer"
        >
          <span
            className="size-4 shrink-0 rounded-[4px] border border-black/15 shadow-xs"
            style={{ backgroundColor: safe }}
          />
          <span className="truncate text-xs text-muted-foreground">{label}</span>
          <span className="ml-auto font-mono text-[11px] text-foreground">{safe}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-4" align="center" sideOffset={8}>
        <div className="flex flex-col items-center gap-3">
          <HexColorPicker color={safe} onChange={(c) => onChange(c.toUpperCase())} style={{ width: '216px', height: '164px' }} />
          <div className="flex items-center gap-2" style={{ width: '216px' }}>
            <div className="size-8 shrink-0 rounded border border-border" style={{ backgroundColor: safe }} />
            <Input
              value={value}
              onChange={(event) => onChange(event.target.value.toUpperCase())}
              className="h-8 flex-1 font-mono text-xs"
              placeholder={fallback}
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export interface I_LocalGroupEditDialogProps {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  /** 传入即编辑模式，缺省即新建模式 */
  editingGroup?: I_LocalDraftGroup | null
  draftCount?: number
  onSaved?: (group: I_LocalDraftGroup) => void
}

export function LocalGroupEditDialog({
  isOpen,
  onOpenChange,
  editingGroup,
  draftCount = 0,
  onSaved,
}: I_LocalGroupEditDialogProps) {
  const { groups, createGroup, updateGroup } = useLocalDraftGroups()
  const isEditing = isNotNil(editingGroup)
  const fallbackTheme = LOCAL_FOLDER_PRESETS[groups.length % LOCAL_FOLDER_PRESETS.length].theme

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [bodyTop, setBodyTop] = useState(fallbackTheme.body[0])
  const [bodyBottom, setBodyBottom] = useState(fallbackTheme.body[1])
  const [tabColor, setTabColor] = useState(fallbackTheme.tab)
  const [accentColor, setAccentColor] = useState(fallbackTheme.accent)

  useEffect(() => {
    if (!isOpen) return
    if (isNotNil(editingGroup)) {
      setName(editingGroup.name)
      setDescription(defaultTo(editingGroup.description, ''))
      setBodyTop(editingGroup.theme.body[0])
      setBodyBottom(editingGroup.theme.body[1])
      setTabColor(editingGroup.theme.tab)
      setAccentColor(editingGroup.theme.accent)
    } else {
      const preset = LOCAL_FOLDER_PRESETS[groups.length % LOCAL_FOLDER_PRESETS.length].theme
      setName('')
      setDescription('')
      setBodyTop(preset.body[0])
      setBodyBottom(preset.body[1])
      setTabColor(preset.tab)
      setAccentColor(preset.accent)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingGroup?.id])

  const resolvedTheme: I_LocalGroupTheme = {
    body: [
      normalizeHex(bodyTop, fallbackTheme.body[0]),
      normalizeHex(bodyBottom, fallbackTheme.body[1]),
    ],
    tab: normalizeHex(tabColor, fallbackTheme.tab),
    accent: normalizeHex(accentColor, fallbackTheme.accent),
  }

  const applyPreset = (theme: I_LocalGroupTheme) => {
    setBodyTop(theme.body[0])
    setBodyBottom(theme.body[1])
    setTabColor(theme.tab)
    setAccentColor(theme.accent)
  }

  const handleSubmit = () => {
    const cleanName = name.trim()
    if (cleanName === '') return
    const cleanDesc = description.trim()
    if (isNotNil(editingGroup)) {
      updateGroup(editingGroup.id, {
        name: cleanName,
        description: cleanDesc !== '' ? cleanDesc : void 0,
        theme: resolvedTheme,
      })
      toast.success(`已更新本地分组「${cleanName}」`)
      onSaved?.({ ...editingGroup, name: cleanName, description: cleanDesc !== '' ? cleanDesc : void 0, theme: resolvedTheme })
    } else {
      const created = createGroup({
        name: cleanName,
        description: cleanDesc !== '' ? cleanDesc : void 0,
        theme: resolvedTheme,
      })
      toast.success(`已新建本地分组「${created.name}」`)
      onSaved?.(created)
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>{isEditing ? '编辑本地草稿分组' : '新建本地草稿分组'}</DialogTitle>
          <DialogDescription>
            纯本地静态 HTML 草稿分组，与云端微信公众号账号相互独立。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-1">
          {/* 顶部实时档案文件夹预览舞台 */}
          <div className="flex items-center justify-center rounded-xl border border-border/70 bg-muted/30 py-6">
            <FolderCard
              name={name.trim() !== '' ? name.trim() : '未命名分组'}
              description={description.trim() !== '' ? description.trim() : '本地草稿分组'}
              theme={resolvedTheme}
              draftCount={draftCount}
            />
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="local-group-name" className="text-xs text-muted-foreground">
                分组名称
              </Label>
              <Input
                id="local-group-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="如：日常排版 / 活动专题 / 组件实验"
                className="h-9 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="local-group-desc" className="text-xs text-muted-foreground">
                分组说明（可选）
              </Label>
              <Input
                id="local-group-desc"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="简短标注该分组存放的草稿用途"
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* 快捷档案夹配色 */}
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">档案文件夹配色</Label>
            <div className="grid grid-cols-6 gap-2">
              {LOCAL_FOLDER_PRESETS.map((preset) => {
                const isActive =
                  resolvedTheme.body[0] === preset.theme.body[0].toUpperCase() &&
                  resolvedTheme.tab === preset.theme.tab.toUpperCase()
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.theme)}
                    className="group flex flex-col items-center gap-1.5 cursor-pointer outline-none"
                  >
                    <span
                      className={`relative block h-8 w-10 overflow-hidden rounded-[6px] border border-black/10 shadow-xs transition-all duration-200 group-hover:-translate-y-0.5 ${
                        isActive ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''
                      }`}
                      style={{ background: `linear-gradient(165deg, ${preset.theme.body[0]}, ${preset.theme.body[1]})` }}
                    >
                      <span
                        className="absolute left-0 top-0 h-2 w-5 rounded-br-[4px]"
                        style={{ backgroundColor: preset.theme.tab }}
                      />
                    </span>
                    <span
                      className={`text-[11px] leading-none ${
                        isActive ? 'font-medium text-foreground' : 'text-muted-foreground group-hover:text-foreground'
                      }`}
                    >
                      {preset.name}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* 自定义 4 色 */}
          <div className="grid grid-cols-2 gap-2">
            <FolderColorSwatch label="封面浅色" value={bodyTop} fallback={fallbackTheme.body[0]} onChange={setBodyTop} />
            <FolderColorSwatch label="封面深色" value={bodyBottom} fallback={fallbackTheme.body[1]} onChange={setBodyBottom} />
            <FolderColorSwatch label="折耳标签" value={tabColor} fallback={fallbackTheme.tab} onChange={setTabColor} />
            <FolderColorSwatch label="色条点缀" value={accentColor} fallback={fallbackTheme.accent} onChange={setAccentColor} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button onClick={handleSubmit} disabled={name.trim() === ''}>
            {isEditing ? '保存修改' : '创建分组'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function LocalGroupsTab() {
  const navigate = useNavigate()
  const { groups, removeGroup } = useLocalDraftGroups()
  const { items, reassignGroupDrafts } = useWechatLocalDraftStore()

  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingGroup, setEditingGroup] = useState<I_LocalDraftGroup | null>(null)

  const countByGroup = (groupId: string) => items.filter((item) => item.groupId === groupId).length

  const openAdd = () => {
    setEditingGroup(null)
    setIsDialogOpen(true)
  }

  const openEdit = (group: I_LocalDraftGroup) => {
    setEditingGroup(group)
    setIsDialogOpen(true)
  }

  const handleRemove = (group: I_LocalDraftGroup) => {
    if (group.id === DEFAULT_LOCAL_GROUP_ID) return
    const movedCount = countByGroup(group.id)
    if (movedCount > 0) {
      reassignGroupDrafts({ fromGroupId: group.id, toGroupId: DEFAULT_LOCAL_GROUP_ID })
    }
    removeGroup(group.id)
    toast.success(
      movedCount > 0
        ? `已删除「${group.name}」，其中 ${movedCount} 篇草稿已移入默认分组`
        : `已删除本地分组「${group.name}」`,
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 px-1">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <span>本地草稿分组</span>
            <span className="rounded-full bg-muted px-1.5 py-px text-[11px] font-normal text-muted-foreground tabular-nums">
              {groups.length}
            </span>
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            纯本地分类，采用档案文件夹外观与云端公众号书本区分，无需配置任何微信密钥
          </p>
        </div>
        <Button size="sm" variant="outline" className="h-8 shrink-0 gap-1 px-2.5 text-xs" onClick={openAdd}>
          <Plus className="size-3.5" />
          新建分组
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {groups.map((group) => {
          const count = countByGroup(group.id)
          const isDefault = group.id === DEFAULT_LOCAL_GROUP_ID
          return (
            <div
              key={group.id}
              className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-xs transition-shadow hover:shadow-sm"
            >
              <FolderCard
                name={group.name}
                description={group.description}
                theme={group.theme}
                draftCount={count}
                onClick={() => navigate(`/${routerPaths.wechatLocalDraft}/${group.id}`)}
              />

              <div className="flex w-full items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                <div className="flex min-w-0 items-center gap-1.5">
                  {isDefault && (
                    <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                      默认
                    </span>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => navigate(`/${routerPaths.wechatLocalDraft}/${group.id}`)}
                  >
                    <span>进入草稿箱</span>
                    <ArrowUpRight className="size-3.5" />
                  </Button>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-7 text-muted-foreground hover:text-foreground"
                    title="编辑分组"
                    aria-label={`编辑分组 ${group.name}`}
                    onClick={() => openEdit(group)}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  {!isDefault && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      title="删除分组（草稿自动归入默认分组）"
                      aria-label={`删除分组 ${group.name}`}
                      onClick={() => handleRemove(group)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <LocalGroupEditDialog
        isOpen={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        editingGroup={editingGroup}
        draftCount={isNotNil(editingGroup) ? countByGroup(editingGroup.id) : 0}
      />
    </div>
  )
}
