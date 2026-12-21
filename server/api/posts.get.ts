import { loadAllBlogPosts } from '../utils/postsLoader'

export default defineEventHandler((event) => {
  const query = getQuery(event)
  const summaryOnly = query.summary === '1' || query.summary === 'true'
  const rawLimit = Number(query.limit)
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(100, Math.floor(rawLimit)) : null

  setHeader(event, 'Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400')

  const allPosts = loadAllBlogPosts()
  const sliced = limit ? allPosts.slice(0, limit) : allPosts

  if (summaryOnly) {
    return sliced.map(({ slug, title, date, description, category, author, image }) => ({
      slug,
      title,
      date,
      description,
      category,
      author,
      image
    }))
  }

  return sliced
})
