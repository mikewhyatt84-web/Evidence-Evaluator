import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import CreateAssessment from "@/pages/create-assessment";
import AssessmentEditor from "@/pages/assessment-editor";
import AssessmentReport from "@/pages/assessment-report";
import FrameworksPage from "@/pages/frameworks";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/frameworks" component={FrameworksPage} />
      <Route path="/assessments/new" component={CreateAssessment} />
      <Route path="/assessments/:id/report" component={AssessmentReport} />
      <Route path="/assessments/:id" component={AssessmentEditor} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
