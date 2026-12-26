/** @jsxImportSource react */
/**
 * Home 页面卡片配置
 */
import React from "react"
import { WechatDraftIcon } from "@apps/WechatDraft/icon"
import { WechatLocalDraftIcon } from "@apps/WechatLocalDraft/icon"
import { HtmlDevIcon } from "@apps/HtmlDev/icon"
import { BookDevIcon } from "@apps/BookDev/icon"
import { userDocumentConfig } from "@books/UserDocument/data/info.tsx"
import { svgComponentsDocConfig } from "@books/SvgComponentsDoc/data/info.tsx"
import { WechatCoverIcon } from "@apps/WechatCoverMaker/icon"
import { WechatSettingsIcon } from "@apps/WechatSettings/icon"
import { WechatMaterialIcon } from "@apps/WechatMaterial/icon"
import { ColorIcon } from "@apps/Color/icon"
import { QrCodeIcon } from "@apps/QrCode/icon"
import { WordCloudIcon } from "@apps/WordCloud/icon"
import { pluginCards } from "@dev/plugins/pluginsLoader.tsx"
import routerPaths from "@dev/router/paths.ts"

// 定义卡片数据结构
export interface CardData {
  id: string;
  column: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  href: string;
  color: string;
}

// 微信公众号专区模块卡片（显示在首页「微信公众号专区」书架下方）
export const wechatManageCards: CardData[] = [
  {
    id: 'wechat-settings',
    column: 'wechat',
    title: '微信公众号配置',
    description: '添加或管理微信公众号',
    icon: <WechatSettingsIcon className="w-9 h-9" />,
    href: routerPaths.wechatSettings,
    color: '#07C160'
  },
  {
    id: 'wechat-material',
    column: 'wechat',
    title: '微信云端素材库',
    description: '管理远程图片声音视频等素材',
    icon: <WechatMaterialIcon className="w-9 h-9" />,
    href: routerPaths.wechatMaterial,
    color: '#239AFF'
  },
  {
    id: 'wechat-draft',
    column: 'wechat',
    title: '微信云端草稿箱',
    description: '管理远程推送草稿',
    icon: <WechatDraftIcon className="w-9 h-9" />,
    href: routerPaths.wechatDraft,
    color: '#FFCA28'
  },
  {
    id: 'wechat-local-draft',
    column: 'wechat',
    title: '本地微信公众号草稿',
    description: '纯本地 HTML 草稿编辑与预览',
    icon: <WechatLocalDraftIcon className="w-9 h-9" />,
    href: routerPaths.wechatLocalDraft,
    color: '#437ED1'
  },
  {
    id: 'html-dev',
    column: 'wechat',
    title: '微信高级开发',
    description: '连接服务器实时预览图文',
    icon: <HtmlDevIcon className="w-9 h-9" />,
    href: routerPaths.htmlDev,
    color: '#6366F1'
  },
  {
    id: 'wechat-cover-maker',
    column: 'wechat',
    title: '微信封面制作',
    description: '公众号封面图制作工具',
    icon: <WechatCoverIcon className="w-9 h-9" />,
    href: routerPaths.wechatCoverMaker,
    color: '#639B77'
  },
];

// 定义所有工具与手册卡片数据（仅首页「工具和手册」区域显示）
export const initialCards: CardData[] = [
  // 前端文档分组
  {
    id: 'user-doc',
    column: 'tools',
    title: userDocumentConfig.title,
    description: userDocumentConfig.description,
    icon: (
      <div className="w-9 h-9">
        {userDocumentConfig.icon}
      </div>
    ),
    href: routerPaths.userDoc,
    color: '#4585F5'
  },
  {
    id: 'book-dev',
    column: 'tools',
    title: 'ExPubBook开发',
    description: '通过服务器预览图书内容',
    icon: <BookDevIcon className="w-9 h-9" />,
    href: routerPaths.bookDev,
    color: '#1976D2'
  },
  {
    id: 'color',
    column: 'tools',
    title: '色彩工具',
    description: '色彩搭配和调色板工具',
    icon: <ColorIcon className="w-9 h-9" />,
    href: routerPaths.color,
    color: '#FF6600'
  },
  {
    id: 'qr-code',
    column: 'tools',
    title: '二维码工具',
    description: '二维码美化生成与 ⌘V 粘贴识别',
    icon: <QrCodeIcon className="w-9 h-9" />,
    href: routerPaths.qrCode,
    color: '#07C160'
  },
  {
    id: 'word-cloud',
    column: 'tools',
    title: '词云工具',
    description: '可视化词云设计与生成工具',
    icon: <WordCloudIcon className="w-9 h-9" />,
    href: routerPaths.wordCloud,
    color: '#2F80ED'
  },
  {
    id: 'shadow-tool',
    column: 'tools',
    title: '阴影工具',
    description: '可视化阴影调节工具',
    icon: (
      <svg
        className="w-9 h-9"
        viewBox="0 0 1024 1024"
        version="1.1"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M588.742506 317.768968h9.999023c1.099893 0 1.999805 0.899912 1.999805 1.999805v9.999023c0 1.099893-0.899912 1.999805-1.999805 1.999805h-9.999023c-1.099893 0-1.999805-0.899912-1.999805-1.999805v-9.999023c0-1.099893 0.899912-1.999805 1.999805-1.999805z" fill="#FFFFFF"></path>
        <path d="M927.909384 27.897276h9.999023c1.099893 0 1.999805 0.899912 1.999805 1.999804v9.999024c0 1.099893-0.899912 1.999805-1.999805 1.999805h-9.999023c-1.099893 0-1.999805-0.899912-1.999805-1.999805v-9.999024c0-1.099893 0.899912-1.999805 1.999805-1.999804z" fill="#FFFFFF"></path>
        <path d="M739.52778 682.633337V227.577776H341.266673c-62.793868 0-113.788888 50.89503-113.788888 113.788887v398.161117h455.055561c31.496924 0 56.994434-25.5975 56.994434-56.894443z" fill="#6E7995"></path>
        <path d="M910.111122 227.577776H796.322234v455.055561c0 62.793868-50.89503 113.788888-113.788888 113.788887h-454.95557v113.788888c0 62.793868 50.89503 113.788888 113.788887 113.788888h568.844449c62.793868 0 113.788888-50.89503 113.788888-113.788888v-568.944439c-0.09999-62.793868-50.99502-113.688898-113.888878-113.688897z" fill="#6E7995"></path>
        <path d="M796.322234 682.633337V113.788888C796.322234 50.89503 745.427204 0 682.633337 0H113.788888C50.89503 0 0 50.89503 0 113.788888v568.844449c0 62.793868 50.89503 113.788888 113.788888 113.788887h568.844449c62.793868-0.09999 113.688898-50.99502 113.688897-113.788887z m-682.533346 56.894443c-31.396934 0-56.894444-25.49751-56.894444-56.894443V113.788888c0-31.396934 25.49751-56.894444 56.894444-56.894444h568.844449c31.396934 0 56.894444 25.49751 56.894443 56.894444v568.844449c0 31.396934-25.49751 56.894444-56.894443 56.894443H113.788888z" fill="#6F7994"></path>
        <path d="M56.894444 682.033395V113.188946c0-31.396934 25.49751-56.894444 56.894444-56.894444h568.844449c31.396934 0 56.894444 25.49751 56.894443 56.894444v568.844449c0 31.396934-25.49751 56.894444-56.894443 56.894444H113.788888c-31.396934 0-56.894444-25.49751-56.894444-56.894444z" fill="#FFFFFF"></path>
      </svg>
    ),
    href: routerPaths.shadowTool,
    color: '#6E7995'
  },
  {
    id: 'svg-react-converter',
    column: 'tools',
    title: '组件转换',
    description: '将原生svg转为React函数组件',
    icon: (
      <svg viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" className="w-9 h-9">
        <path d="M132.581053 0c-12.934737 0-26.731789 5.12-36.217264 15.36C86.878316 25.6 80.842105 38.4 80.842105 51.2v921.6c0 12.8 5.173895 26.448842 15.521684 35.84C106.711579 1018.88 119.646316 1024 132.581053 1024h758.837894c12.934737 0 26.731789-5.12 36.217264-15.36C937.984 998.4 943.157895 985.6 943.157895 972.8V290.128842L649.970526 0H132.581053z" fill="#3078DB" />
        <path d="M943.157895 290.128842H701.709474c-12.934737 0-26.731789-5.12-36.217263-15.36-10.347789-9.391158-15.521684-23.04-15.521685-35.84V0L943.157895 290.128842z" fill="#69ADFF" />
        <path d="M512 562.095158v-70.777263h-70.777263a116.062316 116.062316 0 0 1 191.514947-120.737684A116.062316 116.062316 0 0 1 512 562.095158M744.151579 775.046737H512l116.062316-206.349474z" fill="#FFFFFF" />
        <path d="M279.861895 723.456h206.349473V517.106526H279.861895z" fill="#FFFFFF" />
      </svg>
    ),
    href: routerPaths.svgReact,
    color: '#3078DB'
  },
  {
    id: 'class-to-inline',
    column: 'tools',
    title: '转化 class 样式',
    description: '将 class 样式转化为 inline style',
    icon: (
      <svg viewBox="150 120 720 780" version="1.1" xmlns="http://www.w3.org/2000/svg" className="w-9 h-9">
        <path d="M480.5 831.5H191.9V191.4h288.6v640.1z" fill="#D52079"></path>
        <path d="M832.3 831.5H543.7V191.4h288.6v640.1z" fill="#2680D2"></path>
      </svg>
    ),
    href: routerPaths.classInline,
    color: '#D52079'
  },
  {
    id: 'rotate3d',
    column: 'tools',
    title: '3D 旋转工具',
    description: '3D CSS 可视化生成',
    icon: (
      <svg viewBox="0 0 512 512" className="w-9 h-9">
        <path d="M477.701,128c-2.009-3.48-4.918-6.439-8.518-8.518L267.637,3.119c-7.201-4.158-16.072-4.158-23.273,0 L42.82,119.482c-3.6,2.079-6.509,5.039-8.518,8.518l221.699,128L477.701,128z" fill="#00D7DF" />
        <path d="M256.001,512c4.018,0,8.037-1.04,11.636-3.119l201.545-116.364 c7.201-4.158,11.636-11.84,11.636-20.154V139.636c0-4.158-1.109-8.156-3.119-11.636L256.001,256V512z" fill="#5286FA" />
        <path d="M244.364,508.881c3.6,2.079,7.618,3.119,11.636,3.119V256L34.3,128 c-2.009,3.48-3.119,7.478-3.119,11.636v232.727c0,8.315,4.436,15.998,11.636,20.154L244.364,508.881z" fill="#424EDE" />
      </svg>
    ),
    href: routerPaths.rotate3d,
    color: '#5286FA'
  },
  // 本地插件自动登记的卡片（webview/plugins/<id>/，目录不入库；没有插件时为空）
  ...pluginCards,
  // SVG组件文档 —— 按站长要求固定在工具列表最末
  {
    id: 'components-preview',
    column: 'tools',
    title: svgComponentsDocConfig.title,
    description: '带有使用说明的组件文档',
    icon: (
      <div className="w-9 h-9">
        {svgComponentsDocConfig.icon}
      </div>
    ),
    href: routerPaths.svgComponentsDoc,
    color: '#11AA66'
  },
];