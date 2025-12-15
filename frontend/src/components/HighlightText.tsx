interface HighlightTextProps {
  text: string
  searchQuery: string
  className?: string
}

export function HighlightText({ text, searchQuery, className = '' }: HighlightTextProps) {
  if (!searchQuery.trim()) {
    return <span className={className}>{text}</span>
  }

  // 将搜索查询分割为单词
  const searchTerms = searchQuery.trim().split(/\s+/).filter(term => term.length > 0)
  
  if (searchTerms.length === 0) {
    return <span className={className}>{text}</span>
  }

  // 创建正则表达式来匹配所有搜索词
  const regex = new RegExp(`(${searchTerms.map(term => 
    term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') // 转义特殊字符
  ).join('|')})`, 'gi')

  // 分割文本并高亮匹配的部分
  const parts = text.split(regex)
  
  return (
    <span className={className}>
      {parts.map((part, index) => {
        // 检查这个部分是否匹配搜索词
        const isMatch = searchTerms.some(term => 
          part.toLowerCase() === term.toLowerCase()
        )
        
        return isMatch ? (
          <mark 
            key={index} 
            className="bg-yellow-200 dark:bg-yellow-800 text-yellow-900 dark:text-yellow-100 px-0.5 rounded"
          >
            {part}
          </mark>
        ) : (
          <span key={index}>{part}</span>
        )
      })}
    </span>
  )
}