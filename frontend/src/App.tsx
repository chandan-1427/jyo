import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Layout from "./components/layout/Layout";
import SplashScreen from "./components/layout/SplashScreen";
import { returnPath } from "./lib/returnPath";
import { useApplyTheme } from "./lib/theme";

// Its own bundle, with its own stylesheet and libraries: nobody but an admin
// downloads any of it.
const Admin = lazy(() => import("./pages/Admin"));

import Home from "./pages/Home";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import Profile from "./pages/Profile";
import Feed from "./pages/posts/Feed";
import PostDetail from "./pages/posts/PostDetail";
import CreatePost from "./pages/posts/CreatePost";
import MyPosts from "./pages/posts/MyPosts";
import MyRequests from "./pages/posts/MyRequests";
import NotFound from "./pages/NotFound";
import Privacy from "./pages/legal/Privacy";
import Terms from "./pages/legal/Terms";
import VerifyEmail from "./pages/auth/VerifyEmail";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";

// A logged-out visitor (say, from a shared link) is sent to log in, then
// back to the page they asked for.
function AuthGuard() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <SplashScreen />;
  return user ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}

function GuestGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <SplashScreen />;
  return !user ? <>{children}</> : <Navigate to={returnPath(location.state)} replace />;
}

export default function App() {
  useApplyTheme();
  return (
    <BrowserRouter>
      <Suspense fallback={<SplashScreen />}>
        <Routes>

          {/* Public */}
          <Route path="/" element={<Home />} />
          <Route path="/login"    element={<GuestGuard><Login /></GuestGuard>} />
          <Route path="/register" element={<GuestGuard><Register /></GuestGuard>} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />

          {/* Protected */}
          <Route element={<AuthGuard />}>
            <Route path="/admin" element={<Admin />} />
            <Route element={<Layout />}>
              <Route path="/feed"        element={<Feed />} />
              <Route path="/posts/:id"   element={<PostDetail />} />
              <Route path="/create"      element={<CreatePost />} />
              <Route path="/my-posts"    element={<MyPosts />} />
              <Route path="/my-requests" element={<MyRequests />} />
              <Route path="/profile"     element={<Profile />} />
            </Route>
          </Route>

          {/* Catches everything — logged in or not */}
          <Route path="*" element={<NotFound />} />

        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}