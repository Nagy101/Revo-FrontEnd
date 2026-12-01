"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Play,
  Search,
  Sparkles,
  Share2,
  Check,
  Layers,
  Images,
  Film,
} from "lucide-react";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { useAllCategories } from "@/features/categories/hooks/useCategories";
import { usePublicPortfoliosByCategory } from "../hooks/usePortfolios";
import { PortfolioItem, MediaType } from "../types";
import { Input } from "@/components/ui/input";

interface CategoryPortfolioPageProps {
  categoryId: string;
}

const EASE = [0.16, 1, 0.3, 1] as const;

function isValidImageCover(url?: string | null): boolean {
  if (!url || !url.trim() || url === "null") return false;
  const lower = url.toLowerCase();
  if (
    lower.includes("youtube.com/") ||
    lower.includes("youtu.be/") ||
    lower.includes("vimeo.com/") ||
    lower.includes("drive.google.com/") ||
    lower.includes("instagram.com/") ||
    /\.(mp4|webm|ogg|mov|m4v)(\?|$)/i.test(lower) ||
    lower.includes("/video/upload/")
  ) {
    return false;
  }
  return true;
}

function getOptimizedImageUrl(url?: string | null, width = 960): string {
  if (!url || typeof url !== "string") return "/images/revo-hero-bg.jpg";
  if (!url.includes("cloudinary.com")) return url;
  const parts = url.split("/upload/");
  if (parts.length !== 2) return url;
  if (parts[1].startsWith("f_auto")) return url;
  return `${parts[0]}/upload/f_auto,q_auto,c_limit,w_${width}/${parts[1]}`;
}

function getOptimizedBackdropUrl(url?: string | null): string | null {
  if (!isValidImageCover(url)) return null;
  return getOptimizedImageUrl(url, 1400);
}

function useResponsiveGridColumns(): number {
  const [cols, setCols] = useState(3);

  useEffect(() => {
    const updateCols = () => {
      const w = window.innerWidth;
      if (w < 640) setCols(1);
      else if (w < 1024) setCols(2);
      else setCols(3);
    };
    updateCols();
    window.addEventListener("resize", updateCols);
    return () => window.removeEventListener("resize", updateCols);
  }, []);

  return cols;
}

export function CategoryPortfolioPage({ categoryId }: CategoryPortfolioPageProps) {
  const { data: categoriesData = [], isLoading: isLoadingCategories } = useAllCategories();
  const { data: projectsData = [], isLoading: isLoadingProjects } =
    usePublicPortfoliosByCategory(categoryId);

  const [searchQuery, setSearchQuery] = useState("");
  const [isShared, setIsShared] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [cardRatios, setCardRatios] = useState<Record<string, number>>({});

  useEffect(() => {
    setIsMounted(true);
    setSearchQuery("");
    setCardRatios({});
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [categoryId]);

  // Mouse spotlight (desktop only)
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { damping: 40, stiffness: 200, mass: 0.5 });
  const smoothY = useSpring(mouseY, { damping: 40, stiffness: 200, mass: 0.5 });

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) return;
    const handleMouseMove = (e: MouseEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
    };
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, [mouseX, mouseY]);

  const categories = useMemo(() => {
    const list = Array.isArray(categoriesData) ? categoriesData : [];
    return [...list]
      .map((cat: any) => ({
        ...cat,
        displayName: (cat.nameEn || cat.nameAr || "Collection").trim(),
      }))
      .sort((a: any, b: any) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  }, [categoriesData]);

  const currentCategory = useMemo(
    () =>
      categories.find(
        (cat: any) => cat.id && String(cat.id).toLowerCase() === categoryId.toLowerCase()
      ) || null,
    [categories, categoryId]
  );

  const projects: PortfolioItem[] = useMemo(() => {
    const list = Array.isArray(projectsData) ? projectsData : [];
    return [...list].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  }, [projectsData]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.captionEn?.toLowerCase().includes(q) ||
        p.captionAr?.toLowerCase().includes(q)
    );
  }, [projects, searchQuery]);

  const handleCardMeasure = useCallback((id: string, img: HTMLImageElement | null) => {
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    const ratio = img.naturalHeight / img.naturalWidth;
    setCardRatios((prev) => {
      if (prev[id] && Math.abs(prev[id] - ratio) < 0.01) return prev;
      return { ...prev, [id]: ratio };
    });
  }, []);

  // Shortest-column masonry so mixed vertical (9:16) & landscape (16:9) cards align cleanly with zero black bars
  const columnCount = useResponsiveGridColumns();
  const masonryColumns = useMemo(() => {
    const cols: Array<Array<{ project: PortfolioItem; globalIndex: number }>> = Array.from(
      { length: columnCount },
      () => []
    );
    const colHeights = Array(columnCount).fill(0);

    filteredProjects.forEach((project, globalIndex) => {
      const estimatedMediaRatio = cardRatios[project.id] || 1;
      let shortestCol = 0;
      for (let c = 1; c < columnCount; c++) {
        if (colHeights[c] < colHeights[shortestCol]) {
          shortestCol = c;
        }
      }
      cols[shortestCol].push({ project, globalIndex });
      colHeights[shortestCol] += estimatedMediaRatio + 0.32;
    });

    return cols;
  }, [filteredProjects, columnCount, cardRatios]);

  const handleShare = async () => {
    try {
      if (typeof window !== "undefined") {
        if (navigator.share) {
          await navigator.share({
            title: `${currentCategory?.displayName || "Portfolio"} | REVO`,
            url: window.location.href,
          });
        } else {
          await navigator.clipboard.writeText(window.location.href);
          setIsShared(true);
          setTimeout(() => setIsShared(false), 2000);
        }
      }
    } catch {
      // ignore
    }
  };

  if (isLoadingCategories && isLoadingProjects) {
    return (
      <div className="min-h-screen bg-[#050505] flex flex-col items-center justify-center text-white">
        <div className="relative w-12 h-12 flex items-center justify-center mb-4">
          <div className="w-12 h-12 border-2 border-white/10 border-t-[#C3143D] rounded-full animate-spin" />
          <Sparkles className="w-4 h-4 text-[#C3143D] absolute" />
        </div>
        <p className="text-white/40 text-xs uppercase tracking-[0.2em] font-sora font-semibold">
          Loading Collection...
        </p>
      </div>
    );
  }

  if (!isLoadingCategories && !currentCategory && projects.length === 0) {
    return (
      <div className="min-h-screen bg-[#050505] flex flex-col items-center justify-center text-white px-6 text-center">
        <div className="w-14 h-14 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-6 text-[#C3143D]">
          <Layers size={24} />
        </div>
        <h1 className="text-2xl sm:text-3xl font-sora font-extrabold mb-3">
          Category Not Found
        </h1>
        <p className="text-white/50 text-sm max-w-md mb-8 leading-relaxed">
          The requested portfolio category could not be found or has been moved.
        </p>
        <Link
          href="/portfolio"
          className="px-6 py-3 rounded-full bg-[#C3143D] hover:bg-white hover:text-black text-white font-semibold uppercase tracking-wider text-xs transition-all duration-300 inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft size={14} /> Back To All Categories
        </Link>
      </div>
    );
  }

  const categoryName = (
    currentCategory?.displayName ||
    projects[0]?.categoryNameEn ||
    projects[0]?.categoryNameAr ||
    "Portfolio Collection"
  ).trim();

  const backdropUrl = getOptimizedBackdropUrl(
    currentCategory?.imageUrl || projects[0]?.thumbnailUrl
  );

  return (
    <div className="relative bg-[#050505] min-h-screen selection:bg-[#C3143D] selection:text-white pb-28 overflow-x-hidden">
      {/* ── AMBIENT CATEGORY BACKDROP ── */}
      {backdropUrl && (
        <div className="absolute top-0 left-0 right-0 h-[560px] overflow-hidden pointer-events-none z-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={backdropUrl}
            alt={categoryName}
            className="w-full h-full object-cover opacity-20 filter blur-3xl scale-110"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#050505]/45 via-[#050505]/80 to-[#050505]" />
        </div>
      )}

      {/* ── MOUSE SPOTLIGHT (DESKTOP ONLY) ── */}
      {isMounted && (
        <motion.div
          style={{ left: smoothX, top: smoothY, x: "-50%", y: "-50%" }}
          className="hidden md:block fixed w-[800px] h-[800px] bg-[#C3143D]/10 rounded-full blur-[220px] pointer-events-none z-0"
        />
      )}

      {/* ── TOP BREADCRUMB ── */}
      <div className="relative z-10 max-w-[1400px] mx-auto px-6 pt-28 sm:pt-32 pb-4 flex items-center justify-between gap-4 border-b border-white/5">
        <Link
          href="/portfolio"
          className="inline-flex items-center gap-2 text-white/60 hover:text-white transition-colors text-xs uppercase tracking-wider font-semibold group cursor-pointer"
        >
          <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" />
          <span>All Categories</span>
        </Link>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.03] border border-white/10 text-[11px] font-semibold uppercase tracking-widest text-white/70">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C3143D] animate-pulse" />
            {categoryName}
          </div>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-[11px] font-semibold uppercase tracking-wider text-white/60 hover:text-white transition-colors cursor-pointer"
          >
            {isShared ? (
              <>
                <Check size={12} className="text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Share2 size={12} />
                <span className="hidden sm:inline">Share</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* ── COMPACT CATEGORY HEADER ── */}
      <div className="relative z-10 max-w-[1400px] mx-auto px-6 pt-8 pb-6">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: EASE }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-6"
        >
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C3143D]/10 border border-[#C3143D]/30 text-[#C3143D] text-[10px] font-bold tracking-[0.25em] uppercase mb-3">
              <Layers size={11} />
              Portfolio Category
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-5xl font-sora font-extrabold uppercase text-white tracking-tight leading-tight drop-shadow-md">
              {categoryName}
            </h1>

            <p className="text-white/55 text-sm sm:text-base font-light leading-relaxed mt-2 max-w-2xl">
              {projects.length > 0
                ? `Explore ${projects.length} curated ${projects.length === 1 ? "collection" : "collections"} in ${categoryName}. Select any project to open its full gallery.`
                : `Curated productions crafted for ${categoryName} by REVO Creative Studio.`}
            </p>
          </div>

          {projects.length > 1 && (
            <div className="relative w-full md:w-72 shrink-0">
              <Search
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/35 pointer-events-none"
                size={14}
              />
              <Input
                placeholder={`Search in ${categoryName}...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white/[0.03] hover:bg-white/[0.06] focus:bg-white/[0.08] border-white/10 text-white placeholder:text-white/35 pl-9 pr-8 h-9 rounded-full text-xs font-sora tracking-wide focus-visible:ring-[#C3143D] focus-visible:border-[#C3143D] transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white text-xs w-4 h-4 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Clear search"
                >
                  ✕
                </button>
              )}
            </div>
          )}
        </motion.div>

        {/* ── QUICK CATEGORY SWITCHER TABS ── */}
        {categories.length > 1 && (
          <div className="mt-8 border-b border-white/10 flex items-center gap-6 sm:gap-8 overflow-x-auto no-scrollbar scroll-smooth">
            {categories.map((cat: any) => {
              const isActive =
                cat.id && String(cat.id).toLowerCase() === categoryId.toLowerCase();
              const count = isActive
                ? isLoadingProjects
                  ? cat.portfolioItemsCount ?? 0
                  : projects.length
                : cat.portfolioItemsCount ?? 0;

              return (
                <Link
                  key={cat.id}
                  href={`/portfolio/category/${cat.id}`}
                  className="relative py-3.5 text-xs sm:text-[13px] font-sora uppercase tracking-[0.2em] transition-colors duration-300 whitespace-nowrap flex items-center gap-2 group shrink-0"
                >
                  <span
                    className={`transition-colors duration-300 ${
                      isActive
                        ? "text-white font-extrabold"
                        : "text-white/40 group-hover:text-white/80 font-semibold"
                    }`}
                  >
                    {cat.displayName}
                  </span>
                  <span
                    className={`text-[10px] font-mono transition-colors duration-300 ${
                      isActive
                        ? "text-[#C3143D] font-bold"
                        : "text-white/30 group-hover:text-white/60"
                    }`}
                  >
                    [{String(count).padStart(2, "0")}]
                  </span>

                  {isActive && (
                    <motion.div
                      layoutId="categorySwitcherUnderline"
                      className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#C3143D] shadow-[0_0_12px_rgba(195,20,61,0.9)]"
                      transition={{ type: "spring", stiffness: 400, damping: 32 }}
                    />
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* ── GROUPS / PORTFOLIOS MASONRY GRID (NATURAL ASPECT RATIO, ZERO BLACK BARS) ── */}
      <div className="relative z-10 max-w-[1400px] mx-auto px-6 pt-6">
        {isLoadingProjects ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
            {[...Array(3)].map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl md:rounded-[1.5rem] aspect-[3/4] bg-white/[0.03] border border-white/10 animate-pulse"
              />
            ))}
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="text-center py-20 px-6 rounded-3xl border border-white/10 bg-white/[0.02] max-w-2xl mx-auto mt-6">
            {searchQuery ? (
              <>
                <div className="w-14 h-14 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4 border border-white/10">
                  <Search className="w-6 h-6 text-white/40" />
                </div>
                <h3 className="text-xl font-sora font-bold text-white mb-2">
                  No matching projects
                </h3>
                <p className="text-white/45 text-sm max-w-sm mx-auto">
                  No projects in {categoryName} match &ldquo;{searchQuery}&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="mt-6 px-6 py-2.5 rounded-full bg-[#C3143D] text-white text-xs font-bold uppercase tracking-widest hover:scale-105 transition-all cursor-pointer shadow-[0_0_20px_rgba(195,20,61,0.4)]"
                >
                  Clear Search
                </button>
              </>
            ) : (
              <>
                <div className="w-14 h-14 rounded-full bg-[#C3143D]/10 flex items-center justify-center mx-auto mb-4 border border-[#C3143D]/30">
                  <Sparkles className="w-6 h-6 text-[#C3143D]" />
                </div>
                <h3 className="text-xl sm:text-2xl font-sora font-extrabold uppercase text-white mb-2">
                  {categoryName} Coming Soon
                </h3>
                <p className="text-white/50 text-sm max-w-md mx-auto leading-relaxed">
                  New galleries and productions for {categoryName} are currently being curated and will be published soon.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 mt-7">
                  <Link
                    href="/portfolio"
                    className="px-6 py-2.5 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/15 text-white text-xs font-sora font-bold uppercase tracking-wider transition-all inline-flex items-center gap-2"
                  >
                    <ArrowLeft size={13} />
                    <span>All Categories</span>
                  </Link>
                  <Link
                    href="/contact"
                    className="px-6 py-2.5 rounded-full bg-[#C3143D] hover:bg-[#d61745] text-white text-xs font-sora font-bold uppercase tracking-wider transition-all inline-flex items-center gap-2 shadow-[0_0_25px_rgba(195,20,61,0.4)]"
                  >
                    <span>Book a Shoot</span>
                    <ArrowUpRight size={13} />
                  </Link>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-14">
            <div
              className="grid gap-6 md:gap-8 items-start"
              style={{ gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))` }}
            >
              {masonryColumns.map((col, colIdx) => (
                <div key={`cat-col-${colIdx}`} className="flex flex-col gap-6 md:gap-8">
                  {col.map(({ project, globalIndex }) => {
                    const isVideo = project.thumbnailType === MediaType.Video;
                    const hasCover = isValidImageCover(project.thumbnailUrl);
                    const projectCaption = (
                      project.captionEn ||
                      project.captionAr ||
                      "Cinematic Project"
                    ).trim();

                    return (
                      <motion.div
                        key={project.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.45,
                          ease: EASE,
                          delay: Math.min(globalIndex * 0.04, 0.2),
                        }}
                      >
                        <Link
                          href={`/portfolio/${project.id}`}
                          className="block group"
                        >
                          <motion.div
                            whileHover={{ y: -6 }}
                            transition={{ duration: 0.35, ease: EASE }}
                            className="relative rounded-2xl md:rounded-[1.5rem] overflow-hidden border border-white/10 hover:border-[#C3143D]/70 transition-all duration-500 shadow-[0_15px_40px_rgba(0,0,0,0.75)] hover:shadow-[0_24px_55px_rgba(195,20,61,0.28)] bg-[#0b0b0b] cursor-pointer flex flex-col"
                          >
                            {/* Natural-Ratio Media Stage (Zero Black Bars, Zero Cropping) */}
                            <div
                              className={`relative w-full overflow-hidden bg-black ${
                                !hasCover && isVideo ? "aspect-video" : ""
                              }`}
                            >
                              {hasCover ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={getOptimizedImageUrl(project.thumbnailUrl!, 960)}
                                  alt={projectCaption}
                                  loading={globalIndex < 6 ? "eager" : "lazy"}
                                  ref={(el) => {
                                    if (el?.complete && el.naturalWidth) {
                                      handleCardMeasure(project.id, el);
                                    }
                                  }}
                                  onLoad={(e) =>
                                    handleCardMeasure(project.id, e.currentTarget)
                                  }
                                  className="w-full h-auto block object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                                />
                              ) : isVideo ? (
                                <div className="w-full h-full bg-black" />
                              ) : (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={getOptimizedImageUrl(
                                    currentCategory?.imageUrl || "/images/revo-hero-bg.jpg",
                                    960
                                  )}
                                  alt={projectCaption}
                                  loading={globalIndex < 6 ? "eager" : "lazy"}
                                  ref={(el) => {
                                    if (el?.complete && el.naturalWidth) {
                                      handleCardMeasure(project.id, el);
                                    }
                                  }}
                                  onLoad={(e) =>
                                    handleCardMeasure(project.id, e.currentTarget)
                                  }
                                  className="w-full h-auto block object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                                />
                              )}

                              {/* Top readability gradient */}
                              <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/70 via-black/20 to-transparent pointer-events-none" />
                              {/* Subtle crimson hover tint */}
                              <div className="absolute inset-0 bg-gradient-to-tr from-[#C3143D]/20 via-transparent to-white/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

                              {/* Top Bar: Media Type Pill & Index */}
                              <div className="absolute top-4 left-4 right-4 z-10 flex items-center justify-between pointer-events-none">
                                <div className="px-3 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-white/95 text-[10px] font-bold tracking-widest uppercase flex items-center gap-1.5 shadow-lg group-hover:border-[#C3143D]/50 transition-colors">
                                  {isVideo ? (
                                    <>
                                      <Film size={11} className="text-[#C3143D]" />
                                      <span>Film</span>
                                    </>
                                  ) : (
                                    <>
                                      <Images size={11} className="text-[#C3143D]" />
                                      <span>Gallery</span>
                                    </>
                                  )}
                                </div>
                                <span className="text-white/75 font-sora font-extrabold text-xs tracking-wider px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/10">
                                  {String(globalIndex + 1).padStart(2, "0")}
                                </span>
                              </div>

                              {/* Center Play Button for Video Items */}
                              {isVideo && (
                                <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
                                  <div className="w-14 h-14 rounded-full bg-[#C3143D] text-white flex items-center justify-center shadow-[0_0_30px_rgba(195,20,61,0.6)] group-hover:scale-110 transition-transform duration-300">
                                    <Play size={22} className="fill-current ml-0.5" />
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Clean Card Footer (Never collides with Play button or image) */}
                            <div className="p-5 sm:p-6 bg-gradient-to-b from-[#111111] to-[#080808] border-t border-white/10 flex flex-col gap-3">
                              <h3 className="text-lg sm:text-xl font-sora font-extrabold text-white tracking-tight group-hover:text-red-100 transition-colors leading-snug">
                                {projectCaption}
                              </h3>

                              <div className="pt-3 border-t border-white/10 flex items-center justify-between">
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#C3143D] group-hover:text-red-300 transition-colors">
                                  {isVideo ? "Watch Film" : "Open Gallery"}
                                </span>
                                <div className="w-8 h-8 rounded-full bg-white/10 group-hover:bg-[#C3143D] flex items-center justify-center transition-colors">
                                  <ArrowUpRight
                                    size={14}
                                    className="text-white group-hover:rotate-45 transition-transform duration-300"
                                  />
                                </div>
                              </div>
                            </div>

                            {/* Hover Sheen */}
                            <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent transition-transform duration-1000 pointer-events-none" />
                          </motion.div>
                        </Link>
                      </motion.div>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Footer Summary & Back Link */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-10 border-t border-white/10">
              <div className="text-xs text-white/40 tracking-wider uppercase font-semibold">
                Showing{" "}
                <span className="text-white font-bold">
                  {filteredProjects.length}
                </span>{" "}
                {filteredProjects.length === 1 ? "Project" : "Projects"} in{" "}
                <span className="text-white/80 font-bold">{categoryName}</span>
              </div>

              <Link
                href="/portfolio"
                className="inline-flex items-center gap-2 text-xs font-sora font-semibold uppercase tracking-wider text-white/55 hover:text-white transition-colors group"
              >
                <ArrowLeft size={13} className="group-hover:-translate-x-1 transition-transform" />
                <span>Browse All Categories</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
