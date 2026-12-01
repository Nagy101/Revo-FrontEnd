"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  Play,
  ArrowUpRight,
  Search,
  Sparkles,
  ArrowDown,
  Flame,
  Layers,
  Images,
} from "lucide-react";
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useMotionValue,
  useSpring,
} from "framer-motion";
import { usePublicPortfolios } from "../hooks/usePortfolios";
import { PortfolioItem, MediaType } from "../types";
import { useAllCategories } from "@/features/categories/hooks/useCategories";
import { Input } from "@/components/ui/input";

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

function MarqueeStrip() {
  const marqueeItems = [
    "Stadium Concerts",
    "Cinematic Films",
    "Live Event Production",
    "Artist Visuals",
    "Commercial Campaigns",
    "Sound & Color Finishing",
    "REVO Showreel Suite",
  ];

  return (
    <div className="relative py-4 bg-[#080808] border-y border-white/10 overflow-hidden select-none z-10" dir="ltr">
      <div className="absolute inset-0 bg-gradient-to-r from-[#050505] via-transparent to-[#050505] z-10 pointer-events-none" />
      <motion.div
        animate={{ x: [0, -1400] }}
        transition={{ repeat: Infinity, duration: 28, ease: "linear" }}
        className="flex items-center gap-8 whitespace-nowrap text-xs md:text-sm font-sora font-extrabold uppercase tracking-[0.3em] text-white/40"
      >
        {[...Array(6)].map((_, i) => (
          <div key={i} className="flex items-center gap-8 shrink-0">
            {marqueeItems.map((item, idx) => (
              <span key={idx} className="flex items-center gap-8">
                <span
                  className={
                    idx === 6
                      ? "text-[#C3143D] font-bold"
                      : idx % 2 === 0
                        ? "text-white"
                        : "text-white/80"
                  }
                >
                  {item}
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#C3143D]" />
              </span>
            ))}
          </div>
        ))}
      </motion.div>
    </div>
  );
}

export function PortfolioListingPage() {
  const { data: portfolios = [], isLoading: isLoadingPortfolios } = usePublicPortfolios();
  const { data: categoriesData = [], isLoading: isLoadingCategories } = useAllCategories();

  const categories = useMemo(
    () => (Array.isArray(categoriesData) ? categoriesData : []),
    [categoriesData]
  );
  const rawProjects: PortfolioItem[] = useMemo(
    () => (Array.isArray(portfolios) ? portfolios : []),
    [portfolios]
  );

  // Enrich & sort all categories by orderIndex, preserving uploaded cover images
  const enrichedCategories = useMemo(() => {
    return categories
      .map((cat: any) => {
        const categoryProjects = rawProjects
          .filter(
            (p) =>
              p.categoryId &&
              cat.id &&
              p.categoryId.toLowerCase() === String(cat.id).toLowerCase()
          )
          .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));

        const count = isLoadingPortfolios
          ? cat.portfolioItemsCount ?? categoryProjects.length
          : categoryProjects.length;

        // Primary cover: Category uploaded image -> fallback to first valid project thumbnail -> fallback hero bg
        const fallbackProjectCover = categoryProjects.find((p) =>
          isValidImageCover(p.thumbnailUrl)
        )?.thumbnailUrl;

        const coverImage = isValidImageCover(cat.imageUrl)
          ? cat.imageUrl
          : fallbackProjectCover || "/images/revo-hero-bg.jpg";

        return {
          ...cat,
          nameEn: (cat.nameEn || "").trim(),
          displayName: (cat.nameEn || cat.nameAr || "Collection").trim(),
          count,
          coverImage,
        };
      })
      .sort((a: any, b: any) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  }, [categories, rawProjects, isLoadingPortfolios]);

  const [searchQuery, setSearchQuery] = useState("");
  const [isMounted, setIsMounted] = useState(false);
  const [categoryRatios, setCategoryRatios] = useState<Record<string, number>>({});

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const handleCategoryMeasure = useCallback((id: string, img: HTMLImageElement | null) => {
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    const ratio = img.naturalHeight / img.naturalWidth;
    setCategoryRatios((prev) => {
      if (prev[id] && Math.abs(prev[id] - ratio) < 0.01) return prev;
      return { ...prev, [id]: ratio };
    });
  }, []);

  const columnCount = useResponsiveGridColumns();
  const categoryMasonryColumns = useMemo(() => {
    const cols: Array<Array<{ cat: any; globalIndex: number }>> = Array.from(
      { length: columnCount },
      () => []
    );
    const colHeights = Array(columnCount).fill(0);

    enrichedCategories.forEach((cat: any, globalIndex: number) => {
      const estimatedMediaRatio = categoryRatios[cat.id] || 0.9;
      let shortestCol = 0;
      for (let c = 1; c < columnCount; c++) {
        if (colHeights[c] < colHeights[shortestCol]) {
          shortestCol = c;
        }
      }
      cols[shortestCol].push({ cat, globalIndex });
      colHeights[shortestCol] += estimatedMediaRatio + 0.34;
    });

    return cols;
  }, [enrichedCategories, columnCount, categoryRatios]);

  const projectsRef = useRef<HTMLDivElement>(null);

  // Window scroll Parallax
  const { scrollY } = useScroll();
  const heroY = useTransform(scrollY, [0, 800], ["0%", "30%"]);
  const heroOpacity = useTransform(scrollY, [0, 600], [1, 0]);
  const heroScale = useTransform(scrollY, [0, 800], [1, 1.08]);

  // Mouse Tracking for Global Ambient Spotlight
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const mousePixelX = useMotionValue(0);
  const mousePixelY = useMotionValue(0);

  const smoothPixelX = useSpring(mousePixelX, { damping: 40, stiffness: 150, mass: 0.5 });
  const smoothPixelY = useSpring(mousePixelY, { damping: 40, stiffness: 150, mass: 0.5 });

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) return;
    const handleMouseMove = (e: MouseEvent) => {
      mouseX.set((e.clientX / window.innerWidth) * 2 - 1);
      mouseY.set((e.clientY / window.innerHeight) * 2 - 1);
      mousePixelX.set(e.clientX);
      mousePixelY.set(e.clientY);
    };
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, [mouseX, mouseY, mousePixelX, mousePixelY]);

  const spotlightX = useTransform(smoothPixelX, (x) => x - 800);
  const spotlightY = useTransform(smoothPixelY, (y) => y - 800);

  const handleScrollToCategories = () => {
    if (projectsRef.current) {
      const y =
        projectsRef.current.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  };

  // Search filtering (matches categories + individual projects across all categories)
  const trimmedQuery = searchQuery.trim().toLowerCase();
  const isSearching = trimmedQuery.length > 0;

  const matchingCategories = useMemo(() => {
    if (!isSearching) return enrichedCategories;
    return enrichedCategories.filter(
      (cat: any) =>
        cat.displayName.toLowerCase().includes(trimmedQuery) ||
        (cat.nameAr || "").toLowerCase().includes(trimmedQuery)
    );
  }, [enrichedCategories, isSearching, trimmedQuery]);

  const matchingProjects = useMemo(() => {
    if (!isSearching) return [];
    return [...rawProjects]
      .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
      .filter(
        (p) =>
          p.captionEn?.toLowerCase().includes(trimmedQuery) ||
          p.captionAr?.toLowerCase().includes(trimmedQuery) ||
          p.categoryNameEn?.toLowerCase().includes(trimmedQuery) ||
          p.categoryNameAr?.toLowerCase().includes(trimmedQuery)
      );
  }, [rawProjects, isSearching, trimmedQuery]);

  return (
    <div className="min-h-screen bg-[#050505]">
      {/* ─── HERO SECTION ─── */}
      <section className="relative w-full min-h-screen pt-16 sm:pt-20 md:pt-20 pb-6 md:pb-0 flex items-center justify-center overflow-hidden bg-[#050505]">
        <motion.div
          style={{ y: heroY, scale: heroScale }}
          className="absolute inset-0 z-0 origin-top will-change-transform"
        >
          <img
            src="/images/revo-hero-bg.jpg"
            alt="REVO Portfolio Background"
            className="w-full h-full object-cover object-bottom opacity-85"
          />
          <div className="absolute inset-0 bg-black/35" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#050505]/80 via-transparent to-[#050505]/60" />
        </motion.div>

        {isMounted && (
          <motion.div
            className="hidden md:block fixed top-0 left-0 w-[1600px] h-[1600px] rounded-full pointer-events-none z-0 will-change-transform"
            style={{
              background:
                "radial-gradient(circle, rgba(195, 20, 61, 0.15) 0%, transparent 60%)",
              x: spotlightX,
              y: spotlightY,
            }}
          />
        )}

        <div
          className="absolute inset-0 z-0 opacity-[0.02] pointer-events-none"
          style={{ backgroundImage: 'url("/images/noise.png")' }}
        />

        <motion.div
          style={{ opacity: heroOpacity }}
          className="relative z-10 w-full max-w-4xl mx-auto px-5 sm:px-6 flex flex-col items-center justify-center text-center"
        >
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease: EASE, delay: 0.2 }}
            className="flex items-center gap-3 mb-2.5 md:mb-4"
          >
            <div className="w-8 md:w-14 h-[1px] bg-gradient-to-r from-transparent to-[#C3143D]" />
            <span className="flex items-center gap-2 text-white/90 text-xs md:text-sm font-semibold tracking-[0.3em] uppercase drop-shadow">
              <Sparkles className="w-3.5 h-3.5 text-[#C3143D]" /> REVO SHOWCASE ARCHIVE
            </span>
            <div className="w-8 md:w-14 h-[1px] bg-gradient-to-l from-transparent to-[#C3143D]" />
          </motion.div>

          <div className="flex flex-col items-center text-center">
            <div className="overflow-hidden pb-1">
              <motion.h1
                initial={{ y: "100%", opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 1.2, ease: EASE, delay: 0.3 }}
                className="text-3xl sm:text-4xl md:text-5xl lg:text-[3.5rem] font-sora font-black uppercase tracking-tight text-white leading-[1.05] drop-shadow-2xl whitespace-nowrap"
              >
                Less Talk.
              </motion.h1>
            </div>

            <div className="flex items-center justify-center gap-3 md:gap-5 overflow-hidden w-full mt-0.5">
              <motion.div
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 1 }}
                transition={{ duration: 1.2, ease: EASE, delay: 0.6 }}
                className="hidden md:block flex-1 h-[2px] bg-gradient-to-r from-transparent via-white/20 to-white/50 origin-right max-w-[80px]"
              />
              <motion.div
                initial={{ y: "100%", opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 1.2, ease: EASE, delay: 0.4 }}
                className="relative whitespace-nowrap"
              >
                <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-[3.5rem] font-serif italic leading-[1.05] text-transparent bg-clip-text bg-gradient-to-r from-white via-red-200 to-[#C3143D] pr-2 drop-shadow-2xl">
                  More Showreel.
                </h1>
                <h1 className="absolute inset-0 text-3xl sm:text-4xl md:text-5xl lg:text-[3.5rem] font-serif italic leading-[1.05] text-[#C3143D] opacity-25 blur-2xl pointer-events-none">
                  More Showreel.
                </h1>
              </motion.div>
              <motion.div
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 1 }}
                transition={{ duration: 1.2, ease: EASE, delay: 0.6 }}
                className="hidden md:block flex-1 h-[2px] bg-gradient-to-l from-transparent via-[#C3143D]/50 to-[#C3143D] origin-left max-w-[80px]"
              />
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease: EASE, delay: 0.7 }}
            className="max-w-2xl text-center space-y-2 mt-2.5 md:mt-3.5 leading-relaxed [text-shadow:_0_1px_12px_rgba(0,0,0,0.8)]"
          >
            <p className="text-white/95 text-xs sm:text-sm md:text-base font-normal">
              A look at the moments we’ve captured, the stories we’ve shaped, and the ideas we’ve brought to life.
            </p>
            <p className="text-white/75 text-xs sm:text-sm font-light">
              From high-energy events to brand campaigns and cinematic films, explore the work that brings the REVO creative spirit to the screen.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease: EASE, delay: 0.8 }}
            className="flex items-center gap-3 mt-2.5 text-red-200/90 font-serif italic text-xs sm:text-sm tracking-wide [text-shadow:_0_1px_10px_rgba(0,0,0,0.8)]"
          >
            <span className="w-6 h-px bg-gradient-to-r from-transparent to-[#C3143D]" />
            <span>“Every project has a story. Here are some of ours.”</span>
            <span className="w-6 h-px bg-gradient-to-l from-transparent to-[#C3143D]" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease: EASE, delay: 0.9 }}
            className="flex flex-row items-center gap-3.5 md:gap-4 mt-4 md:mt-5"
          >
            <button
              type="button"
              onClick={handleScrollToCategories}
              className="group relative px-6 py-2.5 md:px-7 md:py-3 bg-[#C3143D] text-white overflow-hidden rounded-full font-semibold tracking-widest uppercase text-xs md:text-sm shadow-[0_0_25px_rgba(195,20,61,0.4)] hover:shadow-[0_0_45px_rgba(195,20,61,0.6)] hover:scale-105 transition-all duration-300 inline-flex items-center justify-center cursor-pointer"
            >
              <div className="absolute inset-0 w-full h-full bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-cinematic" />
              <span className="relative flex items-center gap-2">
                Explore Categories{" "}
                <ArrowDown size={14} className="group-hover:translate-y-0.5 transition-transform" />
              </span>
            </button>

            <Link
              href="/contact"
              className="group px-6 py-2.5 md:px-7 md:py-3 bg-black/40 backdrop-blur-md text-white border border-white/20 rounded-full font-semibold tracking-widest uppercase text-xs md:text-sm hover:border-white hover:bg-white/10 hover:scale-105 transition-all duration-300 inline-flex items-center justify-center cursor-pointer"
            >
              Let&apos;s Talk <ArrowUpRight size={14} className="ml-1" />
            </Link>
          </motion.div>

          {/* ── CINEMATIC SHOWCASE CARDS DUO ── */}
          <motion.div
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease: EASE, delay: 1 }}
            className="flex flex-row items-center justify-center gap-4 sm:gap-6 mt-4 sm:mt-5 w-full max-w-xl mx-auto z-20"
          >
            <div
              onClick={handleScrollToCategories}
              className="cursor-pointer h-[150px] sm:h-[175px] md:h-[195px] aspect-[16/10]"
            >
              <motion.div
                whileHover={{ scale: 1.05, y: -5 }}
                className="group relative w-full h-full rounded-2xl p-1.5 bg-black/50 backdrop-blur-xl border border-white/15 shadow-[0_12px_30px_rgba(0,0,0,0.6),0_0_20px_rgba(195,20,61,0.2)] hover:border-[#C3143D]/70 hover:shadow-[0_20px_50px_rgba(195,20,61,0.5)] transition-all duration-300 -rotate-1 hover:rotate-0"
              >
                <div className="relative w-full h-full rounded-xl overflow-hidden">
                  <img
                    src="/images/revo-portfolio-card1.jpg"
                    alt="Live Concert Duo"
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent pointer-events-none" />

                  <div className="absolute bottom-1.5 left-2.5 right-2.5 flex items-center justify-between text-white">
                    <p className="text-[11px] sm:text-xs font-bold truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                      Stage Vocals
                    </p>
                    <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center group-hover:bg-[#C3143D] transition-colors shrink-0">
                      <Play size={7} className="fill-current text-white translate-x-0.5" />
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>

            <div
              onClick={handleScrollToCategories}
              className="cursor-pointer h-[150px] sm:h-[175px] md:h-[195px] aspect-[2/3]"
            >
              <motion.div
                whileHover={{ scale: 1.05, y: -5 }}
                className="group relative w-full h-full rounded-2xl p-1.5 bg-black/50 backdrop-blur-xl border border-white/15 shadow-[0_12px_30px_rgba(0,0,0,0.6),0_0_20px_rgba(195,20,61,0.2)] hover:border-[#C3143D]/70 hover:shadow-[0_20px_50px_rgba(195,20,61,0.5)] transition-all duration-300 rotate-1 hover:rotate-0"
              >
                <div className="relative w-full h-full rounded-xl overflow-hidden">
                  <img
                    src="/images/revo-portfolio-card2.jpg"
                    alt="Live Guitar Solo"
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent pointer-events-none" />

                  <div className="absolute bottom-1.5 left-2.5 right-2.5 flex items-center justify-between text-white">
                    <p className="text-[11px] sm:text-xs font-bold truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                      Solo Energy
                    </p>
                    <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center group-hover:bg-[#C3143D] transition-colors shrink-0">
                      <Play size={7} className="fill-current text-white translate-x-0.5" />
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </motion.div>

        {/* ── ROTATING BADGE ── */}
        <motion.div
          onClick={handleScrollToCategories}
          role="button"
          tabIndex={0}
          aria-label="Scroll to categories"
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.5, delay: 1.2, ease: EASE }}
          className="absolute bottom-16 right-6 md:bottom-20 md:right-8 w-24 h-24 md:w-28 md:h-28 hidden lg:flex items-center justify-center cursor-pointer group z-20 select-none"
        >
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
            className="absolute inset-0 flex items-center justify-center opacity-50 group-hover:opacity-100 group-hover:scale-105 transition-all duration-700 pointer-events-none"
          >
            <svg
              viewBox="0 0 100 100"
              className="w-full h-full text-white fill-current"
            >
              <path
                id="circlePathPort"
                d="M 50, 50 m -36, 0 a 36,36 0 1,1 72,0 a 36,36 0 1,1 -72,0"
                fill="none"
              />
              <text className="text-[10px] uppercase font-bold tracking-[0.25em]">
                <textPath href="#circlePathPort" startOffset="0%">
                  ★ REVO PORTFOLIO ARCHIVE ★ CREATIVE EXCELLENCE
                </textPath>
              </text>
            </svg>
          </motion.div>

          <div className="relative z-10 w-9 h-9 rounded-full bg-white/5 border border-white/20 backdrop-blur-md flex items-center justify-center group-hover:bg-[#C3143D] group-hover:border-[#C3143D] group-hover:scale-110 transition-all duration-300">
            <ArrowDown
              size={14}
              className="text-white group-hover:translate-y-0.5 transition-transform"
            />
          </div>
        </motion.div>

        <div className="absolute bottom-0 left-0 right-0 h-40 bg-gradient-to-t from-[#050505] to-transparent z-20 pointer-events-none" />
      </section>

      {/* ─── MARQUEE ─── */}
      <MarqueeStrip />

      {/* ─── PORTFOLIO CATEGORIES SECTION ─── */}
      <div
        id="portfolio-grid"
        ref={projectsRef}
        className="max-w-[1400px] mx-auto px-6 pt-20 pb-10 relative z-10 scroll-mt-20"
      >
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-6"
        >
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/[0.03] border border-white/10 mb-3">
              <Flame className="w-3.5 h-3.5 text-[#C3143D]" />
              <span className="text-[#C3143D] text-[11px] font-bold tracking-[0.3em] uppercase">
                Portfolio Categories
              </span>
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-sora font-extrabold text-white tracking-tight uppercase">
              Signature{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-red-200 to-[#C3143D]">
                Collections.
              </span>
            </h2>
          </div>

          <p className="text-white/50 max-w-md text-sm font-light leading-relaxed">
            Explore our work organized by category. Choose any category to browse its curated events, shoots, and full photo galleries.
          </p>
        </motion.div>

        {/* Summary & Minimalist Search Bar */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-10 pb-6 border-b border-white/10"
        >
          <div className="flex items-center gap-3 text-xs font-sora uppercase tracking-[0.2em] text-white/50">
            <Layers size={14} className="text-[#C3143D]" />
            <span>
              <strong className="text-white font-bold">
                {String(enrichedCategories.length).padStart(2, "0")}
              </strong>{" "}
              Categories
            </span>
            <span className="text-white/20">·</span>
            <span>
              <strong className="text-white font-bold">
                {String(rawProjects.length).padStart(2, "0")}
              </strong>{" "}
              Projects
            </span>
          </div>

          <div className="relative w-full sm:w-72 shrink-0">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/35 pointer-events-none"
              size={14}
            />
            <Input
              placeholder="Search categories or projects..."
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
        </motion.div>
      </div>

      {/* ── CATEGORIES GRID (AND SEARCH RESULTS) ── */}
      <div className="max-w-[1400px] mx-auto px-6 pb-24 relative z-10">
        {isLoadingCategories ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
            {[...Array(6)].map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl md:rounded-[1.75rem] aspect-[4/3] sm:aspect-[5/4] bg-white/[0.03] border border-white/10 animate-pulse"
              />
            ))}
          </div>
        ) : !isSearching ? (
          enrichedCategories.length === 0 ? (
            <div className="text-center py-24 rounded-3xl border border-white/5 bg-white/[0.01]">
              <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4 border border-white/10">
                <Sparkles className="w-6 h-6 text-white/40" />
              </div>
              <h3 className="text-xl font-sora font-bold text-white mb-2">
                No categories available yet
              </h3>
              <p className="text-white/40 text-sm max-w-sm mx-auto">
                Our portfolio collections are being curated and will appear here soon.
              </p>
            </div>
          ) : (
            <div className="space-y-16">
              <div
                className="grid gap-6 md:gap-8 items-start"
                style={{ gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))` }}
              >
                {categoryMasonryColumns.map((col, colIdx) => (
                  <div key={`cat-hub-col-${colIdx}`} className="flex flex-col gap-6 md:gap-8">
                    {col.map(({ cat, globalIndex }) => (
                      <motion.div
                        key={cat.id}
                        initial={{ opacity: 0, y: 24 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-40px" }}
                        transition={{
                          duration: 0.5,
                          ease: EASE,
                          delay: Math.min(globalIndex * 0.04, 0.2),
                        }}
                      >
                        <Link
                          href={`/portfolio/category/${cat.id}`}
                          className="block group"
                        >
                          <motion.div
                            whileHover={{ y: -6 }}
                            transition={{ duration: 0.35, ease: EASE }}
                            className="relative rounded-2xl md:rounded-[1.5rem] overflow-hidden border border-white/10 hover:border-[#C3143D]/70 transition-all duration-500 shadow-[0_15px_40px_rgba(0,0,0,0.75)] hover:shadow-[0_24px_55px_rgba(195,20,61,0.28)] bg-[#0b0b0b] cursor-pointer flex flex-col"
                          >
                            {/* Natural-Ratio Category Cover Image (Zero Cropping, Zero Black Bars) */}
                            <div className="relative w-full overflow-hidden bg-black">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={getOptimizedImageUrl(cat.coverImage, 960)}
                                alt={cat.displayName}
                                loading={globalIndex < 6 ? "eager" : "lazy"}
                                ref={(el) => {
                                  if (el?.complete && el.naturalWidth) {
                                    handleCategoryMeasure(cat.id, el);
                                  }
                                }}
                                onLoad={(e) =>
                                  handleCategoryMeasure(cat.id, e.currentTarget)
                                }
                                className="w-full h-auto block object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                              />

                              {/* Subtle top readability scrim */}
                              <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/70 via-black/20 to-transparent pointer-events-none" />
                              {/* Subtle crimson hover tint */}
                              <div className="absolute inset-0 bg-gradient-to-tr from-[#C3143D]/20 via-transparent to-white/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

                              {/* Top Bar: Project Count Badge & Index */}
                              <div className="absolute top-4 left-4 right-4 z-10 flex items-center justify-between pointer-events-none">
                                <div className="px-3 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-white/95 text-[10px] font-bold tracking-widest uppercase flex items-center gap-1.5 shadow-lg group-hover:border-[#C3143D]/50 transition-colors">
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      cat.count > 0
                                        ? "bg-[#C3143D] animate-pulse shadow-[0_0_8px_#C3143D]"
                                        : "bg-white/40"
                                    }`}
                                  />
                                  {cat.count > 0
                                    ? `${cat.count} ${cat.count === 1 ? "Project" : "Projects"}`
                                    : "Coming Soon"}
                                </div>
                                <span className="text-white/75 font-sora font-extrabold text-xs tracking-wider px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/10">
                                  {String(globalIndex + 1).padStart(2, "0")}
                                </span>
                              </div>
                            </div>

                            {/* Clean Card Footer: Category Title & Explore CTA */}
                            <div className="p-5 sm:p-6 bg-gradient-to-b from-[#111111] to-[#080808] border-t border-white/10 flex flex-col gap-3">
                              <h3 className="text-xl sm:text-2xl font-sora font-extrabold uppercase text-white tracking-tight group-hover:text-red-100 transition-colors leading-tight">
                                {cat.displayName}
                              </h3>

                              <div className="pt-3 border-t border-white/10 flex items-center justify-between">
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#C3143D] group-hover:text-red-300 transition-colors">
                                  {cat.count > 0 ? "Explore Category" : "View Category"}
                                </span>
                                <div className="w-8 h-8 rounded-full bg-white/10 group-hover:bg-[#C3143D] flex items-center justify-center transition-colors">
                                  <ArrowUpRight
                                    size={14}
                                    className="text-white group-hover:rotate-45 transition-transform duration-300"
                                  />
                                </div>
                              </div>
                            </div>

                            {/* Hover Light Sheen */}
                            <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent transition-transform duration-1000 pointer-events-none" />
                          </motion.div>
                        </Link>
                      </motion.div>
                    ))}
                  </div>
                ))}
              </div>

              {/* Footer Count */}
              <div className="flex items-center justify-center pt-10 border-t border-white/10">
                <div className="text-xs text-white/40 tracking-wider uppercase font-semibold">
                  Showing{" "}
                  <span className="text-white font-bold">
                    {enrichedCategories.length}
                  </span>{" "}
                  Portfolio Categories
                </div>
              </div>
            </div>
          )
        ) : (
          /* ── SEARCH RESULTS VIEW (MATCHING CATEGORIES + PROJECTS) ── */
          <div className="space-y-14">
            {matchingCategories.length === 0 && matchingProjects.length === 0 ? (
              <div className="text-center py-24 rounded-3xl border border-white/5 bg-white/[0.01]">
                <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4 border border-white/10">
                  <Search className="w-6 h-6 text-white/40" />
                </div>
                <h3 className="text-xl font-sora font-bold text-white mb-2">
                  No results found
                </h3>
                <p className="text-white/40 text-sm max-w-sm mx-auto">
                  No categories or projects match &ldquo;{searchQuery}&rdquo;. Try a different keyword.
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="mt-6 px-6 py-2.5 rounded-full bg-[#C3143D] text-white text-xs font-bold uppercase tracking-widest hover:scale-105 transition-all cursor-pointer shadow-[0_0_20px_rgba(195,20,61,0.4)]"
                >
                  Clear Search
                </button>
              </div>
            ) : (
              <>
                {matchingCategories.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2.5 mb-6">
                      <Layers size={14} className="text-[#C3143D]" />
                      <h3 className="text-xs font-sora font-bold uppercase tracking-[0.25em] text-white/70">
                        Matching Categories ({matchingCategories.length})
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8 items-start">
                      {matchingCategories.map((cat: any, index: number) => (
                        <Link
                          key={cat.id}
                          href={`/portfolio/category/${cat.id}`}
                          className="block group"
                        >
                          <div className="relative rounded-2xl overflow-hidden border border-white/10 hover:border-[#C3143D]/70 transition-all duration-500 shadow-[0_15px_35px_rgba(0,0,0,0.7)] bg-[#0b0b0b] flex flex-col">
                            <div className="relative w-full overflow-hidden bg-black">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={getOptimizedImageUrl(cat.coverImage, 960)}
                                alt={cat.displayName}
                                loading="lazy"
                                className="w-full h-auto block object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                              />
                              <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/70 via-black/20 to-transparent pointer-events-none" />
                              <div className="absolute top-4 left-4 right-4 z-10 flex items-center justify-between pointer-events-none">
                                <div className="px-3 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-white/95 text-[10px] font-bold tracking-widest uppercase flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#C3143D]" />
                                  {cat.count > 0
                                    ? `${cat.count} ${cat.count === 1 ? "Project" : "Projects"}`
                                    : "Coming Soon"}
                                </div>
                                <span className="text-white/75 font-sora font-extrabold text-xs px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/10">
                                  {String(index + 1).padStart(2, "0")}
                                </span>
                              </div>
                            </div>

                            <div className="p-5 bg-gradient-to-b from-[#111111] to-[#080808] border-t border-white/10 flex items-center justify-between gap-3">
                              <h4 className="text-xl font-sora font-extrabold uppercase text-white tracking-tight">
                                {cat.displayName}
                              </h4>
                              <div className="w-8 h-8 rounded-full bg-white/10 group-hover:bg-[#C3143D] flex items-center justify-center transition-colors shrink-0">
                                <ArrowUpRight size={14} className="text-white" />
                              </div>
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {matchingProjects.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2.5 mb-6">
                      <Images size={14} className="text-[#C3143D]" />
                      <h3 className="text-xs font-sora font-bold uppercase tracking-[0.25em] text-white/70">
                        Matching Projects ({matchingProjects.length})
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8 items-start">
                      <AnimatePresence mode="popLayout">
                        {matchingProjects.map((project, index) => {
                          const category = categories.find(
                            (c: any) => c.id === project.categoryId
                          );
                          const categoryTitle = (
                            project.categoryNameEn ||
                            category?.nameEn ||
                            project.categoryNameAr ||
                            category?.nameAr ||
                            "Portfolio"
                          ).trim();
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
                              layout
                              initial={{ opacity: 0, y: 20 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.95 }}
                              transition={{ duration: 0.4, ease: EASE }}
                            >
                              <Link
                                href={`/portfolio/${project.id}`}
                                className="block group"
                              >
                                <div className="relative rounded-2xl overflow-hidden border border-white/10 hover:border-[#C3143D]/60 transition-all duration-500 shadow-[0_15px_40px_rgba(0,0,0,0.7)] bg-[#0b0b0b] cursor-pointer flex flex-col">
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
                                        loading="lazy"
                                        className="w-full h-auto block object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                                      />
                                    ) : isVideo ? (
                                      <div className="w-full h-full bg-black" />
                                    ) : (
                                      /* eslint-disable-next-line @next/next/no-img-element */
                                      <img
                                        src="/images/revo-hero-bg.jpg"
                                        alt={projectCaption}
                                        loading="lazy"
                                        className="w-full h-auto block object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                                      />
                                    )}
                                    <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/70 via-black/20 to-transparent pointer-events-none" />

                                    {isVideo && (
                                      <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
                                        <div className="w-14 h-14 rounded-full bg-[#C3143D] text-white flex items-center justify-center shadow-[0_0_30px_rgba(195,20,61,0.55)] group-hover:scale-110 transition-transform duration-300">
                                          <Play size={22} className="fill-current ml-0.5" />
                                        </div>
                                      </div>
                                    )}

                                    <div className="absolute top-4 left-4 right-4 z-10 flex items-center justify-between pointer-events-none">
                                      <div className="px-3 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-white/95 text-[10px] font-bold tracking-widest uppercase flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-[#C3143D]" />
                                        {categoryTitle}
                                      </div>
                                      <span className="text-white/75 font-sora font-extrabold text-xs px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/10">
                                        {String(index + 1).padStart(2, "0")}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="p-5 bg-gradient-to-b from-[#111111] to-[#080808] border-t border-white/10 flex flex-col gap-3">
                                    <h4 className="text-lg md:text-xl font-sora font-extrabold text-white tracking-tight group-hover:text-red-100 transition-colors leading-snug">
                                      {projectCaption}
                                    </h4>
                                    <div className="pt-3 border-t border-white/10 flex items-center justify-between">
                                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#C3143D]">
                                        {isVideo ? "Watch Film" : "Open Gallery"}
                                      </span>
                                      <div className="w-7 h-7 rounded-full bg-white/10 group-hover:bg-[#C3143D] flex items-center justify-center transition-colors">
                                        <ArrowUpRight size={13} className="text-white" />
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </Link>
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
