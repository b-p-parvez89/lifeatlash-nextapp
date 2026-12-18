import LoginForm from "@/components/LoginForm";

export const metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};

export default function LoginPage(){ return <div className="login-wrap"><LoginForm /></div>; }
