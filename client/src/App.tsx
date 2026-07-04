import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import Submissions from "./pages/Submissions";
import NewSubmission from "./pages/NewSubmission";
import SubmissionDetail from "./pages/SubmissionDetail";
import AdminPanel from "./pages/AdminPanel";
import AdminRoute from "./components/AdminRoute";
import EditSubmission from "./pages/EditSubmission";
import Notifications from "./pages/Notifications";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/submissions/new">{() => <NewSubmission />}</Route>
      <Route path="/submissions/:id/resume">
        {(params) => <NewSubmission resumeDraftId={parseInt(params.id, 10)} />}
      </Route>
      <Route path="/submissions/:id/edit">
        {(params) => <EditSubmission id={parseInt(params.id, 10)} />}
      </Route>
      <Route path="/submissions/:id">
        {(params) => <SubmissionDetail id={parseInt(params.id, 10)} />}
      </Route>
      <Route path="/submissions" component={Submissions} />
      <Route path="/notifications" component={Notifications} />
      <Route path="/admin">
        {() => <AdminRoute><AdminPanel /></AdminRoute>}
      </Route>
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
