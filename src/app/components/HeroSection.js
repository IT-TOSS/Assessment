import Image from "next/image";

export default function HeroSection() {
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col items-center gap-10 px-4 py-12 md:flex-row md:px-6 md:py-16">
      <div className="flex-1 space-y-4 text-center md:text-left">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-600">
          Smart Assessments
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 md:text-4xl">
          Design, deliver and analyse assessments with confidence.
        </h1>
        <p className="max-w-xl text-sm text-zinc-600 md:text-base">
          Build modern assessment experiences, convert documents into rich
          visuals, and keep all your results organised in one dashboard. Simple
          for students, powerful for educators.
        </p>
      </div>

      <div className="flex-1">
        <div className="relative mx-auto aspect-[4/3] w-full max-w-md overflow-hidden rounded-2xl bg-zinc-100 shadow-md">
          <Image
            src="https://www.ivyeducation.co.uk/assets/img/A-Levels-Success1.png"
            alt="Students celebrating assessment success"
            fill
            sizes="(min-width: 768px) 400px, 100vw"
            className="object-cover"
            priority
          />
        </div>
      </div>
    </section>
  );
}


