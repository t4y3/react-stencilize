export type PlainArticleData = {
  category: string
  title: string
  excerpt: string
  readTime: string
}

/**
 * Styled with zero Tailwind skeleton utilities — relies solely on standard CSS
 * targeting `[data-stencil]` and `:empty` in `src/index.css`.
 */
export const PlainCssCardView = ({ article }: { article: PlainArticleData }) => {
  return (
    <article className="plain-card">
      <span className="plain-card__badge">{article.category}</span>
      <h4 className="plain-card__title">{article.title}</h4>
      <p className="plain-card__excerpt">{article.excerpt}</p>
      <div className="plain-card__meta">
        <span className="plain-card__readtime">{article.readTime}</span>
      </div>
    </article>
  )
}
