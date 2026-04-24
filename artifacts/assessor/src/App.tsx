import { useEffect, useRef } from "react";
import {
  Switch,
  Route,
  Redirect,
  Router as WouterRouter,
  useLocation,
} from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import {
  ClerkProvider,
  SignIn,
  SignUp,
  Show,
  useClerk,
} from "@clerk/react";
import { shadcn } from "@clerk/themes";

import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/landing";
import Dashboard from "@/pages/dashboard";
import CreateAssessment from "@/pages/create-assessment";
import AssessmentEditor from "@/pages/assessment-editor";
import AssessmentReport from "@/pages/assessment-report";
import FrameworksPage from "@/pages/frameworks";
import AdminUsersPage from "@/pages/admin-users";

const queryClient = new QueryClient();

const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY");
}

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${typeof window !== "undefined" ? window.location.origin : ""}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "hsl(155 50% 22%)",
    colorForeground: "hsl(155 30% 12%)",
    colorMutedForeground: "hsl(155 12% 40%)",
    colorDanger: "hsl(0 75% 45%)",
    colorBackground: "hsl(40 40% 98%)",
    colorInput: "hsl(40 30% 96%)",
    colorInputForeground: "hsl(155 30% 12%)",
    colorNeutral: "hsl(155 15% 80%)",
    fontFamily: '"Inter", ui-sans-serif, system-ui, sans-serif',
    borderRadius: "0.75rem",
  },
  elements: {
    rootBox: "w-full",
    cardBox: "bg-white rounded-2xl w-[440px] max-w-full overflow-hidden shadow-xl border border-emerald-900/10",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-emerald-950 font-serif",
    headerSubtitle: "text-emerald-900/70",
    socialButtonsBlockButtonText: "text-emerald-950 font-medium",
    formFieldLabel: "text-emerald-950",
    footerActionLink: "text-emerald-800 font-medium hover:text-emerald-700",
    footerActionText: "text-emerald-900/70",
    dividerText: "text-emerald-900/60",
    identityPreviewEditButton: "text-emerald-800",
    formFieldSuccessText: "text-emerald-700",
    alertText: "text-red-700",
    logoBox: "justify-center mb-2",
    logoImage: "h-10 w-10",
    socialButtonsBlockButton: "border border-emerald-900/15 hover:bg-emerald-50",
    formButtonPrimary: "bg-emerald-900 hover:bg-emerald-800 text-white",
    formFieldInput: "border-emerald-900/15",
    footerAction: "py-3",
    dividerLine: "bg-emerald-900/15",
    alert: "border-red-200 bg-red-50",
    otpCodeFieldInput: "border-emerald-900/15",
    formFieldRow: "",
    main: "gap-4",
  },
};

function SignInPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
      <SignIn
        routing="path"
        path={`${basePath}/sign-in`}
        signUpUrl={`${basePath}/sign-up`}
        fallbackRedirectUrl={`${basePath}/dashboard`}
      />
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
      <SignUp
        routing="path"
        path={`${basePath}/sign-up`}
        signInUrl={`${basePath}/sign-in`}
        fallbackRedirectUrl={`${basePath}/dashboard`}
      />
    </div>
  );
}

function HomeRoute() {
  return (
    <>
      <Show when="signed-in">
        <Redirect to="/dashboard" />
      </Show>
      <Show when="signed-out">
        <Landing />
      </Show>
    </>
  );
}

function AuthGate({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Show when="signed-in">{children}</Show>
      <Show when="signed-out">
        <Redirect to="/sign-in" />
      </Show>
    </>
  );
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prev = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    return addListener(({ user }) => {
      const id = user?.id ?? null;
      if (prev.current !== undefined && prev.current !== id) {
        qc.clear();
      }
      prev.current = id;
    });
  }, [addListener, qc]);
  return null;
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      signInFallbackRedirectUrl={`${basePath}/dashboard`}
      signUpFallbackRedirectUrl={`${basePath}/dashboard`}
      localization={{
        signIn: {
          start: {
            title: "Welcome to Assessor",
            subtitle: "Sign in to access your evaluations",
          },
        },
        signUp: {
          start: {
            title: "Create your evaluator account",
            subtitle: "Start capturing evidence-based observations",
          },
        },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <TooltipProvider>
          <Switch>
            <Route path="/" component={HomeRoute} />
            <Route path="/sign-in/*?" component={SignInPage} />
            <Route path="/sign-up/*?" component={SignUpPage} />
            <Route path="/dashboard">
              <AuthGate>
                <Dashboard />
              </AuthGate>
            </Route>
            <Route path="/frameworks">
              <AuthGate>
                <FrameworksPage />
              </AuthGate>
            </Route>
            <Route path="/admin/users">
              <AuthGate>
                <AdminUsersPage />
              </AuthGate>
            </Route>
            <Route path="/assessments/new">
              <AuthGate>
                <CreateAssessment />
              </AuthGate>
            </Route>
            <Route path="/assessments/:id/report">
              <AuthGate>
                <AssessmentReport />
              </AuthGate>
            </Route>
            <Route path="/assessments/:id">
              <AuthGate>
                <AssessmentEditor />
              </AuthGate>
            </Route>
            <Route component={NotFound} />
          </Switch>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
