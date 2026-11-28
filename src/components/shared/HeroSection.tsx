export function HeroSection() {
  return (
    <section className="relative py-24 px-4 md:px-8">
      <div className="max-w-7xl mx-auto text-center">
        <h1 className="text-5xl md:text-7xl lg:text-8xl font-serif font-bold text-primary-purple mb-4 magical-gradient">
          A Romantic Surprise for Ella
        </h1>
        <p className="text-xl md:text-2xl text-secondary-purple/60 mb-12 max-w-2xl mx-auto leading-relaxed">
          Experience a beautifully crafted romantic journey — designed with thoughtfulness, warmth, and affection just for you.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button className="btn-romantic romantic-card">
            Open Your Gift
          </button>
          <button className="px-8 py-3 rounded-full font-medium text-secondary-purple transition-colors duration-300 hover:text-primary-purple hover:scale-105">
            Learn More
          </button>
        </div>
      </div>
    </section>
  )
}