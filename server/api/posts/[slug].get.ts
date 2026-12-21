import { loadAllBlogPosts } from '../../utils/postsLoader'

export default defineEventHandler((event) => {
  const rawSlug = String(getRouterParam(event, 'slug') || '').trim()

  setHeader(event, 'Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400')

  if (!rawSlug || rawSlug.length > 200) {
    return { post: null }
  }

  const allPosts = loadAllBlogPosts()
  const found = allPosts.find((p) => p.slug === rawSlug) || null
  return { post: found }
})
