import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function Landing() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-[100dvh] bg-background flex flex-col">
      <header className="container mx-auto max-w-6xl px-4 h-16 flex items-center">
        <div className="flex items-center gap-3">
          <img src={`${basePath}/logo.png`} alt="Canada Soccer" className="h-10 w-10 object-contain" />
          <span className="font-bold text-base text-foreground tracking-tight leading-tight">
            Canada Soccer<br />
            <span className="text-primary">Coach Developer Hub</span>
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <div className="bg-white rounded-2xl shadow-xl border border-border/60 px-8 py-10 flex flex-col items-center gap-6">
            <img src={`${basePath}/logo.png`} alt="Canada Soccer" className="h-16 w-16 object-contain" />

            <div className="text-center">
              <h1 className="text-2xl font-bold text-foreground tracking-tight">
                Welcome to the
              </h1>
              <h1 className="text-2xl font-bold text-primary tracking-tight">
                Coach Developer Hub
              </h1>
            </div>

            <Button
              className="w-full py-6 text-base font-medium"
              onClick={() => setLocation("/sign-in")}
            >
              Sign in
            </Button>

            <p className="text-xs text-muted-foreground text-center">
              Canada Soccer Master Coach Developer program
            </p>
          </div>
        </div>
      </main>

      <footer className="container mx-auto max-w-6xl px-4 py-6 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Canada Soccer — Coach Developer Hub
      </footer>
    </div>
  );
}
