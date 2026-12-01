import type { Metadata } from "next"
import dynamic from "next/dynamic"
import { categoriesService } from "@/features/categories/services/categories.service"
import { CategoryPortfolioPage } from "@/features/portfolio/components/category-portfolio-page"

const CTASection = dynamic(
  () => import("@/components/sections/cta-section").then((m) => m.CTASection),
  { ssr: true }
)
const AmbientLight = dynamic(() => import("@/components/effects/ambient-light"))

interface Props {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params

  try {
    const response = await categoriesService.getById(id, 1, 1)
    const category = response?.data

    if (!category) {
      return {
        title: "Portfolio Category",
      }
    }

    const name = (category.nameEn || category.nameAr || "Portfolio").trim()
    const description = `Explore REVO's ${name} portfolio collections, live productions, and photo galleries.`

    return {
      title: `${name} Portfolio`,
      description,
      openGraph: {
        title: `${name} | REVO Media Production`,
        description,
        images: category.imageUrl ? [category.imageUrl] : [],
      },
    }
  } catch {
    return {
      title: "Portfolio Category",
    }
  }
}

export default async function PortfolioCategoryRoute({ params }: Props) {
  const { id } = await params

  return (
    <div className="relative overflow-hidden min-h-screen">
      <AmbientLight />
      <CategoryPortfolioPage categoryId={id} />
      <CTASection />
    </div>
  )
}
