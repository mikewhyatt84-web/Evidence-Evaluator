import { Link } from "wouter";
import { FileCheck2, Users, ShieldCheck, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function Landing() {
  return (
    <div className="min-h-[100dvh] bg-background flex flex-col">
      <header className="container mx-auto max-w-6xl px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img src={`${basePath}/logo.png`} alt="Canada Soccer" className="h-10 w-10 object-contain" />
          <span className="font-bold text-xl text-foreground tracking-tight">Assessor</span>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/sign-in">
            <Button variant="ghost" className="font-medium">Sign in</Button>
          </Link>
          <Link href="/sign-up">
            <Button className="font-medium">Get started</Button>
          </Link>
        </div>
      </header>

      <main className="flex-1 container mx-auto max-w-6xl px-4 py-16 flex flex-col items-center justify-center text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary uppercase tracking-wide">
          Evidence-based evaluations
        </span>
        <h1 className="mt-6 text-4xl md:text-6xl font-extrabold tracking-tight text-foreground max-w-3xl">
          Capture observations.<br />Grade with confidence.<br />Deliver clear feedback.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
          Assessor lets you run structured evaluations against any framework — capture evidence,
          assign grades, write feedback, and produce a polished report your subject can act on.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          <Link href="/sign-up">
            <Button size="lg" className="gap-2">
              Get started <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
          <Link href="/sign-in">
            <Button size="lg" variant="outline">I already have an account</Button>
          </Link>
        </div>

        <div className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl text-left">
          <Feature
            icon={<FileCheck2 className="w-5 h-5" />}
            title="Structured frameworks"
            body="Use the Concacaf B Diploma criteria or build your own custom framework."
          />
          <Feature
            icon={<Users className="w-5 h-5" />}
            title="Evaluator-owned"
            body="Each evaluator only sees their own assessments. Your work stays yours."
          />
          <Feature
            icon={<ShieldCheck className="w-5 h-5" />}
            title="Admin oversight"
            body="A master admin can review every evaluation and manage shared frameworks."
          />
        </div>
      </main>

      <footer className="container mx-auto max-w-6xl px-4 py-8 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} Canada Soccer Assessor
      </footer>
    </div>
  );
}

function Feature({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
      <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
        {icon}
      </div>
      <h3 className="mt-4 font-bold text-lg text-foreground">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}
