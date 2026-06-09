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
  useAuth,
  useUser,
} from "@clerk/react";
import { shadcn } from "@clerk/themes";
import { setAuthTokenGetter } from "@workspace/api-client-react";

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
import DashboardReport from "@/pages/dashboard-report";
import SubjectPortal from "@/pages/subject-portal";
import NotInvited from "@/pages/not-invited";
import { useMe, NotInvitedError } from "@/hooks/use-me";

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
    logoImageUrl: `${typeof window !== "undefined" ? window.location.origin : ""}${basePath}/logo.png`,
  },
  variables: {
    colorPrimary: "#CA1515",
    colorForeground: "#111111",
    colorMutedForeground: "#6b7280",
    colorDanger: "#b91c1c",
    colorBackground: "#ffffff",
    colorInput: "#f5f5f5",
    colorInputForeground: "#111111",
    colorNeutral: "#e5e5e5",
    fontFamily: '"Poppins", ui-sans-serif, system-ui, sans-serif',
    borderRadius: "0.5rem",
  },
  elements: {
    rootBox: "w-full",
    cardBox: "bg-white rounded-2xl w-[440px] max-w-full overflow-hidden shadow-xl border border-black/10",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-gray-900 font-bold",
    headerSubtitle: "text-gray-500",
    socialButtonsBlockButtonText: "text-gray-900 font-medium",
    formFieldLabel: "text-gray-800",
    footerActionLink: "text-red-700 font-medium hover:text-red-600",
    footerActionText: "text-gray-500",
    dividerText: "text-gray-400",
    identityPreviewEditButton: "text-red-700",
    formFieldSuccessText: "text-green-700",
    alertText: "text-red-700",
    logoBox: "justify-center mb-2",
    logoImage: "h-12 w-12 object-contain",
    socialButtonsBlockButton: "border border-gray-200 hover:bg-gray-50",
    formButtonPrimary: "bg-[#CA1515] hover:bg-[#b01212] text-white",
    formFieldInput: "border-gray-200",
    footerAction: "py-3",
    dividerLine: "bg-gray-200",
    alert: "border-red-200 bg-red-50",
    otpCodeFieldInput: "border-gray-200",
    formFieldRow: "",
    main: "gap-4",
  },
};

const authPageStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "0 16px",
  backgroundColor: "hsl(var(--background))",
};

function SignInPage() {
  return (
    <div style={authPageStyle}>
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
    <div style={authPageStyle}>
      <SignUp
        routing="path"
        path={`${basePath}/sign-up`}
        signInUrl={`${basePath}/sign-in`}
        fallbackRedirectUrl={`${basePath}/dashboard`}
      />
    </div>
  );
}

function HomeRouteInner() {
  const { data: me, isLoading } = useMe();
  if (isLoading) return null;
  if (me?.isCoachDeveloper) return <Redirect to="/my-evaluations" />;
  return <Redirect to="/dashboard" />;
}

function HomeRoute() {
  const { isSignedIn, isLoaded } = useUser();
  if (!isLoaded) return null;
  if (!isSignedIn) return <Landing />;
  return <HomeRouteInner />;
}

function AuthGateInner({ children, allowCoachDeveloper }: { children: React.ReactNode; allowCoachDeveloper: boolean }) {
  const { data: me, isLoading, error } = useMe();
  if (isLoading) return null;
  if (error instanceof NotInvitedError) return <NotInvited />;
  // Coach developers always land on their portal or the report page — block all other routes
  if (me?.isCoachDeveloper && !allowCoachDeveloper) {
    return <Redirect to="/my-evaluations" />;
  }
  return <>{children}</>;
}

function AuthGate({ children, allowCoachDeveloper = false }: { children: React.ReactNode; allowCoachDeveloper?: boolean }) {
  const { isSignedIn, isLoaded } = useUser();
  if (!isLoaded) return null;
  if (!isSignedIn) return <Redirect to="/sign-in" />;
  return <AuthGateInner allowCoachDeveloper={allowCoachDeveloper}>{children}</AuthGateInner>;
}

function ClerkTokenSynchronizer() {
  const { getToken } = useAuth();
  useEffect(() => {
    setAuthTokenGetter(getToken);
    return () => { setAuthTokenGetter(null); };
  }, [getToken]);
  return null;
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
            title: "Welcome to the Coach Developer Hub",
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
        <ClerkTokenSynchronizer />
        <ClerkQueryClientCacheInvalidator />
        <TooltipProvider>
          <Switch>
            <Route path="/" component={HomeRoute} />
            <Route path="/sign-in/*?" component={SignInPage} />
            <Route path="/sign-up/*?" component={SignUpPage} />
            <Route path="/my-evaluations">
              <AuthGate allowCoachDeveloper>
                <SubjectPortal />
              </AuthGate>
            </Route>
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
            <Route path="/dashboard/report">
              <AuthGate>
                <DashboardReport />
              </AuthGate>
            </Route>
            <Route path="/assessments/new">
              <AuthGate>
                <CreateAssessment />
              </AuthGate>
            </Route>
            <Route path="/assessments/:id/report">
              <AuthGate allowCoachDeveloper>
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
