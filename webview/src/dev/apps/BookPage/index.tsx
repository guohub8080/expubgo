/**
 * 本地书籍阅读页：消费 virtual:expub-book-local 注入的书源，交给 @guohub8080/expub-suitekit/book
 * 的路由无关 <ExPubBookReader> 渲染。路由切换、滚动重置与锚点定位由站点在这里接管。
 */
import { useEffect, useRef } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { ExPubBookReader, type ExPubBookNavigateTarget } from '@guohub8080/expub-suitekit/book'
import { localExPubBooks } from 'virtual:expub-book-local'

export interface BookPageProps {
  bookId: string
}

export default function BookPage(props: BookPageProps) {
  const { bookId } = props
  const { chapterSlug, articleSlug } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const source = localExPubBooks.find((item) => item.id === bookId)

  const lastKeyRef = useRef<string | null>(null)
  useEffect(() => {
    const viewKey = `${bookId}:${defaultTo(chapterSlug, '')}:${defaultTo(articleSlug, '')}:${location.hash}`
    if (lastKeyRef.current === viewKey) return
    const isFirstMount = isNil(lastKeyRef.current)
    lastKeyRef.current = viewKey

    if (location.hash.length > 1) {
      const targetId = decodeURIComponent(location.hash.slice(1))
      const el = document.getElementById(targetId)
      if (isNotNil(el)) {
        el.scrollIntoView({ behavior: isFirstMount ? 'auto' : 'smooth', block: 'start' })
        return
      }
    }

    if (!isFirstMount) {
      window.scrollTo({ top: 0 })
    }
  }, [bookId, chapterSlug, articleSlug, location.hash])

  if (isNil(source)) {
    return (
      <div className="expub-book-status expub-book-status--error" role="alert">
        未找到书籍：{bookId}
      </div>
    )
  }

  const handleNavigate = (target: ExPubBookNavigateTarget) => {
    const hashPart = isNotNil(target.hash) && target.hash.length > 0 ? `#${target.hash}` : ''
    navigate(`/${target.bookSlug}/${target.chapterSlug}/${target.articleSlug}${hashPart}`)
  }

  return (
    <ExPubBookReader
      source={source}
      chapterSlug={chapterSlug}
      articleSlug={articleSlug}
      onNavigate={handleNavigate}
    />
  )
}
