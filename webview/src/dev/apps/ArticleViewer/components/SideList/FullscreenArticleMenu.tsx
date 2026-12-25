/** @jsxImportSource react */
import { useEffect, useMemo, useState } from 'react';
import { Calendar, FileSearch } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router';
import { Badge } from '@shadcn/components/ui/badge.tsx';
import { Button } from '@shadcn/components/ui/button.tsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@shadcn/components/ui/dialog.tsx';
import { Empty, EmptyDescription, EmptyHeader, EmptyIcon, EmptyTitle } from '@shadcn/components/ui/empty.tsx';
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover.tsx';
import { SearchInput, ToolbarRow } from '@shadcn/components/ui/toolbar-row.tsx';
import { cn } from '@shadcn/lib/utils.ts';
import { getArticleListItems, getAllTags, getAllCategories, ArticleListItem, getArticleByView } from '@dev/articles/articlesLoader';
import { getDayjs } from '@dev/utils/utDateTime/exDayjs';
import { useArticleViewerStore } from '@apps/ArticleViewer/store/useArticleViewerStore';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@shadcn/components/ui/select.tsx';

const filterArticles = (
  articles: ArticleListItem[],
  query: string,
  selectedCategory: string,
  selectedTags: string[]
): ArticleListItem[] => {
  let filtered = articles;

  if (selectedCategory && selectedCategory !== 'all') {
    filtered = filtered.filter(article => article.category === selectedCategory);
  }

  if (selectedTags.length > 0) {
    filtered = filtered.filter(article =>
      article.tag?.some(tag => selectedTags.includes(tag))
    );
  }

  if (query.trim()) {
    const q = query.toLowerCase().trim();
    filtered = filtered.filter(article => {
      if (article.title.toLowerCase().includes(q)) return true;
      if (article.author?.toLowerCase().includes(q)) return true;
      if (article.tag?.some(t => t.toLowerCase().includes(q))) return true;
      if (q.length >= 2) {
        try {
          const data = getArticleByView(article.publisherId || 'expubgo', article.id);
          if (data?._textContent?.toLowerCase().includes(q)) return true;
        } catch { /* ignore */ }
      }
      return false;
    });
  }

  return filtered;
};

export default function FullscreenArticleMenu() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isShowFullscreenMenu, setFullscreenMenu, setMobileSideList } = useArticleViewerStore();

  const [articles, setArticles] = useState<ArticleListItem[]>([]);
  const [allCategories, setAllCategories] = useState<string[]>([]);
  const [allTags, setAllTags] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  const selectedKey = useMemo(() => {
    // 视图键 = publisher/id（article id 只保证 publisher 内唯一）
    const match = location.pathname.match(/\/wechat\/([^/]+)\/([^/]+)/);
    return match ? `${match[1]}/${match[2]}` : null;
  }, [location.pathname]);

  useEffect(() => {
    setArticles(getArticleListItems());
    setAllCategories(getAllCategories());
    setAllTags(getAllTags());
  }, []);

  const filteredArticles = useMemo(() => {
    return filterArticles(articles, searchQuery, selectedCategory, selectedTags);
  }, [articles, searchQuery, selectedCategory, selectedTags]);

  const handleArticleClick = (path: string) => {
    navigate(path);
    setFullscreenMenu(false);
    setMobileSideList(false);
  };

  const toggleTag = (tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  return (
    <Dialog open={isShowFullscreenMenu} onOpenChange={setFullscreenMenu}>
      <DialogContent
        aria-describedby={undefined}
        className="flex h-[90vh] flex-col gap-0 p-0 sm:max-w-[96vw] md:max-w-[88vw] lg:max-w-[80vw]"
      >
        {/* 标题栏 */}
        <DialogHeader className="shrink-0 gap-2.5 border-b border-border/75 px-5 pt-4 pb-3.5">
          <DialogTitle>搜索文章</DialogTitle>

          {/* 搜索 + 分类 + 标签 */}
          <ToolbarRow size="sm" className="justify-start gap-2">
            <SearchInput
              placeholder="搜索标题、作者、标签…"
              containerClassName="w-56 shrink-0"
              value={searchQuery}
              onValueChange={setSearchQuery}
              onClear={() => setSearchQuery('')}
              autoFocus
            />

            {/* 分类 */}
            {allCategories.length > 0 && (
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="w-36 shrink-0" size="sm">
                  <SelectValue placeholder="分类" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部</SelectItem>
                  {allCategories.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {/* 标签 Popover */}
            {allTags.length > 0 && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    size="sm"
                    variant={selectedTags.length > 0 ? 'default' : 'outline'}
                    className="shrink-0"
                  >
                    <span>标签</span>
                    {selectedTags.length > 0 && (
                      <Badge
                        variant="secondary"
                        size="sm"
                        className="bg-primary-foreground/20 text-primary-foreground"
                      >
                        {selectedTags.length}
                      </Badge>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-auto p-3"
                  align="start"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">选择标签筛选</span>
                    {selectedTags.length > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => setSelectedTags([])}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        清除
                      </Button>
                    )}
                  </div>
                  <div className="flex max-w-xs flex-wrap gap-1.5">
                    {allTags.map(tag => (
                      <Button
                        key={tag}
                        type="button"
                        size="xs"
                        variant={selectedTags.includes(tag) ? 'default' : 'secondary'}
                        onClick={() => toggleTag(tag)}
                      >
                        {tag}
                      </Button>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
            )}
          </ToolbarRow>
        </DialogHeader>

        {/* 文章网格 */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {filteredArticles.length === 0 ? (
            <div className="p-8">
              <Empty className="border-0 bg-transparent py-14">
                <EmptyIcon>
                  <FileSearch />
                </EmptyIcon>
                <EmptyHeader>
                  <EmptyTitle>
                    {searchQuery || selectedCategory !== 'all' || selectedTags.length > 0
                      ? '未找到相关文章' : '暂无文章'}
                  </EmptyTitle>
                  <EmptyDescription>
                    {searchQuery || selectedCategory !== 'all' || selectedTags.length > 0
                      ? '尝试调整关键词、分类或标签筛选条件'
                      : '当前暂无可浏览的文章'}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-px bg-border border border-border">
              {filteredArticles.map(article => (
                <div
                  key={article.viewKey}
                  className={cn(
                    'cursor-pointer px-3 py-2.5 transition-colors',
                    selectedKey === article.viewKey
                      ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                      : 'bg-background hover:bg-accent'
                  )}
                  onClick={() => handleArticleClick(article.path)}
                >
                  <div className="flex items-start justify-between gap-1 mb-1.5">
                    <h3 className="text-[13px] font-medium leading-snug line-clamp-2">
                      {article.title}
                    </h3>
                    {article.category && (
                      <span className={cn(
                        'shrink-0 text-[10px] px-1 py-0.5 rounded mt-0.5 whitespace-nowrap',
                        selectedKey === article.viewKey
                          ? 'bg-primary-foreground/20 text-primary-foreground/85'
                          : 'bg-secondary text-muted-foreground'
                      )}>
                        {article.category}
                      </span>
                    )}
                  </div>

                  {article.stamp && (
                    <div className={cn(
                      'flex items-center gap-1 text-[11px]',
                      selectedKey === article.viewKey ? 'text-primary-foreground/75' : 'text-muted-foreground'
                    )}>
                      <Calendar className="h-2.5 w-2.5" />
                      <span>{getDayjs(article.stamp).format('YYYY-MM-DD HH:mm')}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 底部统计 */}
        <div className="flex-shrink-0 px-5 py-2 border-t text-xs text-muted-foreground">
          共 {filteredArticles.length} 篇文章
        </div>
      </DialogContent>
    </Dialog>
  );
}
