import { useAtomValue, useSetAtom } from 'jotai'
import { SettingRow, SettingSection } from '@shadcn/components/ui/setting-section.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import {
  isSideListShowCoverAtom,
  isSideListShowTagAtom,
  isSideListShowStampAtom,
  isSideListShowAuthorAtom,
  isSideListShowSubtitleAtom,
  isSideListStampDetailAtom,
} from '@apps/ArticleViewer/store/useArticleViewerStore'

/** 重置默认值，单一出处 */
const SIDE_LIST_DEFAULTS = {
  cover: true,
  tag: false,
  stamp: true,
  stampDetail: false,
  author: false,
  subtitle: true,
}

/**
 * Settings「文章列表」设置分区：SideList 卡片各元素（封面/标签/时间/作者/副标题）的显示开关。
 * 采用双层描边 SettingSection + 水平对齐 SettingRow，右上重置动作统一为克制的 ghost 恢复默认按钮。
 */
export default function SideListSettings() {
  const isShowCover = useAtomValue(isSideListShowCoverAtom)
  const isShowTag = useAtomValue(isSideListShowTagAtom)
  const isShowStamp = useAtomValue(isSideListShowStampAtom)
  const isShowAuthor = useAtomValue(isSideListShowAuthorAtom)
  const isShowSubtitle = useAtomValue(isSideListShowSubtitleAtom)
  const setIsShowCover = useSetAtom(isSideListShowCoverAtom)
  const setIsShowTag = useSetAtom(isSideListShowTagAtom)
  const setIsShowStamp = useSetAtom(isSideListShowStampAtom)
  const setIsShowAuthor = useSetAtom(isSideListShowAuthorAtom)
  const setIsShowSubtitle = useSetAtom(isSideListShowSubtitleAtom)
  const isShowStampDetail = useAtomValue(isSideListStampDetailAtom)
  const setStampDetail = useSetAtom(isSideListStampDetailAtom)

  const rows = [
    {
      id: 'side-list-show-cover',
      label: '显示封面',
      desc: '文章卡片顶部的封面缩略图',
      isChecked: isShowCover,
      set: setIsShowCover,
    },
    {
      id: 'side-list-show-tag',
      label: '显示标签',
      desc: '卡片标题下方的分类标签徽章',
      isChecked: isShowTag,
      set: setIsShowTag,
    },
    {
      id: 'side-list-show-stamp',
      label: '显示时间',
      desc: '文章的发布日期与星期',
      isChecked: isShowStamp,
      set: setIsShowStamp,
    },
    ...(isShowStamp
      ? [
          {
            id: 'side-list-show-stamp-detail',
            label: '时间精确到秒',
            desc: '将时间戳从日期扩展为完整日期 + 时刻',
            isChecked: isShowStampDetail,
            set: setStampDetail,
          },
        ]
      : []),
    {
      id: 'side-list-show-author',
      label: '显示作者',
      desc: '卡片底部时间上方的作者署名',
      isChecked: isShowAuthor,
      set: setIsShowAuthor,
    },
    {
      id: 'side-list-show-subtitle',
      label: '显示副标题',
      desc: '标题下方的一句话摘要（仅影响「微信文章预览」页面）',
      isChecked: isShowSubtitle,
      set: setIsShowSubtitle,
    },
  ]

  const resetAll = () => {
    setIsShowCover(SIDE_LIST_DEFAULTS.cover)
    setIsShowTag(SIDE_LIST_DEFAULTS.tag)
    setIsShowStamp(SIDE_LIST_DEFAULTS.stamp)
    setIsShowAuthor(SIDE_LIST_DEFAULTS.author)
    setIsShowSubtitle(SIDE_LIST_DEFAULTS.subtitle)
    setStampDetail(SIDE_LIST_DEFAULTS.stampDetail)
  }

  return (
    <SettingSection
      title="文章列表显示"
      description="控制「微信文章预览」侧栏列表卡片的元素显示"
      onReset={resetAll}
    >
      {rows.map((row) => (
        <SettingRow key={row.id} label={row.label} description={row.desc}>
          <Switch
            id={row.id}
            aria-label={row.label}
            checked={row.isChecked}
            onCheckedChange={(nextChecked) => row.set(nextChecked)}
          />
        </SettingRow>
      ))}
    </SettingSection>
  )
}
