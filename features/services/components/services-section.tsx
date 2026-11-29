"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { usePublicServices } from "../hooks/useServices"

// Fallback images based on index
const fallbackImages = [
  '/images/revo-hero-bg.jpg',
  '/images/revo-singer.jpg',
  '/images/revo-band.jpg',
]

function getOptimizedMediaUrl(url?: string | null, width = 1200): string {
  if (!url || typeof url !== "string") return fallbackImages[0]
  if (!url.includes("cloudinary.com")) return url
  const parts = url.split("/upload/")
  if (parts.length !== 2) return url
  if (parts[1].startsWith("f_auto")) return url
  return `${parts[0]}/upload/f_auto,q_auto,c_limit,w_${width}/${parts[1]}`
}

export function ServicesSection() {
  const { data: services = [] } = usePublicServices()
  const [hoveredIndex, setHoveredIndex] = useState<number>(0)

  // Use real API items only
  const featuredServices = (Array.isArray(services) && services.length > 0)
    ? services.slice(0, 3).map((s: any, idx: number) => ({
        id: s.id,
        nameEn: s.nameEn || s.titleEn || s.nameAr || "Production Service",
        descriptionEn: s.descriptionEn || s.descriptionAr || "",
        imageUrl: s.imageUrl || fallbackImages[idx] || fallbackImages[0],
      }))
    : []

  return (
    <section className="py-20 md:py-32 bg-[#050505] relative border-t border-white/5 overflow-x-clip">
      
      {/* ── BACKGROUND GLOW ── */}
      <div className="absolute top-[20%] left-[-10%] w-[600px] h-[600px] bg-[#C3143D]/5 rounded-full blur-[150px] pointer-events-none" />

      <div className="max-w-[1500px] mx-auto px-6 md:px-12 flex flex-col lg:flex-row gap-16 lg:gap-24 relative z-10">
        
        {/* ── LEFT COLUMN (STICKY) ── */}
        <div className="w-full lg:w-5/12 lg:sticky lg:top-24 h-auto lg:self-start flex flex-col gap-6">
          <div>
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 1 }}
              className="flex items-center gap-4 mb-5"
            >
              <div className="w-12 h-px bg-[#C3143D]" />
              <span className="text-[#C3143D] text-xs font-bold uppercase tracking-[0.3em]">
                Our Expertise
              </span>
            </motion.div>
            
            <motion.h2 
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 1, delay: 0.2 }}
              className="text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-sora font-light uppercase text-white leading-tight tracking-widest mb-4"
            >
              We create <br/>
              <span className="font-serif italic text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-500 pr-4">Impact</span>
            </motion.h2>
            
            <motion.p 
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1, delay: 0.4 }}
              className="text-white/40 max-w-sm text-sm md:text-base font-light leading-relaxed"
            >
              We offer a comprehensive suite of creative services designed to elevate your brand and connect with your audience on a visceral level.
            </motion.p>
          </div>

          {/* DYNAMIC IMAGE REVEAL CONTAINER (DESKTOP ONLY — NATURAL ASPECT RATIO) */}
          <div className="hidden lg:flex w-full items-start justify-start" data-cursor="View">
            <AnimatePresence mode="wait">
              <motion.div
                key={hoveredIndex}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="relative w-fit max-w-full overflow-hidden rounded-2xl border border-white/15 bg-black group shadow-2xl"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getOptimizedMediaUrl(
                    featuredServices[hoveredIndex]?.imageUrl || fallbackImages[hoveredIndex] || fallbackImages[0],
                    1200
                  )}
                  alt={featuredServices[hoveredIndex]?.nameEn || "Service"}
                  className="block w-auto h-auto max-w-full max-h-[clamp(280px,calc(100vh-420px),520px)] group-hover:scale-[1.03] transition-transform duration-700 ease-out"
                />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* ── RIGHT COLUMN (SCROLLING LIST) ── */}
        <div className="w-full lg:w-7/12 flex flex-col pt-10 lg:pt-0">
          {featuredServices.length > 0 ? (
            featuredServices.map((service, index) => {
              const title = service.nameEn || ""
              const desc = service.descriptionEn || ""

              return (
                <Link key={service.id} href={`/services/${service.id}`} className="contents block">
                  <motion.div
                    onMouseEnter={() => setHoveredIndex(index)}
                    initial={{ opacity: 0, x: 50 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, margin: "-100px" }}
                    transition={{ duration: 0.8, delay: index * 0.1, ease: [0.16, 1, 0.3, 1] }}
                    className="group py-12 md:py-20 border-b border-white/10 flex flex-col md:flex-row gap-6 md:gap-12 md:items-center cursor-none"
                    data-cursor="Discover"
                  >
                    <span className="text-[#C3143D] text-lg md:text-xl font-sora font-medium opacity-50 group-hover:opacity-100 transition-opacity duration-500">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    
                    <div className="flex-1">
                      <h3 className="text-3xl md:text-5xl font-sora font-light uppercase text-white/80 group-hover:text-white group-hover:translate-x-4 transition-all duration-500 mb-4 tracking-wider">
                        {title}
                      </h3>
                      <p className="text-white/40 text-sm md:text-base font-light leading-relaxed max-w-lg group-hover:text-white/60 transition-colors duration-500 group-hover:translate-x-4 line-clamp-3">
                        {desc}
                      </p>
                    </div>

                    <div className="hidden md:flex w-16 h-16 rounded-full border border-white/10 items-center justify-center group-hover:bg-[#C3143D] group-hover:border-[#C3143D] transition-all duration-500 shrink-0">
                      <ArrowUpRight className="text-white/30 group-hover:text-white group-hover:rotate-45 transition-all duration-500 w-6 h-6" />
                    </div>
                  </motion.div>
                </Link>
              )
            })
          ) : (
            <div className="text-center py-20 border border-white/5 rounded-3xl bg-white/[0.01]">
              <p className="text-white/40 text-sm font-light">
                Our production services catalog is coming soon.
              </p>
            </div>
          )}

          {/* VIEW ALL SERVICES BUTTON */}
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 1, delay: 0.3 }}
            className="mt-20 flex justify-center w-full"
          >
            <Link href="/services#all-services">
              <button className="group relative px-10 py-5 bg-transparent border border-white/10 rounded-full overflow-hidden hover:border-white/30 transition-colors duration-500 cursor-none" data-cursor="View All">
                <div className="absolute inset-0 w-full h-full bg-white/5 translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-cinematic" />
                <span className="relative text-white/80 group-hover:text-white font-medium uppercase tracking-[0.3em] text-xs transition-colors duration-500 flex items-center gap-4">
                  View All Services{" "}
                  <ArrowUpRight size={14} />
                </span>
              </button>
            </Link>
          </motion.div>
        </div>

      </div>
    </section>
  )
}
